import { filterFreshQuizItems } from '../lib/quizDedupe';
import { filterPoolByQuizDifficulty } from '../lib/quizDifficulty';
import flagsJson from './flags.json';
import type {
  FlagsAnswerMode,
  FlagsCategoryId,
  FlagsQuestion,
  FlagsSettings,
  QuizDifficulty,
} from '../types/game';

export interface RawFlagQuestionRecord {
  id: string;
  category: string;
  questionType: 'identify' | 'clue' | 'similar';
  flagCode: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  answer: string;
  acceptedAnswers: string[];
  capital: string;
  continent: string;
  region: 'arab' | 'world';
  difficulty: 'easy' | 'medium' | 'hard';
  fact: string;
}

export interface FlagItem {
  id: string;
  code: string;
  nameAr: string;
  acceptedAliases: string[];
  region: 'arab' | 'world';
  continent: string;
  capital: string;
  difficulty: 'easy' | 'medium' | 'hard';
  fact: string;
  lookalikes?: string[];
}

export interface FlagsCategoryOption {
  id: FlagsCategoryId;
  label: string;
  shortLabel: string;
}

export const FLAGS_CATEGORIES: FlagsCategoryOption[] = [
  { id: 'all', label: 'متنوع — كل الفئات', shortLabel: 'متنوع' },
  { id: 'arab', label: 'دول عربية', shortLabel: 'دول عربية' },
  { id: 'asia', label: 'آسيا', shortLabel: 'آسيا' },
  { id: 'europe', label: 'أوروبا', shortLabel: 'أوروبا' },
  { id: 'africa', label: 'أفريقيا', shortLabel: 'أفريقيا' },
  { id: 'americas_oceania', label: 'الأمريكتين وأوقيانوسيا', shortLabel: 'الأمريكتين وأوقيانوسيا' },
  { id: 'similar', label: 'أعلام متشابهة', shortLabel: 'أعلام متشابهة' },
];

export interface FlagsAnswerModeOption {
  id: FlagsAnswerMode;
  label: string;
  shortLabel: string;
}

export const FLAGS_ANSWER_MODES: FlagsAnswerModeOption[] = [
  { id: 'choices', label: 'اختيارات سريعة (٤ دول)', shortLabel: 'اختيارات' },
  { id: 'typing', label: 'كتابة اسم الدولة', shortLabel: 'كتابة' },
  { id: 'mixed', label: 'متنوع (اختيارات وكتابة)', shortLabel: 'متنوع' },
];

export const DEFAULT_FLAGS_SETTINGS: FlagsSettings = {
  totalRounds: 10,
  questionDurationSec: 20,
  category: 'all',
  answerMode: 'choices',
  difficulty: 'random',
  speedBonus: true,
  autoAdvanceSec: 0,
};

export function normalizeFlagsCategoryId(raw: unknown): FlagsCategoryId {
  if (
    raw === 'all' ||
    raw === 'arab' ||
    raw === 'asia' ||
    raw === 'europe' ||
    raw === 'africa' ||
    raw === 'americas_oceania' ||
    raw === 'similar' ||
    raw === 'world' ||
    raw === 'challenging'
  ) {
    return raw;
  }
  return 'all';
}

export function normalizeFlagsAnswerMode(raw: unknown): FlagsAnswerMode {
  if (raw === 'choices' || raw === 'typing' || raw === 'mixed') return raw;
  return 'choices';
}

export function getFlagsCategoryLabel(id: FlagsCategoryId): string {
  if (id === 'world') return 'أعلام العالم';
  if (id === 'challenging') return 'أعلام متشابهة وصعبة';
  return FLAGS_CATEGORIES.find((c) => c.id === id)?.label ?? 'متنوع — كل الفئات';
}

export function getFlagsAnswerModeLabel(id: FlagsAnswerMode): string {
  return FLAGS_ANSWER_MODES.find((m) => m.id === id)?.label ?? 'اختيارات سريعة (٤ دول)';
}

