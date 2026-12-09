import {
  buildMeenQuestionDeck,
  DEFAULT_MEEN_SETTINGS,
  MEEN_VOTING_SECONDS,
} from '../data/meenQuestions';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { filterFreshQuizItems, mergeUsedQuizPromptsMap } from './quizDedupe';
import type {
  MeenGameState,
  MeenQuestion,
  MeenRoundResult,
  MeenSettings,
  Player,
  RoomState,
} from '../types/game';

export const MEEN_MIN_PLAYERS = 2;
export const MEEN_POINTS_PER_VOTE = 50;
export const MEEN_SKIP_VOTE_VALUE = '__skip__';

export function getEffectiveMeenSettings(room: RoomState): MeenSettings {
  return {
    totalRounds: room.meenSettings?.totalRounds ?? DEFAULT_MEEN_SETTINGS.totalRounds,
    category: room.meenSettings?.category ?? DEFAULT_MEEN_SETTINGS.category,
    autoAdvanceSec: normalizeAutoAdvanceSec(room.meenSettings?.autoAdvanceSec),
  };
}

export function createMeenGamePatch(
  room: RoomState,
  aiDeckOverride?: MeenQuestion[],
): {
  meenGame: MeenGameState;
  usedMeenQuestionIds: string[];
  usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>>;
  scores: Record<string, number>;
} {
  const players = Object.values(room.players || {});
  if (players.length < MEEN_MIN_PLAYERS) {
    throw new Error('تحتاج لعبة مين فينا إلى لاعبين اثنين على الأقل للبدء.');
  }

  const settings = getEffectiveMeenSettings(room);
  const usedIds = room.usedMeenQuestionIds ?? [];
  const priorPrompts = room.usedQuizPrompts?.['meen-feena'] ?? [];
  const freshAi = Array.isArray(aiDeckOverride)
    ? filterFreshQuizItems(aiDeckOverride, priorPrompts, (q) => q.text)
    : [];

  let deck: MeenQuestion[];
  if (freshAi.length >= settings.totalRounds) {
    deck = freshAi.slice(0, settings.totalRounds);
  } else if (freshAi.length > 0) {
    deck = [
      ...freshAi,
      ...buildMeenQuestionDeck(
        settings.category,
        settings.totalRounds - freshAi.length,
        usedIds,
        [...priorPrompts, ...freshAi.map((q) => q.text)],
      ),
    ].slice(0, settings.totalRounds);
  } else {
    deck = buildMeenQuestionDeck(
      settings.category,
      settings.totalRounds,
      usedIds,
      priorPrompts,
    );
  }

  const matchScores: Record<string, number> = {};
  const totalVotesReceived: Record<string, number> = {};
  const roomScores: Record<string, number> = { ...(room.scores ?? {}) };

  for (const player of players) {
    matchScores[player.id] = 0;
    totalVotesReceived[player.id] = 0;
    if (typeof roomScores[player.id] !== 'number') {
      roomScores[player.id] = 0;
    }
  }

  const timerEnabled = room.timerEnabled !== false;
  const now = Date.now();
  const meenGame: MeenGameState = {
    roundNumber: 1,
    totalRounds: deck.length,
    phase: 'voting',
    category: settings.category,
    questionDeck: deck,
    currentQuestion: deck[0],
    votingDurationSec: MEEN_VOTING_SECONDS,
    timerEnabled,
    autoAdvanceSec: settings.autoAdvanceSec,
    votingEndsAt: timerEnabled ? now + MEEN_VOTING_SECONDS * 1000 : null,
    votes: {},
    roundResult: null,
    matchScores,
    totalVotesReceived,
  };

  const nextUsedIds = Array.from(
    new Set([...usedIds, ...deck.map((q) => q.id)]),
  ).slice(-250);

  return {
    meenGame,
    usedMeenQuestionIds: nextUsedIds,
    usedQuizPrompts: mergeUsedQuizPromptsMap(
      room.usedQuizPrompts,
      'meen-feena',
      deck.map((q) => q.text),
    ),
    scores: roomScores,
  };
}

