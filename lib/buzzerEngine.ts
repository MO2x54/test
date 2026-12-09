import { normalizeSharedQuizCategoryId } from '../data/quizCategories';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { filterFreshQuizItems, mergeUsedQuizPromptsMap } from './quizDedupe';
import {
  sanitizeTriviaQuestion,
  stripParentheticalExtras,
} from './quizOptionSanitizer';
import { getServerNow } from './serverTime';
import {
  DEFAULT_BUZZER_SETTINGS,
  pickTriviaQuestionDeck,
  TRIVIA_QUESTIONS,
} from '../data/triviaQuestions';
import type {
  BotDifficulty,
  BuzzerAnswerDurationOption,
  BuzzerAnswerMode,
  BuzzerAttemptEntry,
  BuzzerGameState,
  BuzzerRoundsOption,
  BuzzerSettings,
  Player,
  RoomState,
  TriviaQuestion,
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

const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u0640]/g;
const EASTERN_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeBuzzerAnswerMode(
  mode: BuzzerAnswerMode | string | undefined,
): BuzzerAnswerMode {
  if (mode === 'choices' || mode === 'typing' || mode === 'mixed') return mode;
  return 'mixed';
}

export function isQuestionTypingFriendly(question: TriviaQuestion): boolean {
  const ans = (question.options[question.correctIndex] ?? '').trim();
  if (!ans) return false;
  return ans.length <= 28 && ans.split(/\s+/).length <= 4;
}

