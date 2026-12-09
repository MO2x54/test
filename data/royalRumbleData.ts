import type {
  RoyalRumbleCategoryId,
  RoyalRumblePrompt,
  RoyalRumbleSettings,
} from '../types/game';

export const ROYAL_RUMBLE_CATEGORIES: Array<{
  id: RoyalRumbleCategoryId;
  label: string;
  description: string;
}> = [
  {
    id: 'mixed',
    label: 'عشوائي منوّع (الكل)',
    description: 'خليط متوازن من الجيمرز، الكورة، المواقف اليومية، والثقافة العامة',
  },
  {
    id: 'gamers',
    label: 'جيمرز وألعاب',
    description: 'GTA، Valorant، ألعاب العالم المفتوح، البقاء، والشخصيات الشهيرة',
  },
  {
    id: 'football',
    label: 'كورة ورياضة',
    description: 'أندية، منتخبات، ملاعب، بطولات، ولاعبين عالميين وعرب',
  },
  {
    id: 'daily',
    label: 'حياتية ويومية',
    description: 'مواقف الشارع والامتحانات والمطبخ والثلاجة والأكلات اليومية',
  },
  {
    id: 'general',
    label: 'منوعات وثقافة عامة',
    description: 'دول وعواصم، أفلام ومسلسلات، اختراعات، حيوانات، وماركات',
  },
];

export const DEFAULT_ROYAL_RUMBLE_SETTINGS: RoyalRumbleSettings = {
  category: 'mixed',
  totalRounds: 8,
  roundDurationSec: 30,
  autoAdvanceSec: 0,
};

export function normalizeRoyalRumbleCategoryId(
  value: unknown,
): RoyalRumbleCategoryId {
  if (
    value === 'mixed' ||
    value === 'gamers' ||
    value === 'football' ||
    value === 'daily' ||
    value === 'general'
  ) {
    return value;
  }
  return DEFAULT_ROYAL_RUMBLE_SETTINGS.category;
}

export function getRoyalRumbleCategoryLabel(
  category: RoyalRumbleCategoryId,
): string {
  return (
    ROYAL_RUMBLE_CATEGORIES.find((item) => item.id === category)?.label ??
    'عشوائي منوّع (الكل)'
  );
}

