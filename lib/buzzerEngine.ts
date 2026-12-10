import { normalizeSharedQuizCategoryId } from '../data/quizCategories';
import {
  BELL_ENTRY_BY_ID,
  BELL_PUBLIC_QUESTIONS,
  getDeterministicMcqRound,
  pickBellQuestionDeck,
} from '../data/bellQuestions';
import { DEFAULT_BUZZER_SETTINGS } from '../data/triviaQuestions';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { normalizeQuizDifficulty } from './quizDifficulty';
import {
  mergeQuizPromptHistory,
  normalizeQuizPromptText,
  readLocalUsedBuzzerIdsForRoom,
  readLocalUsedBuzzerPromptsForRoom,
  writeLocalUsedBuzzerIdsForRoom,
  writeLocalUsedBuzzerPromptsForRoom,
} from './quizDedupe';
import { stripParentheticalExtras } from './quizOptionSanitizer';
import { getServerNow } from './serverTime';
import type {
  BotDifficulty,
  BuzzerAnswerDurationOption,
  BuzzerAnswerMode,
  BuzzerAttemptEntry,
  BuzzerGameState,
  BuzzerQuestion,
  BuzzerQuestionType,
  BuzzerRoundsOption,
  BuzzerSettings,
  Player,
  RoomState,
} from '../types/game';

export const BUZZER_MIN_PLAYERS = 2;
export const BUZZER_MAX_PLAYERS = 16;

export const BUZZER_OPEN_DURATION_SEC = 18;
export const BUZZER_STEAL_OPEN_DURATION_SEC = 14;

/** Anti-mash fairness lock: brief reading window before buzzer unlocks */
export const BUZZER_FAIRNESS_DELAY_MS = 1800;
export const BUZZER_STEAL_FAIRNESS_DELAY_MS = 1000;

export const BUZZER_CORRECT_BASE_POINTS = 120;
export const BUZZER_STEAL_BASE_POINTS = 150;
export const BUZZER_MAX_SPEED_BONUS = 30;
export const BUZZER_WRONG_PENALTY = 35;

/** Minimum reading window (ms) before bots are allowed to slam the buzzer */
export const BUZZER_BOT_MIN_READ_MS_HARD = 2150;
export const BUZZER_BOT_MIN_READ_MS_MEDIUM = 2900;
export const BUZZER_BOT_MIN_READ_MS_EASY = 4000;

const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const EASTERN_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeBuzzerAnswerMode(
  mode: BuzzerAnswerMode | string | undefined,
): BuzzerAnswerMode {
  if (mode === 'choices' || mode === 'typing' || mode === 'mixed') return mode;
  return 'mixed';
}

export function getBuzzerRoundModeForType(
  type: BuzzerQuestionType | undefined,
): 'choices' | 'typing' {
  return type === 'mcq' ? 'choices' : 'typing';
}

export function sanitizePublicBuzzerQuestion(
  q: BuzzerQuestion,
  includeMcqOptions: boolean,
  roundSeed: number,
): BuzzerQuestion {
  const base: BuzzerQuestion = {
    id: q.id,
    categoryId: q.categoryId,
    category: q.category,
    type: q.type,
    prompt: q.prompt,
  };
  if (includeMcqOptions && q.type === 'mcq') {
    const mcq = getDeterministicMcqRound(q.id, roundSeed);
    if (mcq) {
      base.options = mcq.options;
    } else if (q.options && q.options.length === 4) {
      base.options = q.options;
    }
  }
  return base;
}

