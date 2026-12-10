import closestJson from './closest.json';
import {
  normalizeSharedQuizCategoryId,
  SHARED_QUIZ_CATEGORIES,
  shuffleQuizItems,
  type SharedQuizCategoryMeta,
} from './quizCategories';
import { filterFreshQuizItems, normalizeQuizPromptText } from '../lib/quizDedupe';
import {
  filterPoolByQuizDifficulty,
  inferBalancedQuizDifficulty,
  normalizeConcreteDifficulty,
} from '../lib/quizDifficulty';
import type {
  ClosestDataEntry,
  MeenElaqrabDurationOption,
  MeenElaqrabQuestion,
  MeenElaqrabRoundsOption,
  MeenElaqrabSettings,
  QuizConcreteDifficulty,
  QuizDifficulty,
  SharedQuizCategoryId,
  SharedQuizConcreteCategoryId,
} from '../types/game';

export const DEFAULT_MEEN_ELAQRAB_SETTINGS: MeenElaqrabSettings = {
  totalRounds: 8,
  guessDurationSec: 25,
  category: 'mixed',
  difficulty: 'random',
  speedBonus: true,
  autoAdvanceSec: 5,
};

export const MEEN_ELAQRAB_ROUNDS_OPTIONS: MeenElaqrabRoundsOption[] = [5, 8, 12];

export const MEEN_ELAQRAB_DURATION_OPTIONS: MeenElaqrabDurationOption[] = [
  20, 25, 35,
];

const CLOSEST_CATEGORY_MAP: Record<string, SharedQuizConcreteCategoryId> = {
  'تاريخ': 'history-science',
  'علوم': 'history-science',
  'فضاء': 'history-science',
  'جغرافيا': 'geography-places',
  'رياضة': 'sports',
  'ثقافة عامة': 'culture-oddities',
};

const MIXED_CATEGORY_ALIASES = new Set([
  '',
  'mixed',
  'all',
  'random',
  'متنوع',
  'عشوائي',
  'الكل',
  'كل الفئات',
  'متنوع / عشوائي',
  'متنوع/عشوائي',
]);

export const CLOSEST_ENTRIES: ClosestDataEntry[] = (
  closestJson as ClosestDataEntry[]
)
  .filter(
    (entry) =>
      entry &&
      typeof entry.id === 'string' &&
      typeof entry.question === 'string' &&
      typeof entry.answer === 'number' &&
      Number.isFinite(entry.answer),
  )
  .map((entry) => ({
    id: entry.id.trim(),
    category: entry.category.trim(),
    question: entry.question.trim(),
    answer: entry.answer,
    unit: (entry.unit ?? '').trim(),
    funFact: (entry.funFact ?? '').trim(),
  }));

export const CLOSEST_ENTRY_BY_ID: Record<string, ClosestDataEntry> = Object.fromEntries(
  CLOSEST_ENTRIES.map((entry) => [entry.id, entry]),
);

const CLOSEST_DIFFICULTY_BY_ID: Record<string, QuizConcreteDifficulty> = Object.fromEntries(
  CLOSEST_ENTRIES.map((entry) => {
    const explicit = normalizeConcreteDifficulty(
      (entry as { difficulty?: unknown }).difficulty,
    );
    if (explicit) return [entry.id, explicit];
    const absVal = Math.abs(entry.answer);
    const isDecimal = !Number.isInteger(entry.answer);
    const isNegative = entry.answer < 0;
    let score = 46;
    if (absVal <= 50 && !isDecimal && !isNegative) score = 30;
    else if (absVal <= 300 && !isDecimal) score = 42;
    else if (absVal >= 1000 && absVal <= 2100 && !isDecimal) score = 54;
    else if (absVal >= 10000) score = 70;
    if (isDecimal) score += 14;
    if (isNegative) score += 12;
    return [entry.id, inferBalancedQuizDifficulty(entry.id, score)];
  }),
);

function mapClosestCategoryToShared(
  rawCategory: string,
): SharedQuizConcreteCategoryId {
  return (
    CLOSEST_CATEGORY_MAP[rawCategory.trim()] ??
    normalizeSharedQuizCategoryId(rawCategory)
  );
}

/**
 * Public-safe question bank without `answer` or `funFact` to prevent client/RTDB leaks before reveal.
 */
export const MEEN_ELAQRAB_QUESTIONS: MeenElaqrabQuestion[] = CLOSEST_ENTRIES.map(
  (entry) => {
    const isDecimal = !Number.isInteger(entry.answer);
    const isNegative = entry.answer < 0;
    const item: MeenElaqrabQuestion = {
      id: entry.id,
      categoryId: mapClosestCategoryToShared(entry.category),
      category: entry.category,
      prompt: entry.question,
      unit: entry.unit,
    };
    if (isDecimal) item.allowDecimal = true;
    if (isNegative) item.allowNegative = true;
    return item;
  },
);

