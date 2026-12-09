import { normalizeQuizPromptText } from '../lib/quizDedupe';
import type {
  WyrCategoryId,
  WyrConcreteCategoryId,
  WyrDurationOption,
  WyrQuestion,
  WyrRoundsOption,
  WyrSettings,
} from '../types/game';

export const WYR_CATEGORIES: { id: WyrCategoryId; label: string }[] = [
  { id: 'mixed', label: 'متنوع / عشوائي' },
  { id: 'funny', label: 'مضحك' },
  { id: 'dilemma', label: 'محير' },
  { id: 'hangout', label: 'مواقف قعدة' },
];

export const WYR_ROUNDS_OPTIONS: WyrRoundsOption[] = [5, 8, 10];

export const WYR_DURATION_OPTIONS: WyrDurationOption[] = [15, 25, 35];

export const DEFAULT_WYR_SETTINGS: WyrSettings = {
  totalRounds: 10,
  votingDurationSec: 20,
  category: 'mixed',
  speedBonus: true,
  autoAdvanceSec: 0,
};

export function getWyrCategoryLabel(
  category: WyrCategoryId | WyrConcreteCategoryId | 'custom',
): string {
  if (category === 'custom') return 'سؤال من اللاعبين';
  return WYR_CATEGORIES.find((c) => c.id === category)?.label ?? 'متنوع / عشوائي';
}