export function normalizeBuzzerText(raw: string): string {
  const withWesternDigits = raw.replace(/[٠-٩]/g, (d) =>
    String(EASTERN_DIGITS.indexOf(d)),
  );
  return withWesternDigits
    .replace(ARABIC_DIACRITICS_REGEX, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/٬/g, '')
    .toLowerCase()
    .replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripAlPrefixFromWords(text: string): string {
  return text
    .split(/\s+/)
    .map((w) => (w.length > 3 && w.startsWith('ال') ? w.slice(2) : w))
    .join(' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1).fill(0);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        curr[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + cost,
      );
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

const BUZZER_GENERIC_DESCRIPTORS = new Set([
  'في', 'من', 'على', 'الي', 'عن', 'و', 'او', 'ما', 'لا', 'يا', 'بن', 'ابن', 'ابو', 'ام', 'عبد',
  'نهر', 'جبل', 'بحر', 'محيط', 'مدينه', 'دوله', 'كوكب', 'قاره', 'جزيره', 'صحراء', 'غابه',
  'طائر', 'سمك', 'سمكه', 'حيوان', 'شجره', 'زهره', 'نبات', 'سوره', 'معركه', 'حرب',
  'ملك', 'ملكه', 'امير', 'سلطان', 'شيخ', 'دكتور', 'عالم', 'لاعب', 'نادي', 'فريق', 'منتخب',
  'بطوله', 'كاس', 'قانون', 'علم', 'لغه', 'عاصمه', 'صياد',
  'احمر', 'اسود', 'ابيض', 'ازرق', 'اخضر', 'اصفر', 'برتقالي', 'بنفسجي', 'وردي', 'بني', 'رمادي',
  'كبير', 'صغير', 'عظيم', 'كبري', 'صغري', 'اكبر', 'اطول', 'اسرع', 'اصغر', 'اقدم', 'اعلي',
  'اول', 'ثاني', 'ثالث', 'قديم', 'جديد', 'حديث', 'عربي', 'عربيه', 'عالمي', 'عالميه',
  'شرقي', 'غربي', 'شمالي', 'جنوبي', 'الشرقي', 'الغربي', 'الشمالي', 'الجنوبي',
  'محمد', 'احمد', 'علي', 'حسن', 'حسين', 'خالد', 'عمر', 'سعيد', 'طارق', 'ماجد',
  'ابراهيم', 'يوسف', 'كريم', 'مصطفي', 'محمود', 'سالم', 'جورج', 'جون', 'مايكل', 'توم', 'بيل',
  'ديفيد', 'ستيف', 'جاك', 'بيتر', 'عام', 'سنه', 'مليون', 'الف', 'ميه',
]);

function expandAnswerCandidates(rawList: string[]): string[] {
  const result = new Set<string>();
  const addClean = (val: string) => {
    const trimmed = val.trim();
    if (trimmed) result.add(trimmed);
  };

  for (const raw of rawList) {
    if (!raw) continue;
    addClean(raw);

    const withoutParens = raw.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    if (withoutParens) addClean(withoutParens);

    const parenMatches = raw.matchAll(/\(([^)]+)\)/g);
    for (const m of parenMatches) {
      if (m[1]) addClean(m[1]);
    }

    const baseParts = [raw, withoutParens].filter(Boolean);
    for (const partSource of baseParts) {
      const splitParts = partSource.split(/\s*(?:\/|،|,|\s+أو\s+|\s+او\s+|\s+-\s+|:)\s*/);
      if (splitParts.length > 1) {
        for (const sp of splitParts) {
          addClean(sp);
        }
      }
    }
  }

  return Array.from(result);
}

export function isBuzzerTypedAnswerCorrect(
  rawInput: string,
  questionId: string,
): boolean {
  const entry = BELL_ENTRY_BY_ID[questionId];
  if (!entry) return false;

  const inputNorm = normalizeBuzzerText(rawInput);
  if (!inputNorm) return false;
  const inputNoAl = stripAlPrefixFromWords(inputNorm);
  const inputTokens = inputNoAl.split(' ').filter(Boolean);
  if (inputTokens.length === 0) return false;

  const rawCandidates =
    entry.type === 'mcq'
      ? [entry.options[entry.correctIndex] ?? '']
      : [entry.answer, ...(entry.acceptedAnswers ?? [])];
  const expanded = expandAnswerCandidates(rawCandidates);

  const primaryRaw = rawCandidates[0] ?? '';
  const normPrimary = normalizeBuzzerText(primaryRaw);
  const numMatch = normPrimary.match(/^(\d+(?:\.\d+)?)\b/);
  if (numMatch?.[1] && normPrimary.split(' ').length <= 3) {
    expanded.push(numMatch[1]);
  }

  for (const cand of expanded) {
    const targetNorm = normalizeBuzzerText(cand);
    if (!targetNorm) continue;
    const targetNoAl = stripAlPrefixFromWords(targetNorm);
    const targetTokens = targetNoAl.split(' ').filter(Boolean);

    if (inputNorm === targetNorm || inputNoAl === targetNoAl) {
      return true;
    }

    if (/^\d+$/.test(targetNorm) || /^\d+$/.test(inputNorm)) {
      if (inputNorm.replace(/\s+/g, '') === targetNorm.replace(/\s+/g, '')) {
        return true;
      }
      continue;
    }

    const maxDist = targetNoAl.length >= 8 ? 2 : targetNoAl.length >= 4 ? 1 : 0;
    if (maxDist > 0 && Math.abs(inputNoAl.length - targetNoAl.length) <= maxDist) {
      if (levenshtein(inputNoAl, targetNoAl) <= maxDist) {
        return true;
      }
    }

    if (targetTokens.length >= 2) {
      const coreTokens = targetTokens.filter(
        (t) => t.length >= 3 && !BUZZER_GENERIC_DESCRIPTORS.has(t),
      );

      if (inputTokens.length === 1 && coreTokens.length >= 1) {
        const single = inputTokens[0];
        if (single.length >= 3 && !BUZZER_GENERIC_DESCRIPTORS.has(single)) {
          const distinctiveMatch = coreTokens.some((ct, idx) => {
            const isAllowedCore =
              coreTokens.length === 1 || (idx === coreTokens.length - 1 && ct.length >= 4);
            if (!isAllowedCore) return false;
            if (single === ct) return true;
            return (
              ct.length >= 4 &&
              Math.abs(single.length - ct.length) <= 1 &&
              levenshtein(single, ct) <= 1
            );
          });
          if (distinctiveMatch) {
            return true;
          }
        }
      }

      if (inputTokens.length >= 2) {
        const meaningfulTarget = targetTokens.filter(
          (t) => t.length >= 2 && !['في', 'من', 'علي', 'عن', 'و', 'او'].includes(t),
        );
        if (meaningfulTarget.length >= 2) {
          const matched = meaningfulTarget.filter((ct) =>
            inputTokens.some(
              (it) => it === ct || (ct.length >= 4 && levenshtein(it, ct) <= 1),
            ),
          ).length;
          if (matched >= Math.ceil(meaningfulTarget.length * 0.65)) {
            return true;
          }
        }
      }
    }
  }

  return false;
}

export function isBuzzerPlayerReachable(player: Player | undefined): boolean {
  if (!player) return false;
  if (player.isBot || player.isTemporaryBot) return true;
  return typeof player.disconnectedAt !== 'number';
}

export function getActiveBuzzerPlayerIds(players: Record<string, Player>): string[] {
  return Object.values(players)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => p.id);
}

export function getEligibleBuzzerPlayerIds(
  players: Record<string, Player>,
  lockedOutPlayerIds: Record<string, boolean>,
): string[] {
  const allIds = getActiveBuzzerPlayerIds(players);
  const reachableIds = allIds.filter((id) => isBuzzerPlayerReachable(players[id]));
  const pool = reachableIds.length > 0 ? reachableIds : allIds;
  return pool.filter((id) => !lockedOutPlayerIds[id]);
}

