import {
  buildMeenQuestionDeck,
  DEFAULT_MEEN_SETTINGS,
  MEEN_QUESTIONS,
  MEEN_VOTING_SECONDS,
  normalizeMeenCategoryId,
} from '../data/meenQuestions';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { getConnectedOrBotPlayerIds } from './playerPresence';
import {
  mergeQuizPromptHistory,
  normalizeQuizPromptText,
  readLocalUsedMeenIdsForRoom,
  readLocalUsedMeenPromptsForRoom,
  writeLocalUsedMeenIdsForRoom,
  writeLocalUsedMeenPromptsForRoom,
} from './quizDedupe';
import type {
  MeenGameState,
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
    category: normalizeMeenCategoryId(
      room.meenSettings?.category ?? DEFAULT_MEEN_SETTINGS.category,
    ),
    autoAdvanceSec: normalizeAutoAdvanceSec(room.meenSettings?.autoAdvanceSec),
  };
}

export function createMeenGamePatch(room: RoomState): {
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
  const combinedUsedIds = Array.from(
    new Set([
      ...(room.usedMeenQuestionIds ?? []),
      ...readLocalUsedMeenIdsForRoom(room.code),
    ]),
  );
  const priorPrompts = Array.from(
    new Set([
      ...(room.usedQuizPrompts?.['meen-feena'] ?? []),
      ...readLocalUsedMeenPromptsForRoom(room.code),
    ]),
  );

  const picked = buildMeenQuestionDeck(
    settings.category,
    settings.totalRounds,
    combinedUsedIds,
    priorPrompts,
  );
  const deck = picked.deck.length > 0 ? picked.deck : [MEEN_QUESTIONS[0]];
  const nextUsedIds = picked.nextUsedIds;
  writeLocalUsedMeenIdsForRoom(room.code, nextUsedIds);

  const pruneSet = new Set(
    (picked.recycledPrompts ?? []).map(normalizeQuizPromptText).filter(Boolean),
  );
  const retainedPriorPrompts = priorPrompts.filter(
    (p) => !pruneSet.has(normalizeQuizPromptText(p)),
  );
  const nextMeenPrompts = mergeQuizPromptHistory(
    retainedPriorPrompts,
    deck.map((q) => q.text),
    1500,
  );
  writeLocalUsedMeenPromptsForRoom(room.code, nextMeenPrompts);

  const usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>> = {
    ...(room.usedQuizPrompts ?? {}),
    'meen-feena': nextMeenPrompts,
  };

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

  return {
    meenGame,
    usedMeenQuestionIds: nextUsedIds,
    usedQuizPrompts,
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
  const ids = getConnectedOrBotPlayerIds(players);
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

  const prevUsed = Array.from(
    new Set([
      ...(room.usedMeenQuestionIds ?? []),
      ...readLocalUsedMeenIdsForRoom(room.code),
    ]),
  );
  const priorPrompts = Array.from(
    new Set([
      ...(room.usedQuizPrompts?.['meen-feena'] ?? []),
      ...readLocalUsedMeenPromptsForRoom(room.code),
    ]),
  );
  const deckIds = game.questionDeck.map((q) => q.id);
  const deckTexts = game.questionDeck.map((q) => q.text);
  const excludeIds = Array.from(new Set([...prevUsed, ...deckIds, game.currentQuestion.id]));
  const excludePrompts = Array.from(
    new Set([...priorPrompts, ...deckTexts, game.currentQuestion.text]),
  );
  const picked = buildMeenQuestionDeck(game.category, 5, excludeIds, excludePrompts);
  const replacement =
    picked.deck.find((q) => q.id !== game.currentQuestion.id) ??
    picked.deck[0] ??
    game.currentQuestion;

  const nextDeck = [...game.questionDeck];
  const currentIdx = Math.max(0, game.roundNumber - 1);
  nextDeck[currentIdx] = replacement;

  const timerEnabled =
    typeof game.timerEnabled === 'boolean'
      ? game.timerEnabled
      : room.timerEnabled !== false;
  const now = Date.now();

  const nextUsedIds = Array.from(new Set([...prevUsed, replacement.id])).slice(-1500);
  writeLocalUsedMeenIdsForRoom(room.code, nextUsedIds);

  const nextMeenPrompts = mergeQuizPromptHistory(
    priorPrompts,
    [replacement.text],
    1500,
  );
  writeLocalUsedMeenPromptsForRoom(room.code, nextMeenPrompts);

  return {
    meenGame: {
      ...game,
      questionDeck: nextDeck,
      currentQuestion: replacement,
      votingEndsAt: timerEnabled ? now + game.votingDurationSec * 1000 : null,
      votes: {},
      roundResult: null,
    },
    usedMeenQuestionIds: nextUsedIds,
    usedQuizPrompts: {
      ...(room.usedQuizPrompts ?? {}),
      'meen-feena': nextMeenPrompts,
    },
  };
}
