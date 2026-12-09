import proverbsJson from './proverbs.json';
import { shuffleQuizItems } from './quizCategories';
import { filterFreshQuizItems, normalizeQuizPromptText } from '../lib/quizDedupe';
import type {
  ProverbDataEntry,
  ProverbsAnswerMode,
  ProverbsCategoryId,
  ProverbsConcreteCategoryId,
  ProverbsQuestion,
  ProverbsSettings,
} from '../types/game';

export interface ProverbPublicBankEntry {
  id: string;
  categoryId: ProverbsConcreteCategoryId;
  category: string;
  promptPart: string;
}

export interface ProverbsCategoryOption {
  id: ProverbsCategoryId;
  label: string;
}

export interface ProverbsAnswerModeOption {
  id: ProverbsAnswerMode;
  label: string;
}

export const PROVERBS_CATEGORIES: ProverbsCategoryOption[] = [
  { id: 'mixed', label: 'متنوع / عشوائي' },
  { id: 'wisdom', label: 'حكمة وتجربة' },
  { id: 'work', label: 'عمل واجتهاد' },
  { id: 'relations', label: 'علاقات وصداقة' },
  { id: 'caution', label: 'حذر وتأنٍ' },
  { id: 'life', label: 'واقع وحياة' },
];

export const PROVERBS_ANSWER_MODES: ProverbsAnswerModeOption[] = [
  { id: 'mixed', label: 'متنوع (اختيارات + كتابة)' },
  { id: 'choices', label: 'اختيارات ذكية' },
  { id: 'typing', label: 'كتابة سريعة' },
];

export const DEFAULT_PROVERBS_SETTINGS: ProverbsSettings = {
  totalRounds: 10,
  questionDurationSec: 25,
  category: 'mixed',
  answerMode: 'mixed',
  speedBonus: true,
  autoAdvanceSec: 0,
};

const PROVERBS_CATEGORY_MAP: Record<string, ProverbsConcreteCategoryId> = {
  'حكمة وتجربة': 'wisdom',
  'عمل واجتهاد': 'work',
  'علاقات وصداقة': 'relations',
  'حذر وتأنٍ': 'caution',
  'حذر وتان': 'caution',
  'واقع وحياة': 'life',
};

export function normalizeProverbsCategoryId(val: unknown): ProverbsCategoryId {
  if (
    val === 'mixed' ||
    val === 'wisdom' ||
    val === 'work' ||
    val === 'relations' ||
    val === 'caution' ||
    val === 'life'
  ) {
    return val;
  }
  if (val === 'popular' || val === 'funny-life') return 'life';
  if (val === 'poetry') return 'wisdom';
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (PROVERBS_CATEGORY_MAP[trimmed]) return PROVERBS_CATEGORY_MAP[trimmed];
  }
  return DEFAULT_PROVERBS_SETTINGS.category;
}

export function normalizeProverbsAnswerMode(val: unknown): ProverbsAnswerMode {
  if (val === 'mixed' || val === 'choices' || val === 'typing') {
    return val;
  }
  return DEFAULT_PROVERBS_SETTINGS.answerMode;
}

export function getProverbsCategoryLabel(category: ProverbsCategoryId): string {
  return PROVERBS_CATEGORIES.find((c) => c.id === category)?.label ?? 'متنوع / عشوائي';
}

export function getProverbsAnswerModeLabel(mode: ProverbsAnswerMode): string {
  return (
    PROVERBS_ANSWER_MODES.find((m) => m.id === mode)?.label ??
    'متنوع (اختيارات + كتابة)'
  );
}