export function createBuzzerGamePatch(room: RoomState): {
  buzzerSettings: BuzzerSettings;
  buzzerGame: BuzzerGameState;
  usedBuzzerQuestionIds: string[];
  usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>>;
  scores: Record<string, number>;
} {
  const players = room.players ?? {};
  const playerIds = getActiveBuzzerPlayerIds(players);
  if (playerIds.length < BUZZER_MIN_PLAYERS) {
    throw new Error(`تحتاج لعبة الجرس إلى ${BUZZER_MIN_PLAYERS} لاعبين على الأقل.`);
  }

  const raw = room.buzzerSettings ?? DEFAULT_BUZZER_SETTINGS;
  const totalRounds: BuzzerRoundsOption =
    typeof raw.totalRounds === 'number' && Number.isFinite(raw.totalRounds)
      ? Math.max(5, Math.min(50, Math.round(raw.totalRounds)))
      : DEFAULT_BUZZER_SETTINGS.totalRounds;
  const answerDurationSec: BuzzerAnswerDurationOption =
    typeof raw.answerDurationSec === 'number' &&
    Number.isFinite(raw.answerDurationSec)
      ? Math.max(8, Math.min(60, Math.round(raw.answerDurationSec)))
      : DEFAULT_BUZZER_SETTINGS.answerDurationSec;
  const speedBonus = typeof raw.speedBonus === 'boolean' ? raw.speedBonus : true;
  const autoAdvanceSec = normalizeAutoAdvanceSec(raw.autoAdvanceSec);
  const category = normalizeSharedQuizCategoryId(raw.category);
  const answerMode = normalizeBuzzerAnswerMode(raw.answerMode);
  const difficulty = normalizeQuizDifficulty(raw.difficulty);
  const settings: BuzzerSettings = {
    totalRounds,
    answerDurationSec,
    category,
    answerMode,
    difficulty,
    speedBonus,
    autoAdvanceSec,
  };

  const combinedUsedIds = Array.from(
    new Set([
      ...(room.usedBuzzerQuestionIds ?? []),
      ...readLocalUsedBuzzerIdsForRoom(room.code),
    ]),
  );
  const priorPrompts = Array.from(
    new Set([
      ...(room.usedQuizPrompts?.buzzer ?? []),
      ...readLocalUsedBuzzerPromptsForRoom(room.code),
    ]),
  );

  const picked = pickBellQuestionDeck(
    category,
    answerMode,
    totalRounds,
    combinedUsedIds,
    priorPrompts,
    difficulty,
  );
  const nextUsedIds = picked.nextUsedIds;
  writeLocalUsedBuzzerIdsForRoom(room.code, nextUsedIds);

  const now = getServerNow();
  const baseDeck = (
    picked.deck.length > 0 ? picked.deck : [BELL_PUBLIC_QUESTIONS[0]]
  ).map((q) => sanitizePublicBuzzerQuestion(q, false, now));

  const pruneSet = new Set(
    (picked.recycledPrompts ?? []).map(normalizeQuizPromptText).filter(Boolean),
  );
  const retainedPriorPrompts = priorPrompts.filter(
    (p) => !pruneSet.has(normalizeQuizPromptText(p)),
  );
  const nextBuzzerPrompts = mergeQuizPromptHistory(
    retainedPriorPrompts,
    baseDeck.map((q) => q.prompt),
    1500,
  );
  writeLocalUsedBuzzerPromptsForRoom(room.code, nextBuzzerPrompts);
  const usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>> = {
    ...(room.usedQuizPrompts ?? {}),
    buzzer: nextBuzzerPrompts,
  };

  const roundModes = baseDeck.map((q) => getBuzzerRoundModeForType(q.type));
  const firstQuestion = baseDeck[0];
  const firstRoundMode = getBuzzerRoundModeForType(firstQuestion.type);

  const matchScores: Record<string, number> = {};
  const correctBuzzes: Record<string, number> = {};
  const stealsCount: Record<string, number> = {};
  const scores: Record<string, number> = { ...(room.scores ?? {}) };

  for (const id of playerIds) {
    matchScores[id] = 0;
    correctBuzzes[id] = 0;
    stealsCount[id] = 0;
    if (typeof scores[id] !== 'number') scores[id] = 0;
  }

  return {
    buzzerSettings: settings,
    buzzerGame: {
      roundNumber: 1,
      totalRounds: baseDeck.length,
      answerDurationSec,
      category,
      answerMode,
      roundModes,
      currentRoundMode: firstRoundMode,
      speedBonus,
      autoAdvanceSec,
      phase: 'open-buzz',
      questionDeck: baseDeck,
      currentQuestion: firstQuestion,
      activeBuzzerId: null,
      lockedOutPlayerIds: {},
      isStealOpportunity: false,
      buzzOpenedAt: now,
      buzzReadyAt: now + BUZZER_FAIRNESS_DELAY_MS,
      timerEnabled: room.timerEnabled !== false,
      buzzEndsAt:
        room.timerEnabled !== false ? now + BUZZER_OPEN_DURATION_SEC * 1000 : null,
      answerStartedAt: null,
      answerEndsAt: null,
      attempts: [],
      roundSummary: null,
      matchScores,
      correctBuzzes,
      stealsCount,
      startedAt: now,
    },
    usedBuzzerQuestionIds: nextUsedIds,
    usedQuizPrompts,
    scores,
  };
}

function aggregateRoundPointsDelta(
  attempts: BuzzerAttemptEntry[],
): Record<string, number> {
  const delta: Record<string, number> = {};
  for (const a of attempts) {
    delta[a.playerId] = (delta[a.playerId] ?? 0) + a.pointsDelta;
  }
  return delta;
}

