import {
  DEFAULT_FLAGS_SETTINGS,
  FLAGS_BANK,
  normalizeFlagsAnswerMode,
  normalizeFlagsCategoryId,
  pickFlagsQuestionDeck,
} from '../data/flagsData';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { filterFreshQuizItems, mergeUsedQuizPromptsMap } from './quizDedupe';
import type {
  BotDifficulty,
  FlagsGameState,
  FlagsPlayerAnswer,
  FlagsQuestion,
  FlagsRoundEntry,
  FlagsSettings,
  Player,
  RoomState,
} from '../types/game';

export const FLAGS_MIN_PLAYERS = 2;
export const FLAGS_MAX_PLAYERS = 16;

export const FLAGS_BASE_CORRECT_POINTS = 100;
export const FLAGS_MAX_SPEED_BONUS = 50;
export const FLAGS_STREAK_2_BONUS = 15;
export const FLAGS_STREAK_3_PLUS_BONUS = 25;

export function normalizeArabicFlagText(input: string): string {
  return (input || '')
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function stripDefiniteArticle(s: string): string {
  return s
    .split(' ')
    .filter(Boolean)
    .map((tok) => (tok.startsWith('ال') && tok.length > 3 ? tok.slice(2) : tok))
    .join(' ')
    .trim();
}

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = tmp;
    }
  }
  return dp[n];
}

export function isFlagsTextCorrect(
  rawText: string,
  question: FlagsQuestion,
): boolean {
  const normalizedInput = normalizeArabicFlagText(rawText);
  if (!normalizedInput) return false;
  const inputNoAl = stripDefiniteArticle(normalizedInput);

  const rawCandidates = [question.nameAr, ...(question.acceptedAliases ?? [])];
  const expanded = new Set<string>();
  for (const cand of rawCandidates) {
    if (!cand) continue;
    expanded.add(cand);
    const noParens = cand.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    if (noParens) expanded.add(noParens);
    for (const m of cand.matchAll(/\(([^)]+)\)/g)) {
      if (m[1]) expanded.add(m[1].trim());
    }
  }

  for (const cand of expanded) {
    const normCand = normalizeArabicFlagText(cand);
    if (!normCand) continue;
    const candNoAl = stripDefiniteArticle(normCand);

    if (
      normalizedInput === normCand ||
      inputNoAl === candNoAl ||
      normalizedInput === candNoAl ||
      inputNoAl === normCand
    ) {
      return true;
    }

    const maxDist = candNoAl.length >= 8 ? 2 : candNoAl.length >= 4 ? 1 : 0;
    if (maxDist > 0 && Math.abs(inputNoAl.length - candNoAl.length) <= maxDist) {
      if (editDistance(inputNoAl, candNoAl) <= maxDist) {
        return true;
      }
    }
  }

  return false;
}

export function getActiveFlagsPlayerIds(players: Record<string, Player>): string[] {
  return Object.values(players)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => p.id);
}

function isValidPlayerAnswer(
  ans: FlagsPlayerAnswer | undefined,
  roundMode: 'choices' | 'typing',
): boolean {
  if (!ans) return false;
  if (roundMode === 'typing') {
    return typeof ans.text === 'string' && ans.text.trim().length > 0;
  }
  return (
    typeof ans.optionIndex === 'number' &&
    ans.optionIndex >= 0 &&
    ans.optionIndex <= 3
  );
}

export function haveAllActiveFlagsPlayersAnswered(
  players: Record<string, Player>,
  answers: Record<string, FlagsPlayerAnswer>,
  roundMode: 'choices' | 'typing',
): boolean {
  const activeIds = Object.keys(players);
  if (activeIds.length === 0) return false;
  return activeIds.every((id) => isValidPlayerAnswer(answers[id], roundMode));
}

