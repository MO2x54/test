import {
  DEFAULT_PROVERBS_SETTINGS,
  getFullProverbText,
  getProverbAnswerEntry,
  normalizeProverbsAnswerMode,
  normalizeProverbsCategoryId,
  pickProverbsQuestionDeck,
  PROVERB_ENTRIES,
  PROVERBS_BANK,
} from '../data/proverbsData';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { getConnectedOrBotPlayerIds } from './playerPresence';
import { normalizeQuizDifficulty } from './quizDifficulty';
import {
  mergeQuizPromptHistory,
  normalizeQuizPromptText,
  readLocalUsedProverbsIdsForRoom,
  readLocalUsedProverbsPromptsForRoom,
  writeLocalUsedProverbsIdsForRoom,
  writeLocalUsedProverbsPromptsForRoom,
} from './quizDedupe';
import type {
  BotDifficulty,
  Player,
  ProverbsGameState,
  ProverbsPlayerAnswer,
  ProverbsQuestion,
  ProverbsRoundEntry,
  ProverbsSettings,
  RoomState,
} from '../types/game';

export const PROVERBS_MIN_PLAYERS = 2;
export const PROVERBS_MAX_PLAYERS = 16;

export const PROVERBS_BASE_CORRECT_POINTS = 100;
export const PROVERBS_MAX_SPEED_BONUS = 50;
export const PROVERBS_STREAK_2_BONUS = 15;
export const PROVERBS_STREAK_3_PLUS_BONUS = 25;

const STOP_TOKENS = new Set(['في', 'من', 'على', 'الي', 'عن', 'و', 'او', 'ما', 'لا', 'يا']);

export function normalizeArabicProverbText(input: string): string {
  return (input || '')
    .trim()
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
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

function stripAlToken(token: string): string {
  return token.startsWith('ال') && token.length > 3 ? token.slice(2) : token;
}

function expandProverbCandidates(rawList: string[]): string[] {
  const result = new Set<string>();
  const addClean = (val: string) => {
    const t = val.trim();
    if (t) result.add(t);
  };
  for (const raw of rawList) {
    if (!raw) continue;
    addClean(raw);
    const withoutParens = raw.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    if (withoutParens) addClean(withoutParens);
    for (const m of raw.matchAll(/\(([^)]+)\)/g)) {
      if (m[1]) addClean(m[1]);
    }
    for (const src of [raw, withoutParens].filter(Boolean)) {
      const parts = src.split(/\s*(?:\/|،|,|\s+أو\s+|\s+او\s+)\s*/);
      if (parts.length > 1) {
        for (const p of parts) addClean(p);
      }
    }
  }
  return Array.from(result);
}

export function isProverbsTextCorrect(
  rawText: string,
  question: ProverbsQuestion,
): boolean {
  const normInput = normalizeArabicProverbText(rawText);
  if (!normInput) return false;

  const entry = getProverbAnswerEntry(question.id);
  if (!entry) return false;

  const fullText = getFullProverbText(entry);
  const candidates = expandProverbCandidates([
    entry.completion,
    fullText,
    ...(entry.acceptedAnswers ?? []),
  ]);

  const inputTokens = normInput
    .split(' ')
    .filter(Boolean)
    .map(stripAlToken);

  const fullNorm = normalizeArabicProverbText(fullText);

  for (const cand of candidates) {
    const normCand = normalizeArabicProverbText(cand);
    if (!normCand) continue;

    if (normInput === normCand) return true;

    const candNoAl = normCand.split(' ').map(stripAlToken).join(' ');
    const inputNoAl = inputTokens.join(' ');
    if (inputNoAl === candNoAl) return true;

    if (normCand.split(' ').length === 1 && inputTokens.length === 1) {
      const a = stripAlToken(normInput);
      const b = stripAlToken(normCand);
      if (b.length >= 3 && editDistance(a, b) <= 1) return true;
    }

    // Whole-phrase Levenshtein tolerance for slightly misspelled multi-word answers
    if (
      normCand !== fullNorm &&
      candNoAl.length >= 6 &&
      Math.abs(inputNoAl.length - candNoAl.length) <= 2
    ) {
      if (editDistance(inputNoAl, candNoAl) <= (candNoAl.length >= 10 ? 2 : 1)) {
        return true;
      }
    }

    // Multi-word fuzzy keyword match for missing part
    if (normCand !== fullNorm) {
      const candContentTokens = normCand
        .split(' ')
        .filter(Boolean)
        .filter((t) => !STOP_TOKENS.has(t))
        .map(stripAlToken);

      if (candContentTokens.length >= 2) {
        const matchedCount = candContentTokens.filter((ct) =>
          inputTokens.some(
            (it) => it === ct || (ct.length >= 4 && editDistance(it, ct) <= 1),
          ),
        ).length;
        if (matchedCount >= Math.ceil(candContentTokens.length * 0.7)) {
          return true;
        }
      }
    }
  }

  return false;
}