function buildAuthoritativeRevealForQuestion(
  q: BuzzerQuestion,
  roundSeed: number,
): {
  questionType: BuzzerQuestionType;
  options?: [string, string, string, string];
  correctIndex: number;
  correctOptionText: string;
  acceptedAnswers?: string[];
} {
  const entry = BELL_ENTRY_BY_ID[q.id];
  if (entry?.type === 'mcq') {
    const mcq = getDeterministicMcqRound(entry.id, roundSeed);
    const options = mcq?.options ?? entry.options;
    const correctIndex = mcq?.correctIndex ?? entry.correctIndex;
    const correctOptionText = stripParentheticalExtras(
      options[correctIndex] ?? options[0] ?? '',
    );
    return {
      questionType: 'mcq',
      options,
      correctIndex,
      correctOptionText,
    };
  }
  if (entry && (entry.type === 'complete' || entry.type === 'direct')) {
    return {
      questionType: entry.type,
      correctIndex: 0,
      correctOptionText: stripParentheticalExtras(entry.answer),
      acceptedAnswers: entry.acceptedAnswers,
    };
  }
  return {
    questionType: q.type ?? 'direct',
    correctIndex: 0,
    correctOptionText: '',
  };
}

function finalizeBuzzerRound(
  game: BuzzerGameState,
  attempts: BuzzerAttemptEntry[],
  matchScores: Record<string, number>,
  correctBuzzes: Record<string, number>,
  stealsCount: Record<string, number>,
  winnerId: string | null,
  wasSteal: boolean,
  reason: 'answered' | 'all-missed' | 'timeout',
): BuzzerGameState {
  const q = game.currentQuestion;
  const reveal = buildAuthoritativeRevealForQuestion(q, game.startedAt);
  const revealedQuestion: BuzzerQuestion =
    reveal.questionType === 'mcq' && reveal.options
      ? { ...sanitizePublicBuzzerQuestion(q, false, game.startedAt), options: reveal.options }
      : sanitizePublicBuzzerQuestion(q, false, game.startedAt);

  return {
    ...game,
    phase: 'round-results',
    currentQuestion: revealedQuestion,
    activeBuzzerId: null,
    buzzReadyAt: null,
    buzzEndsAt: null,
    answerStartedAt: null,
    answerEndsAt: null,
    attempts,
    matchScores,
    correctBuzzes,
    stealsCount,
    roundSummary: {
      roundNumber: game.roundNumber,
      questionType: reveal.questionType,
      ...(reveal.options ? { options: reveal.options } : {}),
      correctIndex: reveal.correctIndex,
      correctOptionText: reveal.correctOptionText,
      ...(reveal.acceptedAnswers ? { acceptedAnswers: reveal.acceptedAnswers } : {}),
      explanation: '',
      winnerId,
      wasSteal,
      reason,
      attempts,
      pointsDelta: aggregateRoundPointsDelta(attempts),
    },
  };
}

/**
 * Atomically claims the buzzer for the first eligible player who clicks
 * once the anti-mash fairness reading window has elapsed.
 * For `mcq` questions, populates the 4 choices only upon buzzing (still without correctIndex).
 */
export function applyBuzzerPress(
  room: RoomState,
  game: BuzzerGameState,
  playerId: string,
): { claimed: boolean; buzzerGame: BuzzerGameState } {
  if (game.phase !== 'open-buzz') return { claimed: false, buzzerGame: game };
  if (game.activeBuzzerId) return { claimed: false, buzzerGame: game };
  const players = room.players ?? {};
  if (!players[playerId]) return { claimed: false, buzzerGame: game };
  if (game.lockedOutPlayerIds?.[playerId]) return { claimed: false, buzzerGame: game };

  const now = getServerNow();
  if (typeof game.buzzReadyAt === 'number' && now < game.buzzReadyAt) {
    return { claimed: false, buzzerGame: game };
  }

  const lockedRoundMode = getBuzzerRoundModeForType(game.currentQuestion.type);
  const answeringQuestion = sanitizePublicBuzzerQuestion(
    game.currentQuestion,
    game.currentQuestion.type === 'mcq',
    game.startedAt,
  );

  return {
    claimed: true,
    buzzerGame: {
      ...game,
      currentQuestion: answeringQuestion,
      currentRoundMode: lockedRoundMode,
      phase: 'answering',
      activeBuzzerId: playerId,
      buzzReadyAt: null,
      buzzEndsAt: null,
      answerStartedAt: now,
      answerEndsAt:
        game.timerEnabled !== false && room.timerEnabled !== false
          ? now + game.answerDurationSec * 1000
          : null,
    },
  };
}

