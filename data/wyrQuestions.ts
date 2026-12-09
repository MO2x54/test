import loKhayartakJson from './loKhayartak.json';
import { shuffleQuizItems } from './quizCategories';
import { filterFreshQuizItems, normalizeQuizPromptText } from '../lib/quizDedupe';
import type {
  WyrCategoryId,
  WyrConcreteCategoryId,
  WyrDataEntry,
  WyrDurationOption,
  WyrQuestion,
  WyrRoundsOption,
  WyrSettings,
} from '../types/game';

export const WYR_CATEGORIES: { id: WyrCategoryId; label: string }[] = [
  { id: 'mixed', label: 'متنوع / عشوائي' },
  { id: 'daily', label: 'مواقف يومية' },
  { id: 'food', label: 'أكل ومشروبات' },
  { id: 'travel', label: 'سفر ومغامرات' },
  { id: 'challenges', label: 'تحديات وألعاب' },
  { id: 'powers', label: 'خيال وقوى' },
  { id: 'social', label: 'اجتماعي وطريف' },
];

export const WYR_ROUNDS_OPTIONS: WyrRoundsOption[] = [5, 8, 10];

export const WYR_DURATION_OPTIONS: WyrDurationOption[] = [15, 25, 35];

export const DEFAULT_WYR_SETTINGS: WyrSettings = {
  totalRounds: 10,
  votingDurationSec: 20,
  category: 'mixed',
  speedBonus: true,
  autoAdvanceSec: 0,
};

const WYR_CATEGORY_MAP: Record<string, WyrConcreteCategoryId> = {
  'مواقف يومية': 'daily',
  'مواقف يوميه': 'daily',
  'أكل ومشروبات': 'food',
  'اكل ومشروبات': 'food',
  'سفر ومغامرات': 'travel',
  'تحديات وألعاب': 'challenges',
  'تحديات والعاب': 'challenges',
  'خيال وقوى': 'powers',
  'اجتماعي وطريف': 'social',
};

export function normalizeWyrCategoryId(val: unknown): WyrCategoryId {
  if (
    val === 'mixed' ||
    val === 'daily' ||
    val === 'food' ||
    val === 'travel' ||
    val === 'challenges' ||
    val === 'powers' ||
    val === 'social'
  ) {
    return val;
  }
  if (val === 'all') return 'mixed';
  if (val === 'funny') return 'social';
  if (val === 'dilemma') return 'powers';
  if (val === 'hangout') return 'challenges';
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (WYR_CATEGORY_MAP[trimmed]) return WYR_CATEGORY_MAP[trimmed];
  }
  return DEFAULT_WYR_SETTINGS.category;
}

export function getWyrCategoryLabel(
  category: WyrCategoryId | WyrConcreteCategoryId | 'custom' | string,
): string {
  if (category === 'custom') return 'سؤال من اللاعبين';
  const normalized = normalizeWyrCategoryId(category);
  return WYR_CATEGORIES.find((c) => c.id === normalized)?.label ?? 'متنوع / عشوائي';
}

export const WYR_ENTRIES: WyrDataEntry[] = (loKhayartakJson as WyrDataEntry[])
  .filter(
    (entry) =>
      entry &&
      typeof entry.id === 'string' &&
      typeof entry.optionA === 'string' &&
      typeof entry.optionB === 'string' &&
      entry.optionA.trim().length > 0 &&
      entry.optionB.trim().length > 0,
  )
  .map((entry) => ({
    id: entry.id.trim(),
    category: (entry.category ?? 'مواقف يومية').trim(),
    optionA: entry.optionA.trim(),
    optionB: entry.optionB.trim(),
  }));

export const WYR_QUESTIONS: WyrQuestion[] = WYR_ENTRIES.map((entry) => {
  const mapped = normalizeWyrCategoryId(entry.category);
  return {
    id: entry.id,
    category: mapped === 'mixed' ? 'daily' : mapped,
    optionA: entry.optionA,
    optionB: entry.optionB,
  };
});

export function formatWyrPromptKey(q: Pick<WyrQuestion, 'optionA' | 'optionB'>): string {
  return `${q.optionA} | ${q.optionB}`;
}

export function buildWyrQuestionDeck(
  category: WyrCategoryId | string,
  count: number,
  usedIds: string[] = [],
  customQuestions: WyrQuestion[] = [],
  excludePrompts: string[] = [],
): {
  deck: WyrQuestion[];
  nextUsedIds: string[];
  recycledPrompts: string[];
} {
  const normalizedCat = normalizeWyrCategoryId(category);
  const categoryPool =
    normalizedCat === 'mixed'
      ? WYR_QUESTIONS
      : WYR_QUESTIONS.filter((q) => q.category === normalizedCat);

  const basePool = categoryPool.length > 0 ? categoryPool : WYR_QUESTIONS;
  const poolIdSet = new Set(basePool.map((q) => q.id));
  const poolPromptSet = new Set(
    basePool.map((q) => normalizeQuizPromptText(formatWyrPromptKey(q))).filter(Boolean),
  );

  const normalizedExcludeIds = usedIds.filter(
    (id): id is string => typeof id === 'string' && id.trim().length > 0,
  );
  const usedIdSet = new Set(normalizedExcludeIds);
  const usedPromptSet = new Set(
    excludePrompts.map(normalizeQuizPromptText).filter(Boolean),
  );

  const isCustomUsed = (q: WyrQuestion) =>
    usedIdSet.has(q.id) ||
    usedPromptSet.has(normalizeQuizPromptText(formatWyrPromptKey(q)));

  const freshCustom = customQuestions.filter((q) => !isCustomUsed(q));
  const usedCustom = customQuestions.filter((q) => isCustomUsed(q));

  const filterCandidates = (
    blockedIds: Set<string>,
    blockedPrompts: string[],
  ): WyrQuestion[] => {
    const byId = basePool.filter((q) => !blockedIds.has(q.id));
    return filterFreshQuizItems(byId, blockedPrompts, formatWyrPromptKey);
  };

  let available = filterCandidates(usedIdSet, excludePrompts);
  if (available.length === 0) {
    // Only reset/recycle when the entire selected category pool is exhausted
    available = filterCandidates(new Set<string>(), []);
  }

  const desiredCount = Math.max(1, Math.min(count, 45));
  const picked: WyrQuestion[] = [];
  const pickedPromptNorms = new Set<string>();
  let recycledPool = false;

  const pushUnique = (item: WyrQuestion) => {
    const norm = normalizeQuizPromptText(formatWyrPromptKey(item));
    if (!norm || pickedPromptNorms.has(norm)) return false;
    pickedPromptNorms.add(norm);
    picked.push(item);
    return true;
  };

  // Prioritize unused player-submitted custom questions first!
  for (const item of freshCustom) {
    if (picked.length >= desiredCount) break;
    pushUnique(item);
  }

  for (const item of shuffleQuizItems(available)) {
    if (picked.length >= desiredCount) break;
    pushUnique(item);
  }

  if (picked.length < desiredCount && basePool.length > 0) {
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

  if (picked.length < desiredCount && usedCustom.length > 0) {
    for (const item of usedCustom) {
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

export function pickWyrQuestionDeck(
  category: WyrCategoryId,
  count: number,
  usedIds: string[] = [],
  customQuestions: WyrQuestion[] = [],
  excludePrompts: string[] = [],
): WyrQuestion[] {
  return buildWyrQuestionDeck(
    category,
    count,
    usedIds,
    customQuestions,
    excludePrompts,
  ).deck;
}
