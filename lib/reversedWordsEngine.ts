import {
  DEFAULT_REVERSED_WORDS_SETTINGS,
  getReversedWordsCategoryLabel,
  getReversedWordsLetterSpeedConfig,
  normalizeReversedWordsCategoryId,
  normalizeReversedWordsLetterSpeed,
  pickReversedWordsDeck,
  REVERSED_WORDS_ENTRIES,
  REVERSED_WORDS_ENTRY_BY_ID,
  toPublicReversedWordQuestion,
} from '../data/reversedWordsData';
import {
  mergeQuizPromptHistory,
  mergeUsedQuizPromptsMap,
  readLocalUsedReversedWordsIdsForRoom,
  readLocalUsedReversedWordsPromptsForRoom,
  writeLocalUsedReversedWordsIdsForRoom,
  writeLocalUsedReversedWordsPromptsForRoom,
} from './quizDedupe';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { normalizeQuizDifficulty } from './quizDifficulty';
import type {
  BotDifficulty,
  GameId,
  ReversedWordsAttempt,
  ReversedWordsDataEntry,
  ReversedWordsGameState,
  ReversedWordsPublicQuestion,
  ReversedWordsRoundSummary,
  ReversedWordsSettings,
  RoomState,
} from '../types/game';

export const REVERSED_WORDS_MIN_PLAYERS = 2;
export const REVERSED_WORDS_DEFAULT_ROUND_SEC = 25;
export const REVERSED_WORDS_TYPING_PHASE_MS = 5000;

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

/**
 * Smart Arabic normalizer:
 * - strips diacritics, tatweel, punctuation, and redundant spaces
 * - normalizes أ/إ/آ/ٱ -> ا
 * - normalizes ة -> ه
 * - normalizes ى/ئ -> ي and ؤ -> و
 */
export function normalizeReversedWordAnswer(raw: string): string {
  return raw
    .trim()
    .replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGIT_MAP[ch] ?? ch)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function clampReversedWordsRounds(rounds: number | undefined): number {
  if (typeof rounds !== 'number' || Number.isNaN(rounds)) {
    return DEFAULT_REVERSED_WORDS_SETTINGS.totalRounds;
  }
  return Math.max(3, Math.min(30, Math.round(rounds)));
}

export function clampReversedWordsDuration(sec: number | undefined): number {
  if (typeof sec !== 'number' || Number.isNaN(sec)) {
    return DEFAULT_REVERSED_WORDS_SETTINGS.questionDurationSec;
  }
  return Math.max(10, Math.min(60, Math.round(sec)));
}

export function normalizeReversedWordsSettings(
  raw?: Partial<ReversedWordsSettings> | null,
): ReversedWordsSettings {
  return {
    totalRounds: clampReversedWordsRounds(raw?.totalRounds),
    questionDurationSec: clampReversedWordsDuration(raw?.questionDurationSec),
    category: normalizeReversedWordsCategoryId(raw?.category),
    difficulty: normalizeQuizDifficulty(raw?.difficulty),
    letterSpeed: normalizeReversedWordsLetterSpeed(raw?.letterSpeed),
    autoAdvanceSec: normalizeAutoAdvanceSec(raw?.autoAdvanceSec),
  };
}

export function computeReversedWordRevealTiming(
  reversedChars: string[],
  startedAt: number,
  questionDurationSec: number,
  timerEnabled: boolean,
  letterSpeed?: ReversedWordsSettings['letterSpeed'],
  typingPhaseMs = REVERSED_WORDS_TYPING_PHASE_MS,
): {
  letterVisibleMs: number;
  letterIntervalMs: number;
  revealDurationMs: number;
  inputUnlockAt: number;
  typingPhaseMs: number;
  submitUnlockAt: number;
  roundEndsAt: number | null;
} {
  const len = Math.max(1, reversedChars.length);
  const speedConfig = getReversedWordsLetterSpeedConfig(letterSpeed);
  const letterVisibleMs = speedConfig.visibleMs;
  const letterIntervalMs = speedConfig.visibleMs + speedConfig.gapMs;
  // Each letter is visible for `letterVisibleMs`, then hidden for `gapMs`.
  // Multiplying by `len` guarantees the final letter both finishes displaying
  // AND completely disappears before `inputUnlockAt` opens typing.
  const revealDurationMs = len * letterIntervalMs;
  const safeTypingPhaseMs = Math.max(0, Math.round(typingPhaseMs));
  const inputUnlockAt = startedAt + revealDurationMs;
  const submitUnlockAt = inputUnlockAt + safeTypingPhaseMs;
  const roundEndsAt = timerEnabled
    ? submitUnlockAt + questionDurationSec * 1000
    : null;
  return {
    letterVisibleMs,
    letterIntervalMs,
    revealDurationMs,
    inputUnlockAt,
    typingPhaseMs: safeTypingPhaseMs,
    submitUnlockAt,
    roundEndsAt,
  };
}