function findCorrectOptionIndex(question: ProverbsQuestion): number {
  if (question.roundMode !== 'choices') return -1;
  const entry = getProverbAnswerEntry(question.id);
  if (!entry) return 0;

  const acceptedNorms = new Set(
    [entry.completion, ...(entry.acceptedAnswers ?? [])]
      .map(normalizeArabicProverbText)
      .filter(Boolean),
  );
  const completionNorm = normalizeArabicProverbText(entry.completion);

  const exactIdx = question.options.findIndex(
    (opt) => normalizeArabicProverbText(opt) === completionNorm,
  );
  if (exactIdx >= 0) return exactIdx;

  const aliasIdx = question.options.findIndex((opt) =>
    acceptedNorms.has(normalizeArabicProverbText(opt)),
  );
  return aliasIdx >= 0 ? aliasIdx : 0;
}

export function getActiveProverbsPlayerIds(players: Record<string, Player>): string[] {
  return Object.values(players)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => p.id);
}

function isValidProverbsAnswer(
  ans: ProverbsPlayerAnswer | undefined,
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

export function haveAllActiveProverbsPlayersAnswered(
  players: Record<string, Player>,
  answers: Record<string, ProverbsPlayerAnswer>,
  roundMode: 'choices' | 'typing',
): boolean {
  const activeIds = getConnectedOrBotPlayerIds(players);
  if (activeIds.length === 0) return false;
  return activeIds.every((id) => isValidProverbsAnswer(answers[id], roundMode));
}

export function createProverbsGamePatch(room: RoomState): {
  proverbsSettings: ProverbsSettings;
  proverbsGame: ProverbsGameState;
  usedProverbIds: string[];
  usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>>;
  scores: Record<string, number>;
} {
  const players = room.players ?? {};
  const playerIds = getActiveProverbsPlayerIds(players);
  if (playerIds.length < PROVERBS_MIN_PLAYERS) {
    throw new Error(`تحتاج لعبة أكمل المثل إلى ${PROVERBS_MIN_PLAYERS} لاعبين على الأقل.`);
  }

  const raw = room.proverbsSettings ?? DEFAULT_PROVERBS_SETTINGS;
  const totalRounds =
    typeof raw.totalRounds === 'number' && Number.isFinite(raw.totalRounds)
      ? Math.max(5, Math.min(50, Math.round(raw.totalRounds)))
      : DEFAULT_PROVERBS_SETTINGS.totalRounds;
  const questionDurationSec =
    typeof raw.questionDurationSec === 'number' &&
    Number.isFinite(raw.questionDurationSec)
      ? Math.max(10, Math.min(60, Math.round(raw.questionDurationSec)))
      : DEFAULT_PROVERBS_SETTINGS.questionDurationSec;
  const speedBonus = typeof raw.speedBonus === 'boolean' ? raw.speedBonus : true;
  const autoAdvanceSec = normalizeAutoAdvanceSec(raw.autoAdvanceSec);
  const category = normalizeProverbsCategoryId(raw.category);
  const answerMode = normalizeProverbsAnswerMode(raw.answerMode);
  const difficulty = normalizeQuizDifficulty(raw.difficulty);

  const settings: ProverbsSettings = {
    totalRounds,
    questionDurationSec,
    category,
    answerMode,
    difficulty,
    speedBonus,
    autoAdvanceSec,
  };

  const combinedUsedIds = Array.from(
    new Set([
      ...(room.usedProverbIds ?? []),
      ...readLocalUsedProverbsIdsForRoom(room.code),
    ]),
  );
  const priorPrompts = Array.from(
    new Set([
      ...(room.usedQuizPrompts?.proverbs ?? []),
      ...readLocalUsedProverbsPromptsForRoom(room.code),
    ]),
  );

  const picked = pickProverbsQuestionDeck(
    category,
    totalRounds,
    answerMode,
    combinedUsedIds,
    priorPrompts,
    difficulty,
  );
  const deck = picked.deck;
  const nextUsedIds = picked.nextUsedIds;
  writeLocalUsedProverbsIdsForRoom(room.code, nextUsedIds);

  const fb = PROVERBS_BANK[0];
  const safeDeck: ProverbsQuestion[] =
    deck.length > 0
      ? deck
      : [
          {
            id: fb.id,
            categoryId: fb.categoryId,
            category: fb.category,
            promptPart: fb.promptPart,
            roundMode: 'typing',
            options: ['', '', '', ''],
          },
        ];

  const pruneSet = new Set(
    (picked.recycledPrompts ?? []).map(normalizeQuizPromptText).filter(Boolean),
  );
  const retainedPriorPrompts = priorPrompts.filter(
    (p) => !pruneSet.has(normalizeQuizPromptText(p)),
  );
  const nextPromptsList = mergeQuizPromptHistory(
    retainedPriorPrompts,
    safeDeck.flatMap((q) => {
      const entry = getProverbAnswerEntry(q.id);
      return entry ? [entry.start, getFullProverbText(entry)] : [q.promptPart];
    }),
    1500,
  );
  writeLocalUsedProverbsPromptsForRoom(room.code, nextPromptsList);

  const usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>> = {
    ...(room.usedQuizPrompts ?? {}),
    proverbs: nextPromptsList,
  };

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
    proverbsSettings: settings,
    proverbsGame: {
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
    usedProverbIds: nextUsedIds,
    usedQuizPrompts,
    scores,
  };
}

export function resolveProverbsRound(
  room: RoomState,
  game: ProverbsGameState,
): { proverbsGame: ProverbsGameState; scores: Record<string, number> } {
  if (game.phase !== 'question') {
    return { proverbsGame: game, scores: room.scores ?? {} };
  }

  const players = room.players ?? {};
  const activeIds = getActiveProverbsPlayerIds(players);
  const question = game.currentQuestion;
  const entry = getProverbAnswerEntry(question.id);
  const missingPart = entry?.completion ?? '';
  const fullText = entry ? getFullProverbText(entry) : question.promptPart;
  const correctIndex = findCorrectOptionIndex(question);

  const startedAt = game.questionStartedAt ?? game.startedAt;
  const durationMs = Math.max(1000, game.questionDurationSec * 1000);

  const nextMatchScores: Record<string, number> = { ...(game.matchScores ?? {}) };
  const nextCorrectCounts: Record<string, number> = { ...(game.correctCounts ?? {}) };
  const nextStreaks: Record<string, number> = { ...(game.streaks ?? {}) };
  const nextBestStreaks: Record<string, number> = { ...(game.bestStreaks ?? {}) };
  const nextRoomScores: Record<string, number> = { ...(room.scores ?? {}) };

  const entries: ProverbsRoundEntry[] = [];
  let fastestCorrectId: string | null = null;
  let fastestMs = Infinity;
  let correctCount = 0;

  for (const pid of activeIds) {
    const answer = game.answers?.[pid];
    const hasAnswered = isValidProverbsAnswer(answer, question.roundMode);
    const optionIndex =
      hasAnswered && typeof answer?.optionIndex === 'number'
        ? answer.optionIndex
        : null;
    const text =
      hasAnswered && typeof answer?.text === 'string' ? answer.text.trim() : undefined;

    const isCorrect =
      hasAnswered &&
      (question.roundMode === 'typing'
        ? isProverbsTextCorrect(text ?? '', question)
        : optionIndex === correctIndex);

    const responseMs =
      hasAnswered && answer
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
        ? Math.round(speedRatio * PROVERBS_MAX_SPEED_BONUS)
        : 0;
      const streakBonus =
        streakAfter >= 3
          ? PROVERBS_STREAK_3_PLUS_BONUS
          : streakAfter === 2
            ? PROVERBS_STREAK_2_BONUS
            : 0;
      pointsEarned = PROVERBS_BASE_CORRECT_POINTS + speedBonus + streakBonus;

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
    proverbsGame: {
      ...game,
      phase: 'round-results',
      questionEndsAt: null,
      roundSummary: {
        roundNumber: game.roundNumber,
        promptPart: question.promptPart,
        missingPart,
        fullText,
        correctIndex,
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

export function applyProverbsAnswer(
  room: RoomState,
  game: ProverbsGameState,
  playerId: string,
  payload: { optionIndex?: number | null; text?: string },
): { proverbsGame: ProverbsGameState; scores?: Record<string, number> } {
  if (game.phase !== 'question') return { proverbsGame: game };
  const players = room.players ?? {};
  if (!players[playerId]) return { proverbsGame: game };
  if (game.answers?.[playerId]) return { proverbsGame: game };

  const question = game.currentQuestion;
  let answerRecord: ProverbsPlayerAnswer;

  if (question.roundMode === 'typing') {
    const cleanText = (payload.text ?? '').trim();
    if (!cleanText) return { proverbsGame: game };
    answerRecord = {
      optionIndex: null,
      text: cleanText,
      answeredAt: Date.now(),
    };
  } else {
    const idx = payload.optionIndex;
    if (typeof idx !== 'number' || !Number.isInteger(idx) || idx < 0 || idx > 3) {
      return { proverbsGame: game };
    }
    answerRecord = {
      optionIndex: idx,
      answeredAt: Date.now(),
    };
  }

  const nextAnswers: Record<string, ProverbsPlayerAnswer> = {
    ...(game.answers ?? {}),
    [playerId]: answerRecord,
  };

  const updatedGame: ProverbsGameState = {
    ...game,
    answers: nextAnswers,
  };

  if (haveAllActiveProverbsPlayersAnswered(players, nextAnswers, question.roundMode)) {
    return resolveProverbsRound(room, updatedGame);
  }

  return { proverbsGame: updatedGame };
}

export function applyNextProverbsRound(
  game: ProverbsGameState,
): ProverbsGameState {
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

export function recoverProverbsAfterPlayerRemoval(
  roomAfterRemoval: RoomState,
  game: ProverbsGameState,
): { proverbsGame: ProverbsGameState; scores?: Record<string, number> } | null {
  if (game.phase !== 'question') return null;
  const players = roomAfterRemoval.players ?? {};
  if (Object.keys(players).length === 0) return null;

  if (
    haveAllActiveProverbsPlayersAnswered(
      players,
      game.answers ?? {},
      game.currentQuestion.roundMode,
    )
  ) {
    return resolveProverbsRound(roomAfterRemoval, game);
  }
  return null;
}

export function chooseProverbsBotAnswer(
  question: ProverbsQuestion,
  difficulty: BotDifficulty,
): { optionIndex?: number | null; text?: string } {
  const accuracy =
    difficulty === 'hard' ? 0.88 : difficulty === 'medium' ? 0.67 : 0.4;
  const willAnswerCorrectly = Math.random() < accuracy;
  const entry = getProverbAnswerEntry(question.id);

  if (question.roundMode === 'typing') {
    if (willAnswerCorrectly && entry) {
      return { text: entry.completion };
    }
    const others = PROVERB_ENTRIES.filter((p) => p.id !== question.id);
    const wrongEntry = others[Math.floor(Math.random() * others.length)];
    return { text: wrongEntry?.completion ?? 'لا أدري' };
  }

  const correctIndex = findCorrectOptionIndex(question);
  if (willAnswerCorrectly) {
    return { optionIndex: correctIndex };
  }
  const wrongIndices = [0, 1, 2, 3].filter((idx) => idx !== correctIndex);
  return {
    optionIndex: wrongIndices[Math.floor(Math.random() * wrongIndices.length)] ?? 0,
  };
}

export type ProverbsHostAdjustAction = 'toggle-correct' | 'add-10' | 'sub-10';

export function applyProverbsHostAdjustEntry(
  room: RoomState,
  game: ProverbsGameState,
  hostId: string,
  targetPlayerId: string,
  action: ProverbsHostAdjustAction,
): { proverbsGame: ProverbsGameState; scores: Record<string, number> } {
  if (
    room.hostId !== hostId ||
    game.phase !== 'round-results' ||
    !game.roundSummary
  ) {
    return { proverbsGame: game, scores: room.scores ?? {} };
  }

  const summary = game.roundSummary;
  if (summary.roundMode !== 'typing') {
    return { proverbsGame: game, scores: room.scores ?? {} };
  }
  const entryIdx = summary.entries.findIndex((e) => e.playerId === targetPlayerId);
  if (entryIdx === -1) {
    return { proverbsGame: game, scores: room.scores ?? {} };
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
        target.pointsEarned > 0 ? target.pointsEarned : PROVERBS_BASE_CORRECT_POINTS;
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
  const fastestCorrectEntry =
    nextEntries
      .filter((e) => e.isCorrect)
      .sort(
        (a, b) =>
          (a.responseMs ?? Number.MAX_SAFE_INTEGER) -
          (b.responseMs ?? Number.MAX_SAFE_INTEGER),
      )[0] ?? null;

  return {
    proverbsGame: {
      ...game,
      roundSummary: {
        ...summary,
        entries: nextEntries,
        correctCount: nextCorrectCount,
        fastestCorrectId: fastestCorrectEntry?.playerId ?? null,
      },
      matchScores: nextMatchScores,
      correctCounts: nextCorrectCounts,
    },
    scores: nextRoomScores,
  };
}