export function buildBuzzerRoundModes(
  deck: TriviaQuestion[],
  mode: BuzzerAnswerMode,
): ('choices' | 'typing')[] {
  if (mode === 'choices') {
    return deck.map(() => 'choices');
  }
  if (mode === 'typing') {
    return deck.map((q) => (isQuestionTypingFriendly(q) ? 'typing' : 'choices'));
  }

  // Mixed: ~50/50 choices and typing across typing-friendly questions
  const modes: ('choices' | 'typing')[] = deck.map(() => 'choices');
  const friendlyIndices = deck
    .map((q, idx) => (isQuestionTypingFriendly(q) ? idx : -1))
    .filter((idx) => idx >= 0);

  for (let i = friendlyIndices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [friendlyIndices[i], friendlyIndices[j]] = [friendlyIndices[j], friendlyIndices[i]];
  }

  const targetTypingCount =
    friendlyIndices.length === 1
      ? 1
      : Math.max(1, Math.round(friendlyIndices.length * 0.5));

  for (let i = 0; i < Math.min(targetTypingCount, friendlyIndices.length); i++) {
    modes[friendlyIndices[i]] = 'typing';
  }

  return modes;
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

    // Split parenthetical notes like "الفهد الصياد (الشيتا)" -> "الفهد الصياد" AND "الشيتا"
    const withoutParens = raw.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    if (withoutParens) addClean(withoutParens);

    const parenMatches = raw.matchAll(/\(([^)]+)\)/g);
    for (const m of parenMatches) {
      if (m[1]) addClean(m[1]);
    }

    // Split synonym separators: "/", "،", ",", " أو ", "-", ":"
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
  question: TriviaQuestion,
): boolean {
  const inputNorm = normalizeBuzzerText(rawInput);
  if (!inputNorm) return false;
  const inputNoAl = stripAlPrefixFromWords(inputNorm);
  const inputTokens = inputNoAl.split(' ').filter(Boolean);
  if (inputTokens.length === 0) return false;

  const correctRaw = question.options[question.correctIndex] ?? '';
  const expanded = expandAnswerCandidates([
    correctRaw,
    ...(question.acceptedAnswers ?? []),
  ]);

  // Also extract standalone leading numeric answer from "٢٠٦ عظمة"
  const normCorrect = normalizeBuzzerText(correctRaw);
  const numMatch = normCorrect.match(/^(\d+(?:\.\d+)?)\b/);
  if (numMatch?.[1] && normCorrect.split(' ').length <= 3) {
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

    // Numeric answers must match cleanly
    if (/^\d+$/.test(targetNorm) || /^\d+$/.test(inputNorm)) {
      if (inputNorm.replace(/\s+/g, '') === targetNorm.replace(/\s+/g, '')) {
        return true;
      }
      continue;
    }

    // Whole-string Levenshtein tolerance
    const maxDist = targetNoAl.length >= 8 ? 2 : targetNoAl.length >= 4 ? 1 : 0;
    if (maxDist > 0 && Math.abs(inputNoAl.length - targetNoAl.length) <= maxDist) {
      if (levenshtein(inputNoAl, targetNoAl) <= maxDist) {
        return true;
      }
    }

    // Smart Arabic core-word & multi-word partial matching:
    // Handles cases like "الفهد" / "فهد" matching "الفهد الصياد (الشيتا)"
    // while guarding against single generic prefixes like "البحر" for "البحر الاحمر".
    if (targetTokens.length >= 2) {
      const coreTokens = targetTokens.filter(
        (t) => t.length >= 3 && !BUZZER_GENERIC_DESCRIPTORS.has(t),
      );

      if (inputTokens.length === 1 && coreTokens.length >= 1) {
        const single = inputTokens[0];
        if (single.length >= 3 && !BUZZER_GENERIC_DESCRIPTORS.has(single)) {
          // Allow single core keyword when there is 1 distinctive noun (e.g. "فهد" in "فهد صياد")
          // OR when it matches a distinctive 5+ char surname/word in a 2-3 word target (e.g. "اينشتاين", "رونالدو")
          const distinctiveMatch = coreTokens.some((ct, idx) => {
            const isAllowedCore =
              coreTokens.length === 1 || (idx === coreTokens.length - 1 && ct.length >= 4);
            if (!isAllowedCore) return false;
            if (single === ct) return true;
            return ct.length >= 4 && Math.abs(single.length - ct.length) <= 1 && levenshtein(single, ct) <= 1;
          });
          if (distinctiveMatch) {
            return true;
          }
        }
      }

      // Multi-word input matching >= 65% of meaningful target tokens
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

export function createBuzzerGamePatch(
  room: RoomState,
  aiDeckOverride?: TriviaQuestion[],
): {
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
  const settings: BuzzerSettings = {
    totalRounds,
    answerDurationSec,
    category,
    answerMode,
    speedBonus,
    autoAdvanceSec,
  };

  const priorPrompts = room.usedQuizPrompts?.buzzer ?? [];
  const freshAi = Array.isArray(aiDeckOverride)
    ? filterFreshQuizItems(aiDeckOverride, priorPrompts, (q) => q.question)
    : [];

  let pickedDeck: TriviaQuestion[];
  let nextUsedIds: string[];
  if (freshAi.length >= totalRounds) {
    pickedDeck = freshAi.slice(0, totalRounds);
    nextUsedIds = room.usedBuzzerQuestionIds ?? [];
  } else if (freshAi.length > 0) {
    const picked = pickTriviaQuestionDeck(
      category,
      totalRounds - freshAi.length,
      room.usedBuzzerQuestionIds ?? [],
      [...priorPrompts, ...freshAi.map((q) => q.question)],
    );
    pickedDeck = [...freshAi, ...picked.deck].slice(0, totalRounds);
    nextUsedIds = picked.nextUsedIds;
  } else {
    const picked = pickTriviaQuestionDeck(
      category,
      totalRounds,
      room.usedBuzzerQuestionIds ?? [],
      priorPrompts,
    );
    pickedDeck = picked.deck;
    nextUsedIds = picked.nextUsedIds;
  }

  const baseDeck = (pickedDeck.length > 0 ? pickedDeck : [TRIVIA_QUESTIONS[0]]).map(
    sanitizeTriviaQuestion,
  );
  const usedQuizPrompts = mergeUsedQuizPromptsMap(
    room.usedQuizPrompts,
    'buzzer',
    baseDeck.map((q) => q.question),
  );
  const roundModes = buildBuzzerRoundModes(baseDeck, answerMode);
  const safeDeck: TriviaQuestion[] = baseDeck.map((q, idx) => ({
    ...q,
    roundMode: roundModes[idx] ?? 'choices',
  }));
  const firstQuestion = safeDeck[0];
  const firstRoundMode = firstQuestion.roundMode ?? roundModes[0] ?? 'choices';

  const now = getServerNow();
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
      totalRounds: safeDeck.length,
      answerDurationSec,
      category,
      answerMode,
      roundModes,
      currentRoundMode: firstRoundMode,
      speedBonus,
      autoAdvanceSec,
      phase: 'open-buzz',
      questionDeck: safeDeck,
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
  const correctOptionText = stripParentheticalExtras(
    q.options[q.correctIndex] ?? q.options[0] ?? '',
  );

  return {
    ...game,
    phase: 'round-results',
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
      correctIndex: q.correctIndex,
      correctOptionText,
      explanation: q.explanation,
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

  const lockedRoundMode =
    game.currentQuestion?.roundMode ??
    game.roundModes?.[Math.max(0, game.roundNumber - 1)] ??
    game.currentRoundMode ??
    'choices';

  return {
    claimed: true,
    buzzerGame: {
      ...game,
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

  const roundMode =
    game.currentQuestion?.roundMode ??
    game.roundModes?.[Math.max(0, game.roundNumber - 1)] ??
    game.currentRoundMode ??
    'choices';
  let optionIndex: number | null = null;
  let submittedText: string | null = null;
  let isCorrect = false;

  if (roundMode === 'typing') {
    const rawText =
      typeof payload === 'object'
        ? payload.text ?? ''
        : typeof payload === 'number'
          ? game.currentQuestion.options[payload] ?? ''
          : '';
    const cleanText = rawText.trim().slice(0, 80);
    if (!cleanText) {
      return { buzzerGame: game, scores: roomScores };
    }
    submittedText = cleanText;
    isCorrect = isBuzzerTypedAnswerCorrect(cleanText, game.currentQuestion);
  } else {
    const idx =
      typeof payload === 'number' ? payload : payload?.optionIndex ?? -1;
    if (!Number.isInteger(idx) || idx < 0 || idx > 3) {
      return { buzzerGame: game, scores: roomScores };
    }
    optionIndex = idx;
    isCorrect = idx === game.currentQuestion.correctIndex;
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

  // Wrong answer -> penalty, lock out this player, reopen buzzer if others remain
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

  // Reopen buzzer for steal with brief fairness window!
  return {
    buzzerGame: {
      ...game,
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

    const lockedRoundMode =
      game.currentQuestion?.roundMode ??
      game.roundModes?.[Math.max(0, game.roundNumber - 1)] ??
      game.currentRoundMode ??
      'choices';

    return {
      buzzerGame: {
        ...game,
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

  const nextQuestion = game.questionDeck[nextRoundNum - 1];
  const fallbackMode =
    game.answerMode === 'typing' && isQuestionTypingFriendly(nextQuestion)
      ? 'typing'
      : 'choices';
  const nextRoundMode =
    nextQuestion.roundMode ?? game.roundModes?.[nextRoundNum - 1] ?? fallbackMode;
  const lockedNextQuestion: TriviaQuestion = {
    ...nextQuestion,
    roundMode: nextRoundMode,
  };
  const now = getServerNow();

  return {
    ...game,
    roundNumber: nextRoundNum,
    phase: 'open-buzz',
    currentQuestion: lockedNextQuestion,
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
  if (
    room.hostId !== hostId ||
    (game.phase !== 'open-buzz' && game.phase !== 'round-results')
  ) {
    return { buzzerGame: game, scores: room.scores ?? {} };
  }

  const attempts = [...(game.attempts ?? [])];
  const idx = attempts.findIndex((a) => a.id === attemptId);
  if (idx === -1) {
    return { buzzerGame: game, scores: room.scores ?? {} };
  }

  const roundMode =
    game.currentQuestion?.roundMode ??
    game.roundModes?.[Math.max(0, game.roundNumber - 1)] ??
    game.currentRoundMode ??
    'choices';
  if (roundMode !== 'typing') {
    return { buzzerGame: game, scores: room.scores ?? {} };
  }

  const target = attempts[idx];
  if (target.outcome === 'left' || !target.submittedText?.trim()) {
    return { buzzerGame: game, scores: room.scores ?? {} };
  }

  const pid = target.playerId;
  const nextMatchScores: Record<string, number> = { ...(game.matchScores ?? {}) };
  const nextCorrectBuzzes: Record<string, number> = { ...(game.correctBuzzes ?? {}) };
  const nextStealsCount: Record<string, number> = { ...(game.stealsCount ?? {}) };
  const nextRoomScores: Record<string, number> = { ...(room.scores ?? {}) };

  if (decision === 'accept') {
    if (target.outcome === 'correct' && target.hostOverride === 'accepted') {
      return { buzzerGame: game, scores: nextRoomScores };
    }
    if (target.outcome === 'correct' && !target.hostOverride) {
      return { buzzerGame: game, scores: nextRoomScores };
    }

    const baseAward = target.isSteal
      ? BUZZER_STEAL_BASE_POINTS
      : BUZZER_CORRECT_BASE_POINTS;
    const oldDelta = target.pointsDelta ?? 0;
    const scoreDiff = baseAward - oldDelta;

    nextMatchScores[pid] = (nextMatchScores[pid] ?? 0) + scoreDiff;
    nextRoomScores[pid] = Math.max(0, (nextRoomScores[pid] ?? 0) + scoreDiff);
    nextCorrectBuzzes[pid] = (nextCorrectBuzzes[pid] ?? 0) + 1;
    if (target.isSteal) {
      nextStealsCount[pid] = (nextStealsCount[pid] ?? 0) + 1;
    }

    attempts[idx] = {
      ...target,
      outcome: 'correct',
      pointsDelta: baseAward,
      hostOverride: 'accepted',
    };

    if (game.phase === 'open-buzz') {
      return {
        buzzerGame: finalizeBuzzerRound(
          game,
          attempts,
          nextMatchScores,
          nextCorrectBuzzes,
          nextStealsCount,
          pid,
          target.isSteal,
          'answered',
        ),
        scores: nextRoomScores,
      };
    }

    const prevSummary = game.roundSummary;
    const q = game.currentQuestion;
    const correctOptionText = stripParentheticalExtras(
      prevSummary?.correctOptionText ?? q.options[q.correctIndex] ?? q.options[0] ?? '',
    );

    return {
      buzzerGame: {
        ...game,
        attempts,
        matchScores: nextMatchScores,
        correctBuzzes: nextCorrectBuzzes,
        stealsCount: nextStealsCount,
        roundSummary: {
          roundNumber: game.roundNumber,
          correctIndex: prevSummary?.correctIndex ?? q.correctIndex,
          correctOptionText,
          explanation: prevSummary?.explanation ?? q.explanation,
          winnerId: prevSummary?.winnerId ?? pid,
          wasSteal: prevSummary?.winnerId ? prevSummary.wasSteal : target.isSteal,
          reason: 'answered',
          attempts,
          pointsDelta: aggregateRoundPointsDelta(attempts),
        },
      },
      scores: nextRoomScores,
    };
  }

  // decision === 'reject'
  if (target.outcome === 'wrong' && target.hostOverride === 'rejected') {
    return { buzzerGame: game, scores: nextRoomScores };
  }

  const newDelta = -BUZZER_WRONG_PENALTY;
  const oldDelta = target.pointsDelta ?? 0;
  const scoreDiff = newDelta - oldDelta;

  if (target.outcome === 'correct') {
    nextCorrectBuzzes[pid] = Math.max(0, (nextCorrectBuzzes[pid] ?? 0) - 1);
    if (target.isSteal) {
      nextStealsCount[pid] = Math.max(0, (nextStealsCount[pid] ?? 0) - 1);
    }
  }

  if (scoreDiff !== 0) {
    nextMatchScores[pid] = (nextMatchScores[pid] ?? 0) + scoreDiff;
    nextRoomScores[pid] = Math.max(0, (nextRoomScores[pid] ?? 0) + scoreDiff);
  }

  attempts[idx] = {
    ...target,
    outcome: 'wrong',
    pointsDelta: newDelta,
    hostOverride: 'rejected',
  };

  if (game.phase === 'open-buzz') {
    const nextLockedOut: Record<string, boolean> = {
      ...(game.lockedOutPlayerIds ?? {}),
      [pid]: true,
    };
    const remainingEligible = getEligibleBuzzerPlayerIds(
      room.players ?? {},
      nextLockedOut,
    );
    if (remainingEligible.length === 0) {
      return {
        buzzerGame: finalizeBuzzerRound(
          { ...game, lockedOutPlayerIds: nextLockedOut },
          attempts,
          nextMatchScores,
          nextCorrectBuzzes,
          nextStealsCount,
          null,
          false,
          'all-missed',
        ),
        scores: nextRoomScores,
      };
    }

    return {
      buzzerGame: {
        ...game,
        lockedOutPlayerIds: nextLockedOut,
        attempts,
        matchScores: nextMatchScores,
        correctBuzzes: nextCorrectBuzzes,
        stealsCount: nextStealsCount,
      },
      scores: nextRoomScores,
    };
  }

  const prevSummary = game.roundSummary;
  const q = game.currentQuestion;
  const correctOptionText = stripParentheticalExtras(
    prevSummary?.correctOptionText ?? q.options[q.correctIndex] ?? q.options[0] ?? '',
  );
  const remainingCorrect = attempts.find((a) => a.outcome === 'correct') ?? null;

  return {
    buzzerGame: {
      ...game,
      attempts,
      matchScores: nextMatchScores,
      correctBuzzes: nextCorrectBuzzes,
      stealsCount: nextStealsCount,
      roundSummary: {
        roundNumber: game.roundNumber,
        correctIndex: prevSummary?.correctIndex ?? q.correctIndex,
        correctOptionText,
        explanation: prevSummary?.explanation ?? q.explanation,
        winnerId: remainingCorrect ? remainingCorrect.playerId : null,
        wasSteal: remainingCorrect ? remainingCorrect.isSteal : false,
        reason: remainingCorrect ? 'answered' : 'all-missed',
        attempts,
        pointsDelta: aggregateRoundPointsDelta(attempts),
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
    const lockedRoundMode =
      game.currentQuestion?.roundMode ??
      game.roundModes?.[Math.max(0, game.roundNumber - 1)] ??
      game.currentRoundMode ??
      'choices';
    return {
      buzzerGame: {
        ...game,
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

  // Shorter wait on steal opportunities since everyone already read the question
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
  question: TriviaQuestion,
  difficulty: BotDifficulty,
  roundMode: 'choices' | 'typing' = 'choices',
): { optionIndex?: number | null; text?: string } {
  const baseAccuracy =
    difficulty === 'hard' ? 0.84 : difficulty === 'medium' ? 0.62 : 0.38;
  const questionMod =
    question.difficulty === 'easy'
      ? 0.06
      : question.difficulty === 'hard'
        ? -0.08
        : 0;
  const finalAccuracy = Math.max(0.2, Math.min(0.92, baseAccuracy + questionMod));

  const isHit = Math.random() < finalAccuracy;
  const chosenIdx = isHit
    ? question.correctIndex
    : (() => {
        const wrongIndices = [0, 1, 2, 3].filter(
          (idx) => idx !== question.correctIndex,
        );
        return wrongIndices[Math.floor(Math.random() * wrongIndices.length)] ?? 0;
      })();

  if (roundMode === 'typing') {
    return { text: question.options[chosenIdx] ?? question.options[0] ?? '' };
  }
  return { optionIndex: chosenIdx };
}
