import {
  buildWyrQuestionDeck,
  DEFAULT_WYR_SETTINGS,
  formatWyrPromptKey,
  normalizeWyrCategoryId,
  WYR_QUESTIONS,
} from '../data/wyrQuestions';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { getConnectedOrBotPlayerIds } from './playerPresence';
import {
  mergeQuizPromptHistory,
  mergeUsedQuizPromptsMap,
  normalizeQuizPromptText,
  readLocalUsedWyrIdsForRoom,
  readLocalUsedWyrPromptsForRoom,
  writeLocalUsedWyrIdsForRoom,
  writeLocalUsedWyrPromptsForRoom,
} from './quizDedupe';
import type {
  Player,
  RoomState,
  WyrChoice,
  WyrGameState,
  WyrQuestion,
  WyrRoundResult,
  WyrSettings,
} from '../types/game';

export const WYR_MIN_PLAYERS = 2;
export const WYR_MAJORITY_POINTS = 50;
export const WYR_TIE_POINTS = 25;
export const WYR_MAX_SPEED_BONUS = 15;

export function getEffectiveWyrSettings(room: RoomState): WyrSettings {
  const raw = room.wyrSettings;
  const totalRounds =
    typeof raw?.totalRounds === 'number' && Number.isFinite(raw.totalRounds)
      ? Math.max(5, Math.min(45, Math.round(raw.totalRounds)))
      : DEFAULT_WYR_SETTINGS.totalRounds;
  const votingDurationSec =
    typeof raw?.votingDurationSec === 'number' && Number.isFinite(raw.votingDurationSec)
      ? Math.max(10, Math.min(60, Math.round(raw.votingDurationSec)))
      : DEFAULT_WYR_SETTINGS.votingDurationSec;
  const speedBonus =
    typeof raw?.speedBonus === 'boolean'
      ? raw.speedBonus
      : (DEFAULT_WYR_SETTINGS.speedBonus ?? true);
  return {
    totalRounds,
    votingDurationSec,
    speedBonus,
    category: normalizeWyrCategoryId(raw?.category ?? DEFAULT_WYR_SETTINGS.category),
    autoAdvanceSec: normalizeAutoAdvanceSec(raw?.autoAdvanceSec),
  };
}

/**
 * Disconnect-safe readiness check: only waits for players currently in room.players.
 */
export function haveAllActiveWyrPlayersVoted(
  players: Record<string, Player>,
  votes: Record<string, WyrChoice>,
): boolean {
  const ids = getConnectedOrBotPlayerIds(players);
  if (ids.length === 0) return false;
  return ids.every((id) => votes[id] === 'A' || votes[id] === 'B');
}

