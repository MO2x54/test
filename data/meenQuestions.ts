import minFinaJson from './minFina.json';
import { shuffleQuizItems } from './quizCategories';
import { filterFreshQuizItems, normalizeQuizPromptText } from '../lib/quizDedupe';
import type {
  MeenCategoryId,
  MeenConcreteCategoryId,
  MeenDataEntry,
  MeenQuestion,
  MeenRoundsOption,
  MeenSettings,
} from '../types/game';

export interface MeenCategoryMeta {
  id: MeenCategoryId;
  label: string;
  shortDesc: string;
}

export const MEEN_CATEGORIES: MeenCategoryMeta[] = [
  { id: 'mixed', label: 'متنوع / عشوائي', shortDesc: 'مزيج من كل التصنيفات' },
  { id: 'travel', label: 'سفر وطلعات', shortDesc: 'مواقف الرحلات والخروجات' },
  { id: 'food', label: 'أكل ومطاعم', shortDesc: 'كافيهات ومطاعم وطبخ' },
  { id: 'games', label: 'ألعاب وسهرات', shortDesc: 'تحديات القعدة والضحك' },
  { id: 'forgetful', label: 'نسيان وتأخير', shortDesc: 'مواعيد ونسيان طريف' },
  { id: 'daily', label: 'مواقف يومية', shortDesc: 'طرائف اليوم والمواقف العفوية' },
  { id: 'pranks', label: 'طيبة ومقالب', shortDesc: 'القلب الطيب والمقالب الخفيفة' },
];

export const MEEN_ROUNDS_OPTIONS: MeenRoundsOption[] = [5, 8, 10];

export const DEFAULT_MEEN_SETTINGS: MeenSettings = {
  totalRounds: 8,
  category: 'mixed',
  autoAdvanceSec: 0,
};

export const MEEN_VOTING_SECONDS = 25;

const MEEN_CATEGORY_MAP: Record<string, MeenConcreteCategoryId> = {
  'سفر وطلعات': 'travel',
  'أكل ومطاعم': 'food',
  'اكل ومطاعم': 'food',
  'ألعاب وسهرات': 'games',
  'العاب وسهرات': 'games',
  'نسيان وتأخير': 'forgetful',
  'نسيان وتاخير': 'forgetful',
  'مواقف يومية': 'daily',
  'مواقف يوميه': 'daily',
  'طيبة ومقالب': 'pranks',
  'طيبه ومقالب': 'pranks',
};

export function normalizeMeenCategoryId(val: unknown): MeenCategoryId {
  if (
    val === 'mixed' ||
    val === 'travel' ||
    val === 'food' ||
    val === 'games' ||
    val === 'forgetful' ||
    val === 'daily' ||
    val === 'pranks'
  ) {
    return val;
  }
  if (val === 'funny') return 'pranks';
  if (val === 'bold') return 'games';
  if (val === 'friends') return 'daily';
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (MEEN_CATEGORY_MAP[trimmed]) return MEEN_CATEGORY_MAP[trimmed];
  }
  return DEFAULT_MEEN_SETTINGS.category;
}

export const MEEN_ENTRIES: MeenDataEntry[] = (minFinaJson as MeenDataEntry[])
  .filter(
    (entry) =>
      entry &&
      typeof entry.id === 'string' &&
      typeof entry.prompt === 'string' &&
      entry.prompt.trim().length > 0,
  )
  .map((entry) => ({
    id: entry.id.trim(),
    category: (entry.category ?? 'مواقف يومية').trim(),
    prompt: entry.prompt.trim(),
  }));

export const MEEN_QUESTIONS: MeenQuestion[] = MEEN_ENTRIES.map((entry) => {
  const mapped = normalizeMeenCategoryId(entry.category);
  return {
    id: entry.id,
    category: mapped === 'mixed' ? 'daily' : mapped,
    text: entry.prompt,
  };
});

export function getMeenCategoryLabel(categoryId: MeenCategoryId | string): string {
  const normalized = normalizeMeenCategoryId(categoryId);
  return MEEN_CATEGORIES.find((c) => c.id === normalized)?.label ?? 'متنوع / عشوائي';
}