export const PROVERB_ENTRIES: ProverbDataEntry[] = (
  proverbsJson as ProverbDataEntry[]
)
  .filter(
    (entry) =>
      entry &&
      typeof entry.id === 'string' &&
      typeof entry.start === 'string' &&
      typeof entry.completion === 'string',
  )
  .map((entry) => ({
    id: entry.id.trim(),
    category: (entry.category ?? 'حكمة وتجربة').trim(),
    start: entry.start.trim(),
    completion: entry.completion.trim(),
    acceptedAnswers: Array.isArray(entry.acceptedAnswers)
      ? Array.from(
          new Set(
            entry.acceptedAnswers
              .filter((a): a is string => typeof a === 'string')
              .map((a) => a.trim())
              .filter(Boolean),
          ),
        )
      : [entry.completion.trim()],
  }));

export const PROVERB_ENTRY_BY_ID: Record<string, ProverbDataEntry> = Object.fromEntries(
  PROVERB_ENTRIES.map((entry) => [entry.id, entry]),
);

export function getProverbAnswerEntry(
  questionId: string | undefined,
): ProverbDataEntry | undefined {
  if (!questionId) return undefined;
  const direct = PROVERB_ENTRY_BY_ID[questionId];
  if (direct) return direct;
  const baseId = questionId.replace(/_\d+$/, '');
  return PROVERB_ENTRY_BY_ID[baseId];
}

export function getFullProverbText(entry: ProverbDataEntry): string {
  const cleanStart = entry.start.replace(/\.\.\.\s*$/, '').trim();
  return `${cleanStart} ${entry.completion.trim()}`.trim();
}

/**
 * Public-safe proverb bank without completion or acceptedAnswers to prevent leaks before reveal.
 */
export const PROVERBS_BANK: ProverbPublicBankEntry[] = PROVERB_ENTRIES.map((entry) => ({
  id: entry.id,
  categoryId: normalizeProverbsCategoryId(entry.category) as ProverbsConcreteCategoryId,
  category: entry.category,
  promptPart: entry.start,
}));

function buildDistractorsForProverb(
  entry: ProverbDataEntry,
): [string, string, string] {
  const forbiddenNorms = new Set(
    [entry.completion, ...(entry.acceptedAnswers ?? [])]
      .map(normalizeQuizPromptText)
      .filter(Boolean),
  );
  const targetWordCount = entry.completion.trim().split(/\s+/).length;

  const sameCatSimilar: ProverbDataEntry[] = [];
  const otherSimilar: ProverbDataEntry[] = [];
  const restPool: ProverbDataEntry[] = [];

  for (const cand of PROVERB_ENTRIES) {
    if (cand.id === entry.id) continue;
    const norm = normalizeQuizPromptText(cand.completion);
    if (!norm || forbiddenNorms.has(norm)) continue;

    const candWordCount = cand.completion.trim().split(/\s+/).length;
    const closeLength = Math.abs(candWordCount - targetWordCount) <= 1;

    if (cand.category === entry.category && closeLength) {
      sameCatSimilar.push(cand);
    } else if (closeLength) {
      otherSimilar.push(cand);
    } else {
      restPool.push(cand);
    }
  }

  const orderedCandidates = [
    ...shuffleQuizItems(sameCatSimilar),
    ...shuffleQuizItems(otherSimilar),
    ...shuffleQuizItems(restPool),
  ];

  const picked: string[] = [];
  const pickedNorms = new Set<string>(forbiddenNorms);

  for (const cand of orderedCandidates) {
    if (picked.length >= 3) break;
    const text = cand.completion.trim();
    const norm = normalizeQuizPromptText(text);
    if (!norm || pickedNorms.has(norm)) continue;
    pickedNorms.add(norm);
    picked.push(text);
  }

  return [
    picked[0] ?? 'غير ذلك',
    picked[1] ?? 'لا شيء مما سبق',
    picked[2] ?? 'تكملة مختلفة',
  ];
}