export function getReversedWordsSubmitUnlockAt(
  game: Pick<
    ReversedWordsGameState,
    'inputUnlockAt' | 'submitUnlockAt' | 'typingPhaseMs'
  >,
): number {
  if (
    typeof game.submitUnlockAt === 'number' &&
    Number.isFinite(game.submitUnlockAt)
  ) {
    return game.submitUnlockAt;
  }
  const typingMs =
    typeof game.typingPhaseMs === 'number' &&
    Number.isFinite(game.typingPhaseMs)
      ? Math.max(0, game.typingPhaseMs)
      : REVERSED_WORDS_TYPING_PHASE_MS;
  return game.inputUnlockAt + typingMs;
}

function resolveSecretEntryForQuestion(
  question: ReversedWordsPublicQuestion,
): ReversedWordsDataEntry | null {
  return REVERSED_WORDS_ENTRY_BY_ID[question.id] ?? null;
}

export function isReversedWordsGuessCorrect(
  guess: string,
  question: ReversedWordsPublicQuestion,
): boolean {
  const normGuess = normalizeReversedWordAnswer(guess);
  if (!normGuess) return false;

  const entry = resolveSecretEntryForQuestion(question);
  if (!entry) return false;

  const candidates = [entry.word, ...(entry.acceptedAnswers ?? [])];
  return candidates.some(
    (ans) => normalizeReversedWordAnswer(ans) === normGuess,
  );
}

