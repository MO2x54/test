import {
  DEFAULT_MEEN_ELAQRAB_SETTINGS,
  getClosestAnswerEntry,
  MEEN_ELAQRAB_QUESTIONS,
  pickMeenElaqrabDeck,
} from '../data/meenElaqrabQuestions';
import { normalizeSharedQuizCategoryId } from '../data/quizCategories';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { getConnectedOrBotPlayerIds } from './playerPresence';
import { normalizeQuizDifficulty } from './quizDifficulty';
import {
  mergeQuizPromptHistory,
  normalizeQuizPromptText,
  readLocalUsedClosestIdsForRoom,
  readLocalUsedClosestPromptsForRoom,
  writeLocalUsedClosestIdsForRoom,
  writeLocalUsedClosestPromptsForRoom,
} from './quizDedupe';
import type {
  BotDifficulty,
  MeenElaqrabEntry,
  MeenElaqrabGameState,
  MeenElaqrabQuestion,
  MeenElaqrabRoundSummary,
  MeenElaqrabSettings,
  Player,
  RoomState,
} from '../types/game';

export const MEEN_ELAQRAB_MIN_PLAYERS = 2;
export const MEEN_ELAQRAB_MAX_PLAYERS = 16;
export const MEEN_ELAQRAB_WIN_POINTS = 100;
export const MEEN_ELAQRAB_EXACT_BONUS = 50;
export const MEEN_ELAQRAB_MAX_SPEED_BONUS = 30;

const ARABIC_DIGIT_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function normalizeNumericText(raw: string): string {
  return raw
    .trim()
    .replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGIT_MAP[ch] ?? ch)
    .replace(/[٫،,]/g, '.')
    .replace(/[−–—]/g, '-')
    .replace(/\s+/g, '');
}

export function parseMeenElaqrabInput(raw: string): number | null {
  const normalized = normalizeNumericText(raw);
  if (!normalized || normalized === '-' || normalized === '.' || normalized === '-.') {
    return null;
  }
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }
  const num = Number(normalized);
  if (!Number.isFinite(num)) return null;
  return Math.round(num * 1000) / 1000;
}

export function formatMeenElaqrabNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 1000) / 1000;
  return rounded.toString();
}

export function haveAllActiveMeenElaqrabPlayersGuessed(
  players: Record<string, Player>,
  guesses: Record<string, number>,
): boolean {
  const activeIds = getConnectedOrBotPlayerIds(players);
  if (activeIds.length === 0) return false;
  return activeIds.every(
    (id) => typeof guesses[id] === 'number' && Number.isFinite(guesses[id]),
  );
}