export function pickProverbsQuestionDeck(
  category: ProverbsCategoryId,
  count: number,
  answerMode: ProverbsAnswerMode,
  usedIds: string[] = [],
  excludePrompts: string[] = [],
): {
  deck: ProverbsQuestion[];
  nextUsedIds: string[];
  recycledPrompts: string[];
} {
  const normalizedCategory = normalizeProverbsCategoryId(category);
  const filteredPool =
    normalizedCategory === 'mixed'
      ? PROVERB_ENTRIES
      : PROVERB_ENTRIES.filter(
          (entry) => normalizeProverbsCategoryId(entry.category) === normalizedCategory,
        );

  const basePool = filteredPool.length > 0 ? filteredPool : PROVERB_ENTRIES;
  const poolIdSet = new Set(basePool.map((q) => q.id));
  const poolPromptSet = new Set(
    basePool
      .flatMap((q) => [
        normalizeQuizPromptText(q.start),
        normalizeQuizPromptText(getFullProverbText(q)),
      ])
      .filter(Boolean),
  );

  const normalizedExcludeIds = usedIds.filter(
    (id): id is string => typeof id === 'string' && id.trim().length > 0,
  );
  const usedIdSet = new Set(normalizedExcludeIds);

  const filterCandidates = (
    blockedIds: Set<string>,
    blockedPrompts: string[],
  ): ProverbDataEntry[] => {
    const byId = basePool.filter((q) => !blockedIds.has(q.id));
    return filterFreshQuizItems(
      byId,
      blockedPrompts,
      (q) => q.start,
      (q) => [getFullProverbText(q)],
    );
  };

  let available = filterCandidates(usedIdSet, excludePrompts);
  if (available.length === 0) {
    // Only reset/recycle when the entire selected category pool is exhausted
    available = filterCandidates(new Set<string>(), []);
  }

  const desiredCount = Math.max(1, Math.min(count, 50));
  const selected: ProverbDataEntry[] = [];
  const selectedPromptNorms = new Set<string>();
  let recycledPool = false;

  const pushUnique = (item: ProverbDataEntry): boolean => {
    const startNorm = normalizeQuizPromptText(item.start);
    const fullNorm = normalizeQuizPromptText(getFullProverbText(item));
    if (!startNorm || selectedPromptNorms.has(startNorm)) return false;
    selectedPromptNorms.add(startNorm);
    if (fullNorm) selectedPromptNorms.add(fullNorm);
    selected.push(item);
    return true;
  };

  for (const item of shuffleQuizItems(available)) {
    if (selected.length >= desiredCount) break;
    pushUnique(item);
  }

  if (selected.length < desiredCount && basePool.length > selected.length) {
    recycledPool = true;
    const selectedIds = new Set(selected.map((q) => q.id));
    const fallbackPool = shuffleQuizItems(
      basePool.filter((q) => !selectedIds.has(q.id)),
    );
    for (const item of fallbackPool) {
      if (selected.length >= desiredCount) break;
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
    new Set([...nextUsedBase, ...selected.map((q) => q.id)]),
  ).slice(-1500);

  const deck: ProverbsQuestion[] = selected.map((entry, idx) => {
    const roundMode: 'choices' | 'typing' =
      answerMode === 'choices'
        ? 'choices'
        : answerMode === 'typing'
          ? 'typing'
          : idx % 3 === 1
            ? 'typing'
            : 'choices';

    const options: [string, string, string, string] =
      roundMode === 'choices'
        ? (() => {
            const distractors = buildDistractorsForProverb(entry);
            const shuffled = shuffleQuizItems([entry.completion, ...distractors]);
            return [
              shuffled[0] ?? entry.completion,
              shuffled[1] ?? distractors[0],
              shuffled[2] ?? distractors[1],
              shuffled[3] ?? distractors[2],
            ];
          })()
        : ['', '', '', ''];

    return {
      id: entry.id,
      categoryId: normalizeProverbsCategoryId(
        entry.category,
      ) as ProverbsConcreteCategoryId,
      category: entry.category,
      promptPart: entry.start,
      roundMode,
      options,
    };
  });

  return {
    deck,
    nextUsedIds,
    recycledPrompts,
  };
}
