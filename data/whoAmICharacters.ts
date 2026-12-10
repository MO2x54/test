import minAnaJson from './minAna.json';
import {
  filterPoolByQuizDifficulty,
  inferBalancedQuizDifficulty,
  normalizeConcreteDifficulty,
} from '../lib/quizDifficulty';
import type {
  QuizConcreteDifficulty,
  QuizDifficulty,
  WhoAmICategoryId,
  WhoAmICharacter,
  WhoAmIConcreteCategoryId,
  WhoAmIDataEntry,
  WhoAmIDurationOption,
  WhoAmIRoundsOption,
  WhoAmISettings,
} from '../types/game';

export const DEFAULT_WHO_AM_I_SETTINGS: WhoAmISettings = {
  roundsPerPlayer: 5,
  turnDurationSec: 60,
  category: 'all',
  difficulty: 'random',
  speedBonus: true,
  autoAdvanceSec: 0,
};

export const WHO_AM_I_ROUNDS_OPTIONS: {
  value: WhoAmIRoundsOption;
  label: string;
}[] = [
  { value: 1, label: 'جولة واحدة' },
  { value: 2, label: 'جولتان' },
  { value: 3, label: '٣ جولات' },
];

export const WHO_AM_I_DURATION_OPTIONS: {
  value: WhoAmIDurationOption;
  label: string;
}[] = [
  { value: 45, label: '٤٥ ثانية' },
  { value: 60, label: '٦٠ ثانية' },
  { value: 90, label: '٩٠ ثانية' },
];

export const WHO_AM_I_CONCRETE_CATEGORIES: {
  id: WhoAmIConcreteCategoryId;
  label: string;
}[] = [
  { id: 'figures', label: 'شخصيات' },
  { id: 'history', label: 'تاريخ وحضارة' },
  { id: 'science', label: 'علوم وفضاء' },
  { id: 'geography', label: 'جغرافيا ومعالم' },
  { id: 'arts', label: 'فن وثقافة' },
  { id: 'objects', label: 'أشياء واختراعات' },
];

export const WHO_AM_I_CATEGORIES: {
  id: WhoAmICategoryId;
  label: string;
}[] = [
  { id: 'all', label: 'متنوع / عشوائي' },
  ...WHO_AM_I_CONCRETE_CATEGORIES,
];

const WHO_AM_I_LABEL_MAP: Record<WhoAmICategoryId, string> = {
  all: 'متنوع / عشوائي',
  figures: 'شخصيات',
  history: 'تاريخ وحضارة',
  science: 'علوم وفضاء',
  geography: 'جغرافيا ومعالم',
  arts: 'فن وثقافة',
  objects: 'أشياء واختراعات',
};

const ARABIC_OR_LEGACY_CATEGORY_MAP: Record<string, WhoAmICategoryId> = {
  all: 'all',
  mixed: 'all',
  random: 'all',
  'متنوع': 'all',
  'متنوع / عشوائي': 'all',
  'عشوائي': 'all',
  // Concrete IDs
  figures: 'figures',
  history: 'history',
  science: 'science',
  geography: 'geography',
  arts: 'arts',
  objects: 'objects',
  // Arabic category labels from minAna.json
  'شخصيات': 'figures',
  'تاريخ وحضارة': 'history',
  'علوم وفضاء': 'science',
  'جغرافيا ومعالم': 'geography',
  'فن وثقافة': 'arts',
  'أشياء واختراعات': 'objects',
  // Legacy category IDs for backward compatibility with saved rooms
  'history-science': 'history',
  'geography-places': 'geography',
  sports: 'figures',
  'arts-media': 'arts',
  'culture-oddities': 'objects',
  'games-characters': 'arts',
  'nature-animals': 'science',
  historical: 'history',
  celebrities: 'figures',
  fictional: 'arts',
  animals: 'science',
};

export function normalizeWhoAmICategoryId(
  raw: string | null | undefined,
): WhoAmICategoryId {
  if (!raw) return 'all';
  const trimmed = raw.trim();
  if (!trimmed) return 'all';
  return ARABIC_OR_LEGACY_CATEGORY_MAP[trimmed] ?? 'all';
}

