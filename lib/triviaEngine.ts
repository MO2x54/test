import { normalizeSharedQuizCategoryId } from '../data/quizCategories';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { getConnectedOrBotPlayerIds } from './playerPresence';
import { normalizeQuizDifficulty } from './quizDifficulty';
import {
  mergeQuizPromptHistory,
  normalizeQuizPromptText,
  readLocalUsedTriviaIdsForRoom,
  readLocalUsedTriviaPromptsForRoom,
  writeLocalUsedTriviaIdsForRoom,
  writeLocalUsedTriviaPromptsForRoom,
} from './quizDedupe';
import {
  sanitizeTriviaQuestion,
  stripParentheticalExtras,
} from './quizOptionSanitizer';
import {
  DEFAULT_TRIVIA_SETTINGS,
  GENERAL_INFO_QUESTIONS,
  pickGeneralInfoQuestionDeck,
} from '../data/triviaQuestions';
import type {
  BotDifficulty,
  Player,
  RoomState,
  TriviaDurationOption,
  TriviaGameState,
  TriviaPlayerAnswer,
  TriviaQuestion,
  TriviaRoundEntry,
  TriviaRoundsOption,
  TriviaSettings,
} from '../types/game';

export const TRIVIA_MIN_PLAYERS = 2;
export const TRIVIA_MAX_PLAYERS = 16;

export const TRIVIA_BASE_CORRECT_POINTS = 100;
export const TRIVIA_MAX_SPEED_BONUS = 50;
export const TRIVIA_STREAK_2_BONUS = 15;
export const TRIVIA_STREAK_3_PLUS_BONUS = 25;

export function getActiveTriviaPlayerIds(players: Record<string, Player>): string[] {
  return Object.values(players)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => p.id);
}

export function haveAllActiveTriviaPlayersAnswered(
  players: Record<string, Player>,
  answers: Record<string, TriviaPlayerAnswer>,
): boolean {
  const activeIds = getConnectedOrBotPlayerIds(players);
  if (activeIds.length === 0) return false;
  return activeIds.every((id) => {
    const ans = answers[id];
    return Boolean(ans && typeof ans.optionIndex === 'number' && ans.optionIndex >= 0 && ans.optionIndex <= 3);
  });
}

export function createTriviaGamePatch(room: RoomState): {
  triviaSettings: TriviaSettings;
  triviaGame: TriviaGameState;
  usedTriviaQuestionIds: string[];
  usedQuestionIds: string[];
  usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>>;
  scores: Record<string, number>;
} {
  const players = room.players ?? {};
  const playerIds = getActiveTriviaPlayerIds(players);
  if (playerIds.length < TRIVIA_MIN_PLAYERS) {
    throw new Error(`تحتاج لعبة معلومات عامة إلى ${TRIVIA_MIN_PLAYERS} لاعبين على الأقل.`);
  }

  const raw = room.triviaSettings ?? DEFAULT_TRIVIA_SETTINGS;
  const totalRounds: TriviaRoundsOption =
    typeof raw.totalRounds === 'number' && Number.isFinite(raw.totalRounds)
      ? Math.max(5, Math.min(50, Math.round(raw.totalRounds)))
      : DEFAULT_TRIVIA_SETTINGS.totalRounds;
  const questionDurationSec: TriviaDurationOption =
    typeof raw.questionDurationSec === 'number' &&
    Number.isFinite(raw.questionDurationSec)
      ? Math.max(10, Math.min(60, Math.round(raw.questionDurationSec)))
      : DEFAULT_TRIVIA_SETTINGS.questionDurationSec;
  const speedBonus = typeof raw.speedBonus === 'boolean' ? raw.speedBonus : true;
  const autoAdvanceSec = normalizeAutoAdvanceSec(raw.autoAdvanceSec);
  const category = normalizeSharedQuizCategoryId(raw.category);
  const difficulty = normalizeQuizDifficulty(raw.difficulty);
  const timerEnabled = room.timerEnabled !== false;
  const settings: TriviaSettings = {
    totalRounds,
    questionDurationSec,
    category,
    difficulty,
    speedBonus,
    autoAdvanceSec,
  };

  const combinedUsedIds = Array.from(
    new Set([
      ...(room.usedTriviaQuestionIds ?? []),
      ...(room.usedQuestionIds ?? []),
      ...readLocalUsedTriviaIdsForRoom(room.code),
    ]),
  );
  const priorPrompts = Array.from(
    new Set([
      ...(room.usedQuizPrompts?.trivia ?? []),
      ...readLocalUsedTriviaPromptsForRoom(room.code),
    ]),
  );
  const picked = pickGeneralInfoQuestionDeck(
    category,
    totalRounds,
    combinedUsedIds,
    priorPrompts,
    difficulty,
  );
  const deck = picked.deck;
  const nextUsedIds = picked.nextUsedIds;
  writeLocalUsedTriviaIdsForRoom(room.code, nextUsedIds);

  const safeDeck = (deck.length > 0 ? deck : [GENERAL_INFO_QUESTIONS[0]]).map(
    sanitizeTriviaQuestion,
  );
  const firstQuestion = safeDeck[0];
  const pruneSet = new Set(
    (picked.recycledPrompts ?? []).map(normalizeQuizPromptText).filter(Boolean),
  );
  const retainedPriorPrompts = priorPrompts.filter(
    (p) => !pruneSet.has(normalizeQuizPromptText(p)),
  );
  const nextTriviaPrompts = mergeQuizPromptHistory(
    retainedPriorPrompts,
    safeDeck.map((q) => q.question),
    1500,
  );
  writeLocalUsedTriviaPromptsForRoom(room.code, nextTriviaPrompts);
  const usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>> = {
    ...(room.usedQuizPrompts ?? {}),
    trivia: nextTriviaPrompts,
  };

  const now = Date.now();
  const matchScores: Record<string, number> = {};
  const correctCounts: Record<string, number> = {};
  const streaks: Record<string, number> = {};
  const bestStreaks: Record<string, number> = {};
  const scores: Record<string, number> = { ...(room.scores ?? {}) };

  for (const id of playerIds) {
    matchScores[id] = 0;
    correctCounts[id] = 0;
    streaks[id] = 0;
    bestStreaks[id] = 0;
    if (typeof scores[id] !== 'number') scores[id] = 0;
  }

  return {
    triviaSettings: settings,
    triviaGame: {
      roundNumber: 1,
      totalRounds: safeDeck.length,
      questionDurationSec,
      category,
      speedBonus,
      autoAdvanceSec,
      timerEnabled,
      phase: 'question',
      questionDeck: safeDeck,
      currentQuestion: firstQuestion,
      questionStartedAt: now,
      questionEndsAt: timerEnabled ? now + questionDurationSec * 1000 : null,
      answers: {},
      roundSummary: null,
      matchScores,
      correctCounts,
      streaks,
      bestStreaks,
      startedAt: now,
    },
    usedTriviaQuestionIds: nextUsedIds,
    usedQuestionIds: nextUsedIds,
    usedQuizPrompts,
    scores,
  };
}