export function applyBuzzerAnswer(
  room: RoomState,
  game: BuzzerGameState,
  playerId: string,
  payload: number | { optionIndex?: number | null; text?: string },
): { buzzerGame: BuzzerGameState; scores: Record<string, number> } {
  const players = room.players ?? {};
  const roomScores: Record<string, number> = { ...(room.scores ?? {}) };

  if (game.phase !== 'answering' || game.activeBuzzerId !== playerId) {
    return { buzzerGame: game, scores: roomScores };
  }

  const entry = BELL_ENTRY_BY_ID[game.currentQuestion.id];
  const questionType: BuzzerQuestionType =
    entry?.type ?? game.currentQuestion.type ?? 'direct';
  const roundMode = getBuzzerRoundModeForType(questionType);

  let optionIndex: number | null = null;
  let submittedText: string | null = null;
  let isCorrect = false;

  if (roundMode === 'typing') {
    const rawText =
      typeof payload === 'object'
        ? payload.text ?? ''
        : '';
    const cleanText = rawText.trim().slice(0, 80);
    if (!cleanText) {
      return { buzzerGame: game, scores: roomScores };
    }
    submittedText = cleanText;
    isCorrect = isBuzzerTypedAnswerCorrect(cleanText, game.currentQuestion.id);
  } else {
    const idx =
      typeof payload === 'number' ? payload : payload?.optionIndex ?? -1;
    if (!Number.isInteger(idx) || idx < 0 || idx > 3) {
      return { buzzerGame: game, scores: roomScores };
    }
    optionIndex = idx;
    const mcq = getDeterministicMcqRound(game.currentQuestion.id, game.startedAt);
    isCorrect = mcq ? idx === mcq.correctIndex : false;
  }

  const now = getServerNow();
  const isSteal = Boolean(game.isStealOpportunity);

  const nextMatchScores: Record<string, number> = { ...(game.matchScores ?? {}) };
  const nextCorrectBuzzes: Record<string, number> = { ...(game.correctBuzzes ?? {}) };
  const nextStealsCount: Record<string, number> = { ...(game.stealsCount ?? {}) };

  if (isCorrect) {
    const durationMs = Math.max(1000, game.answerDurationSec * 1000);
    const elapsedMs = game.answerStartedAt
      ? Math.max(200, Math.min(durationMs, now - game.answerStartedAt))
      : durationMs * 0.5;
    const speedBonus =
      game.speedBonus !== false
        ? Math.round(
            Math.max(0, 1 - elapsedMs / durationMs) * BUZZER_MAX_SPEED_BONUS,
          )
        : 0;
    const pointsGain =
      (isSteal ? BUZZER_STEAL_BASE_POINTS : BUZZER_CORRECT_BASE_POINTS) + speedBonus;

    nextMatchScores[playerId] = (nextMatchScores[playerId] ?? 0) + pointsGain;
    roomScores[playerId] = (roomScores[playerId] ?? 0) + pointsGain;
    nextCorrectBuzzes[playerId] = (nextCorrectBuzzes[playerId] ?? 0) + 1;
    if (isSteal) {
      nextStealsCount[playerId] = (nextStealsCount[playerId] ?? 0) + 1;
    }

    const attempt: BuzzerAttemptEntry = {
      id: `bz_${now}_${Math.random().toString(36).slice(2, 6)}`,
      playerId,
      optionIndex,
      submittedText,
      outcome: 'correct',
      isSteal,
      pointsDelta: pointsGain,
      createdAt: now,
    };

    const nextAttempts = [...(game.attempts ?? []), attempt];
    return {
      buzzerGame: finalizeBuzzerRound(
        game,
        nextAttempts,
        nextMatchScores,
        nextCorrectBuzzes,
        nextStealsCount,
        playerId,
        isSteal,
        'answered',
      ),
      scores: roomScores,
    };
  }

  // Wrong answer -> penalty, lock out this player, strip options & reopen buzzer if others remain
  const penalty = BUZZER_WRONG_PENALTY;
  nextMatchScores[playerId] = (nextMatchScores[playerId] ?? 0) - penalty;
  roomScores[playerId] = Math.max(0, (roomScores[playerId] ?? 0) - penalty);

  const attempt: BuzzerAttemptEntry = {
    id: `bz_${now}_${Math.random().toString(36).slice(2, 6)}`,
    playerId,
    optionIndex,
    submittedText,
    outcome: 'wrong',
    isSteal,
    pointsDelta: -penalty,
    createdAt: now,
  };
  const nextAttempts = [...(game.attempts ?? []), attempt];
  const nextLockedOut: Record<string, boolean> = {
    ...(game.lockedOutPlayerIds ?? {}),
    [playerId]: true,
  };

  const remainingEligible = getEligibleBuzzerPlayerIds(players, nextLockedOut);
  if (remainingEligible.length === 0) {
    return {
      buzzerGame: finalizeBuzzerRound(
        { ...game, lockedOutPlayerIds: nextLockedOut },
        nextAttempts,
        nextMatchScores,
        nextCorrectBuzzes,
        nextStealsCount,
        null,
        false,
        'all-missed',
      ),
      scores: roomScores,
    };
  }

  return {
    buzzerGame: {
      ...game,
      currentQuestion: sanitizePublicBuzzerQuestion(
        game.currentQuestion,
        false,
        game.startedAt,
      ),
      phase: 'open-buzz',
      activeBuzzerId: null,
      lockedOutPlayerIds: nextLockedOut,
      isStealOpportunity: true,
      buzzOpenedAt: now,
      buzzReadyAt: now + BUZZER_STEAL_FAIRNESS_DELAY_MS,
      buzzEndsAt:
        game.timerEnabled !== false && room.timerEnabled !== false
          ? now + BUZZER_STEAL_OPEN_DURATION_SEC * 1000
          : null,
      answerStartedAt: null,
      answerEndsAt: null,
      attempts: nextAttempts,
      matchScores: nextMatchScores,
      correctBuzzes: nextCorrectBuzzes,
      stealsCount: nextStealsCount,
    },
    scores: roomScores,
  };
}

/**
 * Handles timeout either during 'open-buzz' (nobody buzzed in time)
 * OR during 'answering' (the buzzer holder ran out of time).
 */
