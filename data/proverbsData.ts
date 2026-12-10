import proverbsJson from './proverbs.json';
import { shuffleQuizItems } from './quizCategories';
import { filterFreshQuizItems, normalizeQuizPromptText } from '../lib/quizDedupe';
import {
  filterPoolByQuizDifficulty,
  inferBalancedQuizDifficulty,
  normalizeConcreteDifficulty,
} from '../lib/quizDifficulty';
import type {
  ProverbDataEntry,
  ProverbsAnswerMode,
  ProverbsCategoryId,
  ProverbsConcreteCategoryId,
  ProverbsQuestion,
  ProverbsSettings,
  QuizConcreteDifficulty,
  QuizDifficulty,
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
  difficulty: 'random',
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

const PROVERB_DIFFICULTY_BY_ID: Record<string, QuizConcreteDifficulty> =
  Object.fromEntries(
    PROVERB_ENTRIES.map((entry) => {
      const explicit = normalizeConcreteDifficulty(
        (entry as { difficulty?: unknown }).difficulty,
      );
      if (explicit) return [entry.id, explicit];
      const compWords = entry.completion.trim().split(/\s+/).filter(Boolean).length;
      const startLen = entry.start.trim().length;
      let score = 46;
      if (compWords === 1 && entry.completion.length <= 7) score -= 14;
      else if (compWords >= 3) score += 18;
      else if (compWords === 2) score += 4;
      if (startLen > 45) score += 8;
      else if (startLen < 22) score -= 6;
      return [entry.id, inferBalancedQuizDifficulty(entry.id, score)];
    }),
  );

const ARABIC_PROVERB_PREPOSITIONS = new Set([
  'في',
  'من',
  'علي',
  'على',
  'الي',
  'إلى',
  'عن',
  'عند',
  'مع',
  'الا',
  'إلا',
  'بين',
  'تحت',
  'فوق',
  'قبل',
  'بعد',
  'بلا',
  'دون',
]);

const ARABIC_STOP_WORDS = new Set([
  'في',
  'من',
  'علي',
  'الي',
  'عن',
  'و',
  'او',
  'ما',
  'لا',
  'يا',
  'الا',
  'على',
  'إلى',
  'ان',
  'اللي',
]);

type CompletionPattern =
  | 'definite-noun'
  | 'prep-phrase'
  | 'negation'
  | 'imperfect-verb'
  | 'attached-prep'
  | 'pronoun-suffix'
  | 'other';

function classifyCompletionPattern(text: string): CompletionPattern {
  const norm = normalizeQuizPromptText(text);
  const firstWord = norm.split(/\s+/)[0] ?? '';
  if (!firstWord) return 'other';
  if (firstWord === 'لا' || firstWord === 'ما' || firstWord === 'ولا') {
    return 'negation';
  }
  if (ARABIC_PROVERB_PREPOSITIONS.has(firstWord)) {
    return 'prep-phrase';
  }
  if (firstWord.startsWith('ال') && firstWord.length > 3) {
    return 'definite-noun';
  }
  if (
    (firstWord.startsWith('ل') || firstWord.startsWith('ب')) &&
    firstWord.length >= 4 &&
    (firstWord.startsWith('لل') || firstWord.startsWith('بال') || firstWord.startsWith('لا'))
  ) {
    return 'attached-prep';
  }
  if (
    (firstWord.startsWith('ي') || firstWord.startsWith('ت') || firstWord.startsWith('ن')) &&
    firstWord.length >= 4
  ) {
    return 'imperfect-verb';
  }
  if (
    firstWord.length >= 4 &&
    (firstWord.endsWith('ها') ||
      firstWord.endsWith('هم') ||
      firstWord.endsWith('كم') ||
      firstWord.endsWith('ه'))
  ) {
    return 'pronoun-suffix';
  }
  return 'other';
}

function getContentTokens(text: string): string[] {
  return normalizeQuizPromptText(text)
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !ARABIC_STOP_WORDS.has(w))
    .map((w) => (w.startsWith('ال') && w.length > 3 ? w.slice(2) : w));
}

