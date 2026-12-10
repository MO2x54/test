import bellJson from './bell.json';
import {
  normalizeSharedQuizCategoryId,
  pickCategorizedDeck,
  SHARED_QUIZ_CATEGORIES,
  shuffleQuizItems,
  type SharedQuizCategoryMeta,
} from './quizCategories';
import { normalizeQuizPromptText } from '../lib/quizDedupe';
import {
  filterPoolByQuizDifficulty,
  inferBalancedQuizDifficulty,
  normalizeConcreteDifficulty,
} from '../lib/quizDifficulty';
import { stripParentheticalExtras } from '../lib/quizOptionSanitizer';
import type {
  BellDataEntry,
  BuzzerAnswerMode,
  BuzzerQuestion,
  QuizConcreteDifficulty,
  QuizDifficulty,
  SharedQuizCategoryId,
  SharedQuizConcreteCategoryId,
} from '../types/game';

const BELL_CATEGORY_MAP: Record<string, SharedQuizConcreteCategoryId> = {
  'تاريخ': 'history-science',
  'علوم': 'history-science',
  'جغرافيا': 'geography-places',
  'رياضة': 'sports',
  'ثقافة وفنون': 'arts-media',
  'معلومات عامة': 'culture-oddities',
  'ألغاز سريعة': 'culture-oddities',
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

export const BELL_ENTRIES: BellDataEntry[] = (bellJson as BellDataEntry[]).map(
  (entry) => {
    if (entry.type === 'mcq') {
      return {
        id: entry.id,
        category: entry.category,
        type: 'mcq',
        prompt: entry.prompt.trim(),
        options: [
          stripParentheticalExtras(entry.options[0] ?? ''),
          stripParentheticalExtras(entry.options[1] ?? ''),
          stripParentheticalExtras(entry.options[2] ?? ''),
          stripParentheticalExtras(entry.options[3] ?? ''),
        ],
        correctIndex:
          Number.isInteger(entry.correctIndex) &&
          entry.correctIndex >= 0 &&
          entry.correctIndex <= 3
            ? entry.correctIndex
            : 0,
      };
    }
    return {
      id: entry.id,
      category: entry.category,
      type: entry.type === 'direct' ? 'direct' : 'complete',
      prompt: entry.prompt.trim(),
      answer: stripParentheticalExtras(entry.answer ?? ''),
      acceptedAnswers: (entry.acceptedAnswers ?? [])
        .map((a) => stripParentheticalExtras(a))
        .filter(Boolean),
    };
  },
);

export const BELL_ENTRY_BY_ID: Record<string, BellDataEntry> = Object.fromEntries(
  BELL_ENTRIES.map((entry) => [entry.id, entry]),
);

function resolveBellEntryDifficulty(entry: BellDataEntry): QuizConcreteDifficulty {
  const explicit = normalizeConcreteDifficulty(
    (entry as { difficulty?: unknown }).difficulty,
  );
  if (explicit) return explicit;

  let score = entry.type === 'mcq' ? 38 : entry.type === 'complete' ? 54 : 62;
  const promptLen = entry.prompt.length;
  if (promptLen > 75) score += 12;
  else if (promptLen < 42) score -= 10;

  if (entry.type !== 'mcq') {
    const answerWords = entry.answer.trim().split(/\s+/).filter(Boolean).length;
    if (answerWords >= 3) score += 12;
    else if (answerWords === 1 && entry.answer.length <= 8) score -= 8;
  }
  return inferBalancedQuizDifficulty(entry.id, score);
}

export function toSanitizedBuzzerQuestion(entry: BellDataEntry): BuzzerQuestion {
  return {
    id: entry.id,
    categoryId: BELL_CATEGORY_MAP[entry.category] ?? 'culture-oddities',
    category: entry.category,
    type: entry.type,
    prompt: entry.prompt,
    difficulty: resolveBellEntryDifficulty(entry),
  };
}

export const BELL_PUBLIC_QUESTIONS: BuzzerQuestion[] = BELL_ENTRIES.map(
  toSanitizedBuzzerQuestion,
);

const BELL_ACTIVE_CATEGORY_IDS = new Set<SharedQuizCategoryId>([
  'mixed',
  ...BELL_PUBLIC_QUESTIONS.map((q) => q.categoryId),
]);

export const BUZZER_BELL_CATEGORIES: SharedQuizCategoryMeta[] =
  SHARED_QUIZ_CATEGORIES.filter((cat) => BELL_ACTIVE_CATEGORY_IDS.has(cat.id));

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministically shuffles the 4 MCQ options for a given round seed & question ID
 * so that `correctIndex` never needs to be transmitted to clients before reveal,
 * while remaining consistent across steals and round summary.
 */
export function getDeterministicMcqRound(
  questionId: string,
  seed: number,
): { options: [string, string, string, string]; correctIndex: number } | null {
  const entry = BELL_ENTRY_BY_ID[questionId];
  if (!entry || entry.type !== 'mcq') return null;

  const indexed = entry.options.map((text, idx) => ({
    text,
    isCorrect: idx === entry.correctIndex,
  }));

  let state = (hashSeed(`${seed}:${questionId}`) || 1) >>> 0;
  const nextRand = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };

  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }

  const correctIndex = Math.max(0, indexed.findIndex((item) => item.isCorrect));
  return {
    options: [
      indexed[0].text,
      indexed[1].text,
      indexed[2].text,
      indexed[3].text,
    ],
    correctIndex,
  };
}