export function resolveTriviaRound(
  room: RoomState,
  game: TriviaGameState,
): { triviaGame: TriviaGameState; scores: Record<string, number> } {
  if (game.phase !== 'question') {
    return { triviaGame: game, scores: room.scores ?? {} };
  }

  const players = room.players ?? {};
  const activeIds = getActiveTriviaPlayerIds(players);
  const question = game.currentQuestion;
  const startedAt = game.questionStartedAt ?? game.startedAt;
  const durationMs = Math.max(1000, game.questionDurationSec * 1000);

  const nextMatchScores: Record<string, number> = { ...(game.matchScores ?? {}) };
  const nextCorrectCounts: Record<string, number> = { ...(game.correctCounts ?? {}) };
  const nextStreaks: Record<string, number> = { ...(game.streaks ?? {}) };
  const nextBestStreaks: Record<string, number> = { ...(game.bestStreaks ?? {}) };
  const nextRoomScores: Record<string, number> = { ...(room.scores ?? {}) };

  const entries: TriviaRoundEntry[] = [];
  let fastestCorrectId: string | null = null;
  let fastestMs = Infinity;
  let correctCount = 0;

  for (const pid of activeIds) {
    const answer = game.answers?.[pid];
    const hasAnswered = Boolean(
      answer &&
        typeof answer.optionIndex === 'number' &&
        answer.optionIndex >= 0 &&
        answer.optionIndex <= 3,
    );
    const optionIndex = hasAnswered ? answer.optionIndex : null;
    const isCorrect = hasAnswered && optionIndex === question.correctIndex;
    const responseMs = hasAnswered
      ? Math.max(250, Math.min(durationMs, answer.answeredAt - startedAt))
      : null;

    let pointsEarned = 0;
    let streakAfter = 0;

    if (isCorrect) {
      correctCount++;
      streakAfter = (nextStreaks[pid] ?? 0) + 1;
      const speedBonusEnabled = game.speedBonus !== false;
      const speedRatio =
        speedBonusEnabled && responseMs !== null
          ? Math.max(0, 1 - responseMs / durationMs)
          : 0;
      const speedBonus = speedBonusEnabled
        ? Math.round(speedRatio * TRIVIA_MAX_SPEED_BONUS)
        : 0;
      const streakBonus =
        streakAfter >= 3
          ? TRIVIA_STREAK_3_PLUS_BONUS
          : streakAfter === 2
            ? TRIVIA_STREAK_2_BONUS
            : 0;
      pointsEarned = TRIVIA_BASE_CORRECT_POINTS + speedBonus + streakBonus;

      nextCorrectCounts[pid] = (nextCorrectCounts[pid] ?? 0) + 1;
      if (responseMs !== null && responseMs < fastestMs) {
        fastestMs = responseMs;
        fastestCorrectId = pid;
      }
    } else {
      streakAfter = 0;
    }

    nextStreaks[pid] = streakAfter;
    nextBestStreaks[pid] = Math.max(nextBestStreaks[pid] ?? 0, streakAfter);
    nextMatchScores[pid] = (nextMatchScores[pid] ?? 0) + pointsEarned;
    nextRoomScores[pid] = (nextRoomScores[pid] ?? 0) + pointsEarned;

    entries.push({
      playerId: pid,
      optionIndex,
      isCorrect,
      responseMs,
      pointsEarned,
      streakAfter,
    });
  }

  entries.sort((a, b) => {
    if (b.pointsEarned !== a.pointsEarned) return b.pointsEarned - a.pointsEarned;
    if (a.isCorrect !== b.isCorrect) return a.isCorrect ? -1 : 1;
    const ra = a.responseMs ?? Infinity;
    const rb = b.responseMs ?? Infinity;
    return ra - rb;
  });

  const correctOptionText = stripParentheticalExtras(
    question.options[question.correctIndex] ?? question.options[0] ?? '',
  );

  return {
    triviaGame: {
      ...game,
      phase: 'round-results',
      questionEndsAt: null,
      roundSummary: {
        roundNumber: game.roundNumber,
        correctIndex: question.correctIndex,
        correctOptionText,
        explanation: question.explanation,
        entries,
        fastestCorrectId,
        correctCount,
      },
      matchScores: nextMatchScores,
      correctCounts: nextCorrectCounts,
      streaks: nextStreaks,
      bestStreaks: nextBestStreaks,
    },
    scores: nextRoomScores,
  };
}