export function createReversedWordsGamePatch(
  room: RoomState,
  nowMs = Date.now(),
): {
  reversedWordsSettings: ReversedWordsSettings;
  reversedWordsGame: ReversedWordsGameState;
  usedReversedWordIds: string[];
  usedQuizPrompts: Partial<Record<GameId, string[]>>;
  scores: Record<string, number>;
} {
  const settings = normalizeReversedWordsSettings(room.reversedWordsSettings);
  const timerEnabled = room.timerEnabled !== false;
  const playerIds = Object.keys(room.players ?? {});

  const localUsedIds = readLocalUsedReversedWordsIdsForRoom(room.code);
  const roomUsedIds = Array.isArray(room.usedReversedWordIds)
    ? room.usedReversedWordIds
    : [];
  const mergedUsedIds = Array.from(new Set([...roomUsedIds, ...localUsedIds]));

  const localUsedPrompts = readLocalUsedReversedWordsPromptsForRoom(room.code);
  const roomUsedPrompts = Array.isArray(room.usedQuizPrompts?.['reversed-words'])
    ? room.usedQuizPrompts['reversed-words']
    : [];
  const mergedUsedPrompts = mergeQuizPromptHistory(
    localUsedPrompts,
    roomUsedPrompts,
  );

  const deckResult = pickReversedWordsDeck(
    settings.category,
    settings.totalRounds,
    mergedUsedIds,
    mergedUsedPrompts,
    settings.difficulty ?? 'random',
  );

  const deck =
    deckResult.questions.length > 0
      ? deckResult.questions
      : [toPublicReversedWordQuestion(REVERSED_WORDS_ENTRIES[0])];

  const firstQuestion = deck[0];
  const letterSpeed = normalizeReversedWordsLetterSpeed(settings.letterSpeed);
  const timing = computeReversedWordRevealTiming(
    firstQuestion.reversedChars,
    nowMs,
    settings.questionDurationSec,
    timerEnabled,
    letterSpeed,
  );

  const matchScores: Record<string, number> = {};
  const winsCount: Record<string, number> = {};
  const fastestSolveMs: Record<string, number> = {};
  const scores: Record<string, number> = { ...(room.scores ?? {}) };

  for (const pid of playerIds) {
    matchScores[pid] = 0;
    winsCount[pid] = 0;
    if (typeof scores[pid] !== 'number') scores[pid] = 0;
  }

  const pickedIds = deck.map((q) => q.id);
  const pickedPrompts = deck
    .map((q) => REVERSED_WORDS_ENTRY_BY_ID[q.id]?.word)
    .filter((w): w is string => Boolean(w));

  const baseUsedIds = deckResult.exhaustedGlobalPool
    ? []
    : mergedUsedIds;
  const nextUsedIds = Array.from(new Set([...baseUsedIds, ...pickedIds])).slice(
    -1500,
  );

  const prunePrompts = deckResult.exhaustedGlobalPool
    ? deckResult.questions
        .map((q) => REVERSED_WORDS_ENTRY_BY_ID[q.id]?.word)
        .filter((w): w is string => Boolean(w))
    : undefined;

  writeLocalUsedReversedWordsIdsForRoom(room.code, nextUsedIds);
  writeLocalUsedReversedWordsPromptsForRoom(
    room.code,
    mergeQuizPromptHistory(
      deckResult.exhaustedGlobalPool ? [] : mergedUsedPrompts,
      pickedPrompts,
    ),
  );

  const nextUsedQuizPrompts = mergeUsedQuizPromptsMap(
    room.usedQuizPrompts,
    'reversed-words',
    pickedPrompts,
    undefined,
    prunePrompts,
  );

  const game: ReversedWordsGameState = {
    roundNumber: 1,
    totalRounds: deck.length,
    questionDurationSec: settings.questionDurationSec,
    category: settings.category,
    difficulty: settings.difficulty ?? 'random',
    letterSpeed,
    autoAdvanceSec: settings.autoAdvanceSec ?? 0,
    phase: 'playing',
    questionDeck: deck,
    currentQuestion: firstQuestion,
    roundStartedAt: nowMs,
    letterVisibleMs: timing.letterVisibleMs,
    letterIntervalMs: timing.letterIntervalMs,
    revealDurationMs: timing.revealDurationMs,
    inputUnlockAt: timing.inputUnlockAt,
    typingPhaseMs: timing.typingPhaseMs,
    submitUnlockAt: timing.submitUnlockAt,
    timerEnabled,
    roundEndsAt: timing.roundEndsAt,
    lastWrongAttemptByPlayer: {},
    roundAttemptsCount: 0,
    roundSummary: null,
    matchScores,
    winsCount,
    fastestSolveMs,
    startedAt: nowMs,
  };

  return {
    reversedWordsSettings: settings,
    reversedWordsGame: game,
    usedReversedWordIds: nextUsedIds,
    usedQuizPrompts: nextUsedQuizPrompts,
    scores,
  };
}

function buildRoundSummary(
  room: RoomState,
  game: ReversedWordsGameState,
  winnerId: string | null,
  winningGuess: string | null,
  responseMs: number | null,
  timedOut: boolean,
  attemptCount: number,
): ReversedWordsRoundSummary {
  const question = game.currentQuestion;
  const entry = resolveSecretEntryForQuestion(question);
  const originalWord = entry?.word ?? question.reversedChars.slice().reverse().join('');
  const acceptedAnswers = entry?.acceptedAnswers ?? [originalWord];
  const winnerPlayer = winnerId ? room.players?.[winnerId] : null;

  return {
    roundNumber: game.roundNumber,
    questionId: question.id,
    category: question.category || getReversedWordsCategoryLabel(question.categoryId),
    difficulty: question.difficulty,
    reversedText: question.reversedChars.join(''),
    originalWord,
    acceptedAnswers,
    winnerId,
    winnerName: winnerPlayer?.name ?? null,
    winningGuess,
    responseMs,
    timedOut,
    pointsAwarded: winnerId ? 1 : 0,
    attemptCount,
  };
}

/**
 * Evaluates a player's submitted guess.
 * CRITICAL RULE: While letters are still revealing (now < inputUnlockAt),
 * input is strictly locked for ALL players (including the Host).
 */