export function createMeenElaqrabGamePatch(room: RoomState): {
  meenElaqrabSettings: MeenElaqrabSettings;
  meenElaqrabGame: MeenElaqrabGameState;
  usedMeenElaqrabQuestionIds: string[];
  usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>>;
  scores: Record<string, number>;
} {
  const raw = room.meenElaqrabSettings ?? DEFAULT_MEEN_ELAQRAB_SETTINGS;
  const totalRounds =
    typeof raw.totalRounds === 'number' && Number.isFinite(raw.totalRounds)
      ? Math.max(5, Math.min(50, Math.round(raw.totalRounds)))
      : DEFAULT_MEEN_ELAQRAB_SETTINGS.totalRounds;
  const guessDurationSec =
    typeof raw.guessDurationSec === 'number' && Number.isFinite(raw.guessDurationSec)
      ? Math.max(10, Math.min(60, Math.round(raw.guessDurationSec)))
      : DEFAULT_MEEN_ELAQRAB_SETTINGS.guessDurationSec;
  const speedBonus = typeof raw.speedBonus === 'boolean' ? raw.speedBonus : true;
  const autoAdvanceSec = normalizeAutoAdvanceSec(raw.autoAdvanceSec);
  const difficulty = normalizeQuizDifficulty(raw.difficulty);
  const settings: MeenElaqrabSettings = {
    totalRounds,
    guessDurationSec,
    category: normalizeSharedQuizCategoryId(
      raw.category ?? DEFAULT_MEEN_ELAQRAB_SETTINGS.category,
    ),
    difficulty,
    speedBonus,
    autoAdvanceSec,
  };

  const combinedUsedIds = Array.from(
    new Set([
      ...(room.usedMeenElaqrabQuestionIds ?? []),
      ...readLocalUsedClosestIdsForRoom(room.code),
    ]),
  );
  const priorPrompts = Array.from(
    new Set([
      ...(room.usedQuizPrompts?.['meen-elaqrab'] ?? []),
      ...readLocalUsedClosestPromptsForRoom(room.code),
    ]),
  );

  const picked = pickMeenElaqrabDeck(
    settings.category,
    settings.totalRounds,
    combinedUsedIds,
    priorPrompts,
    difficulty,
  );
  const questionDeck =
    picked.selected.length > 0 ? picked.selected : [MEEN_ELAQRAB_QUESTIONS[0]];
  const nextUsedIds = picked.nextUsedIds;
  writeLocalUsedClosestIdsForRoom(room.code, nextUsedIds);

  const pruneSet = new Set(
    (picked.recycledPrompts ?? []).map(normalizeQuizPromptText).filter(Boolean),
  );
  const retainedPriorPrompts = priorPrompts.filter(
    (p) => !pruneSet.has(normalizeQuizPromptText(p)),
  );
  const nextClosestPrompts = mergeQuizPromptHistory(
    retainedPriorPrompts,
    questionDeck.map((q) => q.prompt),
    1500,
  );
  writeLocalUsedClosestPromptsForRoom(room.code, nextClosestPrompts);

  const usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>> = {
    ...(room.usedQuizPrompts ?? {}),
    'meen-elaqrab': nextClosestPrompts,
  };

  const currentQuestion = questionDeck[0] ?? MEEN_ELAQRAB_QUESTIONS[0];

  const scores: Record<string, number> = { ...(room.scores ?? {}) };
  const matchScores: Record<string, number> = {};
  for (const pid of Object.keys(room.players ?? {})) {
    scores[pid] = scores[pid] ?? 0;
    matchScores[pid] = 0;
  }

  const now = Date.now();
  const timerEnabled = room.timerEnabled !== false;
  return {
    meenElaqrabSettings: settings,
    meenElaqrabGame: {
      roundNumber: 1,
      totalRounds: questionDeck.length,
      guessDurationSec: settings.guessDurationSec,
      timerEnabled,
      category: settings.category,
      speedBonus,
      autoAdvanceSec,
      phase: 'guessing',
      questionDeck,
      currentQuestion,
      roundStartedAt: now,
      phaseEndsAt: timerEnabled ? now + settings.guessDurationSec * 1000 : null,
      guesses: {},
      guessSubmittedAt: {},
      roundSummary: null,
      matchScores,
      startedAt: now,
    },
    usedMeenElaqrabQuestionIds: nextUsedIds,
    usedQuizPrompts,
    scores,
  };
}

export function resolveMeenElaqrabRound(
  room: RoomState,
  game: MeenElaqrabGameState,
): {
  meenElaqrabGame: MeenElaqrabGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'guessing') {
    return { meenElaqrabGame: game, scores: room.scores ?? {} };
  }

  const players = room.players ?? {};
  const answerEntry = getClosestAnswerEntry(game.currentQuestion.id);
  const correctAnswer = answerEntry ? answerEntry.answer : 0;

  const rawEntries: { playerId: string; guess: number; diff: number }[] = [];
  for (const pid of Object.keys(players)) {
    const g = game.guesses[pid];
    if (typeof g === 'number' && Number.isFinite(g)) {
      const diff = Math.round(Math.abs(g - correctAnswer) * 1000) / 1000;
      rawEntries.push({ playerId: pid, guess: g, diff });
    }
  }

  rawEntries.sort((a, b) => a.diff - b.diff);

  const bestDiff = rawEntries.length > 0 ? rawEntries[0].diff : null;
  const winnerIds: string[] = [];
  const exactHitIds: string[] = [];

  const nextMatchScores = { ...game.matchScores };
  const nextRoomScores = { ...(room.scores ?? {}) };

  const durationMs = Math.max(1000, game.guessDurationSec * 1000);
  const startedAt = game.roundStartedAt ?? game.startedAt;
  const speedBonusEnabled = game.speedBonus !== false;

  let currentRank = 1;
  const entries: MeenElaqrabEntry[] = rawEntries.map((item, idx) => {
    if (idx > 0 && item.diff > rawEntries[idx - 1].diff + 0.0001) {
      currentRank = idx + 1;
    }

    const isClosest = bestDiff !== null && Math.abs(item.diff - bestDiff) <= 0.0005;
    const isExact = item.diff <= 0.0005;
    let pointsEarned = 0;

    if (isClosest) {
      winnerIds.push(item.playerId);
      pointsEarned += MEEN_ELAQRAB_WIN_POINTS;
      if (speedBonusEnabled) {
        const submittedAt = game.guessSubmittedAt?.[item.playerId];
        if (typeof submittedAt === 'number') {
          const elapsed = Math.max(250, Math.min(durationMs, submittedAt - startedAt));
          const bonus = Math.round(
            Math.max(0, 1 - elapsed / durationMs) * MEEN_ELAQRAB_MAX_SPEED_BONUS,
          );
          pointsEarned += bonus;
        }
      }
    }
    if (isExact) {
      exactHitIds.push(item.playerId);
      pointsEarned += MEEN_ELAQRAB_EXACT_BONUS;
    }

    if (pointsEarned > 0) {
      nextMatchScores[item.playerId] =
        (nextMatchScores[item.playerId] ?? 0) + pointsEarned;
      nextRoomScores[item.playerId] =
        (nextRoomScores[item.playerId] ?? 0) + pointsEarned;
    }

    return {
      playerId: item.playerId,
      guess: item.guess,
      diff: item.diff,
      rank: currentRank,
      isExact,
      pointsEarned,
    };
  });

  const summary: MeenElaqrabRoundSummary = {
    roundNumber: game.roundNumber,
    correctAnswer,
    unit: game.currentQuestion.unit,
    ...(answerEntry?.funFact ? { fact: answerEntry.funFact } : {}),
    entries,
    winnerIds,
    exactHitIds,
    bestDiff,
  };

  return {
    meenElaqrabGame: {
      ...game,
      phase: 'round-results',
      phaseEndsAt: null,
      roundSummary: summary,
      matchScores: nextMatchScores,
    },
    scores: nextRoomScores,
  };
}