export const WYR_QUESTIONS: WyrQuestion[] = [
  // ---------- مضحك (funny) ----------
  {
    id: 'wyr_f1',
    category: 'funny',
    optionA: 'كل ما تضحك يطلع منك صوت بطة حقيقي',
    optionB: 'كل ما تعطس يطلع من جيبك كيس فشار سخن',
  },
  {
    id: 'wyr_f2',
    category: 'funny',
    optionA: 'تلبس بدلة رسمية كاملة على الشط طول الصيف',
    optionB: 'تروح كل الشغل والمشاوير ببيجامة عليها بطوط',
  },
  {
    id: 'wyr_f3',
    category: 'funny',
    optionA: 'تتكلم طول حياتك بصوت همس كأنك بتقول سر',
    optionB: 'تتكلم طول حياتك بصوت عالي كأنك بتنادي حد في آخر الشارع',
  },
  {
    id: 'wyr_f4',
    category: 'funny',
    optionA: 'تعيش أسبوع كامل وإنت بتمشي بضهرك بس',
    optionB: 'تعيش أسبوع كامل وإنت بتغني كل جملة بتقولها',
  },
  {
    id: 'wyr_f5',
    category: 'funny',
    optionA: 'كل ما تفتح التلاجة تلاقي قطة بتبصلك بنظرة لوم',
    optionB: 'كل ما تفتح موبايلك يشتغل صوت منبه الفجر لمدة ٣ ثواني',
  },
  {
    id: 'wyr_f6',
    category: 'funny',
    optionA: 'تاكل الكشري بالشوكة والسكينة في مطعم فاخر',
    optionB: 'تاكل الآيس كريم بشوكة في نص الشارع',
  },
  {
    id: 'wyr_f7',
    category: 'funny',
    optionA: 'تفهم كلام كل القطط والكلاب بس هما يتنمروا عليك طول الوقت',
    optionB: 'تقدر تطير بس على ارتفاع متر واحد وبسرعة المشي العادي',
  },
  {
    id: 'wyr_f8',
    category: 'funny',
    optionA: 'ينساك صاحبك في المطعم ويمشي من غير ما يدفع الحساب',
    optionB: 'تبعت فويس نوت ٣ دقايق بالغلط على جروب العيلة وإنت بتشتكي منهم',
  },
  {
    id: 'wyr_f9',
    category: 'funny',
    optionA: 'يكون عندك شعر لونه نيون أخضر مينفعش تصبغه لمدة سنة',
    optionB: 'تمشي بشرابين مختلفين فوق الجزمة طول السنة',
  },
  {
    id: 'wyr_f10',
    category: 'funny',
    optionA: 'كل ما تقعد على كرسي يطلع صوت صفارة حكم',
    optionB: 'كل ما تدخل أوضة الناس تصفقلك فجأة من غير سبب',
  },
  {
    id: 'wyr_f11',
    category: 'funny',
    optionA: 'تطبخ الغدا لأصحابك وإنت مغمّي عينيك',
    optionB: 'تخلي أصغر واحد في القعدة يقصلك شعرك',
  },
  {
    id: 'wyr_f12',
    category: 'funny',
    optionA: 'تتشال كلمة "يعني" و"بص" من قاموسك للأبد',
    optionB: 'تضطر تنهي كل جملة بتقولها بكلمة "والله أعلم"',
  },
  {
    id: 'wyr_f13',
    category: 'funny',
    optionA: 'تنسى اسمك كل ما تتعرف على حد جديد',
    optionB: 'تضحك ضحكة شريرة في كل المواقف الجادة',
  },
  {
    id: 'wyr_f14',
    category: 'funny',
    optionA: 'تشرب شاي بملح بدل السكر لمدة شهر',
    optionB: 'تاكل بيتزا من غير جبنة لمدة سنة كاملة',
  },

  // ---------- محير (dilemma) ----------
  {
    id: 'wyr_d1',
    category: 'dilemma',
    optionA: 'ترجع بالزمن ١٠ سنين للخلف بكل ذكرياتك الحالية',
    optionB: 'تاخد ١٠ مليون جنيه دلوقتي وتكمل حياتك زي ما هي',
  },
  {
    id: 'wyr_d2',
    category: 'dilemma',
    optionA: 'تقدر تقرأ أفكار الناس بس متقدرش توقف القدرة دي',
    optionB: 'تقدر تختفي وقت ما تحب بس لمدة ٥ دقايق في اليوم فقط',
  },
  {
    id: 'wyr_d3',
    category: 'dilemma',
    optionA: 'متنامش أبداً ومتحسش بالتعب وتستغل الـ ٢٤ ساعة كلهم',
    optionB: 'تنام ٤ ساعات بس وتصحى كل يوم بنشاط وطاقة كاملة',
  },
  {
    id: 'wyr_d4',
    category: 'dilemma',
    optionA: 'تعيش في بيت فخم جداً بس من غير إنترنت تماماً',
    optionB: 'تعيش في أوضة صغيرة متواضعة بس مع أسرع إنترنت وأحدث أجهزة',
  },
  {
    id: 'wyr_d5',
    category: 'dilemma',
    optionA: 'تسافر كل دول العالم مجاناً بس لوحدك دايماً',
    optionB: 'تسافر مكان واحد بس كل سنة بس مع أكتر صحاب بتحبهم',
  },
  {
    id: 'wyr_d6',
    category: 'dilemma',
    optionA: 'تكون أشطر واحد في العالم في مهارة واحدة بس',
    optionB: 'تكون ممتاز ومحبوب في ١٠ مهارات مختلفة',
  },
  {
    id: 'wyr_d7',
    category: 'dilemma',
    optionA: 'تعرف كل أسرار المستقبل بتاعك من دلوقتي',
    optionB: 'تمسح أسوأ ٣ ذكريات في حياتك وتنساهم للأبد',
  },
  {
    id: 'wyr_d8',
    category: 'dilemma',
    optionA: 'تعيش طول حياتك في جو شتا ومطر لطيف',
    optionB: 'تعيش طول حياتك في جو صيف وشمس وبحر',
  },
  {
    id: 'wyr_d9',
    category: 'dilemma',
    optionA: 'تشتغل شغل بتحبه جداً بمرتب متوسط يكفيك بالعافية',
    optionB: 'تشتغل شغل ممل جداً بس بمرتب ضخم يخليك تسافر كل شهر',
  },
  {
    id: 'wyr_d10',
    category: 'dilemma',
    optionA: 'تتكلم كل لغات العالم بطلاقة فورية',
    optionB: 'تعزف كل الآلات الموسيقية باحترافية عالمية',
  },
  {
    id: 'wyr_d11',
    category: 'dilemma',
    optionA: 'تتوقف عن استخدام السوشيال ميديا سنة كاملة مقابل مليون جنيه',
    optionB: 'تتوقف عن أكل الحلويات والقهوة سنة كاملة مقابل نفس المبلغ',
  },
  {
    id: 'wyr_d12',
    category: 'dilemma',
    optionA: 'تكتشف الحقيقة الكاملة لكل لغز غامض في التاريخ',
    optionB: 'تكون أول إنسان يزور كوكب جديد صالح للحياة',
  },
  {
    id: 'wyr_d13',
    category: 'dilemma',
    optionA: 'يكون عندك زر "تراجع" يرجّعك دقيقتين لورا مرة واحدة يومياً',
    optionB: 'يكون عندك زر "إيقاف الوقت" لمدة ١٠ دقايق مرة واحدة أسبوعياً',
  },
  {
    id: 'wyr_d14',
    category: 'dilemma',
    optionA: 'تعيش من غير موسيقى وأغاني نهائياً',
    optionB: 'تعيش من غير أفلام ومسلسلات نهائياً',
  },

  // ---------- مواقف قعدة (hangout) ----------
  {
    id: 'wyr_h1',
    category: 'hangout',
    optionA: 'تسيب موبايلك مفتوح مع أصحابك في القعدة لمدة ١٠ دقايق',
    optionB: 'تدفع حساب الخروجة كلها للغرفة من جيبك النهاردة',
  },
  {
    id: 'wyr_h2',
    category: 'hangout',
    optionA: 'تسافر رحلة طريق ٨ ساعات مع أكتر صاحب بيرغي من غير توقف',
    optionB: 'تسافر نفس الرحلة مع صاحب ساكت تماماً ومفيش راديو في العربية',
  },
  {
    id: 'wyr_h3',
    category: 'hangout',
    optionA: 'تكون إنت دايماً اللي بيختار المطعم ولو طلع وحش الكل يلومك',
    optionB: 'متختارش أبداً وتاكل اللي أصحابك يطلبوه غصب عنك',
  },
  {
    id: 'wyr_h4',
    category: 'hangout',
    optionA: 'تصوّر ستوري مضحكة وإنت بتغني بصوتك الحقيقي وتنزلها عام',
    optionB: 'تقرأ آخر ٥ رسائل بعتّها على واتساب بصوت عالي للقعدة',
  },
  {
    id: 'wyr_h5',
    category: 'hangout',
    optionA: 'خروجة سهرة في البلكونة بشاي وضحك وألعاب جماعية',
    optionB: 'خروجة صاخبة في مطعم وكافيه ولف بالعربية لحد الفجر',
  },
  {
    id: 'wyr_h6',
    category: 'hangout',
    optionA: 'تتأخر على كل خروجاتك ساعة كاملة وصحابك يفضلوا يتريقوا عليك',
    optionB: 'تروح دايماً بدري نص ساعة وتقعد تستنى لوحدك كل مرة',
  },
  {
    id: 'wyr_h7',
    category: 'hangout',
    optionA: 'تتفرج على فيلم رعب في الضلمة لوحدك الساعة ٣ الفجر',
    optionB: 'تتفرج على فيلم ممل ٣ ساعات مع صحابك من غير ما تمسك الموبايل',
  },
  {
    id: 'wyr_h8',
    category: 'hangout',
    optionA: 'تعزم صحابك على أكل من طبخ إيديك ويكونوا صريحين جداً في التقييم',
    optionB: 'تاكل طبق غريب يختارهولك صحابك من المنيو من غير ما تعرف إيه هو',
  },
  {
    id: 'wyr_h9',
    category: 'hangout',
    optionA: 'تطلع رحلة تخييم في الصحرا من غير شبكة موبايل لمدة ٣ أيام',
    optionB: 'تقضي الـ ٣ أيام محبوس في بيت واحد مع شلتك من غير ما تخرجوا',
  },
  {
    id: 'wyr_h10',
    category: 'hangout',
    optionA: 'يكون عندك صاحب واحد بس بس دايماً فاضي لأي خروجة فجائية',
    optionB: 'يكون عندك ١٠ صحاب بس لازم تحجز الخروجة قبلها بشهرين',
  },
  {
    id: 'wyr_h11',
    category: 'hangout',
    optionA: 'تغني في ميكروفون قدام مطعم مليان ناس',
    optionB: 'تقول نكتة بايخة قدام القعدة كلها وتضطر تشرحها بجدية',
  },
  {
    id: 'wyr_h12',
    category: 'hangout',
    optionA: 'تشارك باسورد الواي فاي بس مع شلتك',
    optionB: 'تشارك آخر سندوتش جعان فيه مع أعز صاحب ليك',
  },
  {
    id: 'wyr_h13',
    category: 'hangout',
    optionA: 'تخسر في كل الألعاب الليلة بس إنت اللي بتضحك الناس طول القعدة',
    optionB: 'تكسب المركز الأول في كل لعبة بس الكل يتفق عليك في اللعبة الجاية',
  },
  {
    id: 'wyr_h14',
    category: 'hangout',
    optionA: 'أصحابك يختارولك صورة البروفايل لمدة أسبوع كامل',
    optionB: 'أصحابك يختارولك اللبس اللي هتخرج بيه في الخروجة الجاية',
  },
  {
    id: 'wyr_f15',
    category: 'funny',
    optionA: 'يشتغل صوت تصفيق حماسي كل ما تدخل أي غرفة',
    optionB: 'يشتغل لحن دراما حزينة كل ما تنسى مفاتيحك أو جوالك',
  },
  {
    id: 'wyr_d15',
    category: 'dilemma',
    optionA: 'تسافر مجاناً لأي دولة في العالم بس بدون أي صور أو إنترنت',
    optionB: 'يكون معاك إنترنت صاروخي وأحلى كاميرا بس تسافر مرتين فقط في حياتك',
  },
  {
    id: 'wyr_h15',
    category: 'hangout',
    optionA: 'تقود سيارة السفر والكل نايم ومحدش يرد عليك',
    optionB: 'تجلس في الكرسي الخلفي وتتحمّل اختيار أغاني السائق المكررة ٥ ساعات',
  },

  // ---------- إضافات موسعة (36 سؤالاً جديداً) ----------
  {
    id: 'wyr_f16',
    category: 'funny',
    optionA: 'كل ما تشرب عصير يطلع شارب رغاوي ما يروحش إلا بضحكة',
    optionB: 'كل ما تشرب شاي يطلع صوت "آآآآه" عالي غصب عنك في المقهى',
  },
  {
    id: 'wyr_f17',
    category: 'funny',
    optionA: 'تشتغل مذيع أخبار جد جداً بس تلبس كاب بيلف من فوق',
    optionB: 'تروح فرح صاحبتك أو صاحبك وأنت شايل سلة فاكهة هدية في إيدك',
  },
  {
    id: 'wyr_f18',
    category: 'funny',
    optionA: 'كل ما تقول نكتة محدش يضحك غير شخص غريب في آخر القاعة',
    optionB: 'الناس تضحك على كلامك العادي والجد كأنك تقول ستاند أب كوميدي',
  },
  {
    id: 'wyr_f19',
    category: 'funny',
    optionA: 'تضطر تنادي كل صحابك بلقب «سعادة الباشا» لمدة شهر',
    optionB: 'تضطر تبدأ كل رسالة على واتساب بعبارة «تحية طيبة وبعد»',
  },
  {
    id: 'wyr_f20',
    category: 'funny',
    optionA: 'يتغير صوتك لصوت كرتوني لمدة ساعة كل ما تاكل شوكولاتة',
    optionB: 'تضطر تمشي نطة أرنب في آخر ٥ خطوات قبل أي باب تدخله',
  },
  {
    id: 'wyr_f21',
    category: 'funny',
    optionA: 'تصوّر فيديو وأنت بترقص وتبعته غلط لمديرك أو أستاذك',
    optionB: 'يشتغل ريمكس مهرجان بأعلى صوت في جوالك في قاعة محاضرات هادية',
  },
  {
    id: 'wyr_f22',
    category: 'funny',
    optionA: 'تاكل بطاطس محمرة بصوص الشوكولاتة في عزومة كبيرة',
    optionB: 'تاكل سمك مشوي فوقه سكر بودرة قدام العيلة كلها',
  },
  {
    id: 'wyr_f23',
    category: 'funny',
    optionA: 'يكون عندك بطة أليفة بتمشي وراك في كل مشاويرك وتلبس كرافتة',
    optionB: 'يكون عندك ببغاء بيفضح أسرارك قدام الضيوف في البيت',
  },
  {
    id: 'wyr_f24',
    category: 'funny',
    optionA: 'كل ما تتصور سيلفي عينيك تطلع مقفولة غصب عنك',
    optionB: 'كل ما حد يصورك في صورة جماعية إيدك تطلع مهزوزة في نص وش حد',
  },
  {
    id: 'wyr_f25',
    category: 'funny',
    optionA: 'تفقد القدرة على تذكر أسماء الأكلات وتوصفها بالإشارة فقط',
    optionB: 'تنسى كلمات الأغاني كلها وتألف كلمات عجيبة بصوت واثق',
  },
  {
    id: 'wyr_f26',
    category: 'funny',
    optionA: 'تمشي أسبوع بشبشب أو صندل بيصفر مع كل خطوة',
    optionB: 'تلبس نظارة شمس كبيرة جداً بالليل لمدة أسبوع كامل',
  },
  {
    id: 'wyr_f27',
    category: 'funny',
    optionA: 'تضطر تطلب أوردرك من المطعم باللغة العربية الفصحى بالتشكيل',
    optionB: 'تطلب أوردرك وأنت بتغني الطلب على لحن أغنية حماسية',
  },

  {
    id: 'wyr_d16',
    category: 'dilemma',
    optionA: 'تعيش في جزيرة هادئة معزولة بفيلا فاخرة ومليون كتاب',
    optionB: 'تعيش في قلب أزحم مدينة بالعالم بس في شقة استوديو صغيرة',
  },
  {
    id: 'wyr_d17',
    category: 'dilemma',
    optionA: 'تقدر تتعلم أي لغة جديدة بالكامل في ٢٤ ساعة',
    optionB: 'تقدر تتعلم أي مهارة يدوية أو برمجية في أسبوع واحد',
  },
  {
    id: 'wyr_d18',
    category: 'dilemma',
    optionA: 'تعرف كل اللغات ولا تتكلم غيرهم بالكتابة فقط',
    optionB: 'تتحدث لغة واحدة فقط في حياتك بس تقنع بيها أي إنسان فوراً',
  },
  {
    id: 'wyr_d19',
    category: 'dilemma',
    optionA: 'تحصل على وجبتك المفضلة مجاناً كل يوم مدى الحياة',
    optionB: 'تحصل على تذكرة سفر مجانية مرة واحدة كل عام لأي وجهة',
  },
  {
    id: 'wyr_d20',
    category: 'dilemma',
    optionA: 'تكون مشهوراً جداً عالمياً بس بدون حرية الخروج للشارع',
    optionB: 'تعيش حياة هادئة ميسورة الحال ومحدش يعرفك بره دايرتك',
  },
  {
    id: 'wyr_d21',
    category: 'dilemma',
    optionA: 'تقدر تسافر عبر الزمن لمشاهدة الماضي فقط بدون تغيير شيء',
    optionB: 'تقدر ترى ١٠ دقائق من مستقبلك بعد ١٠ سنوات مرة واحدة فقط',
  },
  {
    id: 'wyr_d22',
    category: 'dilemma',
    optionA: 'يكون عندك ذاكرة حديدية لا تنسى أي تفصيل على الإطلاق',
    optionB: 'يكون عندك قدرة نسيان أي هم أو حزن خلال ٥ دقائق فقط',
  },
  {
    id: 'wyr_d23',
    category: 'dilemma',
    optionA: 'تمتلك بيتاً ملكاً بدون إيجار في بلدك الحالي للأبد',
    optionB: 'تمتلك حرية الإقامة والفنادق المجانية في كل عواصم العالم ٥ سنوات',
  },
  {
    id: 'wyr_d24',
    category: 'dilemma',
    optionA: 'تكتشف علاجاً لمرض مزمن ويبقى اسمك سرياً تماماً',
    optionB: 'تفوز بجائزة مالية كبرى بسبب اختراع ترفيهي بسيط واسمك يلمع',
  },
  {
    id: 'wyr_d25',
    category: 'dilemma',
    optionA: 'تاكل أكل مطبوخ في البيت فقط لآخر العمر بدون أي مطاعم',
    optionB: 'تاكل أكل جاهز ومطاعم بس لآخر العمر بدون ولا طبخة بيتي',
  },
  {
    id: 'wyr_d26',
    category: 'dilemma',
    optionA: 'تقضي حياتك بأجواء خريف ومطر خفيف في جبال خضراء',
    optionB: 'تقضي حياتك على شاطئ استوائي دافئ طوال السنة',
  },
  {
    id: 'wyr_d27',
    category: 'dilemma',
    optionA: 'تستطيع إيقاف المطر والطقس السيئ متى أردت',
    optionB: 'تستطيع شفاء أي جرح بسيط أو صداع بلمسة واحدة',
  },

  {
    id: 'wyr_h16',
    category: 'hangout',
    optionA: 'تنظم خروجة كبيرة من الصفر وتنحرج لو المكان طلع مقفول',
    optionB: 'تروح أي مكان يختاروه صحابك من غير ما تفتح بقك باعتراض',
  },
  {
    id: 'wyr_h17',
    category: 'hangout',
    optionA: 'تلعب ألعاب جماعية مع صحابك لحد الفجر وتروح الشغل مطبق',
    optionB: 'تنام بدري الساعة ١٠ وتسيب القعدة وهي في عز الضحك والحماس',
  },
  {
    id: 'wyr_h18',
    category: 'hangout',
    optionA: 'تتعزم على أكل مجاني في أفخم مطعم بس مع شخص رغاية جداً',
    optionB: 'تدفع إنت الأكل لنفسك وتقعد مع أعز صاحب ليك في كافيه بسيط',
  },
  {
    id: 'wyr_h19',
    category: 'hangout',
    optionA: 'تحكي موقف محرج قديم لسه محدش يعرفه للشلة دلوقتي',
    optionB: 'تدي حسابك في السوشيال ميديا لصاحبك يكتب بوست واحد بس',
  },
  {
    id: 'wyr_h20',
    category: 'hangout',
    optionA: 'تسافر رحلة بحرية على يخت بس الواي فاي مقطوع ٣ أيام',
    optionB: 'تقضي الويك إند في شاليه بسيط مع أصحابك والضحك والأكل',
  },
  {
    id: 'wyr_h21',
    category: 'hangout',
    optionA: 'تشرح لجدك أو جدتك قوانين لعبة مافيا و«برا السالفة» لمدة ساعة',
    optionB: 'تحاول تفوز دور واحد وأنت معصوب العينين بدون كلام',
  },
  {
    id: 'wyr_h22',
    category: 'hangout',
    optionA: 'تتبرع بتنظيف الطاولة وغسل كل كوبايات القعدة بعد السهرة',
    optionB: 'تنزل الساعة ٢ بالليل تجيب الطلبات والعصاير للشلة لوحدك',
  },
  {
    id: 'wyr_h23',
    category: 'hangout',
    optionA: 'تكون المسؤول عن اختيار أفلام سهرة الويك إند كل مرة',
    optionB: 'تكون المسؤول عن جمع الحساب وتحويل الفلوس من الشلة كلها',
  },
  {
    id: 'wyr_h24',
    category: 'hangout',
    optionA: 'يتفق كل أصحابك ضدك من أول جولة في لعبة المافيا والـ ١٠ جولات الجاية',
    optionB: 'تفوز كل الجولات بس تقعد لوحدك ساكت طول اللعب عشان ما يتكشفش دورك',
  },
  {
    id: 'wyr_h25',
    category: 'hangout',
    optionA: 'تبعت رسالة فويس غناء في الجروب وتسيبها يومين من غير ما تمسحها',
    optionB: 'ترن على آخر رقم كلمته وتقوله «وحشتني» وبعدها تقفل الخط',
  },
  {
    id: 'wyr_h26',
    category: 'hangout',
    optionA: 'تقعد أسبوع كامل من غير قهوة أو شاي مع الشلة',
    optionB: 'تقعد أسبوع كامل بدون أي ألعاب موبايل أو جلسات أوراق',
  },
  {
    id: 'wyr_h27',
    category: 'hangout',
    optionA: 'تكشف آخر عملية بحث عملتها على جوجل بصوت عالي للقعدة',
    optionB: 'توري صحابك أول صورة في جاليري الصور عندك النهاردة',
  },
];

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function pickWyrQuestionDeck(
  category: WyrCategoryId,
  count: number,
  usedIds: string[] = [],
  customQuestions: WyrQuestion[] = [],
  excludePrompts: string[] = [],
): WyrQuestion[] {
  const usedSet = new Set(usedIds);
  const usedPromptSet = new Set(
    excludePrompts.map(normalizeQuizPromptText).filter(Boolean),
  );

  const isUsed = (q: WyrQuestion) =>
    usedSet.has(q.id) ||
    usedPromptSet.has(normalizeQuizPromptText(`${q.optionA} | ${q.optionB}`));

  // Prioritize unused player-submitted custom questions first!
  const freshCustom = customQuestions.filter((q) => !isUsed(q));
  const usedCustom = customQuestions.filter((q) => isUsed(q));

  const categoryPool =
    category === 'mixed'
      ? WYR_QUESTIONS
      : WYR_QUESTIONS.filter((q) => q.category === category);

  const freshBank = shuffle(categoryPool.filter((q) => !isUsed(q)));
  const recycledBank = shuffle(categoryPool.filter((q) => isUsed(q)));

  const combined = [...freshCustom, ...freshBank, ...recycledBank, ...usedCustom];
  if (combined.length < count) {
    const existingIds = new Set(combined.map((q) => q.id));
    const extras = shuffle(WYR_QUESTIONS.filter((q) => !existingIds.has(q.id)));
    combined.push(...extras);
  }
  return combined.slice(0, Math.max(1, Math.min(count, combined.length)));
}