const VALID_QUESTIONS: RawFlagQuestionRecord[] = (flagsJson as RawFlagQuestionRecord[]).filter(
  (item): item is RawFlagQuestionRecord =>
    Boolean(
      item &&
        typeof item.id === 'string' &&
        typeof item.flagCode === 'string' &&
        typeof item.question === 'string' &&
        typeof item.answer === 'string' &&
        Array.isArray(item.options) &&
        item.options.length === 4 &&
        typeof item.correctIndex === 'number' &&
        item.correctIndex >= 0 &&
        item.correctIndex <= 3,
    ),
);

export const FLAGS_QUESTIONS_BANK: RawFlagQuestionRecord[] = VALID_QUESTIONS;

const QUESTIONS_BY_ID = new Map<string, RawFlagQuestionRecord>();
for (const q of FLAGS_QUESTIONS_BANK) {
  QUESTIONS_BY_ID.set(q.id, q);
}

// Deduplicated country catalog derived directly from local flags.json
const uniqueCountryMap = new Map<string, FlagItem>();
for (const q of FLAGS_QUESTIONS_BANK) {
  if (!uniqueCountryMap.has(q.flagCode)) {
    uniqueCountryMap.set(q.flagCode, {
      id: q.id,
      code: q.flagCode,
      nameAr: q.answer,
      acceptedAliases: q.acceptedAnswers ?? [q.answer],
      region: q.region === 'arab' ? 'arab' : 'world',
      continent: q.continent,
      capital: q.capital,
      difficulty: q.difficulty,
      fact: q.fact,
    });
  }
}

export const FLAGS_BANK: FlagItem[] = Array.from(uniqueCountryMap.values());

export function getFlagQuestionRecordById(
  id: string | undefined,
): RawFlagQuestionRecord | undefined {
  if (!id) return undefined;
  return QUESTIONS_BY_ID.get(id);
}