export function applyBuzzerTimeout(
  room: RoomState,
  game: BuzzerGameState,
  forceOpenTimeout = false,
): { buzzerGame: BuzzerGameState; scores: Record<string, number> } {
  const players = room.players ?? {};
  const roomScores: Record<string, number> = { ...(room.scores ?? {}) };
  const now = getServerNow();

  if (game.phase === 'open-buzz') {
    const remainingEligible = getEligibleBuzzerPlayerIds(
      players,
      game.lockedOutPlayerIds ?? {},
    );
    if (remainingEligible.length === 0) {
      return {
        buzzerGame: finalizeBuzzerRound(
          game,
          game.attempts ?? [],
          { ...(game.matchScores ?? {}) },
          { ...(game.correctBuzzes ?? {}) },
          { ...(game.stealsCount ?? {}) },
          null,
          false,
          'all-missed',
        ),
        scores: roomScores,
      };
    }
    if (!forceOpenTimeout && game.buzzEndsAt && now + 500 < game.buzzEndsAt) {
      return { buzzerGame: game, scores: roomScores };
    }
    return {
      buzzerGame: finalizeBuzzerRound(
        game,
        game.attempts ?? [],
        { ...(game.matchScores ?? {}) },
        { ...(game.correctBuzzes ?? {}) },
        { ...(game.stealsCount ?? {}) },
        null,
        false,
        'timeout',
      ),
      scores: roomScores,
    };
  }

  if (game.phase === 'answering' && game.activeBuzzerId) {
    if (!forceOpenTimeout && game.answerEndsAt && now + 500 < game.answerEndsAt) {
      return { buzzerGame: game, scores: roomScores };
    }
    const playerId = game.activeBuzzerId;
    const isSteal = Boolean(game.isStealOpportunity);
    const penalty = BUZZER_WRONG_PENALTY;

    const nextMatchScores: Record<string, number> = { ...(game.matchScores ?? {}) };
    nextMatchScores[playerId] = (nextMatchScores[playerId] ?? 0) - penalty;
    roomScores[playerId] = Math.max(0, (roomScores[playerId] ?? 0) - penalty);

    const attempt: BuzzerAttemptEntry = {
      id: `bz_${now}_${Math.random().toString(36).slice(2, 6)}`,
      playerId,
      optionIndex: null,
      submittedText: null,
      outcome: 'timeout',
      isSteal,
      pointsDelta: -penalty,
      createdAt: now,
    };
    const nextAttempts = [...(game.attempts ?? []), attempt];
    const nextLockedOut: Record<string, boolean> = {
      ...(game.lockedOutPlayerIds ?? {}),
      [playerId]: true,
    };

    const remainingEligible = getEligibleBuzzerPlayerIds(players, nextLockedOut);
    if (remainingEligible.length === 0) {
      return {
        buzzerGame: finalizeBuzzerRound(
          { ...game, lockedOutPlayerIds: nextLockedOut },
          nextAttempts,
          nextMatchScores,
          { ...(game.correctBuzzes ?? {}) },
          { ...(game.stealsCount ?? {}) },
          null,
          false,
          'all-missed',
        ),
        scores: roomScores,
      };
    }

    const lockedRoundMode = getBuzzerRoundModeForType(game.currentQuestion.type);

    return {
      buzzerGame: {
        ...game,
        currentQuestion: sanitizePublicBuzzerQuestion(
          game.currentQuestion,
          false,
          game.startedAt,
        ),
        currentRoundMode: lockedRoundMode,
        phase: 'open-buzz',
        activeBuzzerId: null,
        lockedOutPlayerIds: nextLockedOut,
        isStealOpportunity: true,
        buzzOpenedAt: now,
        buzzReadyAt: now + BUZZER_STEAL_FAIRNESS_DELAY_MS,
        buzzEndsAt:
          game.timerEnabled !== false && room.timerEnabled !== false
            ? now + BUZZER_STEAL_OPEN_DURATION_SEC * 1000
            : null,
        answerStartedAt: null,
        answerEndsAt: null,
        attempts: nextAttempts,
        matchScores: nextMatchScores,
      },
      scores: roomScores,
    };
  }

  return { buzzerGame: game, scores: roomScores };
}

export function applyNextBuzzerRound(game: BuzzerGameState): BuzzerGameState {
  if (game.phase !== 'round-results') return game;

  const nextRoundNum = game.roundNumber + 1;
  if (nextRoundNum > game.totalRounds || !game.questionDeck[nextRoundNum - 1]) {
    return {
      ...game,
      phase: 'final-results',
      activeBuzzerId: null,
      buzzReadyAt: null,
      buzzEndsAt: null,
      answerStartedAt: null,
      answerEndsAt: null,
    };
  }

  const nextQuestion = sanitizePublicBuzzerQuestion(
    game.questionDeck[nextRoundNum - 1],
    false,
    game.startedAt,
  );
  const nextRoundMode = getBuzzerRoundModeForType(nextQuestion.type);
  const now = getServerNow();

  return {
    ...game,
    roundNumber: nextRoundNum,
    phase: 'open-buzz',
    currentQuestion: nextQuestion,
    currentRoundMode: nextRoundMode,
    activeBuzzerId: null,
    lockedOutPlayerIds: {},
    isStealOpportunity: false,
    buzzOpenedAt: now,
    buzzReadyAt: now + BUZZER_FAIRNESS_DELAY_MS,
    buzzEndsAt:
      game.timerEnabled !== false ? now + BUZZER_OPEN_DURATION_SEC * 1000 : null,
    answerStartedAt: null,
    answerEndsAt: null,
    attempts: [],
    roundSummary: null,
  };
}