export function applyTriviaAnswer(
  room: RoomState,
  game: TriviaGameState,
  playerId: string,
  optionIndex: number,
): { triviaGame: TriviaGameState; scores?: Record<string, number> } {
  if (game.phase !== 'question') return { triviaGame: game };
  const players = room.players ?? {};
  if (!players[playerId]) return { triviaGame: game };
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) {
    return { triviaGame: game };
  }
  // Lock once answered
  if (game.answers?.[playerId]) {
    return { triviaGame: game };
  }

  const nextAnswers: Record<string, TriviaPlayerAnswer> = {
    ...(game.answers ?? {}),
    [playerId]: {
      optionIndex,
      answeredAt: Date.now(),
    },
  };

  const updatedGame: TriviaGameState = {
    ...game,
    answers: nextAnswers,
  };

  if (haveAllActiveTriviaPlayersAnswered(players, nextAnswers)) {
    return resolveTriviaRound(room, updatedGame);
  }

  return { triviaGame: updatedGame };
}

export function applyNextTriviaRound(
  game: TriviaGameState,
): TriviaGameState {
  if (game.phase !== 'round-results') return game;

  const nextRoundNum = game.roundNumber + 1;
  if (nextRoundNum > game.totalRounds || !game.questionDeck[nextRoundNum - 1]) {
    return {
      ...game,
      phase: 'final-results',
      questionEndsAt: null,
    };
  }

  const nextQuestion = game.questionDeck[nextRoundNum - 1];
  const now = Date.now();

  return {
    ...game,
    roundNumber: nextRoundNum,
    phase: 'question',
    currentQuestion: nextQuestion,
    questionStartedAt: now,
    questionEndsAt:
      game.timerEnabled !== false ? now + game.questionDurationSec * 1000 : null,
    answers: {},
    roundSummary: null,
  };
}

export function recoverTriviaAfterPlayerRemoval(
  roomAfterRemoval: RoomState,
  game: TriviaGameState,
): { triviaGame: TriviaGameState; scores?: Record<string, number> } | null {
  if (game.phase !== 'question') return null;
  const players = roomAfterRemoval.players ?? {};
  if (Object.keys(players).length === 0) return null;

  if (haveAllActiveTriviaPlayersAnswered(players, game.answers ?? {})) {
    return resolveTriviaRound(roomAfterRemoval, game);
  }
  return null;
}

export function chooseTriviaBotAnswer(
  question: TriviaQuestion,
  difficulty: BotDifficulty,
): number {
  const baseAccuracy =
    difficulty === 'hard' ? 0.88 : difficulty === 'medium' ? 0.68 : 0.42;
  const questionMod =
    question.difficulty === 'easy'
      ? 0.06
      : question.difficulty === 'hard'
        ? -0.09
        : 0;
  const finalAccuracy = Math.max(0.2, Math.min(0.95, baseAccuracy + questionMod));

  if (Math.random() < finalAccuracy) {
    return question.correctIndex;
  }

  const wrongIndices = [0, 1, 2, 3].filter((idx) => idx !== question.correctIndex);
  return wrongIndices[Math.floor(Math.random() * wrongIndices.length)] ?? 0;
}