export function pickBellQuestionDeck(
  category: SharedQuizCategoryId | string,
  answerMode: BuzzerAnswerMode,
  count: number,
  usedIds: string[] = [],
  excludePrompts: string[] = [],
  difficulty: QuizDifficulty = 'random',
): { deck: BuzzerQuestion[]; nextUsedIds: string[]; recycledPrompts: string[] } {
  const rawCategory = typeof category === 'string' ? category.trim() : '';
  const isMixedAlias =
    MIXED_CATEGORY_ALIASES.has(rawCategory.toLowerCase()) ||
    MIXED_CATEGORY_ALIASES.has(rawCategory);
  const isExactArabicCategory = rawCategory in BELL_CATEGORY_MAP;

  const modeFiltered = BELL_PUBLIC_QUESTIONS.filter((item) => {
    if (answerMode === 'choices') return item.type === 'mcq';
    if (answerMode === 'typing') return item.type === 'complete' || item.type === 'direct';
    return true;
  });
  const basePool = modeFiltered.length > 0 ? modeFiltered : BELL_PUBLIC_QUESTIONS;

  let categoryPool: BuzzerQuestion[];
  if (isMixedAlias) {
    categoryPool = basePool;
  } else if (isExactArabicCategory) {
    const exactFiltered = basePool.filter((item) => item.category === rawCategory);
    categoryPool = exactFiltered.length > 0 ? exactFiltered : basePool;
  } else {
    const normCat = normalizeSharedQuizCategoryId(rawCategory);
    const catFiltered =
      normCat === 'mixed'
        ? basePool
        : basePool.filter((item) => item.categoryId === normCat);
    categoryPool = catFiltered.length > 0 ? catFiltered : basePool;
  }

  const primaryPool = filterPoolByQuizDifficulty(
    categoryPool,
    difficulty,
    (item) => item.difficulty,
    count,
  );

  const usedSet = new Set(usedIds);
  const usedPromptSet = new Set(
    excludePrompts.map(normalizeQuizPromptText).filter(Boolean),
  );
  const unusedCount = primaryPool.filter((item) => {
    if (usedSet.has(item.id)) return false;
    const norm = normalizeQuizPromptText(item.prompt);
    return !(norm && usedPromptSet.has(norm));
  }).length;

  const didRecycle = unusedCount < count;
  const recycledPrompts = didRecycle
    ? primaryPool.map((item) => item.prompt)
    : [];

  const result = pickCategorizedDeck({
    items: primaryPool,
    category: 'mixed',
    count,
    usedIds,
    excludePrompts,
    getPromptText: (q) => q.prompt,
  });

  // Preserve used IDs belonging to other categories/modes when only this pool recycled
  const poolIdSet = new Set(primaryPool.map((p) => p.id));
  const mergedNextUsedIds = Array.from(
    new Set([
      ...usedIds.filter((id) => !poolIdSet.has(id) || result.nextUsedIds.includes(id)),
      ...result.nextUsedIds,
    ]),
  ).slice(-1500);

  return {
    deck: shuffleQuizItems(result.deck),
    nextUsedIds: mergedNextUsedIds,
    recycledPrompts,
  };
}