export function applyBuzzerHostJudgeAttempt(
  room: RoomState,
  game: BuzzerGameState,
  hostId: string,
  attemptId: string,
  decision: 'accept' | 'reject',
): { buzzerGame: BuzzerGameState; scores: Record<string, number> } {
  // Only permit host judgment once the round result is revealed (anti-cheat: never expose answers mid-round)
  if (room.hostId !== hostId || game.phase !== 'round-results') {
    return { buzzerGame: game, scores: room.scores ?? {} };
  }

  const prevAttempts = [...(game.attempts ?? [])];
  const idx = prevAttempts.findIndex((a) => a.id === attemptId);
  if (idx === -1) {
    return { buzzerGame: game, scores: room.scores ?? {} };
  }

  const roundMode = getBuzzerRoundModeForType(game.currentQuestion.type);
  if (roundMode !== 'typing') {
    return { buzzerGame: game, scores: room.scores ?? {} };
  }

  const target = prevAttempts[idx];
  if (target.outcome === 'left' || !target.submittedText?.trim()) {
    return { buzzerGame: game, scores: room.scores ?? {} };
  }

  // No-op guards
  if (
    decision === 'accept' &&
    target.outcome === 'correct' &&
    (target.hostOverride === 'accepted' || !target.hostOverride)
  ) {
    return { buzzerGame: game, scores: room.scores ?? {} };
  }
  if (
    decision === 'reject' &&
    target.outcome === 'wrong' &&
    target.hostOverride === 'rejected'
  ) {
    return { buzzerGame: game, scores: room.scores ?? {} };
  }

  const nextMatchScores: Record<string, number> = { ...(game.matchScores ?? {}) };
  const nextCorrectBuzzes: Record<string, number> = { ...(game.correctBuzzes ?? {}) };
  const nextStealsCount: Record<string, number> = { ...(game.stealsCount ?? {}) };
  const nextRoomScores: Record<string, number> = { ...(room.scores ?? {}) };

  const reveal = buildAuthoritativeRevealForQuestion(
    game.currentQuestion,
    game.startedAt,
  );
  const prevSummary = game.roundSummary;

  // Step 1: Apply host decision to target attempt outcome & hostOverride
  const updatedAttempts = prevAttempts.map((att, i) => {
    if (i !== idx) return { ...att };
    return {
      ...att,
      outcome: decision === 'accept' ? ('correct' as const) : ('wrong' as const),
      hostOverride: decision === 'accept' ? ('accepted' as const) : ('rejected' as const),
    };
  });

  // Step 2: Determine the fastest (earliest) correct attempt among all attempts
  const correctAttemptsSorted = updatedAttempts
    .filter((a) => a.outcome === 'correct')
    .sort((a, b) => a.createdAt - b.createdAt);
  const fastestCorrect = correctAttemptsSorted[0] ?? null;

  // Step 3: Reconcile each attempt's pointsDelta, correctBuzzes, and stealsCount accurately & reversibly
  const finalAttempts = updatedAttempts.map((att, i) => {
    const prev = prevAttempts[i];
    const prevDelta = prev.pointsDelta ?? 0;
    const wasPrevAwardedWinner = prev.outcome === 'correct' && prevDelta > 0;

    let desiredDelta = prevDelta;
    let isNowAwardedWinner = false;

    if (att.outcome === 'left') {
      desiredDelta = 0;
    } else if (att.outcome === 'timeout' || att.outcome === 'wrong') {
      desiredDelta = -BUZZER_WRONG_PENALTY;
    } else if (att.outcome === 'correct') {
      if (fastestCorrect && att.id === fastestCorrect.id) {
        isNowAwardedWinner = true;
        // Preserve originally earned speed-bonused points if this attempt already won; otherwise award base points
        if (wasPrevAwardedWinner && prevDelta > 0) {
          desiredDelta = prevDelta;
        } else {
          const isTrueSteal = att.isSteal && i > 0;
          desiredDelta = isTrueSteal
            ? BUZZER_STEAL_BASE_POINTS
            : BUZZER_CORRECT_BASE_POINTS;
        }
      } else {
        // Valid answer, but a faster player already answered correctly — no penalty and no duplicate round win
        desiredDelta = 0;
      }
    }

    const scoreDiff = desiredDelta - prevDelta;
    if (scoreDiff !== 0) {
      nextMatchScores[att.playerId] = (nextMatchScores[att.playerId] ?? 0) + scoreDiff;
      nextRoomScores[att.playerId] = Math.max(
        0,
        (nextRoomScores[att.playerId] ?? 0) + scoreDiff,
      );
    }

    if (isNowAwardedWinner && !wasPrevAwardedWinner) {
      nextCorrectBuzzes[att.playerId] = (nextCorrectBuzzes[att.playerId] ?? 0) + 1;
      if (att.isSteal && i > 0) {
        nextStealsCount[att.playerId] = (nextStealsCount[att.playerId] ?? 0) + 1;
      }
    } else if (!isNowAwardedWinner && wasPrevAwardedWinner) {
      nextCorrectBuzzes[att.playerId] = Math.max(
        0,
        (nextCorrectBuzzes[att.playerId] ?? 0) - 1,
      );
      if (prev.isSteal) {
        nextStealsCount[att.playerId] = Math.max(
          0,
          (nextStealsCount[att.playerId] ?? 0) - 1,
        );
      }
    }

    return {
      ...att,
      pointsDelta: desiredDelta,
    };
  });

  const fastestIndex = fastestCorrect
    ? finalAttempts.findIndex((a) => a.id === fastestCorrect.id)
    : -1;

  return {
    buzzerGame: {
      ...game,
      attempts: finalAttempts,
      matchScores: nextMatchScores,
      correctBuzzes: nextCorrectBuzzes,
      stealsCount: nextStealsCount,
      roundSummary: {
        roundNumber: game.roundNumber,
        questionType: reveal.questionType,
        correctIndex: prevSummary?.correctIndex ?? reveal.correctIndex,
        correctOptionText:
          prevSummary?.correctOptionText ?? reveal.correctOptionText,
        ...(reveal.acceptedAnswers
          ? { acceptedAnswers: reveal.acceptedAnswers }
          : {}),
        explanation: prevSummary?.explanation ?? '',
        winnerId: fastestCorrect ? fastestCorrect.playerId : null,
        wasSteal: fastestCorrect ? fastestCorrect.isSteal && fastestIndex > 0 : false,
        reason: fastestCorrect ? 'answered' : 'all-missed',
        attempts: finalAttempts,
        pointsDelta: aggregateRoundPointsDelta(finalAttempts),
      },
    },
    scores: nextRoomScores,
  };
}

