import { normalizeQuizPromptText } from '../lib/quizDedupe';
import type {
  SharedQuizCategoryId,
  SharedQuizConcreteCategoryId,
} from '../types/game';

export interface SharedQuizCategoryMeta {
  id: SharedQuizCategoryId;
  label: string;
  shortDesc: string;
}

export const SHARED_CONCRETE_CATEGORIES: {
  id: SharedQuizConcreteCategoryId;
  label: string;
  shortDesc: string;
}[] = [
  {
    id: 'history-science',
    label: 'التاريخ والعلوم',
    shortDesc: 'اختراعات وعلماء وأحداث تاريخية وفضاء',
  },
  {
    id: 'geography-places',
    label: 'الجغرافيا والأماكن',
    shortDesc: 'دول ومعالم وأنهار ومحيطات ومدن',
  },
  {
    id: 'sports',
    label: 'الرياضة',
    shortDesc: 'بطولات وأساطير وملاعب وأرقام رياضية',
  },
  {
    id: 'arts-media',
    label: 'الفن والسينما والأدب',
    shortDesc: 'أدب وموسيقى وسينما ولوحات خالدة',
  },
  {
    id: 'culture-oddities',
    label: 'الثقافة العامة والغرائب',
    shortDesc: 'لغات وقوانين وطرائف ومعلومات يومية',
  },
  {
    id: 'games-characters',
    label: 'الألعاب والشخصيات',
    shortDesc: 'ألعاب وأبطال وأنمي وشخصيات شهيرة',
  },
  {
    id: 'nature-animals',
    label: 'الطبيعة والحيوانات',
    shortDesc: 'حيوانات برية وبحرية وطيور وظواهر طبيعية',
  },
];

export const SHARED_QUIZ_CATEGORIES: SharedQuizCategoryMeta[] = [
  {
    id: 'mixed',
    label: 'متنوع / عشوائي',
    shortDesc: 'مزيج من كل الفئات',
  },
  ...SHARED_CONCRETE_CATEGORIES,
];

const CATEGORY_LABEL_MAP: Record<string, string> = Object.fromEntries(
  SHARED_QUIZ_CATEGORIES.map((c) => [c.id, c.label]),
);

const LEGACY_CATEGORY_MAP: Record<string, SharedQuizCategoryId> = {
  mixed: 'mixed',
  all: 'mixed',
  random: 'mixed',
  'متنوع': 'mixed',
  'عشوائي': 'mixed',
  'الكل': 'mixed',
  'كل الفئات': 'mixed',
  'متنوع / عشوائي': 'mixed',
  'متنوع/عشوائي': 'mixed',
  historical: 'history-science',
  celebrities: 'sports',
  fictional: 'games-characters',
  objects: 'geography-places',
  animals: 'nature-animals',
};

export function normalizeSharedQuizCategoryId(
  raw: string | null | undefined,
): SharedQuizCategoryId {
  if (!raw || typeof raw !== 'string') return 'mixed';
  const trimmed = raw.trim();
  if (!trimmed) return 'mixed';
  if (trimmed in CATEGORY_LABEL_MAP) {
    return trimmed as SharedQuizCategoryId;
  }
  const lower = trimmed.toLowerCase();
  return LEGACY_CATEGORY_MAP[trimmed] ?? LEGACY_CATEGORY_MAP[lower] ?? 'mixed';
}

export function normalizeSharedConcreteCategoryId(
  raw: string | null | undefined,
): SharedQuizConcreteCategoryId {
  const norm = normalizeSharedQuizCategoryId(raw);
  return norm === 'mixed' ? 'culture-oddities' : norm;
}

export function getSharedQuizCategoryLabel(
  category: string | null | undefined,
): string {
  const norm = normalizeSharedQuizCategoryId(category);
  if (norm === 'mixed') return 'متنوع / عشوائي';
  return CATEGORY_LABEL_MAP[norm] ?? 'متنوع / عشوائي';
}

export function shuffleQuizItems<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface CategorizedQuizItem {
  id: string;
  categoryId: SharedQuizConcreteCategoryId;
}

/**
 * Picks a non-repeating deck of items matching `category` ('mixed' or concrete category).
 * Automatically recycles only the filtered pool when exhausted, and safely backfills if needed.
 */
export function pickCategorizedDeck<T extends CategorizedQuizItem>(params: {
  items: T[];
  category: SharedQuizCategoryId;
  count: number;
  usedIds?: string[];
  excludePrompts?: string[];
  getPromptText?: (item: T) => string;
}): { deck: T[]; nextUsedIds: string[] } {
  const { items, count, usedIds = [], excludePrompts = [], getPromptText } = params;
  const normCat = normalizeSharedQuizCategoryId(params.category);

  const filtered =
    normCat === 'mixed'
      ? items
      : items.filter((item) => item.categoryId === normCat);

  const primaryPool = filtered.length > 0 ? filtered : items;
  const usedSet = new Set(usedIds);
  const usedPromptSet = new Set(
    excludePrompts.map(normalizeQuizPromptText).filter(Boolean),
  );

  const isAlreadyUsed = (item: T) => {
    if (usedSet.has(item.id)) return true;
    if (getPromptText && usedPromptSet.size > 0) {
      const norm = normalizeQuizPromptText(getPromptText(item));
      if (norm && usedPromptSet.has(norm)) return true;
    }
    return false;
  };

  const unused = primaryPool.filter((item) => !isAlreadyUsed(item));

  let chosen: T[] = [];
  let baseUsed = [...usedIds];

  if (unused.length >= count) {
    chosen = shuffleQuizItems(unused).slice(0, count);
  } else {
    // Take remaining unused items first, then reset history for this pool to avoid deadlocks
    const poolIds = new Set(primaryPool.map((i) => i.id));
    baseUsed = baseUsed.filter((id) => !poolIds.has(id));

    const unusedIdsSet = new Set(unused.map((i) => i.id));
    const recycled = shuffleQuizItems(
      primaryPool.filter((i) => !unusedIdsSet.has(i.id)),
    );
    chosen = [...shuffleQuizItems(unused), ...recycled].slice(0, count);

    if (chosen.length < count) {
      const chosenIds = new Set(chosen.map((c) => c.id));
      const extras = shuffleQuizItems(items.filter((i) => !chosenIds.has(i.id)));
      chosen = [...chosen, ...extras].slice(0, Math.min(count, items.length));
    }
  }

  const nextUsedIds = Array.from(
    new Set([...baseUsed, ...chosen.map((c) => c.id)]),
  ).slice(-1500);

  return { deck: chosen, nextUsedIds };
}