function buildDistractorsForProverb(
  entry: ProverbDataEntry,
): [string, string, string] {
  const targetText = entry.completion.trim();
  const targetNorm = normalizeQuizPromptText(targetText);
  const forbiddenNorms = new Set(
    [targetText, ...(entry.acceptedAnswers ?? [])]
      .map(normalizeQuizPromptText)
      .filter(Boolean),
  );

  const targetWords = targetNorm.split(/\s+/).filter(Boolean);
  const targetWordCount = Math.max(1, targetWords.length);
  const targetCharLen = Math.max(2, targetNorm.length);
  const targetPattern = classifyCompletionPattern(targetText);
  const targetEnding2 = targetNorm.slice(-2);
  const targetEnding1 = targetNorm.slice(-1);
  const targetTokens = new Set(getContentTokens(targetText));

  const cleanStartNorm = normalizeQuizPromptText(
    entry.start.replace(/\.\.\.\s*$/, ''),
  );
  const startTokens = cleanStartNorm.split(/\s+/).filter(Boolean);
  const lastStartWord = startTokens[startTokens.length - 1] ?? '';
  const startEndsWithPrep = ARABIC_PROVERB_PREPOSITIONS.has(lastStartWord);
  const startRepeatsTarget =
    lastStartWord.length >= 2 && lastStartWord === targetNorm;

  const scored: { text: string; norm: string; score: number }[] = [];

  for (const cand of PROVERB_ENTRIES) {
    if (cand.id === entry.id) continue;
    const candText = cand.completion.trim();
    const candNorm = normalizeQuizPromptText(candText);
    if (!candNorm || forbiddenNorms.has(candNorm)) continue;

    // Avoid picking a completion that already appears in this proverb's start unless the real answer repeats it
    if (
      !startRepeatsTarget &&
      candNorm.length >= 3 &&
      cleanStartNorm.includes(candNorm)
    ) {
      continue;
    }

    // Avoid near-duplicate/synonym answers sharing majority of root content words
    const candTokens = getContentTokens(candText);
    if (targetTokens.size > 0 && candTokens.length > 0) {
      let overlap = 0;
      for (const tok of candTokens) {
        if (targetTokens.has(tok)) overlap += 1;
      }
      const overlapRatio = overlap / Math.min(targetTokens.size, candTokens.length);
      if (overlapRatio >= 0.6) continue;
    }

    const candWords = candNorm.split(/\s+/).filter(Boolean);
    const candWordCount = Math.max(1, candWords.length);
    const wordDiff = Math.abs(candWordCount - targetWordCount);
    const lenRatio = Math.abs(candNorm.length - targetCharLen) / Math.max(targetCharLen, 4);
    const candPattern = classifyCompletionPattern(candText);

    let score = 0;

    // 1) Category / thematic alignment
    if (cand.category === entry.category) {
      score += 32;
    }

    // 2) Word count & visual length alignment (prevents obviously too-long/too-short distractors)
    if (wordDiff === 0) score += 30;
    else if (wordDiff === 1) score += 12;
    else score -= 22;

    if (lenRatio <= 0.25) score += 22;
    else if (lenRatio <= 0.45) score += 10;
    else if (lenRatio > 0.75) score -= 16;

    // 3) Grammatical / structural opener match
    if (candPattern === targetPattern) {
      score += 24;
    } else if (
      (candPattern === 'definite-noun' && targetPattern === 'other') ||
      (candPattern === 'other' && targetPattern === 'definite-noun')
    ) {
      score += 8;
    } else if (
      (candPattern === 'prep-phrase' && targetPattern !== 'prep-phrase') ||
      (targetPattern === 'prep-phrase' && candPattern !== 'prep-phrase')
    ) {
      score -= 14;
    }

    // 4) Context compatibility with the ending of `entry.start`
    if (startEndsWithPrep) {
      if (candPattern === 'definite-noun' || candPattern === 'other' || candPattern === 'pronoun-suffix') {
        score += 14;
      } else if (candPattern === 'prep-phrase' || candPattern === 'negation') {
        score -= 18;
      }
    }

    // 5) Proverb rhythm / rhyme cadence similarity
    if (targetEnding2.length === 2 && candNorm.slice(-2) === targetEnding2) {
      score += 14;
    } else if (targetEnding1 && candNorm.slice(-1) === targetEnding1) {
      score += 6;
    }

    // 6) Controlled randomization so matches stay fresh while favoring top plausible matches
    score += Math.random() * 14;

    scored.push({ text: candText, norm: candNorm, score });
  }

  scored.sort((a, b) => b.score - a.score);

  const topBand = shuffleQuizItems(scored.slice(0, 12));
  const ordered = [...topBand, ...scored.slice(12)];

  const picked: string[] = [];
  const pickedNorms = new Set<string>(forbiddenNorms);
  const pickedFirstWords = new Set<string>();

  for (const cand of ordered) {
    if (picked.length >= 3) break;
    if (pickedNorms.has(cand.norm)) continue;
    const firstWord = cand.norm.split(/\s+/)[0] ?? '';
    // Keep variety among distractors when plenty of high-scoring candidates exist
    if (
      picked.length < 2 &&
      ordered.length > 20 &&
      firstWord.length >= 3 &&
      pickedFirstWords.has(firstWord)
    ) {
      continue;
    }
    pickedNorms.add(cand.norm);
    if (firstWord) pickedFirstWords.add(firstWord);
    picked.push(cand.text);
  }

  // Fallback pass without first-word diversity constraint if needed
  if (picked.length < 3) {
    for (const cand of ordered) {
      if (picked.length >= 3) break;
      if (pickedNorms.has(cand.norm)) continue;
      pickedNorms.add(cand.norm);
      picked.push(cand.text);
    }
  }

  return [
    picked[0] ?? 'حُسن التدبير',
    picked[1] ?? 'ثمرة الصبر',
    picked[2] ?? 'طول الأناة',
  ];
}