export function createWyrGamePatch(room: RoomState): {
  wyrGame: WyrGameState;
  usedWyrQuestionIds: string[];
  usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>>;
  scores: Record<string, number>;
} {
  const players = Object.values(room.players || {});
  if (players.length < WYR_MIN_PLAYERS) {
    throw new Error('تحتاج لعبة لو خُيّرت إلى لاعبين على الأقل للبدء.');
  }

  const settings = getEffectiveWyrSettings(room);
  const customList = room.customWyrQuestions ?? [];
  const combinedUsedIds = Array.from(
    new Set([
      ...(room.usedWyrQuestionIds ?? []),
      ...readLocalUsedWyrIdsForRoom(room.code),
    ]),
  );
  const priorPrompts = Array.from(
    new Set([
      ...(room.usedQuizPrompts?.['would-you-rather'] ?? []),
      ...readLocalUsedWyrPromptsForRoom(room.code),
    ]),
  );

  const picked = buildWyrQuestionDeck(
    settings.category,
    settings.totalRounds,
    combinedUsedIds,
    customList,
    priorPrompts,
  );
  const deck = picked.deck.length > 0 ? picked.deck : [WYR_QUESTIONS[0]];
  const nextUsedIds = picked.nextUsedIds;
  writeLocalUsedWyrIdsForRoom(room.code, nextUsedIds);

  const pruneSet = new Set(
    (picked.recycledPrompts ?? []).map(normalizeQuizPromptText).filter(Boolean),
  );
  const retainedPriorPrompts = priorPrompts.filter(
    (p) => !pruneSet.has(normalizeQuizPromptText(p)),
  );
  const deckPromptKeys = deck.map(formatWyrPromptKey);
  const nextWyrPrompts = mergeQuizPromptHistory(
    retainedPriorPrompts,
    deckPromptKeys,
    1500,
  );
  writeLocalUsedWyrPromptsForRoom(room.code, nextWyrPrompts);

  const matchScores: Record<string, number> = {};
  const majorityMatches: Record<string, number> = {};
  const roomScores: Record<string, number> = { ...(room.scores ?? {}) };

  for (const p of players) {
    matchScores[p.id] = 0;
    majorityMatches[p.id] = 0;
    if (typeof roomScores[p.id] !== 'number') {
      roomScores[p.id] = 0;
    }
  }

  const now = Date.now();
  const wyrGame: WyrGameState = {
    roundNumber: 1,
    totalRounds: deck.length,
    phase: 'voting',
    category: settings.category,
    votingDurationSec: settings.votingDurationSec,
    speedBonus: settings.speedBonus !== false,
    autoAdvanceSec: settings.autoAdvanceSec,
    questionDeck: deck,
    currentQuestion: deck[0],
    votingStartedAt: now,
    timerEnabled: room.timerEnabled !== false,
    votingEndsAt:
      room.timerEnabled !== false ? now + settings.votingDurationSec * 1000 : null,
    votes: {},
    voteSubmittedAt: {},
    roundResult: null,
    matchScores,
    majorityMatches,
  };

  return {
    wyrGame,
    usedWyrQuestionIds: nextUsedIds,
    usedQuizPrompts: mergeUsedQuizPromptsMap(
      room.usedQuizPrompts,
      'would-you-rather',
      deckPromptKeys,
      1500,
      picked.recycledPrompts,
    ),
    scores: roomScores,
  };
}

export function resolveWyrRoundReveal(
  room: RoomState,
  game: WyrGameState,
): {
  wyrGame: WyrGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'voting') {
    return { wyrGame: game, scores: room.scores ?? {} };
  }

  const votersA: string[] = [];
  const votersB: string[] = [];

  for (const [voterId, choice] of Object.entries(game.votes)) {
    if (!room.players[voterId]) continue;
    if (choice === 'A') votersA.push(voterId);
    else if (choice === 'B') votersB.push(voterId);
  }

  const countA = votersA.length;
  const countB = votersB.length;
  const totalVotesCast = countA + countB;

  const percentA =
    totalVotesCast > 0 ? Math.round((countA / totalVotesCast) * 100) : 0;
  const percentB = totalVotesCast > 0 ? 100 - percentA : 0;

  let majorityChoice: WyrChoice | 'tie' | null = null;
  if (totalVotesCast > 0) {
    if (countA > countB) majorityChoice = 'A';
    else if (countB > countA) majorityChoice = 'B';
    else majorityChoice = 'tie';
  }

  const pointsAwarded: Record<string, number> = {};
  const nextMatchScores: Record<string, number> = { ...game.matchScores };
  const nextMajorityMatches: Record<string, number> = { ...game.majorityMatches };
  const nextRoomScores: Record<string, number> = { ...(room.scores ?? {}) };

  const grant = (playerId: string, pts: number, countMajority: boolean) => {
    pointsAwarded[playerId] = pts;
    nextMatchScores[playerId] = (nextMatchScores[playerId] ?? 0) + pts;
    nextRoomScores[playerId] = (nextRoomScores[playerId] ?? 0) + pts;
    if (countMajority) {
      nextMajorityMatches[playerId] = (nextMajorityMatches[playerId] ?? 0) + 1;
    }
  };

  const getSpeedBonus = (playerId: string): number => {
    if (game.speedBonus === false) return 0;
    const startedAt = game.votingStartedAt;
    const votedAt = game.voteSubmittedAt?.[playerId];
    if (typeof startedAt !== 'number' || typeof votedAt !== 'number') return 0;
    const durationMs = Math.max(1000, game.votingDurationSec * 1000);
    const elapsedMs = Math.max(0, votedAt - startedAt);
    const ratio = Math.max(0, Math.min(1, 1 - elapsedMs / durationMs));
    return Math.round(ratio * WYR_MAX_SPEED_BONUS);
  };

  if (majorityChoice === 'A') {
    votersA.forEach((id) => grant(id, WYR_MAJORITY_POINTS + getSpeedBonus(id), true));
  } else if (majorityChoice === 'B') {
    votersB.forEach((id) => grant(id, WYR_MAJORITY_POINTS + getSpeedBonus(id), true));
  } else if (majorityChoice === 'tie') {
    [...votersA, ...votersB].forEach((id) =>
      grant(id, WYR_TIE_POINTS + getSpeedBonus(id), true),
    );
  }

  const roundResult: WyrRoundResult = {
    countA,
    countB,
    percentA,
    percentB,
    totalVotesCast,
    majorityChoice,
    votersA,
    votersB,
    pointsAwarded,
  };

  return {
    wyrGame: {
      ...game,
      phase: 'round-results',
      votingEndsAt: null,
      roundResult,
      matchScores: nextMatchScores,
      majorityMatches: nextMajorityMatches,
    },
    scores: nextRoomScores,
  };
}

