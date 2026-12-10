import reversedWordsJson from './reversedWords.json';
import { shuffleQuizItems } from './quizCategories';
import { filterFreshQuizItems } from '../lib/quizDedupe';
import {
  filterPoolByQuizDifficulty,
  normalizeConcreteDifficulty,
} from '../lib/quizDifficulty';
import type {
  QuizConcreteDifficulty,
  QuizDifficulty,
  ReversedWordsCategoryId,
  ReversedWordsConcreteCategoryId,
  ReversedWordsDataEntry,
  ReversedWordsLetterSpeed,
  ReversedWordsPublicQuestion,
  ReversedWordsSettings,
} from '../types/game';

export interface ReversedWordsCategoryOption {
  id: ReversedWordsCategoryId;
  label: string;
}

export const REVERSED_WORDS_CATEGORIES: ReversedWordsCategoryOption[] = [
  { id: 'mixed', label: 'متنوع / الكل' },
  { id: 'general', label: 'ثقافة وحياة عامة' },
  { id: 'food-drinks', label: 'أكلات ومشروبات' },
  { id: 'animals-nature', label: 'حيوانات وطبيعة' },
  { id: 'places', label: 'بلاد وأماكن' },
  { id: 'objects', label: 'أشياء وتقنية' },
  { id: 'phrases', label: 'عبارات ومصطلحات' },
];

export interface ReversedWordsLetterSpeedOption {
  id: ReversedWordsLetterSpeed;
  label: string;
  hint: string;
  visibleMs: number;
  gapMs: number;
}

export const REVERSED_WORDS_LETTER_SPEEDS: ReversedWordsLetterSpeedOption[] = [
  {
    id: 'slow',
    label: 'بطيء',
    hint: '١.٦٥ ث عرض · ٠.٥٥ ث إخفاء',
    visibleMs: 1650,
    gapMs: 550,
  },
  {
    id: 'medium',
    label: 'متوسط (افتراضي)',
    hint: '١.١ ث عرض · ٠.٣٨ ث إخفاء',
    visibleMs: 1100,
    gapMs: 380,
  },
  {
    id: 'fast',
    label: 'سريع',
    hint: '٠.٧ ث عرض · ٠.٢٦ ث إخفاء',
    visibleMs: 700,
    gapMs: 260,
  },
];

export const DEFAULT_REVERSED_WORDS_SETTINGS: ReversedWordsSettings = {
  totalRounds: 10,
  questionDurationSec: 25,
  category: 'mixed',
  difficulty: 'random',
  letterSpeed: 'medium',
  autoAdvanceSec: 0,
};

export function normalizeReversedWordsLetterSpeed(
  val: unknown,
): ReversedWordsLetterSpeed {
  if (val === 'slow' || val === 'medium' || val === 'fast') {
    return val;
  }
  return DEFAULT_REVERSED_WORDS_SETTINGS.letterSpeed ?? 'medium';
}

export function getReversedWordsLetterSpeedConfig(
  speed?: ReversedWordsLetterSpeed | null,
): ReversedWordsLetterSpeedOption {
  const normalized = normalizeReversedWordsLetterSpeed(speed);
  return (
    REVERSED_WORDS_LETTER_SPEEDS.find((opt) => opt.id === normalized) ??
    REVERSED_WORDS_LETTER_SPEEDS[1]
  );
}

export function getReversedWordsLetterSpeedLabel(
  speed?: ReversedWordsLetterSpeed | null,
): string {
  return getReversedWordsLetterSpeedConfig(speed).label;
}

export function normalizeReversedWordsCategoryId(
  val: unknown,
): ReversedWordsCategoryId {
  if (
    val === 'mixed' ||
    val === 'general' ||
    val === 'food-drinks' ||
    val === 'animals-nature' ||
    val === 'places' ||
    val === 'objects' ||
    val === 'phrases'
  ) {
    return val;
  }
  return DEFAULT_REVERSED_WORDS_SETTINGS.category;
}

export function getReversedWordsCategoryLabel(
  category: ReversedWordsCategoryId,
): string {
  return (
    REVERSED_WORDS_CATEGORIES.find((c) => c.id === category)?.label ??
    'متنوع / الكل'
  );
}

