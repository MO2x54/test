import type {
  BaraCategoryId,
  BaraConcreteCategoryId,
  BaraDurationMinutes,
  BaraSettings,
} from '../types/game';

export interface BaraCategoryMeta {
  id: BaraCategoryId;
  label: string;
  shortDesc: string;
}

export const BARA_CATEGORIES: BaraCategoryMeta[] = [
  { id: 'random', label: 'متنوع / عشوائي', shortDesc: 'مزيج من كل الفئات' },
  { id: 'food', label: 'أكلات', shortDesc: 'أطباق وأكلات شهيرة' },
  { id: 'movies', label: 'أفلام', shortDesc: 'أفلام عربية وعالمية' },
  { id: 'places', label: 'أماكن', shortDesc: 'أماكن ومعالم يومية' },
  { id: 'animals', label: 'حيوانات', shortDesc: 'حيوانات وطيور' },
  { id: 'drinks', label: 'مشروبات', shortDesc: 'مشروبات ساخنة وباردة' },
  { id: 'sports', label: 'رياضة', shortDesc: 'رياضات وبطولات وألعاب' },
  { id: 'objects', label: 'أشياء وأدوات', shortDesc: 'أغراض وأجهزة يومية' },
];

export const BARA_DURATION_OPTIONS: BaraDurationMinutes[] = [3, 5, 7];

export const DEFAULT_BARA_SETTINGS: BaraSettings = {
  category: 'random',
  discussionMinutes: 5,
};

export const BARA_WORD_BANK: Record<BaraConcreteCategoryId, string[]> = {
  food: [
    'كشري',
    'ملوخية',
    'محشي ورق عنب',
    'شاورما',
    'فلافل',
    'كبسة',
    'مسقعة',
    'فتة لحمة',
    'بيتزا',
    'برجر',
    'سوشي',
    'منسف',
    'حواوشي',
    'كنافة',
    'بسبوسة',
    'أم علي',
    'فطير مشلتت',
    'مكرونة بشاميل',
    'كفتة مشوية',
    'تبولة',
    'حمص بالطحينة',
    'مندي',
    'بطاطس مقلية',
    'سمك مشوي',
  ],
  movies: [
    'الفيل الأزرق',
    'الناظر',
    'إكس لارج',
    'عسل أسود',
    'اللمبي',
    'تيتو',
    'ولاد رزق',
    'البدلة',
    'صعيدي في الجامعة الأمريكية',
    'الجزيرة',
    'إبراهيم الأبيض',
    'كده رضا',
    'حرامية في كي جي تو',
    'تايتانيك',
    'هاري بوتر',
    'الأسد الملك',
    'البحث عن نيمو',
    'سبايدرمان',
    'إنسبشن',
    'الجوكر',
    'سيد الخواتم',
    'قراصنة الكاريبي',
    'مهمة مستحيلة',
    'حكاية لعبة',
  ],
  places: [
    'الأهرامات',
    'المطار',
    'السينما',
    'المستشفى',
    'المدرسة',
    'المكتبة',
    'الشاطئ',
    'حديقة الحيوان',
    'السوبر ماركت',
    'المتحف',
    'محطة القطار',
    'النادي الرياضي',
    'المقهى',
    'المخبز',
    'برج خليفة',
    'الحلاق',
    'الصحراء',
    'الملاهي',
    'الفندق',
    'المسرح',
    'السوق الشعبي',
    'الصيدلية',
    'الجامعة',
    'ملعب كرة قدم',
  ],
  animals: [
    'أسد',
    'زرافة',
    'فيل',
    'بطريق',
    'دولفين',
    'باندا',
    'ثعلب',
    'جمل',
    'نسر',
    'بومة',
    'كنغر',
    'تمساح',
    'سنجاب',
    'طاووس',
    'حوت',
    'أخطبوط',
    'قرد',
    'ذئب',
    'غزال',
    'قنفذ',
    'ببغاء',
    'فهد',
    'سلحفاة',
    'حصان',
  ],
  drinks: [
    'قهوة تركي',
    'شاي بالنعناع',
    'عصير قصب',
    'سحلب',
    'كركديه',
    'تمر هندي',
    'عصير مانجو',
    'ليمون بالنعناع',
    'كابتشينو',
    'موكا',
    'شوكولاتة ساخنة',
    'شاي كرك',
    'سوبيا',
    'عرقسوس',
    'آيس لاتيه',
    'عصير رمان',
    'ينسون',
    'قرفة باللبن',
    'سموذي فراولة',
    'ميلك شيك فانيليا',
    'عصير جوافة',
    'ماتشا',
    'شاي أخضر',
    'عصير برتقال',
  ],
  sports: [
    'كرة القدم',
    'كرة السلة',
    'التنس الأرضي',
    'السباحة',
    'الملاكمة',
    'كرة اليد',
    'الكرة الطائرة',
    'الجمباز',
    'سباق السيارات',
    'ركوب الخيل',
    'تنس الطاولة',
    'البولينج',
    'البلياردو',
    'الغولف',
    'الشطرنج',
    'المصارعة',
    'التجديف',
    'رفع الأثقال',
    'ركوب الدراجات',
    'التزلج على الجليد',
    'الرماية',
    'السهام',
    'الإسكواش',
    'كرة القدم الشاطئية',
  ],
  objects: [
    'هاتف ذكي',
    'مفتاح السيارة',
    'نظارة شمسية',
    'حقيبة سفر',
    'ساعة يد',
    'سماعة رأس',
    'مكواة',
    'ثلاجة',
    'كاميرا',
    'مظلة',
    'بوصلة',
    'مصباح يدوي',
    'لابتوب',
    'مكنسة كهربائية',
    'مقلاة',
    'منبه',
    'وسادة',
    'دراجة هوائية',
    'تلفاز',
    'ميكروفون',
    'قلم حبر',
    'مرآة',
    'خوذة',
    'جواز سفر',
  ],
};

const CONCRETE_CATEGORIES: BaraConcreteCategoryId[] = [
  'food',
  'movies',
  'places',
  'animals',
  'drinks',
  'sports',
  'objects',
];

export function getBaraCategoryLabel(categoryId: BaraCategoryId): string {
  return BARA_CATEGORIES.find((c) => c.id === categoryId)?.label ?? 'متنوع / عشوائي';
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function pickBaraWordRound(
  preferredCategory: BaraCategoryId,
  usedWords: string[] = [],
): {
  categoryId: BaraConcreteCategoryId;
  secretWord: string;
  guessOptions: string[];
} {
  const categoryId: BaraConcreteCategoryId =
    preferredCategory === 'random'
      ? CONCRETE_CATEGORIES[Math.floor(Math.random() * CONCRETE_CATEGORIES.length)]
      : preferredCategory;

  const pool = BARA_WORD_BANK[categoryId];
  const usedSet = new Set(usedWords);
  const freshPool = pool.filter((word) => !usedSet.has(word));
  const candidatePool = freshPool.length > 0 ? freshPool : pool;

  const secretWord = candidatePool[Math.floor(Math.random() * candidatePool.length)];
  const decoys = shuffleArray(pool.filter((word) => word !== secretWord)).slice(0, 7);
  const guessOptions = shuffleArray([secretWord, ...decoys]);

  return {
    categoryId,
    secretWord,
    guessOptions,
  };
}