export function applyReversedWordsGuess(
  room: RoomState,
  game: ReversedWordsGameState,
  playerId: string,
  rawText: string,
  nowMs = Date.now(),
): {
  status: 'won' | 'wrong' | 'locked' | 'ignored';
  reversedWordsGame: ReversedWordsGameState;
  scores?: Record<string, number>;
} {
  if (game.phase !== 'playing') {
    return { status: 'ignored', reversedWordsGame: game };
  }
  if (!room.players?.[playerId]) {
    return { status: 'ignored', reversedWordsGame: game };
  }

  // Strict fairness guard: block any submission during letter reveal OR the 5s typing-only phase.
  const submitUnlockAt = getReversedWordsSubmitUnlockAt(game);
  if (nowMs < submitUnlockAt) {
    return { status: 'locked', reversedWordsGame: game };
  }

  // Server/engine-side anti-spam cooldown between consecutive attempts
  const prevAttempt = game.lastWrongAttemptByPlayer?.[playerId];
  if (prevAttempt && nowMs - prevAttempt.at < 600) {
    return { status: 'ignored', reversedWordsGame: game };
  }

  const trimmed = rawText.trim().slice(0, 80);
  if (!trimmed) {
    return { status: 'ignored', reversedWordsGame: game };
  }

  const nextAttemptsCount = (game.roundAttemptsCount ?? 0) + 1;

  if (!isReversedWordsGuessCorrect(trimmed, game.currentQuestion)) {
    const wrongAttempt: ReversedWordsAttempt = {
      playerId,
      text: trimmed,
      at: nowMs,
      isCorrect: false,
    };
    return {
      status: 'wrong',
      reversedWordsGame: {
        ...game,
        roundAttemptsCount: nextAttemptsCount,
        lastWrongAttemptByPlayer: {
          ...(game.lastWrongAttemptByPlayer ?? {}),
          [playerId]: wrongAttempt,
        },
      },
    };
  }

  // First correct submission wins +1 point and closes the round immediately!
  const responseMs = Math.max(0, Math.round(nowMs - submitUnlockAt));
  const matchScores: Record<string, number> = { ...(game.matchScores ?? {}) };
  const winsCount: Record<string, number> = { ...(game.winsCount ?? {}) };
  const fastestSolveMs: Record<string, number> = { ...(game.fastestSolveMs ?? {}) };
  const scores: Record<string, number> = { ...(room.scores ?? {}) };

  matchScores[playerId] = (matchScores[playerId] ?? 0) + 1;
  winsCount[playerId] = (winsCount[playerId] ?? 0) + 1;
  scores[playerId] = (scores[playerId] ?? 0) + 1;

  const prevFastest = fastestSolveMs[playerId];
  if (typeof prevFastest !== 'number' || responseMs < prevFastest) {
    fastestSolveMs[playerId] = responseMs;
  }

  const summary = buildRoundSummary(
    room,
    game,
    playerId,
    trimmed,
    responseMs,
    false,
    nextAttemptsCount,
  );

  return {
    status: 'won',
    reversedWordsGame: {
      ...game,
      phase: 'round-results',
      roundAttemptsCount: nextAttemptsCount,
      roundSummary: summary,
      matchScores,
      winsCount,
      fastestSolveMs,
    },
    scores,
  };
}

export function resolveReversedWordsRound(
  room: RoomState,
  game: ReversedWordsGameState,
  timedOut = true,
): {
  reversedWordsGame: ReversedWordsGameState;
} {
  if (game.phase !== 'playing') {
    return { reversedWordsGame: game };
  }

  const summary = buildRoundSummary(
    room,
    game,
    null,
    null,
    null,
    timedOut,
    game.roundAttemptsCount ?? 0,
  );

  return {
    reversedWordsGame: {
      ...game,
      phase: 'round-results',
      roundSummary: summary,
    },
  };
}

