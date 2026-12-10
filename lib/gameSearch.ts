import type { GameDefinition, GameId } from '../types/game';

const GAME_SEARCH_KEYWORDS: Record<GameId, string> = {
  'bara-elsalfa': 'برا السالفة السالفه جاسوس مخفي كلام حفلة spy',
  'meen-feena': 'مين فينا تصويت ضحك صراحة اصحاب حفلة',
  codenames: 'كود نيمز كودنيمز شفرات فرق كلمات codenames',
  'draw-guess': 'رسم وتخمين رسم سبورة ابداع skribbl gartic draw',
  telephone: 'تليفون قديم هاتف رسم جمل كوميديا gartic phone telephone',
  'would-you-rather': 'لو خيرت خيارات اختيارات نقاش محير wyr',
  'letter-challenge': 'اتوبيس كومبليت حروف انسان حيوان نبات جماد بلاد سرعة',
  'snakes-ladders': 'السلم والثعبان سلم ثعبان نرد زهر لوح snakes ladders',
  'bank-alhaz': 'بنك الحظ مونوبولي عقارات فنادق فلوس لوح monopoly bank',
  ludo: 'لودو زهر نرد قطع لوح ludo',
  domino: 'دومينو احجار طاولة لوح domino',
  shayeb: 'الشايب شايب كوتشينة ورق اوراق بطاقات',
  spades: 'سبيدس كوتشينة ورق اوراق بستوني spades',
  ikhdaahom: 'اخدعهم خداع كذب تأليف معلومات fibbage',
  mafia: 'مافيا غموض ليل نهار محقق طبيب تصويت mafia',
  'meen-elaqrab': 'مين الاقرب ارقام تخمين تقدير معلومات',
  'who-am-i': 'من انا شخصيات تلميحات تخمين غموض',
  mazad: 'مزاد مزايدة سرعة فئات تحدي',
  trivia: 'معلومات عامة ثقافة اسئلة مسابقة اختبار quiz trivia',
  buzzer: 'الجرس جرس سرعة رد فعل مسابقة اسئلة buzzer',
  flags: 'اعلام علم دول عواصم جغرافيا خرائط flags',
  proverbs: 'اكمل المثل امثال شعبية حكم اقوال تراث شعر proverbs',
  'royal-rumble': 'الرويال رامبل رويال رامبل royal rumble تصنيفات اجابات فريدة جيمرز كورة تحدي',
  'word-rush': 'لعبة الكلمات كلمات حرف حروف سرعة كتابة سباق عربي word rush',
  'reversed-words': 'الكلمات المعكوسة كلمات معكوسة مقلوبة عكس حروف سرعة بديهة تحدي reversed words',
  billiards: 'بلياردو سنوكر بليارد 8 ball 9 ball speed pool عصا طاولة تصويب كرات لوح',
};

export function normalizeArabicSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function filterGamesByQuery(
  games: GameDefinition[],
  rawQuery: string,
): GameDefinition[] {
  const normalizedQuery = normalizeArabicSearch(rawQuery);
  if (!normalizedQuery) return games;

  const tokens = normalizedQuery.split(' ').filter(Boolean);
  return games.filter((game) => {
    const haystack = normalizeArabicSearch(
      `${game.title} ${game.tagline} ${game.description} ${game.categoryLabel} ${GAME_SEARCH_KEYWORDS[game.id] ?? ''}`,
    );
    return tokens.every((token) => haystack.includes(token));
  });
}