export function stripArabicDiacriticsForReverse(raw: string): string {
  return raw
    .trim()
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function reverseArabicWordToChars(word: string): string[] {
  const clean = stripArabicDiacriticsForReverse(word);
  return Array.from(clean).reverse();
}

export const REVERSED_WORDS_ENTRIES: ReversedWordsDataEntry[] = (
  reversedWordsJson as ReversedWordsDataEntry[]
)
  .filter(
    (entry) =>
      entry &&
      typeof entry.id === 'string' &&
      typeof entry.word === 'string' &&
      entry.word.trim().length > 0,
  )
  .map((entry) => {
    const cleanWord = stripArabicDiacriticsForReverse(entry.word);
    const category = normalizeReversedWordsCategoryId(entry.category);
    const concreteCategory: ReversedWordsConcreteCategoryId =
      category === 'mixed' ? 'general' : category;
    const acceptedSet = new Set<string>([cleanWord]);
    if (Array.isArray(entry.acceptedAnswers)) {
      for (const ans of entry.acceptedAnswers) {
        if (typeof ans === 'string' && ans.trim()) {
          acceptedSet.add(stripArabicDiacriticsForReverse(ans));
        }
      }
    }
    return {
      id: entry.id.trim(),
      category: concreteCategory,
      difficulty: normalizeConcreteDifficulty(entry.difficulty) ?? 'medium',
      word: cleanWord,
      acceptedAnswers: Array.from(acceptedSet),
    };
  });

export const REVERSED_WORDS_ENTRY_BY_ID: Record<
  string,
  ReversedWordsDataEntry
> = Object.fromEntries(REVERSED_WORDS_ENTRIES.map((e) => [e.id, e]));

export function toPublicReversedWordQuestion(
  entry: ReversedWordsDataEntry,
): ReversedWordsPublicQuestion {
  const reversedChars = reverseArabicWordToChars(entry.word);
  const wordCount = stripArabicDiacriticsForReverse(entry.word)
    .split(' ')
    .filter(Boolean).length;

  return {
    id: entry.id,
    categoryId: entry.category,
    category: getReversedWordsCategoryLabel(entry.category),
    difficulty: entry.difficulty,
    reversedChars,
    charCount: reversedChars.filter((ch) => ch !== ' ').length,
    wordCount,
  };
}

export interface PickReversedWordsDeckResult {
  questions: ReversedWordsPublicQuestion[];
  exhaustedCategoryPool: boolean;
  exhaustedGlobalPool: boolean;
}

export function pickReversedWordsDeck(
  category: ReversedWordsCategoryId,
  count: number,
  excludeIds: string[] = [],
  excludePrompts: string[] = [],
  difficulty: QuizDifficulty = 'random',
): PickReversedWordsDeckResult {
  const categoryPool =
    category === 'mixed'
      ? REVERSED_WORDS_ENTRIES
      : REVERSED_WORDS_ENTRIES.filter((entry) => entry.category === category);
  const basePool = categoryPool.length > 0 ? categoryPool : REVERSED_WORDS_ENTRIES;

  const diffFiltered = filterPoolByQuizDifficulty(
    basePool,
    difficulty,
    (item): QuizConcreteDifficulty => item.difficulty,
  );
  const pool = diffFiltered.length > 0 ? diffFiltered : basePool;

  const excludeSet = new Set(excludeIds);
  const unusedById = pool.filter((item) => !excludeSet.has(item.id));
  const fresh = filterFreshQuizItems(
    unusedById,
    excludePrompts,
    (item) => item.word,
    (item) => item.acceptedAnswers,
  );

  let chosen: ReversedWordsDataEntry[] = [];
  let exhaustedCategoryPool = false;
  let exhaustedGlobalPool = false;

  if (fresh.length >= count) {
    chosen = shuffleQuizItems(fresh).slice(0, count);
  } else {
    exhaustedCategoryPool = true;
    const pickedIds = new Set(fresh.map((item) => item.id));
    const remainingFromPool = shuffleQuizItems(
      pool.filter((item) => !pickedIds.has(item.id)),
    );
    chosen = [...shuffleQuizItems(fresh), ...remainingFromPool].slice(0, count);

    if (chosen.length < count) {
      exhaustedGlobalPool = true;
      const chosenIds = new Set(chosen.map((item) => item.id));
      const fallbackEntries = shuffleQuizItems(
        REVERSED_WORDS_ENTRIES.filter((item) => !chosenIds.has(item.id)),
      );
      chosen = [...chosen, ...fallbackEntries].slice(0, count);
    }
  }

  return {
    questions: chosen.map(toPublicReversedWordQuestion),
    exhaustedCategoryPool,
    exhaustedGlobalPool,
  };
}