export function applyNextReversedWordsRound(
  game: ReversedWordsGameState,
  nowMs = Date.now(),
): ReversedWordsGameState {
  if (game.phase !== 'round-results') return game;

  const nextRoundNumber = game.roundNumber + 1;
  if (nextRoundNumber > game.totalRounds || nextRoundNumber > game.questionDeck.length) {
    return {
      ...game,
      phase: 'final-results',
    };
  }

  const nextQuestion = game.questionDeck[nextRoundNumber - 1];
  const timerEnabled = game.timerEnabled !== false;
  const letterSpeed = normalizeReversedWordsLetterSpeed(game.letterSpeed);
  const timing = computeReversedWordRevealTiming(
    nextQuestion.reversedChars,
    nowMs,
    game.questionDurationSec,
    timerEnabled,
    letterSpeed,
  );

  return {
    ...game,
    roundNumber: nextRoundNumber,
    phase: 'playing',
    currentQuestion: nextQuestion,
    roundStartedAt: nowMs,
    letterSpeed,
    letterVisibleMs: timing.letterVisibleMs,
    letterIntervalMs: timing.letterIntervalMs,
    revealDurationMs: timing.revealDurationMs,
    inputUnlockAt: timing.inputUnlockAt,
    typingPhaseMs: timing.typingPhaseMs,
    submitUnlockAt: timing.submitUnlockAt,
    roundEndsAt: timing.roundEndsAt,
    lastWrongAttemptByPlayer: {},
    roundAttemptsCount: 0,
    roundSummary: null,
  };
}

export function recoverReversedWordsAfterPlayerRemoval(
  room: RoomState,
  game: ReversedWordsGameState,
): {
  reversedWordsGame: ReversedWordsGameState;
  scores?: Record<string, number>;
} | null {
  const activeIds = new Set(Object.keys(room.players ?? {}));
  if (activeIds.size < REVERSED_WORDS_MIN_PLAYERS && game.phase !== 'final-results') {
    return {
      reversedWordsGame: {
        ...game,
        phase: 'final-results',
      },
    };
  }
  return null;
}

const BOT_WRONG_GUESSES = [
  'الوقت',
  'ممكن',
  'القمر',
  'المكان',
  'الكلمة',
  'الكتاب',
];

export function chooseReversedWordsBotGuess(
  question: ReversedWordsPublicQuestion,
  difficulty: BotDifficulty,
): string | null {
  const entry = resolveSecretEntryForQuestion(question);
  if (!entry) return null;

  const accuracy =
    difficulty === 'hard' ? 0.88 : difficulty === 'medium' ? 0.65 : 0.4;
  if (Math.random() < accuracy) {
    return entry.word;
  }

  // Bot submits a plausible wrong guess or sits back occasionally
  if (Math.random() < 0.65) {
    const reversedFake = [...question.reversedChars]
      .filter((c) => c !== ' ')
      .sort(() => Math.random() - 0.5)
      .join('');
    if (
      reversedFake &&
      normalizeReversedWordAnswer(reversedFake) !==
        normalizeReversedWordAnswer(entry.word)
    ) {
      return reversedFake;
    }
    return BOT_WRONG_GUESSES[
      Math.floor(Math.random() * BOT_WRONG_GUESSES.length)
    ];
  }
  return null;
}

function sanitizePublicQuestion(raw: unknown): ReversedWordsPublicQuestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id : '';
  const entry = id ? REVERSED_WORDS_ENTRY_BY_ID[id] : undefined;
  if (entry) {
    return toPublicReversedWordQuestion(entry);
  }
  const chars = Array.isArray(obj.reversedChars)
    ? obj.reversedChars.filter((c): c is string => typeof c === 'string')
    : [];
  if (!id || chars.length === 0) return null;
  const categoryId = normalizeReversedWordsCategoryId(obj.categoryId);
  return {
    id,
    categoryId: categoryId === 'mixed' ? 'general' : categoryId,
    category:
      typeof obj.category === 'string'
        ? obj.category
        : getReversedWordsCategoryLabel(categoryId),
    difficulty:
      obj.difficulty === 'easy' ||
      obj.difficulty === 'medium' ||
      obj.difficulty === 'hard'
        ? obj.difficulty
        : 'medium',
    reversedChars: chars,
    charCount: chars.filter((c) => c !== ' ').length,
    wordCount: typeof obj.wordCount === 'number' ? obj.wordCount : 1,
  };
}