export const ROYAL_RUMBLE_PROMPTS: RoyalRumblePrompt[] = [
  // ================= جيمرز (20 سؤال) =================
  {
    id: 'rr-gm-01',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'شخصية من سلسلة ألعاب GTA',
    examples: ['CJ', 'تريفور', 'مايكل', 'فرانكلين', 'تومي فيرسيتي', 'نيكو بيليك', 'بيج سموك', 'ليستر', 'لامار', 'سويت'],
  },
  {
    id: 'rr-gm-02',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'عميل (Agent) من لعبة Valorant',
    examples: ['Jett', 'Reyna', 'Sage', 'Omen', 'Phoenix', 'Sova', 'Viper', 'Killjoy', 'Cypher', 'Chamber', 'Raze'],
  },
  {
    id: 'rr-gm-03',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'سلاح من لعبة Valorant',
    examples: ['Vandal', 'Phantom', 'Operator', 'Sheriff', 'Spectre', 'Classic', 'Ghost', 'Marshal', 'Odin', 'Guardian'],
  },
  {
    id: 'rr-gm-04',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'لعبة عالم مفتوح (Open World)',
    examples: ['GTA V', 'Red Dead Redemption 2', 'Elden Ring', 'The Witcher 3', 'Skyrim', 'Cyberpunk 2077', 'Zelda', 'Assassin Creed', 'Far Cry'],
  },
  {
    id: 'rr-gm-05',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'لعبة بقاء (Survival) مشهورة',
    examples: ['Minecraft', 'Rust', 'Subnautica', 'The Forest', 'ARK', 'DayZ', 'Don’t Starve', 'Terraria', 'Valheim', 'Raft'],
  },
  {
    id: 'rr-gm-06',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'شخصية كلاسيكية من ألعاب الفيديو',
    examples: ['ماريو', 'سونيك', 'كراش', 'باك مان', 'لويجي', 'لارا كروفت', 'كريتوس', 'لينك', 'بيكاتشو', 'رايو'],
  },
  {
    id: 'rr-gm-07',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'خريطة أو مدينة شهيرة داخل لعبة فيديو',
    examples: ['لوس سانتوس', 'فايس سيتي', 'إيرانجل', 'ميرامار', 'Dust 2', 'Ascent', 'Bind', 'نيوكتاون', 'غوثام', 'بوشينكي'],
  },
  {
    id: 'rr-gm-08',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'بطل من لعبة League of Legends أو Dota 2',
    examples: ['Yasuo', 'Jinx', 'Ahri', 'Lux', 'Zed', 'Lee Sin', 'Teemo', 'Pudge', 'Invoker', 'Darius'],
  },
  {
    id: 'rr-gm-09',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'سلاح أو أداة مشهورة في PUBG أو Fortnite',
    examples: ['M416', 'AKM', 'AWM', 'Kar98k', 'سكار', 'طاسة', 'SCAR', 'Pump Shotgun', 'قنبلة دخان', 'ميدكيت'],
  },
  {
    id: 'rr-gm-10',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'لعبة رعب مشهورة',
    examples: ['Resident Evil', 'Outlast', 'Silent Hill', 'Phasmophobia', 'Five Nights at Freddy’s', 'Amnesia', 'Little Nightmares', 'Dead by Daylight'],
  },
  {
    id: 'rr-gm-11',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'شركة تطوير أو نشر ألعاب عالمية',
    examples: ['Rockstar', 'Ubisoft', 'EA', 'Nintendo', 'Riot Games', 'Valve', 'Capcom', 'Activision', 'FromSoftware', 'Epic Games'],
  },
  {
    id: 'rr-gm-12',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'جهاز ألعاب (Console) قديم أو حديث',
    examples: ['PlayStation 5', 'PlayStation 2', 'Xbox 360', 'Nintendo Switch', 'أتاري', 'سيجا', 'Game Boy', 'PSP', 'Wii', 'Steam Deck'],
  },
  {
    id: 'rr-gm-13',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'لعبة سباق سيارات مشهورة',
    examples: ['Need for Speed', 'Forza Horizon', 'Gran Turismo', 'Mario Kart', 'Asphalt', 'Rocket League', 'Blur', 'Crew', 'F1'],
  },
  {
    id: 'rr-gm-14',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'زعيم أو عدو (Boss) مشهور في الألعاب',
    examples: ['باوزر', 'نيميسيس', 'دكتور إيجمان', 'مالينيا', 'زيوس', 'إندر دراجون', 'فااس', 'دكتور كورتكس', 'ليدي ديميتريسكو'],
  },
  {
    id: 'rr-gm-15',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'لعبة جماعية تلعبها مع أصحابك (Co-op / Party)',
    examples: ['Among Us', 'Fall Guys', 'It Takes Two', 'Overcooked', 'Lethal Company', 'Rocket League', 'UNO', 'Human Fall Flat', 'Gang Beasts'],
  },
  {
    id: 'rr-gm-16',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'شخصية من لعبة قتال (Mortal Kombat / Tekken / Street Fighter)',
    examples: ['سكوربيون', 'سب زيرو', 'ليو كانج', 'جين كازاما', 'كازويا', 'رايو', 'كين', 'تشن لي', 'جوني كيج', 'رايدن'],
  },
  {
    id: 'rr-gm-17',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'حاجة تقدر تصنعها أو تجمعها في Minecraft',
    examples: ['دايموند', 'سيف', 'بيكاكس', 'تورش', 'سرير', 'كرافتنج تيبل', 'فرن', 'TNT', 'بوابة نيذر', 'قارب'],
  },
  {
    id: 'rr-gm-18',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'شخصية من Overwatch أو Apex Legends',
    examples: ['Tracer', 'Genji', 'Mercy', 'Reaper', 'D.Va', 'Wraith', 'Octane', 'Pathfinder', 'Bloodhound', 'Hanzo'],
  },
  {
    id: 'rr-gm-19',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'لعبة موبايل إدمانية مشهورة',
    examples: ['Clash Royale', 'Clash of Clans', 'Subway Surfers', 'Brawl Stars', 'Candy Crush', 'Temple Run', 'Free Fire', '8 Ball Pool', 'PUBG Mobile'],
  },
  {
    id: 'rr-gm-20',
    category: 'gamers',
    categoryLabel: 'جيمرز وألعاب',
    prompt: 'شخصية رئيسية في سلسلة Assassin’s Creed أو Call of Duty',
    examples: ['إيزيو', 'الطائر', 'بايك', 'كابتن برايس', 'جوست', 'سوب', 'ماسون', 'وودز', 'إدوارد كينواي', 'كونور'],
  },

  // ================= كورة (20 سؤال) =================
  {
    id: 'rr-fb-01',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'نادي لعب له كريستيانو رونالدو',
    examples: ['ريال مدريد', 'مانشستر يونايتد', 'يوفنتوس', 'النصر', 'سبورتنج لشبونة'],
  },
  {
    id: 'rr-fb-02',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'نادي لعب له ليونيل ميسي أو نيمار أو مبابي',
    examples: ['برشلونة', 'باريس سان جيرمان', 'إنتر ميامي', 'الهلال', 'سانتوس', 'ريال مدريد', 'موناكو'],
  },
  {
    id: 'rr-fb-03',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'منتخب فاز بكأس العالم من قبل',
    examples: ['البرازيل', 'الأرجنتين', 'ألمانيا', 'إيطاليا', 'فرنسا', 'إسبانيا', 'إنجلترا', 'الأوروغواي'],
  },
  {
    id: 'rr-fb-04',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'ملعب كرة قدم عالمي أو عربي مشهور',
    examples: ['سانتياغو برنابيو', 'كامب نو', 'أولد ترافورد', 'أنفيلد', 'سان سيرو', 'استاد القاهرة', 'ويمبلي', 'أليانز أرينا', 'لوسيل'],
  },
  {
    id: 'rr-fb-05',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'بطولة كرة قدم عالمية أو قارية',
    examples: ['كأس العالم', 'دوري أبطال أوروبا', 'كأس أمم أفريقيا', 'اليورو', 'كوبا أمريكا', 'دوري أبطال أفريقيا', 'دوري أبطال آسيا', 'الدوري الأوروبي'],
  },
  {
    id: 'rr-fb-06',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'نادي في الدوري الإنجليزي الممتاز',
    examples: ['ليفربول', 'أرسنال', 'مانشستر سيتي', 'تشيلسي', 'مانشستر يونايتد', 'توتنهام', 'نيوكاسل', 'أستون فيلا', 'إيفرتون', 'وست هام'],
  },
  {
    id: 'rr-fb-07',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'نادي في الدوري الإسباني أو الإيطالي',
    examples: ['ريال مدريد', 'برشلونة', 'أتلتيكو مدريد', 'إشبيلية', 'فالنسيا', 'ميلان', 'إنتر ميلان', 'يوفنتوس', 'نابولي', 'روما'],
  },
  {
    id: 'rr-fb-08',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'نادي عربي شهير',
    examples: ['الأهلي', 'الزمالك', 'الهلال', 'النصر', 'الاتحاد', 'الترجي', 'الوداد', 'الرجاء', 'السد', 'العين'],
  },
  {
    id: 'rr-fb-09',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'حارس مرمى عالمي أو عربي مشهور',
    examples: ['نوير', 'بوفون', 'كاسياس', 'كورتوا', 'أليسون', 'إيميليانو مارتينيز', 'عصام الحضري', 'ياسين بونو', 'محمد الشناوي', 'تير شتيغن'],
  },
  {
    id: 'rr-fb-10',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'مدرب كرة قدم عالمي أو عربي مشهور',
    examples: ['غوارديولا', 'أنشيلوتي', 'كلوب', 'مورينيو', 'زيدان', 'فيرغسون', 'حسن شحاتة', 'وليد الركراكي', 'دييغو سيميوني', 'تشابي ألونسو'],
  },
  {
    id: 'rr-fb-11',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'لاعب فاز بالكرة الذهبية (Ballon d’Or)',
    examples: ['ميسي', 'رونالدو', 'بنزيما', 'مودريتش', 'زيدان', 'رونالدينيو', 'كاكا', 'رودري', 'رونالدو الظاهرة', 'فيغو'],
  },
  {
    id: 'rr-fb-12',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'لاعب مصري أو عربي احترف في أوروبا',
    examples: ['محمد صلاح', 'عمر مرموش', 'أشرف حكيمي', 'رياض محرز', 'حكيم زياش', 'محمد النني', 'تريزيجيه', 'أحمد حسام ميدو', 'مصطفى محمد', 'سفيان أمرابط'],
  },
  {
    id: 'rr-fb-13',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'مهاجم أسطوري في تاريخ كرة القدم',
    examples: ['بيليه', 'مارادونا', 'رونالدو الظاهرة', 'تييري هنري', 'ليفاندوفسكي', 'سواريز', 'هالاند', 'دروغبا', 'إبراهيموفيتش', 'فان باستن'],
  },
  {
    id: 'rr-fb-14',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'مصطلح أو مخالفة في كرة القدم',
    examples: ['تسلل', 'ركلة جزاء', 'ركنية', 'كارت أحمر', 'كارت أصفر', 'فول', 'تماس', 'هاتريك', 'ريمونتادا', 'الفار'],
  },
  {
    id: 'rr-fb-15',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'منتخب أوروبي شارك في اليورو',
    examples: ['فرنسا', 'إسبانيا', 'ألمانيا', 'إيطاليا', 'البرتغال', 'هولندا', 'بلجيكا', 'كرواتيا', 'إنجلترا', 'سويسرا'],
  },
  {
    id: 'rr-fb-16',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'منتخب أفريقي شارك في كأس أمم أفريقيا',
    examples: ['مصر', 'المغرب', 'الجزائر', 'تونس', 'السنغال', 'نيجيريا', 'الكاميرون', 'كوت ديفوار', 'غانا', 'جنوب أفريقيا'],
  },
  {
    id: 'rr-fb-17',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'فريق فاز بدوري أبطال أوروبا من قبل',
    examples: ['ريال مدريد', 'ميلان', 'بايرن ميونخ', 'ليفربول', 'برشلونة', 'إنتر ميلان', 'تشيلسي', 'مانشستر سيتي', 'أياكس', 'بورتو'],
  },
  {
    id: 'rr-fb-18',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'لاعب وسط (Midfielder) عالمي مشهور',
    examples: ['إنييستا', 'تشافي', 'مودريتش', 'توني كروس', 'دي بروين', 'بيلينغهام', 'كانتي', 'بيرلو', 'جيرارد', 'بيدري'],
  },
  {
    id: 'rr-fb-19',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'مدافع عالمي مشهور في كرة القدم',
    examples: ['راموس', 'فان دايك', 'مالديني', 'بويول', 'روبرتو كارلوس', 'بيكيه', 'كانافارو', 'مارسيلو', 'روديجر', 'روبن دياز'],
  },
  {
    id: 'rr-fb-20',
    category: 'football',
    categoryLabel: 'كورة ورياضة',
    prompt: 'منتخب شارك في كأس العالم 2022 في قطر',
    examples: ['الأرجنتين', 'فرنسا', 'المغرب', 'السعودية', 'تونس', 'قطر', 'اليابان', 'البرازيل', 'البرتغال', 'كرواتيا'],
  },

  // ================= حياتية ويومية (20 سؤال) =================
  {
    id: 'rr-dl-01',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'حاجة بتلاقيها دايماً في الشنطة',
    examples: ['مفاتيح', 'محفظة', 'شاحن', 'سماعة', 'مناديل', 'قلم', 'زجاجة مياه', 'عطر', 'نظارة شمس', 'باور بانك'],
  },
  {
    id: 'rr-dl-02',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'حاجة موجودة في كل مطبخ',
    examples: ['سكينة', 'معلقة', 'طبق', 'حلة', 'طاسة', 'بوتاجاز', 'كاتل', 'خلاط', 'كوباية', 'ملح'],
  },
  {
    id: 'rr-dl-03',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'حاجة بتلاقيها في الثلاجة',
    examples: ['لبن', 'جبنة', 'بيض', 'زجاجة مياه', 'طماطم', 'خيار', 'عصير', 'زبدة', 'كاتشب', 'فواكه'],
  },
  {
    id: 'rr-dl-04',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'موقف مشهور أو مزعج بيحصل في المواصلات',
    examples: ['زحمة', 'مافيش فكة', 'حد بينام على كتفك', 'أغاني بصوت عالي', 'شباك مقفول', 'تقفيل طريق', 'تعدّي محطتك', 'خناقة على الأجرة'],
  },
  {
    id: 'rr-dl-05',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'حاجة بتحصل يوم الامتحان',
    examples: ['نسيان القلم', 'مراجعة ليلة الامتحان', 'شرب قهوة', 'توتر', 'سؤال من بره المنهج', 'تأخير على اللجنة', 'تأليف إجابة', 'ضغط الوقت'],
  },
  {
    id: 'rr-dl-06',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'موقف متكرر في الشغل أو الجامعة',
    examples: ['اجتماع طويل', 'شرب قهوة', 'النت فصل', 'تأخير الصبح', 'ديدلاين', 'طلب أكل', 'المحاضرة اتلغت', 'شحن الموبايل'],
  },
  {
    id: 'rr-dl-07',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'أكلة شعبية مصرية أو عربية',
    examples: ['كشري', 'فول وطعمية', 'ملوخية', 'محشي', 'كبسة', 'شاورما', 'منسف', 'مسخن', 'حواوشي', 'فتة'],
  },
  {
    id: 'rr-dl-08',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'مشروب بتطلبه في القهوة أو الكافيه',
    examples: ['قهوة تركي', 'شاي', 'نسكافيه', 'آيس كوفي', 'لاتيه', 'سحلب', 'عصير مانجو', 'ليمون نعناع', 'هوت شوكليت', 'كركديه'],
  },
  {
    id: 'rr-dl-09',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'عادة أو حاجة بتعملها قبل النوم',
    examples: ['تصفح الموبايل', 'ظبط المنبه', 'شرب مياه', 'قفل النور', 'تفريش الأسنان', 'شحن الموبايل', 'سماع مزيكا', 'تفكير زيادة'],
  },
  {
    id: 'rr-dl-10',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'عذر مشهور لما تتأخر عن ميعادك',
    examples: ['الطريق زحمة', 'راحت عليا نومة', 'النت فصل', 'المواصلات وقفت', 'أنا على وصول', 'حصل ظرف طارئ', 'العربية عطلت', 'الأسنسير عطل'],
  },
  {
    id: 'rr-dl-11',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'حاجة بتضيع منك في البيت كل شوية',
    examples: ['الريموت', 'المفاتيح', 'فردة شراب', 'الشاحن', 'السماعة', 'النظارة', 'الموبايل', 'الولاعة', 'قصافة', 'قلم'],
  },
  {
    id: 'rr-dl-12',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'تطبيق بتفتحه يومياً على الموبايل',
    examples: ['واتساب', 'إنستغرام', 'تيك توك', 'يوتيوب', 'فيسبوك', 'إكس', 'سناب شات', 'تليجرام', 'سبوتيفاي', 'ديسكورد'],
  },
  {
    id: 'rr-dl-13',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'سناك أو تسالي بتاكلها وأنت بتتفرج على فيلم',
    examples: ['فشار', 'شيبسي', 'لب', 'سوداني', 'شوكولاتة', 'ناتشوز', 'مكسرات', 'بيبسي', 'آيس كريم', 'ترمس'],
  },
  {
    id: 'rr-dl-14',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'صوت مزعج بيصحيك من النوم',
    examples: ['المنبه', 'شنيور الجيران', 'كلاكسات العربيات', 'صوت المكنسة', 'جرس الباب', 'صوت التليفون', 'خبط باب', 'صراخ أطفال'],
  },
  {
    id: 'rr-dl-15',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'حاجة بتاخدها معاك في المصيف أو السفر',
    examples: ['مايوه', 'نظارة شمس', 'صن بلوك', 'فوطة', 'شاحن', 'كوتشي', 'شبشب', 'كاميرا', 'كاب', 'باسبور'],
  },
  {
    id: 'rr-dl-16',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'جملة مشهورة بتقولها الأمهات',
    examples: ['سيب الموبايل', 'اتغطى كويس', 'أنت مش صغير', 'اطفي النور', 'لما تيجي نتحاسب', 'قوم ذاكر', 'كل كويس', 'هتفضل سهران'],
  },
  {
    id: 'rr-dl-17',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'مكان بتخرج فيه في الويك إند مع صحابك',
    examples: ['كافيه', 'سينما', 'مول', 'بلايستيشن', 'مطعم', 'الكورنيش', 'النادي', 'ملاهي', 'بولينج', 'حديقة'],
  },
  {
    id: 'rr-dl-18',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'هدية شائعة في أعياد الميلاد',
    examples: ['ساعة', 'برفان', 'محفظة', 'تيشيرت', 'سماعة', 'ورد', 'شوكولاتة', 'مج', 'سلسلة', 'كتاب'],
  },
  {
    id: 'rr-dl-19',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'حاجة موجودة في كل أوضة نوم',
    examples: ['سرير', 'دولاب', 'مخدة', 'مكتب', 'مراية', 'ستارة', 'تكييف', 'مروحة', 'أباجورة', 'سجادة'],
  },
  {
    id: 'rr-dl-20',
    category: 'daily',
    categoryLabel: 'حياتية ويومية',
    prompt: 'نوع حلوى شرقية أو غربية مشهورة',
    examples: ['كنافة', 'بسبوسة', 'بقلاوة', 'أم علي', 'تشيز كيك', 'تيراميسو', 'دوناتس', 'وافل', 'بان كيك', 'قطايف'],
  },

  // ================= منوعات وثقافة عامة (20 سؤال) =================
  {
    id: 'rr-gn-01',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'دولة عربية',
    examples: ['مصر', 'السعودية', 'الإمارات', 'المغرب', 'الأردن', 'تونس', 'الجزائر', 'الكويت', 'قطر', 'لبنان', 'العراق', 'عُمان'],
  },
  {
    id: 'rr-gn-02',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'عاصمة دولة أوروبية',
    examples: ['باريس', 'لندن', 'روما', 'مدريد', 'برلين', 'أثينا', 'فيينا', 'أمستردام', 'لشبونة', 'براغ'],
  },
  {
    id: 'rr-gn-03',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'دولة في قارة آسيا',
    examples: ['اليابان', 'الصين', 'كوريا الجنوبية', 'الهند', 'تايلاند', 'ماليزيا', 'إندونيسيا', 'تركيا', 'فيتنام', 'باكستان'],
  },
  {
    id: 'rr-gn-04',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'فيلم عربي مشهور (كوميدي أو درامي)',
    examples: ['الناظر', 'الفيل الأزرق', 'إبراهيم الأبيض', 'عسل أسود', 'إكس لارج', 'الكيت كات', 'ولاد رزق', 'اللمبي', 'صعيدي في الجامعة الأمريكية', 'المصلحة'],
  },
  {
    id: 'rr-gn-05',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'فيلم عالمي أو أنيميشن مشهور',
    examples: ['إنترستيلر', 'إنسبشن', 'تيتانيك', 'أفاتار', 'الأسد الملك', 'توي ستوري', 'باتمان', 'هاري بوتر', 'أفنجرز', 'الجوكر'],
  },
  {
    id: 'rr-gn-06',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'مسلسل عالمي أو عربي مشهور',
    examples: ['Breaking Bad', 'Game of Thrones', 'La Casa de Papel', 'Stranger Things', 'Friends', 'Squid Game', 'الكبير أوي', 'الاختيار', 'لن أعيش في جلباب أبي', 'باب الحارة'],
  },
  {
    id: 'rr-gn-07',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'اختراع غيّر حياة البشر',
    examples: ['الكهرباء', 'الإنترنت', 'الهاتف', 'الطائرة', 'السيارة', 'الكمبيوتر', 'المصباح', 'الطباعة', 'التلفزيون', 'البوصلة'],
  },
  {
    id: 'rr-gn-08',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'حيوان مفترس أو بري',
    examples: ['أسد', 'نمر', 'فهد', 'ذئب', 'دب', 'ثعلب', 'تمساح', 'ضبع', 'فيل', 'زرافة'],
  },
  {
    id: 'rr-gn-09',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'كائن بحري أو طائر مشهور',
    examples: ['دولفين', 'قرش', 'حوت', 'أخطبوط', 'سلحفاة', 'نسر', 'صقر', 'ببغاء', 'بطريق', 'فلامنجو'],
  },
  {
    id: 'rr-gn-10',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'ماركة ملابس أو أحذية عالمية',
    examples: ['نايكي', 'أديداس', 'بوما', 'زارا', 'جوتشي', 'لاكوست', 'ريبوك', 'كونفرس', 'بالنسياجا', 'نيو بالانس'],
  },
  {
    id: 'rr-gn-11',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'ماركة سيارات عالمية',
    examples: ['مرسيدس', 'بي إم دبليو', 'تويوتا', 'فيراري', 'لامبورغيني', 'بورش', 'أودي', 'هيونداي', 'كيا', 'تيسلا'],
  },
  {
    id: 'rr-gn-12',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'ماركة تكنولوجيا أو موبايلات',
    examples: ['أبل', 'سامسونج', 'شاومي', 'سوني', 'هواوي', 'أوبو', 'ديل', 'إل جي', 'مايكروسوفت', 'جوجل'],
  },
  {
    id: 'rr-gn-13',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'فاكهة صيفية أو شتوية',
    examples: ['مانجو', 'بطيخ', 'فراولة', 'موز', 'تفاح', 'برتقال', 'عنب', 'رمان', 'كيوي', 'خوخ'],
  },
  {
    id: 'rr-gn-14',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'آلة موسيقية',
    examples: ['جيتار', 'بيانو', 'عود', 'كمان', 'ناي', 'طبلة', 'درامز', 'قانون', 'ساكسفون', 'أورج'],
  },
  {
    id: 'rr-gn-15',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'مهنة أو وظيفة معروفة',
    examples: ['طبيب', 'مهندس', 'مبرمج', 'معلم', 'محامي', 'طيار', 'شيف', 'مصور', 'صحفي', 'صيدلي'],
  },
  {
    id: 'rr-gn-16',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'كوكب في المجموعة الشمسية',
    examples: ['عطارد', 'الزهرة', 'الأرض', 'المريخ', 'المشتري', 'زحل', 'أورانوس', 'نبتون'],
  },
  {
    id: 'rr-gn-17',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'شخصية كرتونية أو أنمي محبوبة',
    examples: ['ناروتو', 'لوفي', 'غوكو', 'كونان', 'سبونج بوب', 'توم وجيري', 'ميكي ماوس', 'غامبول', 'بن تن', 'سبايدرمان'],
  },
  {
    id: 'rr-gn-18',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'معلم سياحي عالمي مشهور',
    examples: ['الأهرامات', 'برج إيفل', 'برج خليفة', 'تاج محل', 'سور الصين العظيم', 'الكولوسيوم', 'تمثال الحرية', 'البتراء', 'برج بيزا'],
  },
  {
    id: 'rr-gn-19',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'لغة منتشرة في العالم',
    examples: ['العربية', 'الإنجليزية', 'الفرنسية', 'الإسبانية', 'الألمانية', 'اليابانية', 'الصينية', 'الإيطالية', 'التركية', 'الروسية'],
  },
  {
    id: 'rr-gn-20',
    category: 'general',
    categoryLabel: 'منوعات وثقافة عامة',
    prompt: 'لون أساسي أو درجة لون مشهورة',
    examples: ['أحمر', 'أزرق', 'أخضر', 'أصفر', 'أسود', 'أبيض', 'بنفسجي', 'برتقالي', 'فيروزي', 'ذهبي'],
  },
];
