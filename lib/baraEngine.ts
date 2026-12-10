import { DEFAULT_BARA_SETTINGS, pickBaraWordRound } from '../data/baraWords';
import { getConnectedOrBotPlayerIds } from './playerPresence';
import type {
  BaraGameState,
  BaraRoundResult,
  BaraSettings,
  Player,
  RoomState,
} from '../types/game';

export const BARA_MIN_PLAYERS = 3;

export function getEffectiveBaraSettings(room: RoomState): BaraSettings {
  return {
    category: room.baraSettings?.category ?? DEFAULT_BARA_SETTINGS.category,
    discussionMinutes:
      room.baraSettings?.discussionMinutes ?? DEFAULT_BARA_SETTINGS.discussionMinutes,
  };
}

export function createNextBaraRoundPatch(room: RoomState): {
  baraGame: BaraGameState;
  usedBaraWords: string[];
  scores: Record<string, number>;
} {
  const players = Object.values(room.players || {});
  if (players.length < BARA_MIN_PLAYERS) {
    throw new Error('تحتاج لعبة برا السالفة إلى ٣ لاعبين على الأقل للبدء.');
  }

  const settings = getEffectiveBaraSettings(room);
  const usedWords = room.usedBaraWords ?? [];
  const { categoryId, secretWord, guessOptions } = pickBaraWordRound(
    settings.category,
    usedWords,
  );

  const prevOutsiderId = room.baraGame?.outsiderId;
  const outsiderCandidates =
    players.length >= 3 && prevOutsiderId
      ? players.filter((p) => p.id !== prevOutsiderId)
      : players;
  const outsider =
    outsiderCandidates[Math.floor(Math.random() * outsiderCandidates.length)];

  const readyPlayerIds: Record<string, boolean> = {};
  for (const player of players) {
    if (player.isDemo) {
      readyPlayerIds[player.id] = true;
    }
  }

  const scores: Record<string, number> = { ...(room.scores ?? {}) };
  for (const player of players) {
    if (typeof scores[player.id] !== 'number') {
      scores[player.id] = 0;
    }
  }

  const nextUsedWords = [...usedWords.slice(-80), secretWord];
  const nextRoundNumber = (room.baraGame?.roundNumber ?? 0) + 1;

  const baraGame: BaraGameState = {
    roundNumber: nextRoundNumber,
    phase: 'role-reveal',
    categoryId,
    secretWord,
    outsiderId: outsider.id,
    guessOptions,
    discussionMinutes: settings.discussionMinutes,
    timerEnabled: room.timerEnabled !== false,
    discussionEndsAt: null,
    readyPlayerIds,
    votes: {},
    outsiderGuess: null,
    result: null,
  };

  return {
    baraGame,
    usedBaraWords: nextUsedWords,
    scores,
  };
}

function tallyVotes(
  votes: Record<string, string>,
  players: Record<string, Player>,
): { voteCounts: Record<string, number>; topVotedIds: string[]; maxVotes: number } {
  const voteCounts: Record<string, number> = {};
  for (const id of Object.keys(players)) {
    voteCounts[id] = 0;
  }

  for (const [voterId, targetId] of Object.entries(votes)) {
    if (players[voterId] && players[targetId] && voterId !== targetId) {
      voteCounts[targetId] = (voteCounts[targetId] ?? 0) + 1;
    }
  }

  let maxVotes = 0;
  for (const count of Object.values(voteCounts)) {
    if (count > maxVotes) maxVotes = count;
  }

  const topVotedIds =
    maxVotes > 0
      ? Object.entries(voteCounts)
          .filter(([, count]) => count === maxVotes)
          .map(([id]) => id)
      : [];

  return { voteCounts, topVotedIds, maxVotes };
}

function mergeScores(
  existingScores: Record<string, number> | undefined,
  players: Record<string, Player>,
  pointsAwarded: Record<string, number>,
): Record<string, number> {
  const next: Record<string, number> = { ...(existingScores ?? {}) };
  for (const id of Object.keys(players)) {
    next[id] = (next[id] ?? 0) + (pointsAwarded[id] ?? 0);
  }
  return next;
}

export function resolveVotingTransition(
  room: RoomState,
  game: BaraGameState,
  votes: Record<string, string>,
): { baraGame: BaraGameState; scores: Record<string, number> } {
  const players = room.players || {};
  const { voteCounts, topVotedIds, maxVotes } = tallyVotes(votes, players);

  const outsiderCaught =
    maxVotes > 0 &&
    topVotedIds.length === 1 &&
    topVotedIds[0] === game.outsiderId;

  if (outsiderCaught) {
    // Caught! Give the outsider one final chance to guess the secret word for +150 bonus
    return {
      baraGame: {
        ...game,
        votes,
        phase: 'outsider-guess',
        result: {
          outsiderCaught: true,
          outsiderGuessedCorrectly: false,
          topVotedIds,
          voteCounts,
          pointsAwarded: {},
        },
      },
      scores: room.scores ?? {},
    };
  }

  // Outsider escaped undetected: +200 points to the outsider
  const pointsAwarded: Record<string, number> = {};
  for (const id of Object.keys(players)) {
    pointsAwarded[id] = id === game.outsiderId ? 200 : 0;
  }

  const result: BaraRoundResult = {
    outsiderCaught: false,
    outsiderGuessedCorrectly: false,
    topVotedIds,
    voteCounts,
    pointsAwarded,
  };

  return {
    baraGame: {
      ...game,
      votes,
      phase: 'results',
      result,
    },
    scores: mergeScores(room.scores, players, pointsAwarded),
  };
}

export function resolveOutsiderGuessTransition(
  room: RoomState,
  game: BaraGameState,
  guessedWord: string,
): { baraGame: BaraGameState; scores: Record<string, number> } {
  const players = room.players || {};
  const votes = game.votes || {};
  const { voteCounts, topVotedIds } = tallyVotes(votes, players);
  const outsiderGuessedCorrectly = guessedWord === game.secretWord;

  const pointsAwarded: Record<string, number> = {};
  for (const id of Object.keys(players)) {
    pointsAwarded[id] = 0;
  }

  // Every player who voted correctly for the outsider gets +100 points
  for (const [voterId, targetId] of Object.entries(votes)) {
    if (players[voterId] && targetId === game.outsiderId && voterId !== game.outsiderId) {
      pointsAwarded[voterId] = 100;
    }
  }

  // If the caught outsider guesses the secret word correctly, +150 bonus points
  if (outsiderGuessedCorrectly) {
    pointsAwarded[game.outsiderId] = 150;
  }

  const result: BaraRoundResult = {
    outsiderCaught: true,
    outsiderGuessedCorrectly,
    topVotedIds,
    voteCounts,
    pointsAwarded,
  };

  return {
    baraGame: {
      ...game,
      phase: 'results',
      outsiderGuess: guessedWord,
      result,
    },
    scores: mergeScores(room.scores, players, pointsAwarded),
  };
}

export function haveAllPlayersVoted(
  players: Record<string, Player>,
  votes: Record<string, string>,
): boolean {
  const playerIds = getConnectedOrBotPlayerIds(players);
  if (playerIds.length === 0) return false;
  return playerIds.every((id) => Boolean(votes[id]));
}