export function pickProverbsQuestionDeck(
  category: ProverbsCategoryId,
  count: number,
  answerMode: ProverbsAnswerMode,
  usedIds: string[] = [],
  excludePrompts: string[] = [],
  difficulty: QuizDifficulty = 'random',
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

  const categoryPool = filteredPool.length > 0 ? filteredPool : PROVERB_ENTRIES;
  const basePool = filterPoolByQuizDifficulty(
    categoryPool,
    difficulty,
    (entry) => PROVERB_DIFFICULTY_BY_ID[entry.id],
    count,
  );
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
    // Only reset/recycle when the entire selected category+difficulty pool is exhausted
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

  // Build balanced target slot positions across [0, 1, 2, 3] for choices rounds
  const targetSlots: number[] = [];
  while (targetSlots.length < selected.length + 4) {
    targetSlots.push(...shuffleQuizItems([0, 1, 2, 3]));
  }
  let choicesCursor = 0;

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
            const distractors = shuffleQuizItems(
              buildDistractorsForProverb(entry),
            );
            const targetIdx = targetSlots[choicesCursor++] ?? 0;
            const slots: [string, string, string, string] = [
              distractors[0] ?? 'حُسن التدبير',
              distractors[1] ?? 'ثمرة الصبر',
              distractors[2] ?? 'طول الأناة',
              entry.completion,
            ];
            // Place correct completion at the balanced targetIdx
            const result = [...distractors];
            result.splice(targetIdx, 0, entry.completion);
            return [
              result[0] ?? slots[0],
              result[1] ?? slots[1],
              result[2] ?? slots[2],
              result[3] ?? slots[3],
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