export function getMeenConcreteCategoryLabel(
  categoryId: MeenConcreteCategoryId | string,
): string {
  return getMeenCategoryLabel(categoryId);
}

export function buildMeenQuestionDeck(
  category: MeenCategoryId | string,
  totalRounds: number,
  usedQuestionIds: string[] = [],
  excludePrompts: string[] = [],
): {
  deck: MeenQuestion[];
  nextUsedIds: string[];
  recycledPrompts: string[];
} {
  const normalizedCat = normalizeMeenCategoryId(category);
  const categoryPool =
    normalizedCat === 'mixed'
      ? MEEN_QUESTIONS
      : MEEN_QUESTIONS.filter((q) => q.category === normalizedCat);

  const basePool = categoryPool.length > 0 ? categoryPool : MEEN_QUESTIONS;
  const poolIdSet = new Set(basePool.map((q) => q.id));
  const poolPromptSet = new Set(
    basePool.map((q) => normalizeQuizPromptText(q.text)).filter(Boolean),
  );

  const normalizedExcludeIds = usedQuestionIds.filter(
    (id): id is string => typeof id === 'string' && id.trim().length > 0,
  );
  const usedIdSet = new Set(normalizedExcludeIds);

  const filterCandidates = (
    blockedIds: Set<string>,
    blockedPrompts: string[],
  ): MeenQuestion[] => {
    const byId = basePool.filter((q) => !blockedIds.has(q.id));
    return filterFreshQuizItems(byId, blockedPrompts, (q) => q.text);
  };

  let available = filterCandidates(usedIdSet, excludePrompts);
  if (available.length === 0) {
    // Only reset/recycle when the entire selected category pool is exhausted
    available = filterCandidates(new Set<string>(), []);
  }

  const desiredCount = Math.max(1, Math.min(totalRounds, 50));
  const picked: MeenQuestion[] = [];
  const pickedPromptNorms = new Set<string>();
  let recycledPool = false;

  const pushUnique = (item: MeenQuestion) => {
    const norm = normalizeQuizPromptText(item.text);
    if (!norm || pickedPromptNorms.has(norm)) return false;
    pickedPromptNorms.add(norm);
    picked.push(item);
    return true;
  };

  for (const item of shuffleQuizItems(available)) {
    if (picked.length >= desiredCount) break;
    pushUnique(item);
  }

  if (picked.length < desiredCount && basePool.length > picked.length) {
    recycledPool = true;
    const pickedIds = new Set(picked.map((q) => q.id));
    const fallbackPool = shuffleQuizItems(
      basePool.filter((q) => !pickedIds.has(q.id)),
    );
    for (const item of fallbackPool) {
      if (picked.length >= desiredCount) break;
      pushUnique(item);
    }
  }

  const wasAlreadyResetBeforeStart = available.length === basePool.length;
  const resetHistoryForPool = recycledPool || wasAlreadyResetBeforeStart;

  const nextUsedBase = resetHistoryForPool
    ? normalizedExcludeIds.filter((id) => !poolIdSet.has(id))
    : normalizedExcludeIds;

  const recycledPrompts = resetHistoryForPool ? Array.from(poolPromptSet) : [];
  const nextUsedIds = Array.from(
    new Set([...nextUsedBase, ...picked.map((q) => q.id)]),
  ).slice(-1500);

  return {
    deck: picked,
    nextUsedIds,
    recycledPrompts,
  };
}

export function getMostVotedTitle(category: MeenCategoryId | string): string {
  switch (normalizeMeenCategoryId(category)) {
    case 'travel':
      return 'بطل الرحلات ونجوم السفر في الشلّة';
    case 'food':
      return 'ذوّيق الأكل ونجم العزومات في القعدة';
    case 'games':
      return 'نجم التحديات والسهرات بلا منازع';
    case 'forgetful':
      return 'بطل المواقف الطريفة والنسيان العفوي';
    case 'daily':
      return 'أشهر شخصية في مواقفنا اليومية';
    case 'pranks':
      return 'صاحب القلب الطيب وروح الدعابة في الشلّة';
    default:
      return 'نجم اللمّة وأكتر واحد عليه العين';
  }
}