export function normalizeReversedWordsGame(
  raw: unknown,
): ReversedWordsGameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Partial<ReversedWordsGameState>;
  const deck = Array.isArray(g.questionDeck)
    ? g.questionDeck
        .map((q) => sanitizePublicQuestion(q))
        .filter((q): q is ReversedWordsPublicQuestion => Boolean(q))
    : [];
  const currentQuestion = sanitizePublicQuestion(g.currentQuestion) ?? deck[0];
  if (!currentQuestion) return null;

  const phase: ReversedWordsGameState['phase'] =
    g.phase === 'round-results' || g.phase === 'final-results'
      ? g.phase
      : 'playing';

  const letterSpeed = normalizeReversedWordsLetterSpeed(g.letterSpeed);
  const defaultSpeedConfig = getReversedWordsLetterSpeedConfig(letterSpeed);
  const defaultIntervalMs =
    defaultSpeedConfig.visibleMs + defaultSpeedConfig.gapMs;

  return {
    roundNumber: typeof g.roundNumber === 'number' ? g.roundNumber : 1,
    totalRounds:
      typeof g.totalRounds === 'number' ? g.totalRounds : Math.max(1, deck.length),
    questionDurationSec: clampReversedWordsDuration(g.questionDurationSec),
    category: normalizeReversedWordsCategoryId(g.category),
    difficulty: normalizeQuizDifficulty(g.difficulty),
    letterSpeed,
    autoAdvanceSec: normalizeAutoAdvanceSec(g.autoAdvanceSec),
    phase,
    questionDeck: deck.length > 0 ? deck : [currentQuestion],
    currentQuestion,
    roundStartedAt:
      typeof g.roundStartedAt === 'number' ? g.roundStartedAt : Date.now(),
    letterVisibleMs:
      typeof g.letterVisibleMs === 'number'
        ? g.letterVisibleMs
        : defaultSpeedConfig.visibleMs,
    letterIntervalMs:
      typeof g.letterIntervalMs === 'number'
        ? g.letterIntervalMs
        : defaultIntervalMs,
    revealDurationMs:
      typeof g.revealDurationMs === 'number'
        ? g.revealDurationMs
        : currentQuestion.reversedChars.length * defaultIntervalMs,
    inputUnlockAt:
      typeof g.inputUnlockAt === 'number' ? g.inputUnlockAt : Date.now(),
    typingPhaseMs:
      typeof g.typingPhaseMs === 'number' && Number.isFinite(g.typingPhaseMs)
        ? Math.max(0, g.typingPhaseMs)
        : REVERSED_WORDS_TYPING_PHASE_MS,
    submitUnlockAt:
      typeof g.submitUnlockAt === 'number' && Number.isFinite(g.submitUnlockAt)
        ? g.submitUnlockAt
        : (typeof g.inputUnlockAt === 'number' ? g.inputUnlockAt : Date.now()) +
          (typeof g.typingPhaseMs === 'number' && Number.isFinite(g.typingPhaseMs)
            ? Math.max(0, g.typingPhaseMs)
            : REVERSED_WORDS_TYPING_PHASE_MS),
    timerEnabled: typeof g.timerEnabled === 'boolean' ? g.timerEnabled : true,
    roundEndsAt: typeof g.roundEndsAt === 'number' ? g.roundEndsAt : null,
    lastWrongAttemptByPlayer:
      g.lastWrongAttemptByPlayer && typeof g.lastWrongAttemptByPlayer === 'object'
        ? g.lastWrongAttemptByPlayer
        : {},
    roundAttemptsCount:
      typeof g.roundAttemptsCount === 'number' ? g.roundAttemptsCount : 0,
    roundSummary: g.roundSummary ?? null,
    matchScores:
      g.matchScores && typeof g.matchScores === 'object' ? g.matchScores : {},
    winsCount:
      g.winsCount && typeof g.winsCount === 'object' ? g.winsCount : {},
    fastestSolveMs:
      g.fastestSolveMs && typeof g.fastestSolveMs === 'object'
        ? g.fastestSolveMs
        : {},
    startedAt: typeof g.startedAt === 'number' ? g.startedAt : Date.now(),
  };
}
