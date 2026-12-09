import type {
  DrawCategoryId,
  DrawConcreteCategoryId,
  DrawDurationOption,
  DrawRoundsOption,
  DrawSettings,
  DrawWordEntry,
} from '../types/game';

export interface DrawCategoryMeta {
  id: DrawCategoryId;
  label: string;
}

export const DRAW_CATEGORIES: DrawCategoryMeta[] = [
  { id: 'all', label: 'متنوع / عشوائي' },
  { id: 'objects', label: 'أشياء' },
  { id: 'animals', label: 'حيوانات' },
  { id: 'food', label: 'أكلات' },
  { id: 'characters', label: 'شخصيات' },
  { id: 'places', label: 'أماكن' },
];

export const DRAW_ROUNDS_OPTIONS: DrawRoundsOption[] = [1, 2, 3];

export const DRAW_DURATION_OPTIONS: DrawDurationOption[] = [60, 90];

export const DEFAULT_DRAW_SETTINGS: DrawSettings = {
  roundsPerPlayer: 2,
  drawDurationSec: 60,
  category: 'all',
};

export const DRAW_WORDS: DrawWordEntry[] = [
  // ---------- أشياء (20) ----------
  { word: 'شمسية', category: 'objects', difficulty: 'سهل' },
  { word: 'مفتاح', category: 'objects', difficulty: 'سهل' },
  { word: 'ساعة', category: 'objects', difficulty: 'سهل' },
  { word: 'نظارة', category: 'objects', difficulty: 'سهل' },
  { word: 'صاروخ', category: 'objects', difficulty: 'سهل' },
  { word: 'سيارة', category: 'objects', difficulty: 'سهل' },
  { word: 'سفينة', category: 'objects', difficulty: 'سهل' },
  { word: 'كاميرا', category: 'objects', difficulty: 'متوسط' },
  { word: 'مصباح', category: 'objects', difficulty: 'سهل' },
  { word: 'تاج', category: 'objects', difficulty: 'سهل' },
  { word: 'دراجة', category: 'objects', difficulty: 'متوسط' },
  { word: 'كتاب', category: 'objects', difficulty: 'سهل' },
  { word: 'مقص', category: 'objects', difficulty: 'سهل' },
  { word: 'سرير', category: 'objects', difficulty: 'سهل' },
  { word: 'كرسي', category: 'objects', difficulty: 'سهل' },
  { word: 'بالون', category: 'objects', difficulty: 'سهل' },
  { word: 'طائرة', category: 'objects', difficulty: 'سهل' },
  { word: 'خيمة', category: 'objects', difficulty: 'متوسط' },
  { word: 'جيتار', category: 'objects', difficulty: 'متوسط' },
  { word: 'شجرة', category: 'objects', difficulty: 'سهل' },

  // ---------- حيوانات (20) ----------
  { word: 'قطة', category: 'animals', difficulty: 'سهل' },
  { word: 'أسد', category: 'animals', difficulty: 'متوسط' },
  { word: 'فيل', category: 'animals', difficulty: 'متوسط' },
  { word: 'زرافة', category: 'animals', difficulty: 'سهل' },
  { word: 'بطريق', category: 'animals', difficulty: 'متوسط' },
  { word: 'سمكة', category: 'animals', difficulty: 'سهل' },
  { word: 'فراشة', category: 'animals', difficulty: 'سهل' },
  { word: 'سلحفاة', category: 'animals', difficulty: 'سهل' },
  { word: 'أرنب', category: 'animals', difficulty: 'سهل' },
  { word: 'بومة', category: 'animals', difficulty: 'متوسط' },
  { word: 'جمل', category: 'animals', difficulty: 'متوسط' },
  { word: 'أخطبوط', category: 'animals', difficulty: 'سهل' },
  { word: 'نحلة', category: 'animals', difficulty: 'سهل' },
  { word: 'طاووس', category: 'animals', difficulty: 'متوسط' },
  { word: 'حوت', category: 'animals', difficulty: 'سهل' },
  { word: 'قرد', category: 'animals', difficulty: 'متوسط' },
  { word: 'كلب', category: 'animals', difficulty: 'سهل' },
  { word: 'ثعلب', category: 'animals', difficulty: 'متوسط' },
  { word: 'نسر', category: 'animals', difficulty: 'متوسط' },
  { word: 'تمساح', category: 'animals', difficulty: 'متوسط' },

  // ---------- أكلات (20) ----------
  { word: 'بيتزا', category: 'food', difficulty: 'سهل' },
  { word: 'برجر', category: 'food', difficulty: 'سهل' },
  { word: 'آيس كريم', category: 'food', difficulty: 'سهل' },
  { word: 'بطيخ', category: 'food', difficulty: 'سهل' },
  { word: 'موز', category: 'food', difficulty: 'سهل' },
  { word: 'تفاحة', category: 'food', difficulty: 'سهل' },
  { word: 'كعكة', category: 'food', difficulty: 'سهل' },
  { word: 'دونات', category: 'food', difficulty: 'سهل' },
  { word: 'فراولة', category: 'food', difficulty: 'سهل' },
  { word: 'فشار', category: 'food', difficulty: 'متوسط' },
  { word: 'شاورما', category: 'food', difficulty: 'متوسط' },
  { word: 'كرواسون', category: 'food', difficulty: 'متوسط' },
  { word: 'قهوة', category: 'food', difficulty: 'سهل' },
  { word: 'عنب', category: 'food', difficulty: 'سهل' },
  { word: 'جزرة', category: 'food', difficulty: 'سهل' },
  { word: 'بطاطس', category: 'food', difficulty: 'سهل' },
  { word: 'بيض', category: 'food', difficulty: 'سهل' },
  { word: 'جبنة', category: 'food', difficulty: 'سهل' },
  { word: 'شاي', category: 'food', difficulty: 'سهل' },
  { word: 'أناناس', category: 'food', difficulty: 'متوسط' },

  // ---------- شخصيات (20) ----------
  { word: 'رائد فضاء', category: 'characters', difficulty: 'متوسط' },
  { word: 'طبيب', category: 'characters', difficulty: 'سهل' },
  { word: 'قرصان', category: 'characters', difficulty: 'سهل' },
  { word: 'ملك', category: 'characters', difficulty: 'سهل' },
  { word: 'طباخ', category: 'characters', difficulty: 'سهل' },
  { word: 'ساحر', category: 'characters', difficulty: 'متوسط' },
  { word: 'رجل إطفاء', category: 'characters', difficulty: 'متوسط' },
  { word: 'شرطي', category: 'characters', difficulty: 'متوسط' },
  { word: 'مهرج', category: 'characters', difficulty: 'سهل' },
  { word: 'نينجا', category: 'characters', difficulty: 'متوسط' },
  { word: 'رسام', category: 'characters', difficulty: 'سهل' },
  { word: 'غواص', category: 'characters', difficulty: 'متوسط' },
  { word: 'بطل خارق', category: 'characters', difficulty: 'متوسط' },
  { word: 'طيار', category: 'characters', difficulty: 'متوسط' },
  { word: 'شبح', category: 'characters', difficulty: 'سهل' },
  { word: 'روبوت', category: 'characters', difficulty: 'سهل' },
  { word: 'فارس', category: 'characters', difficulty: 'متوسط' },
  { word: 'مزارع', category: 'characters', difficulty: 'متوسط' },
  { word: 'مغني', category: 'characters', difficulty: 'سهل' },
  { word: 'لاعب كرة', category: 'characters', difficulty: 'سهل' },

  // ---------- أماكن (20) ----------
  { word: 'أهرامات', category: 'places', difficulty: 'سهل' },
  { word: 'شاطئ', category: 'places', difficulty: 'سهل' },
  { word: 'قلعة', category: 'places', difficulty: 'سهل' },
  { word: 'مدرسة', category: 'places', difficulty: 'متوسط' },
  { word: 'مستشفى', category: 'places', difficulty: 'سهل' },
  { word: 'سينما', category: 'places', difficulty: 'متوسط' },
  { word: 'مطار', category: 'places', difficulty: 'متوسط' },
  { word: 'حديقة', category: 'places', difficulty: 'سهل' },
  { word: 'بركان', category: 'places', difficulty: 'سهل' },
  { word: 'جزيرة', category: 'places', difficulty: 'سهل' },
  { word: 'صحراء', category: 'places', difficulty: 'سهل' },
  { word: 'جبل', category: 'places', difficulty: 'سهل' },
  { word: 'منارة', category: 'places', difficulty: 'متوسط' },
  { word: 'ملعب', category: 'places', difficulty: 'متوسط' },
  { word: 'جسر', category: 'places', difficulty: 'سهل' },
  { word: 'برج', category: 'places', difficulty: 'سهل' },
  { word: 'مخيم', category: 'places', difficulty: 'متوسط' },
  { word: 'مطعم', category: 'places', difficulty: 'متوسط' },
  { word: 'مكتبة', category: 'places', difficulty: 'متوسط' },
  { word: 'فضاء', category: 'places', difficulty: 'سهل' },
];

export function getDrawCategoryLabel(categoryId: DrawCategoryId): string {
  return DRAW_CATEGORIES.find((c) => c.id === categoryId)?.label ?? 'متنوع / عشوائي';
}

export function getDrawConcreteCategoryLabel(
  categoryId: DrawConcreteCategoryId,
): string {
  return getDrawCategoryLabel(categoryId);
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function pickThreeDrawWordOptions(
  category: DrawCategoryId,
  usedWords: string[] = [],
): DrawWordEntry[] {
  const pool =
    category === 'all'
      ? DRAW_WORDS
      : DRAW_WORDS.filter((item) => item.category === category);

  const usedSet = new Set(usedWords);
  const fresh = shuffle(pool.filter((item) => !usedSet.has(item.word)));
  if (fresh.length >= 3) {
    return fresh.slice(0, 3);
  }
  const recycled = shuffle(pool.filter((item) => usedSet.has(item.word))).slice(
    0,
    3 - fresh.length,
  );
  return [...fresh, ...recycled];
}
