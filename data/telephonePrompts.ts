import type {
  TelephoneDrawDurationOption,
  TelephoneRoundsOption,
  TelephoneSettings,
  TelephoneWriteDurationOption,
} from '../types/game';

export const TELEPHONE_ROUNDS_OPTIONS: TelephoneRoundsOption[] = [1, 2];

export const TELEPHONE_WRITE_DURATION_OPTIONS: TelephoneWriteDurationOption[] = [
  30, 45, 60,
];

export const TELEPHONE_DRAW_DURATION_OPTIONS: TelephoneDrawDurationOption[] = [60, 90];

export const DEFAULT_TELEPHONE_SETTINGS: TelephoneSettings = {
  totalRounds: 1,
  writeDurationSec: 45,
  drawDurationSec: 60,
};

/**
 * 48 جملة عربية طريفة وواضحة للرسم في لعبة «تليفون قديم»
 */
export const TELEPHONE_PROMPTS: string[] = [
  'قطة بتشرب شاي في البلكونة',
  'ديناصور راكب عجلة في الشارع',
  'بطريق بياكل آيس كريم في الصحرا',
  'رجل فضاء بيلعب كورة على القمر',
  'زرافة لابسة نظارة شمسية',
  'كلب بيسوق عربية شرطة',
  'سمكة قرش خايفة من قطة صغيرة',
  'إنسان آلي بيطبخ مكرونة بشاميل',
  'أرنب شايل شنطة مدرسة تقيلة',
  'فيل بيحاول يتخبى ورا شجرة',
  'قرد بيعزف جيتار فوق سطح العمارة',
  'بطة لابسة تاج ملكي',
  'شبح بيشرب قهوة الصبح',
  'سلحفاة كسبت سباق جري',
  'دب قطبي بيصطاد بيتزا',
  'تمساح بيغسل سنانه بالفرشاة',
  'عصفورة شايلة تليفون كبير',
  'قرصان بيدور على الكنز بالخريطة',
  'نحلة لابسة كاب رياضي',
  'فأر بيتخانق مع قطعة جبنة عملاقة',
  'أخطبوط بيكتب على ٤ لابتوبات',
  'بومة سهرانة بتذاكر للامتحان',
  'جمل راكب سكوتر كهربائي',
  'باندا بيلعب ملاكمة',
  'ساحر طلعله بطيخة من القبعة',
  'طباخ بيطير في الهوا بالبالونات',
  'ثعلب فاتح محل عصير قصب',
  'قطة بتتصور سيلفي قدام الأهرامات',
  'رجل ثلج قاعد قدام المروحة',
  'حصان لابس كوتشي رياضي',
  'بطريق بيلعب بلايستيشن',
  'صبار زعلان عشان محدش بيحضنه',
  'شمس لابسة شمسية من المطر',
  'موزة بتتزحلق على الجليد',
  'دجاجة بتسوق طيارة ورقية',
  'سندوتش برجر بيجري من الكاتشب',
  'سلحفاة راكبة صاروخ فضاء',
  'بطل خارق نسي مفاتيح بيته',
  'فيل بيطير زي الفراشة',
  'قنفذ بيحاول ينفخ بالونة',
  'كلب عامل نفسه دكتور أسنان',
  'سمكة عايشة جوه كوباية عصير',
  'رجل عجوز بيتزلج على لوح تزلج',
  'قطة بتقرا جريدة على الكنبة',
  'ببغاء بيغني في ميكروفون',
  'دب بيقطف نجوم من السما',
  'كائن فضائي بياكل كشري',
  'سلطعون بيلعب شطرنج على الشط',
];

export function pickRandomTelephonePrompt(exclude: string[] = []): string {
  const excluded = new Set(exclude);
  const fresh = TELEPHONE_PROMPTS.filter((p) => !excluded.has(p));
  const pool = fresh.length > 0 ? fresh : TELEPHONE_PROMPTS;
  return pool[Math.floor(Math.random() * pool.length)];
}