export function resolveMeenRoundReveal(
  room: RoomState,
  game: MeenGameState,
): { meenGame: MeenGameState; scores: Record<string, number> } {
  const players: Record<string, Player> = room.players || {};
  const votes = game.votes || {};

  const voteCounts: Record<string, number> = {};
  for (const id of Object.keys(players)) {
    voteCounts[id] = 0;
  }

  let totalVotesCast = 0;
  for (const [voterId, targetId] of Object.entries(votes)) {
    if (
      players[voterId] &&
      targetId !== MEEN_SKIP_VOTE_VALUE &&
      players[targetId]
    ) {
      voteCounts[targetId] = (voteCounts[targetId] ?? 0) + 1;
      totalVotesCast += 1;
    }
  }

  let maxVotes = 0;
  for (const count of Object.values(voteCounts)) {
    if (count > maxVotes) maxVotes = count;
  }

  const winnerIds =
    maxVotes > 0
      ? Object.entries(voteCounts)
          .filter(([, count]) => count === maxVotes)
          .map(([id]) => id)
      : [];

  const pointsAwarded: Record<string, number> = {};
  const nextMatchScores: Record<string, number> = { ...(game.matchScores ?? {}) };
  const nextTotalVotesReceived: Record<string, number> = {
    ...(game.totalVotesReceived ?? {}),
  };
  const nextRoomScores: Record<string, number> = { ...(room.scores ?? {}) };

  for (const id of Object.keys(players)) {
    const received = voteCounts[id] ?? 0;
    const pts = received * MEEN_POINTS_PER_VOTE;
    pointsAwarded[id] = pts;
    nextMatchScores[id] = (nextMatchScores[id] ?? 0) + pts;
    nextTotalVotesReceived[id] = (nextTotalVotesReceived[id] ?? 0) + received;
    nextRoomScores[id] = (nextRoomScores[id] ?? 0) + pts;
  }

  const roundResult: MeenRoundResult = {
    voteCounts,
    totalVotesCast,
    winnerIds,
    maxVotes,
    pointsAwarded,
  };

  return {
    meenGame: {
      ...game,
      phase: 'round-results',
      votingEndsAt: null,
      roundResult,
      matchScores: nextMatchScores,
      totalVotesReceived: nextTotalVotesReceived,
    },
    scores: nextRoomScores,
  };
}

export function haveAllActiveMeenPlayersVoted(
  players: Record<string, Player>,
  votes: Record<string, string>,
): boolean {
  const ids = Object.keys(players);
  if (ids.length === 0) return false;
  return ids.every((id) => {
    const targetId = votes[id];
    return Boolean(
      targetId && (targetId === MEEN_SKIP_VOTE_VALUE || players[targetId]),
    );
  });
}

export function advanceMeenRoundState(game: MeenGameState): MeenGameState {
  if (game.roundNumber >= game.totalRounds) {
    return {
      ...game,
      phase: 'final-results',
      votingEndsAt: null,
    };
  }

  const nextRoundNumber = game.roundNumber + 1;
  const nextQuestion =
    game.questionDeck[nextRoundNumber - 1] ?? game.currentQuestion;
  const now = Date.now();

  return {
    ...game,
    roundNumber: nextRoundNumber,
    phase: 'voting',
    currentQuestion: nextQuestion,
    votingEndsAt:
      game.timerEnabled !== false ? now + game.votingDurationSec * 1000 : null,
    votes: {},
    roundResult: null,
  };
}

export function skipMeenRoundState(
  room: RoomState,
  game: MeenGameState,
): {
  meenGame: MeenGameState;
  usedMeenQuestionIds: string[];
  usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>>;
} {
  if (game.phase !== 'voting') {
    return {
      meenGame: game,
      usedMeenQuestionIds: room.usedMeenQuestionIds ?? [],
      usedQuizPrompts: room.usedQuizPrompts ?? {},
    };
  }

  const prevUsed = room.usedMeenQuestionIds ?? [];
  const priorPrompts = room.usedQuizPrompts?.['meen-feena'] ?? [];
  const deckIds = game.questionDeck.map((q) => q.id);
  const deckTexts = game.questionDeck.map((q) => q.text);
  const excludeIds = Array.from(new Set([...prevUsed, ...deckIds, game.currentQuestion.id]));
  const excludePrompts = Array.from(new Set([...priorPrompts, ...deckTexts, game.currentQuestion.text]));
  const candidates = buildMeenQuestionDeck(game.category, 5, excludeIds, excludePrompts);
  const replacement =
    candidates.find((q) => q.id !== game.currentQuestion.id) ??
    candidates[0] ??
    game.currentQuestion;

  const nextDeck = [...game.questionDeck];
  const currentIdx = Math.max(0, game.roundNumber - 1);
  nextDeck[currentIdx] = replacement;

  const timerEnabled =
    typeof game.timerEnabled === 'boolean'
      ? game.timerEnabled
      : room.timerEnabled !== false;
  const now = Date.now();

  return {
    meenGame: {
      ...game,
      questionDeck: nextDeck,
      currentQuestion: replacement,
      votingEndsAt: timerEnabled ? now + game.votingDurationSec * 1000 : null,
      votes: {},
      roundResult: null,
    },
    usedMeenQuestionIds: Array.from(new Set([...prevUsed, replacement.id])).slice(-250),
    usedQuizPrompts: mergeUsedQuizPromptsMap(
      room.usedQuizPrompts,
      'meen-feena',
      [replacement.text],
    ),
  };
}