const ACTIVE_CONCRETE_CATEGORIES = new Set<SharedQuizConcreteCategoryId>(
  MEEN_ELAQRAB_QUESTIONS.map((q) => q.categoryId),
);

export const MEEN_ELAQRAB_CATEGORIES: SharedQuizCategoryMeta[] =
  SHARED_QUIZ_CATEGORIES.filter(
    (cat) => cat.id === 'mixed' || ACTIVE_CONCRETE_CATEGORIES.has(cat.id),
  );

export function getClosestAnswerEntry(
  questionId: string | undefined,
): ClosestDataEntry | undefined {
  if (!questionId) return undefined;
  return CLOSEST_ENTRY_BY_ID[questionId];
}

function resolveClosestPool(
  category: SharedQuizCategoryId | string,
): MeenElaqrabQuestion[] {
  const trimmed = typeof category === 'string' ? category.trim() : '';
  const lower = trimmed.toLowerCase();

  if (MIXED_CATEGORY_ALIASES.has(lower)) {
    return MEEN_ELAQRAB_QUESTIONS;
  }

  // Exact Arabic sub-category match if passed directly (e.g. 'تاريخ', 'فضاء')
  if (CLOSEST_CATEGORY_MAP[trimmed]) {
    const directMatches = MEEN_ELAQRAB_QUESTIONS.filter(
      (q) => q.category === trimmed,
    );
    if (directMatches.length > 0) return directMatches;
  }

  const normalizedShared = normalizeSharedQuizCategoryId(category);
  if (normalizedShared === 'mixed') {
    return MEEN_ELAQRAB_QUESTIONS;
  }

  const filtered = MEEN_ELAQRAB_QUESTIONS.filter(
    (q) => q.categoryId === normalizedShared,
  );
  return filtered.length > 0 ? filtered : MEEN_ELAQRAB_QUESTIONS;
}

export function pickMeenElaqrabDeck(
  category: SharedQuizCategoryId | string,
  count: number,
  excludeIds: string[] = [],
  excludePrompts: string[] = [],
  difficulty: QuizDifficulty = 'random',
): {
  selected: MeenElaqrabQuestion[];
  nextUsedIds: string[];
  recycledPrompts: string[];
} {
  const categoryPool = resolveClosestPool(category);
  const pool = filterPoolByQuizDifficulty(
    categoryPool,
    difficulty,
    (q) => CLOSEST_DIFFICULTY_BY_ID[q.id],
    count,
  );
  const poolIdSet = new Set(pool.map((q) => q.id));
  const poolPromptSet = new Set(
    pool.map((q) => normalizeQuizPromptText(q.prompt)).filter(Boolean),
  );

  const normalizedExcludeIds = excludeIds.filter(
    (id): id is string => typeof id === 'string' && id.trim().length > 0,
  );
  const usedIdSet = new Set(normalizedExcludeIds);

  const filterCandidates = (
    blockedIds: Set<string>,
    blockedPrompts: string[],
  ): MeenElaqrabQuestion[] => {
    const byId = pool.filter((q) => !blockedIds.has(q.id));
    return filterFreshQuizItems(byId, blockedPrompts, (q) => q.prompt);
  };

  let available = filterCandidates(usedIdSet, excludePrompts);
  if (available.length === 0) {
    // Only reset/recycle when the entire selected category pool is exhausted
    available = filterCandidates(new Set<string>(), []);
  }

  const picked: MeenElaqrabQuestion[] = [];
  const pickedPromptNorms = new Set<string>();
  const recycledPromptNorms = new Set<string>();
  let recycledPool = false;

  const pushUnique = (item: MeenElaqrabQuestion) => {
    const norm = normalizeQuizPromptText(item.prompt);
    if (!norm || pickedPromptNorms.has(norm)) return false;
    pickedPromptNorms.add(norm);
    picked.push(item);
    return true;
  };

  for (const item of shuffleQuizItems(available)) {
    if (picked.length >= count) break;
    pushUnique(item);
  }

  if (picked.length < count && pool.length > picked.length) {
    recycledPool = true;
    const pickedIds = new Set(picked.map((q) => q.id));
    const fallbackPool = shuffleQuizItems(
      pool.filter((q) => !pickedIds.has(q.id)),
    );
    for (const item of fallbackPool) {
      if (picked.length >= count) break;
      pushUnique(item);
    }
  }

  const wasAlreadyResetBeforeStart = available.length === pool.length;
  const resetHistoryForPool = recycledPool || wasAlreadyResetBeforeStart;

  const nextUsedBase = resetHistoryForPool
    ? normalizedExcludeIds.filter((id) => !poolIdSet.has(id))
    : normalizedExcludeIds;

  if (resetHistoryForPool) {
    for (const p of poolPromptSet) {
      recycledPromptNorms.add(p);
    }
  }

  const nextUsedIds = Array.from(
    new Set([...nextUsedBase, ...picked.map((q) => q.id)]),
  ).slice(-1500);

  return {
    selected: picked,
    nextUsedIds,
    recycledPrompts: Array.from(recycledPromptNorms),
  };
}