export function createFlagsGamePatch(
  room: RoomState,
  aiDeckOverride?: FlagsQuestion[],
): {
  flagsSettings: FlagsSettings;
  flagsGame: FlagsGameState;
  usedFlagIds: string[];
  usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>>;
  scores: Record<string, number>;
} {
  const players = room.players ?? {};
  const playerIds = getActiveFlagsPlayerIds(players);
  if (playerIds.length < FLAGS_MIN_PLAYERS) {
    throw new Error(`تحتاج لعبة أعلام إلى ${FLAGS_MIN_PLAYERS} لاعبين على الأقل.`);
  }

  const raw = room.flagsSettings ?? DEFAULT_FLAGS_SETTINGS;
  const totalRounds =
    typeof raw.totalRounds === 'number' && Number.isFinite(raw.totalRounds)
      ? Math.max(5, Math.min(50, Math.round(raw.totalRounds)))
      : DEFAULT_FLAGS_SETTINGS.totalRounds;
  const questionDurationSec =
    typeof raw.questionDurationSec === 'number' &&
    Number.isFinite(raw.questionDurationSec)
      ? Math.max(10, Math.min(60, Math.round(raw.questionDurationSec)))
      : DEFAULT_FLAGS_SETTINGS.questionDurationSec;
  const speedBonus = typeof raw.speedBonus === 'boolean' ? raw.speedBonus : true;
  const autoAdvanceSec = normalizeAutoAdvanceSec(raw.autoAdvanceSec);
  const category = normalizeFlagsCategoryId(raw.category);
  const answerMode = normalizeFlagsAnswerMode(raw.answerMode);

  const settings: FlagsSettings = {
    totalRounds,
    questionDurationSec,
    category,
    answerMode,
    speedBonus,
    autoAdvanceSec,
  };

  const priorPrompts = room.usedQuizPrompts?.flags ?? [];
  const freshAi = Array.isArray(aiDeckOverride)
    ? filterFreshQuizItems(aiDeckOverride, priorPrompts, (f) => f.nameAr, (f) => [f.code])
    : [];

  let deck: FlagsQuestion[];
  let nextUsedIds: string[];
  if (freshAi.length >= totalRounds) {
    deck = freshAi.slice(0, totalRounds);
    nextUsedIds = room.usedFlagIds ?? [];
  } else if (freshAi.length > 0) {
    const picked = pickFlagsQuestionDeck(
      category,
      totalRounds - freshAi.length,
      answerMode,
      room.usedFlagIds ?? [],
      [...priorPrompts, ...freshAi.flatMap((f) => [f.nameAr, f.code])],
    );
    deck = [...freshAi, ...picked.deck].slice(0, totalRounds);
    nextUsedIds = picked.nextUsedIds;
  } else {
    const picked = pickFlagsQuestionDeck(
      category,
      totalRounds,
      answerMode,
      room.usedFlagIds ?? [],
      priorPrompts,
    );
    deck = picked.deck;
    nextUsedIds = picked.nextUsedIds;
  }

  const fallbackFlag = FLAGS_BANK[0];
  const safeDeck: FlagsQuestion[] =
    deck.length > 0
      ? deck
      : [
          {
            id: fallbackFlag.id,
            code: fallbackFlag.code,
            nameAr: fallbackFlag.nameAr,
            acceptedAliases: fallbackFlag.acceptedAliases,
            region: fallbackFlag.region,
            continent: fallbackFlag.continent,
            capital: fallbackFlag.capital,
            difficulty: fallbackFlag.difficulty,
            roundMode: 'choices',
            options: [fallbackFlag.nameAr, 'مصر', 'الإمارات', 'الكويت'],
            correctIndex: 0,
            fact: fallbackFlag.fact,
          },
        ];

  const firstQuestion = safeDeck[0];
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

  const timerEnabled = room.timerEnabled !== false;

  return {
    flagsSettings: settings,
    flagsGame: {
      roundNumber: 1,
      totalRounds: safeDeck.length,
      questionDurationSec,
      timerEnabled,
      category,
      answerMode,
      speedBonus,
      autoAdvanceSec,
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
    usedFlagIds: nextUsedIds,
    usedQuizPrompts: mergeUsedQuizPromptsMap(
      room.usedQuizPrompts,
      'flags',
      safeDeck.flatMap((f) => [f.nameAr, f.code]),
    ),
    scores,
  };
}

export function resolveFlagsRound(
  room: RoomState,
  game: FlagsGameState,
): { flagsGame: FlagsGameState; scores: Record<string, number> } {
  if (game.phase !== 'question') {
    return { flagsGame: game, scores: room.scores ?? {} };
  }

  const players = room.players ?? {};
  const activeIds = getActiveFlagsPlayerIds(players);
  const question = game.currentQuestion;
  const startedAt = game.questionStartedAt ?? game.startedAt;
  const durationMs = Math.max(1000, game.questionDurationSec * 1000);

  const nextMatchScores: Record<string, number> = { ...(game.matchScores ?? {}) };
  const nextCorrectCounts: Record<string, number> = { ...(game.correctCounts ?? {}) };
  const nextStreaks: Record<string, number> = { ...(game.streaks ?? {}) };
  const nextBestStreaks: Record<string, number> = { ...(game.bestStreaks ?? {}) };
  const nextRoomScores: Record<string, number> = { ...(room.scores ?? {}) };

  const entries: FlagsRoundEntry[] = [];
  let fastestCorrectId: string | null = null;
  let fastestMs = Infinity;
  let correctCount = 0;

  for (const pid of activeIds) {
    const answer = game.answers?.[pid];
    const hasAnswered = isValidPlayerAnswer(answer, question.roundMode);
    const optionIndex =
      hasAnswered && typeof answer?.optionIndex === 'number'
        ? answer.optionIndex
        : null;
    const text =
      hasAnswered && typeof answer?.text === 'string' ? answer.text.trim() : undefined;

    const isCorrect =
      hasAnswered &&
      (question.roundMode === 'typing'
        ? typeof answer?.isCorrect === 'boolean'
          ? answer.isCorrect
          : isFlagsTextCorrect(text ?? '', question)
        : optionIndex === question.correctIndex);

    const responseMs = hasAnswered && answer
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
        ? Math.round(speedRatio * FLAGS_MAX_SPEED_BONUS)
        : 0;
      const streakBonus =
        streakAfter >= 3
          ? FLAGS_STREAK_3_PLUS_BONUS
          : streakAfter === 2
            ? FLAGS_STREAK_2_BONUS
            : 0;
      pointsEarned = FLAGS_BASE_CORRECT_POINTS + speedBonus + streakBonus;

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
      text,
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

  return {
    flagsGame: {
      ...game,
      phase: 'round-results',
      questionEndsAt: null,
      roundSummary: {
        roundNumber: game.roundNumber,
        correctName: question.nameAr,
        correctCode: question.code,
        correctIndex: question.correctIndex,
        capital: question.capital,
        continent: question.continent,
        fact: question.fact,
        roundMode: question.roundMode,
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

export function applyFlagsAnswer(
  room: RoomState,
  game: FlagsGameState,
  playerId: string,
  payload: { optionIndex?: number | null; text?: string },
): { flagsGame: FlagsGameState; scores?: Record<string, number> } {
  if (game.phase !== 'question') return { flagsGame: game };
  const players = room.players ?? {};
  if (!players[playerId]) return { flagsGame: game };
  if (game.answers?.[playerId]) return { flagsGame: game };

  const question = game.currentQuestion;
  let answerRecord: FlagsPlayerAnswer;

  if (question.roundMode === 'typing') {
    const cleanText = (payload.text ?? '').trim();
    if (!cleanText) return { flagsGame: game };
    answerRecord = {
      optionIndex: null,
      text: cleanText,
      isCorrect: isFlagsTextCorrect(cleanText, question),
      answeredAt: Date.now(),
    };
  } else {
    const idx = payload.optionIndex;
    if (typeof idx !== 'number' || !Number.isInteger(idx) || idx < 0 || idx > 3) {
      return { flagsGame: game };
    }
    answerRecord = {
      optionIndex: idx,
      isCorrect: idx === question.correctIndex,
      answeredAt: Date.now(),
    };
  }

  const nextAnswers: Record<string, FlagsPlayerAnswer> = {
    ...(game.answers ?? {}),
    [playerId]: answerRecord,
  };

  const updatedGame: FlagsGameState = {
    ...game,
    answers: nextAnswers,
  };

  if (haveAllActiveFlagsPlayersAnswered(players, nextAnswers, question.roundMode)) {
    return resolveFlagsRound(room, updatedGame);
  }

  return { flagsGame: updatedGame };
}

export function applyNextFlagsRound(game: FlagsGameState): FlagsGameState {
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
  const timerEnabled = game.timerEnabled !== false;

  return {
    ...game,
    roundNumber: nextRoundNum,
    phase: 'question',
    currentQuestion: nextQuestion,
    questionStartedAt: now,
    questionEndsAt: timerEnabled ? now + game.questionDurationSec * 1000 : null,
    answers: {},
    roundSummary: null,
  };
}

export function recoverFlagsAfterPlayerRemoval(
  roomAfterRemoval: RoomState,
  game: FlagsGameState,
): { flagsGame: FlagsGameState; scores?: Record<string, number> } | null {
  if (game.phase !== 'question') return null;
  const players = roomAfterRemoval.players ?? {};
  if (Object.keys(players).length === 0) return null;

  if (
    haveAllActiveFlagsPlayersAnswered(
      players,
      game.answers ?? {},
      game.currentQuestion.roundMode,
    )
  ) {
    return resolveFlagsRound(roomAfterRemoval, game);
  }
  return null;
}

export function chooseFlagsBotAnswer(
  question: FlagsQuestion,
  difficulty: BotDifficulty,
): { optionIndex?: number | null; text?: string } {
  const baseAccuracy =
    difficulty === 'hard' ? 0.9 : difficulty === 'medium' ? 0.68 : 0.42;
  const diffMod =
    question.difficulty === 'easy'
      ? 0.06
      : question.difficulty === 'hard'
        ? -0.1
        : 0;
  const accuracy = Math.max(0.2, Math.min(0.95, baseAccuracy + diffMod));
  const willAnswerCorrectly = Math.random() < accuracy;

  if (question.roundMode === 'typing') {
    if (willAnswerCorrectly) {
      return { text: question.nameAr };
    }
    const wrongOptions = question.options.filter(
      (_, idx) => idx !== question.correctIndex,
    );
    const wrongText =
      wrongOptions[Math.floor(Math.random() * wrongOptions.length)] ?? 'دولة أخرى';
    return { text: wrongText };
  }

  if (willAnswerCorrectly) {
    return { optionIndex: question.correctIndex };
  }
  const wrongIndices = [0, 1, 2, 3].filter((idx) => idx !== question.correctIndex);
  return {
    optionIndex: wrongIndices[Math.floor(Math.random() * wrongIndices.length)] ?? 0,
  };
}

export type FlagsHostAdjustAction = 'toggle-correct' | 'add-10' | 'sub-10';

export function applyFlagsHostAdjustEntry(
  room: RoomState,
  game: FlagsGameState,
  hostId: string,
  targetPlayerId: string,
  action: FlagsHostAdjustAction,
): { flagsGame: FlagsGameState; scores: Record<string, number> } {
  if (
    room.hostId !== hostId ||
    game.phase !== 'round-results' ||
    !game.roundSummary
  ) {
    return { flagsGame: game, scores: room.scores ?? {} };
  }

  const summary = game.roundSummary;
  if (summary.roundMode !== 'typing') {
    return { flagsGame: game, scores: room.scores ?? {} };
  }
  const entryIdx = summary.entries.findIndex((e) => e.playerId === targetPlayerId);
  if (entryIdx === -1) {
    return { flagsGame: game, scores: room.scores ?? {} };
  }

  const target = summary.entries[entryIdx];
  const nextMatchScores = { ...(game.matchScores ?? {}) };
  const nextCorrectCounts = { ...(game.correctCounts ?? {}) };
  const nextRoomScores = { ...(room.scores ?? {}) };

  let nextIsCorrect = target.isCorrect;
  let nextPoints = target.pointsEarned;

  if (action === 'toggle-correct') {
    if (!target.isCorrect) {
      const award =
        target.pointsEarned > 0 ? target.pointsEarned : FLAGS_BASE_CORRECT_POINTS;
      const diff = award - target.pointsEarned;
      nextIsCorrect = true;
      nextPoints = award;
      nextCorrectCounts[targetPlayerId] =
        (nextCorrectCounts[targetPlayerId] ?? 0) + 1;
      nextMatchScores[targetPlayerId] = Math.max(
        0,
        (nextMatchScores[targetPlayerId] ?? 0) + diff,
      );
      nextRoomScores[targetPlayerId] = Math.max(
        0,
        (nextRoomScores[targetPlayerId] ?? 0) + diff,
      );
    } else {
      const deduct = target.pointsEarned;
      nextIsCorrect = false;
      nextPoints = 0;
      nextCorrectCounts[targetPlayerId] = Math.max(
        0,
        (nextCorrectCounts[targetPlayerId] ?? 0) - 1,
      );
      nextMatchScores[targetPlayerId] = Math.max(
        0,
        (nextMatchScores[targetPlayerId] ?? 0) - deduct,
      );
      nextRoomScores[targetPlayerId] = Math.max(
        0,
        (nextRoomScores[targetPlayerId] ?? 0) - deduct,
      );
    }
  } else if (action === 'add-10') {
    nextPoints = target.pointsEarned + 10;
    nextMatchScores[targetPlayerId] =
      (nextMatchScores[targetPlayerId] ?? 0) + 10;
    nextRoomScores[targetPlayerId] =
      (nextRoomScores[targetPlayerId] ?? 0) + 10;
  } else if (action === 'sub-10') {
    nextPoints = Math.max(0, target.pointsEarned - 10);
    nextMatchScores[targetPlayerId] = Math.max(
      0,
      (nextMatchScores[targetPlayerId] ?? 0) - 10,
    );
    nextRoomScores[targetPlayerId] = Math.max(
      0,
      (nextRoomScores[targetPlayerId] ?? 0) - 10,
    );
  }

  const nextEntries = summary.entries.map((entry, idx) =>
    idx === entryIdx
      ? {
          ...entry,
          isCorrect: nextIsCorrect,
          pointsEarned: nextPoints,
        }
      : entry,
  );

  const nextCorrectCount = nextEntries.filter((e) => e.isCorrect).length;

  return {
    flagsGame: {
      ...game,
      roundSummary: {
        ...summary,
        entries: nextEntries,
        correctCount: nextCorrectCount,
      },
      matchScores: nextMatchScores,
      correctCounts: nextCorrectCounts,
    },
    scores: nextRoomScores,
  };
}