export function getFlagCodeByQuestionId(
  id: string | undefined,
  fallbackCode?: string,
): string {
  const found = getFlagQuestionRecordById(id);
  if (found?.flagCode) return found.flagCode;
  return fallbackCode ?? '';
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getFlagsPoolByCategory(
  category: FlagsCategoryId,
): RawFlagQuestionRecord[] {
  switch (category) {
    case 'arab':
      return FLAGS_QUESTIONS_BANK.filter((q) => q.category === 'دول عربية');
    case 'asia':
      return FLAGS_QUESTIONS_BANK.filter((q) => q.category === 'آسيا');
    case 'europe':
      return FLAGS_QUESTIONS_BANK.filter((q) => q.category === 'أوروبا');
    case 'africa':
      return FLAGS_QUESTIONS_BANK.filter((q) => q.category === 'أفريقيا');
    case 'americas_oceania':
      return FLAGS_QUESTIONS_BANK.filter(
        (q) => q.category === 'الأمريكتين وأوقيانوسيا',
      );
    case 'similar':
      return FLAGS_QUESTIONS_BANK.filter((q) => q.category === 'أعلام متشابهة');
    case 'world':
      return FLAGS_QUESTIONS_BANK.filter((q) => q.region === 'world');
    case 'challenging':
      return FLAGS_QUESTIONS_BANK.filter(
        (q) => q.category === 'أعلام متشابهة' || q.difficulty === 'hard',
      );
    case 'all':
    default:
      return FLAGS_QUESTIONS_BANK;
  }
}

export function recordToFlagsQuestion(
  rec: RawFlagQuestionRecord,
  roundMode: 'choices' | 'typing',
): FlagsQuestion {
  const safeOptions: [string, string, string, string] = [
    rec.options[0],
    rec.options[1],
    rec.options[2],
    rec.options[3],
  ];
  return {
    id: rec.id,
    code: rec.flagCode,
    nameAr: rec.answer,
    acceptedAliases: Array.isArray(rec.acceptedAnswers)
      ? rec.acceptedAnswers
      : [rec.answer],
    region: rec.region === 'arab' ? 'arab' : 'world',
    continent: rec.continent,
    capital: rec.capital,
    difficulty: rec.difficulty,
    roundMode,
    options: safeOptions,
    correctIndex: rec.correctIndex,
    fact: rec.fact,
    prompt: rec.question,
    categoryLabel: rec.category,
    questionType: rec.questionType,
  };
}

/**
 * Picks a shuffled, non-repeating deck directly from local data/flags.json.
 * Respects both ID-based and normalized-prompt room history and avoids showing
 * the same flag twice inside a single match whenever pool size allows.
 */
export function pickFlagsQuestionDeck(
  category: FlagsCategoryId,
  totalRounds: number,
  answerMode: FlagsAnswerMode,
  usedFlagIds: string[] = [],
  excludePrompts?: string[],
  difficulty: QuizDifficulty = 'random',
): {
  deck: FlagsQuestion[];
  nextUsedIds: string[];
  recycledPool: boolean;
  recycledPrompts: string[];
} {
  const pool = getFlagsPoolByCategory(category);
  const baseCategoryPool = pool.length > 0 ? pool : FLAGS_QUESTIONS_BANK;
  const safePool = filterPoolByQuizDifficulty(
    baseCategoryPool,
    difficulty,
    (q) => q.difficulty,
    totalRounds,
  );
  const count = Math.max(1, Math.min(totalRounds, safePool.length));

  const usedSet = new Set(usedFlagIds);
  const unusedById = safePool.filter((q) => !usedSet.has(q.id));
  const freshByBoth = filterFreshQuizItems(
    unusedById,
    excludePrompts,
    (q) => q.question,
    (q) => [q.id],
  );
  const freshByPrompt =
    freshByBoth.length >= count
      ? freshByBoth
      : filterFreshQuizItems(
          safePool,
          excludePrompts,
          (q) => q.question,
          (q) => [q.id],
        );

  const chosen: RawFlagQuestionRecord[] = [];
  const chosenIds = new Set<string>();
  const chosenCodes = new Set<string>();
  let recycledPool = false;

  const takeFrom = (candidates: RawFlagQuestionRecord[], preferDistinctCode: boolean) => {
    for (const item of shuffleArray(candidates)) {
      if (chosen.length >= count) break;
      if (chosenIds.has(item.id)) continue;
      if (preferDistinctCode && chosenCodes.has(item.flagCode)) continue;
      chosen.push(item);
      chosenIds.add(item.id);
      chosenCodes.add(item.flagCode);
    }
  };

  // Tier 1: Completely fresh (never seen by ID or prompt in this room), distinct flags first
  takeFrom(freshByBoth, true);
  if (chosen.length < count) takeFrom(freshByBoth, false);

  // Tier 2: Unused by ID in this room
  if (chosen.length < count) takeFrom(unusedById, true);
  if (chosen.length < count) takeFrom(unusedById, false);

  // Tier 3: Fresh by prompt if IDs ran out
  if (chosen.length < count) {
    recycledPool = true;
    takeFrom(freshByPrompt, true);
    if (chosen.length < count) takeFrom(freshByPrompt, false);
  }

  // Tier 4: Full pool recycle once every entry in the selected category has been played
  if (chosen.length < count) {
    recycledPool = true;
    takeFrom(safePool, true);
    if (chosen.length < count) takeFrom(safePool, false);
  }

  // Final shuffle so categories/difficulties are naturally mixed
  const orderedChosen = shuffleArray(chosen);

  const deck: FlagsQuestion[] = orderedChosen.map((rec, idx) => {
    const roundMode: 'choices' | 'typing' =
      answerMode === 'choices'
        ? 'choices'
        : answerMode === 'typing'
          ? 'typing'
          : idx % 2 === 0
            ? 'choices'
            : 'typing';

    return recordToFlagsQuestion(rec, roundMode);
  });

  const poolIdSet = new Set(safePool.map((q) => q.id));
  const baseUsed = recycledPool
    ? usedFlagIds.filter((id) => !poolIdSet.has(id))
    : usedFlagIds;

  const maxTracked = Math.max(FLAGS_QUESTIONS_BANK.length + 300, 1000);
  const nextUsedIds = Array.from(
    new Set([...baseUsed, ...orderedChosen.map((q) => q.id)]),
  ).slice(-maxTracked);

  const recycledPrompts = recycledPool
    ? safePool.flatMap((q) => [q.question, q.id])
    : [];

  return {
    deck,
    nextUsedIds,
    recycledPool,
    recycledPrompts,
  };
}