export function recoverBuzzerAfterPlayerRemoval(
  roomAfterRemoval: RoomState,
  game: BuzzerGameState,
  removedPlayerId: string,
): { buzzerGame: BuzzerGameState; scores?: Record<string, number> } | null {
  const players = roomAfterRemoval.players ?? {};
  const activeIds = Object.keys(players);
  if (activeIds.length === 0) return null;

  if (game.phase === 'answering' && game.activeBuzzerId === removedPlayerId) {
    const now = getServerNow();
    const attempt: BuzzerAttemptEntry = {
      id: `bz_${now}_${Math.random().toString(36).slice(2, 6)}`,
      playerId: removedPlayerId,
      optionIndex: null,
      submittedText: null,
      outcome: 'left',
      isSteal: Boolean(game.isStealOpportunity),
      pointsDelta: 0,
      createdAt: now,
    };
    const nextAttempts = [...(game.attempts ?? []), attempt];
    const nextLockedOut: Record<string, boolean> = {
      ...(game.lockedOutPlayerIds ?? {}),
      [removedPlayerId]: true,
    };
    const remainingEligible = getEligibleBuzzerPlayerIds(players, nextLockedOut);
    if (remainingEligible.length === 0) {
      return {
        buzzerGame: finalizeBuzzerRound(
          { ...game, lockedOutPlayerIds: nextLockedOut },
          nextAttempts,
          { ...(game.matchScores ?? {}) },
          { ...(game.correctBuzzes ?? {}) },
          { ...(game.stealsCount ?? {}) },
          null,
          false,
          'all-missed',
        ),
      };
    }
    const lockedRoundMode = getBuzzerRoundModeForType(game.currentQuestion.type);
    return {
      buzzerGame: {
        ...game,
        currentQuestion: sanitizePublicBuzzerQuestion(
          game.currentQuestion,
          false,
          game.startedAt,
        ),
        currentRoundMode: lockedRoundMode,
        phase: 'open-buzz',
        activeBuzzerId: null,
        lockedOutPlayerIds: nextLockedOut,
        buzzOpenedAt: now,
        buzzReadyAt: now + BUZZER_STEAL_FAIRNESS_DELAY_MS,
        buzzEndsAt:
          game.timerEnabled !== false && roomAfterRemoval.timerEnabled !== false
            ? now + BUZZER_STEAL_OPEN_DURATION_SEC * 1000
            : null,
        answerStartedAt: null,
        answerEndsAt: null,
        attempts: nextAttempts,
      },
    };
  }

  if (game.phase === 'open-buzz') {
    const remainingEligible = getEligibleBuzzerPlayerIds(
      players,
      game.lockedOutPlayerIds ?? {},
    );
    if (remainingEligible.length === 0) {
      return {
        buzzerGame: finalizeBuzzerRound(
          game,
          game.attempts ?? [],
          { ...(game.matchScores ?? {}) },
          { ...(game.correctBuzzes ?? {}) },
          { ...(game.stealsCount ?? {}) },
          null,
          false,
          'all-missed',
        ),
      };
    }
  }

  return null;
}

/**
 * Decides whether a bot should buzz right now during 'open-buzz'.
 * Respects both the anti-mash fairness lock and a natural reading window.
 */
export function shouldBuzzerBotPressNow(
  game: BuzzerGameState,
  difficulty: BotDifficulty,
  now = getServerNow(),
): boolean {
  if (game.phase !== 'open-buzz') return false;
  if (typeof game.buzzReadyAt === 'number' && now < game.buzzReadyAt) {
    return false;
  }

  const openedAt = game.buzzOpenedAt ?? game.startedAt;
  const elapsedMs = now - openedAt;

  const stealFactor = game.isStealOpportunity ? 0.55 : 1;
  const minReadMs =
    (difficulty === 'hard'
      ? BUZZER_BOT_MIN_READ_MS_HARD
      : difficulty === 'medium'
        ? BUZZER_BOT_MIN_READ_MS_MEDIUM
        : BUZZER_BOT_MIN_READ_MS_EASY) * stealFactor;

  if (elapsedMs < minReadMs) {
    return false;
  }

  const timeProgress = Math.min(1, (elapsedMs - minReadMs) / 7000);
  const baseChance =
    difficulty === 'hard' ? 0.52 : difficulty === 'medium' ? 0.34 : 0.2;
  const buzzChance = Math.min(0.92, baseChance + timeProgress * 0.45);
  return Math.random() < buzzChance;
}

export function chooseBuzzerBotAnswer(
  question: BuzzerQuestion,
  difficulty: BotDifficulty,
  _roundMode?: 'choices' | 'typing',
  roundSeed = 0,
): { optionIndex?: number | null; text?: string } {
  const entry = BELL_ENTRY_BY_ID[question.id];
  const baseAccuracy =
    difficulty === 'hard' ? 0.84 : difficulty === 'medium' ? 0.62 : 0.38;
  const finalAccuracy = Math.max(0.2, Math.min(0.92, baseAccuracy));
  const isHit = Math.random() < finalAccuracy;

  if (entry?.type === 'mcq' || question.type === 'mcq') {
    const mcq = getDeterministicMcqRound(question.id, roundSeed);
    const correctIdx = mcq?.correctIndex ?? 0;
    const chosenIdx = isHit
      ? correctIdx
      : (() => {
          const wrongIndices = [0, 1, 2, 3].filter((idx) => idx !== correctIdx);
          return wrongIndices[Math.floor(Math.random() * wrongIndices.length)] ?? 0;
        })();
    return { optionIndex: chosenIdx };
  }

  const answerText = entry ? entry.answer : 'إجابة غير دقيقة';
  if (isHit) {
    return { text: answerText };
  }
  const wrongGuesses = [
    'لا أعلم',
    'تخمين غير مؤكد',
    'إجابة أخرى',
    'غير متأكد',
  ];
  return {
    text: wrongGuesses[Math.floor(Math.random() * wrongGuesses.length)] ?? 'لا أعلم',
  };
}