export function normalizeWhoAmIConcreteCategoryId(
  raw: string | null | undefined,
): WhoAmIConcreteCategoryId {
  const norm = normalizeWhoAmICategoryId(raw);
  return norm === 'all' ? 'figures' : norm;
}

export function getWhoAmICategoryLabel(category: string | null | undefined): string {
  const norm = normalizeWhoAmICategoryId(category);
  return WHO_AM_I_LABEL_MAP[norm] ?? 'متنوع / عشوائي';
}

export function getWhoAmIConcreteCategoryLabel(
  category: string | null | undefined,
): string {
  const norm = normalizeWhoAmIConcreteCategoryId(category);
  return WHO_AM_I_LABEL_MAP[norm] ?? 'شخصيات';
}

export const WHO_AM_I_QUICK_QUESTIONS: string[] = [
  'هل أنا إنسان؟',
  'هل أنا شخصية حقيقية؟',
  'هل أنا على قيد الحياة؟',
  'هل أنا عربي؟',
  'هل أنا معلم أو مكان؟',
  'هل أنا اختراع أو شيء يومي؟',
];

export const MIN_ANA_ENTRIES: WhoAmIDataEntry[] = (
  minAnaJson as WhoAmIDataEntry[]
).map((entry) => ({
  id: entry.id.trim(),
  category: entry.category.trim(),
  clues: Array.isArray(entry.clues)
    ? entry.clues.map((c) => String(c).trim()).filter(Boolean)
    : [],
  answer: String(entry.answer ?? '').trim(),
  acceptedAnswers: Array.isArray(entry.acceptedAnswers)
    ? Array.from(
        new Set(
          [
            String(entry.answer ?? '').trim(),
            ...entry.acceptedAnswers.map((a) => String(a).trim()),
          ].filter(Boolean),
        ),
      )
    : [String(entry.answer ?? '').trim()].filter(Boolean),
}));

function resolveWhoAmIDifficulty(entry: WhoAmIDataEntry): QuizConcreteDifficulty {
  const explicit = normalizeConcreteDifficulty(
    (entry as { difficulty?: unknown }).difficulty,
  );
  if (explicit) return explicit;
  const answerWords = entry.answer.trim().split(/\s+/).filter(Boolean).length;
  const avgClueLen =
    entry.clues.length > 0
      ? entry.clues.reduce((sum, c) => sum + c.length, 0) / entry.clues.length
      : 45;
  let score = 48;
  if (answerWords === 1 && entry.answer.length <= 10) score -= 12;
  else if (answerWords >= 3) score += 14;
  if (avgClueLen > 65) score += 8;
  else if (avgClueLen < 38) score -= 6;
  return inferBalancedQuizDifficulty(entry.id, score);
}

export const WHO_AM_I_CHARACTERS: WhoAmICharacter[] = MIN_ANA_ENTRIES.map(
  (entry) => ({
    id: entry.id,
    name: entry.answer,
    aliases: entry.acceptedAnswers,
    category: normalizeWhoAmIConcreteCategoryId(entry.category),
    hints: entry.clues,
    difficulty: resolveWhoAmIDifficulty(entry),
  }),
);

const WHO_AM_I_BY_ID = new Map<string, WhoAmICharacter>(
  WHO_AM_I_CHARACTERS.map((char) => [char.id, char]),
);

export function getWhoAmICharacterById(
  id: string | null | undefined,
): WhoAmICharacter | undefined {
  if (!id) return undefined;
  return WHO_AM_I_BY_ID.get(id.trim());
}

export function getWhoAmICharacterPool(
  category: string | null | undefined,
  difficulty: QuizDifficulty = 'random',
): WhoAmICharacter[] {
  const norm = normalizeWhoAmICategoryId(category);
  const categoryPool =
    norm === 'all'
      ? WHO_AM_I_CHARACTERS
      : WHO_AM_I_CHARACTERS.filter((c) => c.category === norm);
  const safeCategoryPool =
    categoryPool.length > 0 ? categoryPool : WHO_AM_I_CHARACTERS;
  return filterPoolByQuizDifficulty(
    safeCategoryPool,
    difficulty,
    (c) => c.difficulty,
    1,
  );
}