export function applyMeenElaqrabGuess(
  room: RoomState,
  game: MeenElaqrabGameState,
  playerId: string,
  guess: number,
): {
  meenElaqrabGame: MeenElaqrabGameState;
  scores: Record<string, number>;
} {
  const players = room.players ?? {};
  if (
    game.phase !== 'guessing' ||
    !players[playerId] ||
    typeof guess !== 'number' ||
    !Number.isFinite(guess)
  ) {
    return { meenElaqrabGame: game, scores: room.scores ?? {} };
  }

  const sanitizedGuess = Math.round(guess * 1000) / 1000;
  const updatedGuesses = {
    ...game.guesses,
    [playerId]: sanitizedGuess,
  };
  const updatedSubmittedAt = {
    ...(game.guessSubmittedAt ?? {}),
    [playerId]: Date.now(),
  };

  const updatedGame: MeenElaqrabGameState = {
    ...game,
    guesses: updatedGuesses,
    guessSubmittedAt: updatedSubmittedAt,
  };

  if (haveAllActiveMeenElaqrabPlayersGuessed(players, updatedGuesses)) {
    return resolveMeenElaqrabRound(room, updatedGame);
  }

  return { meenElaqrabGame: updatedGame, scores: room.scores ?? {} };
}

export function advanceMeenElaqrabRound(
  game: MeenElaqrabGameState,
): MeenElaqrabGameState {
  if (game.phase !== 'round-results') return game;

  if (game.roundNumber >= game.totalRounds) {
    return {
      ...game,
      phase: 'final-results',
      phaseEndsAt: null,
    };
  }

  const nextRound = game.roundNumber + 1;
  const nextQuestion =
    game.questionDeck[nextRound - 1] ?? game.currentQuestion;
  const now = Date.now();

  return {
    ...game,
    roundNumber: nextRound,
    phase: 'guessing',
    currentQuestion: nextQuestion,
    roundStartedAt: now,
    phaseEndsAt: game.timerEnabled !== false ? now + game.guessDurationSec * 1000 : null,
    guesses: {},
    guessSubmittedAt: {},
    roundSummary: null,
  };
}

// ============================================================================
// Bot Estimation Helper
// ============================================================================

export function chooseMeenElaqrabBotGuess(
  question: MeenElaqrabQuestion,
  difficulty: BotDifficulty,
): number {
  const answerEntry = getClosestAnswerEntry(question.id);
  const ans = answerEntry ? answerEntry.answer : 0;
  const absAns = Math.max(Math.abs(ans), 1);

  // Calibrate relative error band by difficulty
  let maxPct: number;
  let minPct: number;
  if (difficulty === 'hard') {
    minPct = 0.005;
    maxPct = 0.08;
  } else if (difficulty === 'medium') {
    minPct = 0.04;
    maxPct = 0.22;
  } else {
    minPct = 0.14;
    maxPct = 0.58;
  }

  // Keep year questions reasonably close to plausible eras
  if (question.unit === 'سنة' || question.unit === 'سنة ميلادية') {
    const spread = difficulty === 'hard' ? 6 : difficulty === 'medium' ? 18 : 45;
    const offset = Math.round((Math.random() * 2 - 1) * spread);
    return Math.min(2026, ans + offset);
  }

  const pct = minPct + Math.random() * (maxPct - minPct);
  const sign = Math.random() < 0.5 ? -1 : 1;
  const rawOffset = absAns * pct * sign;
  let candidate = ans + rawOffset;

  if (!question.allowNegative && ans >= 0 && candidate < 0) {
    candidate = Math.max(0, ans * (0.4 + Math.random() * 0.4));
  }

  if (question.allowDecimal) {
    return Math.round(candidate * 10) / 10;
  }
  return Math.round(candidate);
}
