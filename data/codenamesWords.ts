import type { CodenamesWordPackId } from '../types/game';

/**
 * حزم كلمات عربية متنوعة ومنسّقة للعبة كود نيمز.
 * كلمات مفردة غنية بالارتباطات لسهولة ابتكار تلميحات ذكية.
 */

export const CODENAMES_CLASSIC_WORDS: string[] = [
  'قمر',
  'شمس',
  'بحر',
  'صحراء',
  'جبل',
  'غابة',
  'نهر',
  'جزيرة',
  'ثلج',
  'نار',
  'رياح',
  'مطر',
  'برق',
  'سحابة',
  'نجمة',
  'فضاء',
  'كوكب',
  'تاج',
  'سيف',
  'درع',
  'قلعة',
  'كنز',
  'خريطة',
  'بوصلة',
  'مفتاح',
  'قفل',
  'جسر',
  'برج',
  'بوابة',
  'نفق',
  'سفينة',
  'طائرة',
  'قطار',
  'صاروخ',
  'سيارة',
  'دراجة',
  'مرساة',
  'شراع',
  'ساعة',
  'مرآة',
  'شمعة',
  'فانوس',
  'كاميرا',
  'تلسكوب',
  'هاتف',
  'راديو',
  'مسرح',
  'سينما',
  'موسيقى',
  'بيانو',
  'عود',
  'طبل',
  'لوحة',
  'تمثال',
  'كتاب',
  'قلم',
  'ورقة',
  'رسالة',
  'صحيفة',
  'مكتبة',
  'مدرسة',
  'جامعة',
  'مستشفى',
  'مطار',
  'فندق',
  'مطعم',
  'سوق',
  'حديقة',
  'ملعب',
  'متحف',
  'طبيب',
  'طيار',
  'بحار',
  'مهندس',
  'رسام',
  'ملك',
  'فارس',
  'جاسوس',
  'ساحر',
  'بطل',
  'أسد',
  'نسر',
  'ذئب',
  'ثعلب',
  'فيل',
  'حصان',
  'جمل',
  'حوت',
  'دولفين',
  'أخطبوط',
  'تنين',
  'فراشة',
  'نحلة',
  'عنكبوت',
  'بومة',
  'قهوة',
  'شاي',
  'خبز',
  'عسل',
  'تفاح',
  'زيتون',
  'نخلة',
  'وردة',
  'شجرة',
  'ذهب',
  'فضة',
  'ألماس',
  'حديد',
  'زجاج',
  'خشب',
  'حرير',
  'صوت',
  'ظل',
  'حلم',
  'زمن',
  'سر',
  'لغز',
  'قلب',
  'عين',
  'يد',
];

export const CODENAMES_CULTURE_WORDS: string[] = [
  'مصر',
  'دبي',
  'تونس',
  'سودان',
  'القاهرة',
  'الرياض',
  'بغداد',
  'دمشق',
  'القدس',
  'بيروت',
  'مراكش',
  'الأندلس',
  'النيل',
  'الفرات',
  'هرم',
  'أبو الهول',
  'البتراء',
  'واحة',
  'قافلة',
  'خيمة',
  'رمال',
  'هلال',
  'مئذنة',
  'قبة',
  'فانوس',
  'كنافة',
  'حمص',
  'فلافل',
  'تمر',
  'نعناع',
  'بخور',
  'عنبر',
  'مسك',
  'زعفران',
  'رباب',
  'موشح',
  'قصيدة',
  'خطاط',
  'سلطان',
  'وزير',
  'صقر',
  'غزال',
  'هملايا',
  'أطلس',
  'جبل جليدي',
];

export const CODENAMES_DAILY_WORDS: string[] = [
  'شاشة',
  'غسالة',
  'ثلاجة',
  'مضرب',
  'كرة',
  'زجاجة',
  'معجون',
  'إطار',
  'إبرة',
  'مظلة',
  'معدن',
  'قمع',
  'ليزر',
  'قمر صناعي',
  'طباخ',
  'محامي',
  'عبقري',
  'ساحرة',
  'حشرة',
  'ثور',
  'رمح',
  'سور',
  'ذراع',
  'روح',
  'شفرة',
  'رباط',
  'دورة',
  'شكل',
  'لعبة',
  'ليل',
  'صغير',
  'ربع',
  'ريح',
  'ماء',
  'جني',
  'مقعد',
  'وسادة',
  'مطبخ',
  'نافذة',
  'مصباح',
  'سماعة',
  'حقيبة',
  'مقص',
  'خاتم',
  'نظارة',
];

export const CODENAMES_WORDS: string[] = Array.from(
  new Set([
    ...CODENAMES_CLASSIC_WORDS,
    ...CODENAMES_CULTURE_WORDS,
    ...CODENAMES_DAILY_WORDS,
  ]),
);

export interface CodenamesWordPackInfo {
  id: CodenamesWordPackId;
  label: string;
  subtitle: string;
  count: number;
}

export const CODENAMES_WORD_PACKS: CodenamesWordPackInfo[] = [
  {
    id: 'all',
    label: 'العربية الشاملة',
    subtitle: 'جميع الحزم معاً لتجربة متجددة',
    count: CODENAMES_WORDS.length,
  },
  {
    id: 'classic',
    label: 'الأسماء الحركية الكلاسيكية',
    subtitle: 'الكلمات الأصلية الغنية بالروابط',
    count: CODENAMES_CLASSIC_WORDS.length,
  },
  {
    id: 'culture',
    label: 'ثقافة ومدن عربية',
    subtitle: 'معالم وتراث وأطعمة ومدن',
    count: CODENAMES_CULTURE_WORDS.length,
  },
  {
    id: 'daily',
    label: 'حياة يومية وأشياء',
    subtitle: 'أدوات ومهن وكلمات سريعة البديهة',
    count: CODENAMES_DAILY_WORDS.length,
  },
];

export function getCodenamesWordPackPool(packId: CodenamesWordPackId = 'all'): string[] {
  switch (packId) {
    case 'classic':
      return CODENAMES_CLASSIC_WORDS;
    case 'culture':
      return CODENAMES_CULTURE_WORDS;
    case 'daily':
      return CODENAMES_DAILY_WORDS;
    case 'all':
    default:
      return CODENAMES_WORDS;
  }
}

export function getCodenamesWordPackLabel(packId: CodenamesWordPackId = 'all'): string {
  return CODENAMES_WORD_PACKS.find((p) => p.id === packId)?.label ?? 'العربية الشاملة';
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function pickCodenamesBoardWords(
  usedWords: string[] = [],
  packId: CodenamesWordPackId = 'all',
): string[] {
  const pool = getCodenamesWordPackPool(packId);
  const usedSet = new Set(usedWords);
  const fresh = shuffle(pool.filter((w) => !usedSet.has(w)));
  if (fresh.length >= 25) {
    return fresh.slice(0, 25);
  }
  const recycled = shuffle(pool.filter((w) => usedSet.has(w))).slice(
    0,
    25 - fresh.length,
  );
  return shuffle([...fresh, ...recycled]);
}