export function advanceWyrRoundState(game: WyrGameState): WyrGameState {
  if (game.phase !== 'round-results') return game;

  const nextRoundNumber = game.roundNumber + 1;
  const nextQuestion = game.questionDeck[nextRoundNumber - 1];

  if (nextRoundNumber > game.totalRounds || !nextQuestion) {
    return {
      ...game,
      phase: 'final-results',
      votingEndsAt: null,
    };
  }

  const now = Date.now();
  return {
    ...game,
    roundNumber: nextRoundNumber,
    phase: 'voting',
    currentQuestion: nextQuestion,
    votingStartedAt: now,
    votingEndsAt:
      game.timerEnabled !== false ? now + game.votingDurationSec * 1000 : null,
    votes: {},
    voteSubmittedAt: {},
    roundResult: null,
  };
}

export function appendCustomWyrQuestionToRoom(
  room: RoomState,
  playerId: string,
  rawOptionA: string,
  rawOptionB: string,
): {
  customWyrQuestions: WyrQuestion[];
  wyrGame: WyrGameState | null;
} {
  const optionA = rawOptionA.trim().slice(0, 110);
  const optionB = rawOptionB.trim().slice(0, 110);
  if (optionA.length < 3 || optionB.length < 3) {
    throw new Error('اكتب الخيار الأول والخيار الثاني بوضوح (٣ أحرف على الأقل لكل خيار).');
  }

  const author = room.players[playerId];
  const newQuestion: WyrQuestion = {
    id: `wyr_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    optionA,
    optionB,
    category: 'custom',
    authorName: author?.name ?? 'لاعب',
  };

  const nextCustomList = [...(room.customWyrQuestions ?? []), newQuestion].slice(-25);

  // If a Would You Rather game is currently in progress (not yet finished),
  // seamlessly splice the new custom question right into the upcoming slot in the deck!
  let nextWyrGame: WyrGameState | null = room.wyrGame ?? null;
  if (
    room.status === 'playing' &&
    room.selectedGameId === 'would-you-rather' &&
    nextWyrGame &&
    nextWyrGame.phase !== 'final-results'
  ) {
    const insertIndex = Math.min(nextWyrGame.roundNumber, nextWyrGame.questionDeck.length);
    const updatedDeck = [
      ...nextWyrGame.questionDeck.slice(0, insertIndex),
      newQuestion,
      ...nextWyrGame.questionDeck.slice(insertIndex),
    ];
    nextWyrGame = {
      ...nextWyrGame,
      questionDeck: updatedDeck,
      totalRounds: updatedDeck.length,
    };
  }

  return {
    customWyrQuestions: nextCustomList,
    wyrGame: nextWyrGame,
  };
}
