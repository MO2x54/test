import type { RoyalRumblePrompt } from '../../types/game';

const CAT = 'gamers' as const;
const LABEL = 'جيمرز وألعاب';

function gm(id: string, prompt: string, examples: string[]): RoyalRumblePrompt {
  return { id, category: CAT, categoryLabel: LABEL, prompt, examples };
}

export const ROYAL_RUMBLE_GAMERS_PROMPTS: RoyalRumblePrompt[] = [
  gm('rr-gm-01', 'شخصية من سلسلة ألعاب GTA', [
    'CJ', 'تريفور', 'مايكل', 'فرانكلين', 'تومي فيرسيتي', 'نيكو بيليك', 'بيج سموك', 'ليستر', 'لامار', 'سويت',
  ]),
  gm('rr-gm-02', 'عميل (Agent) من لعبة Valorant', [
    'Jett', 'Reyna', 'Sage', 'Omen', 'Phoenix', 'Sova', 'Viper', 'Killjoy', 'Cypher', 'Chamber', 'Raze',
  ]),
  gm('rr-gm-03', 'سلاح من لعبة Valorant', [
    'Vandal', 'Phantom', 'Operator', 'Sheriff', 'Spectre', 'Classic', 'Ghost', 'Marshal', 'Odin', 'Guardian',
  ]),
  gm('rr-gm-04', 'لعبة عالم مفتوح (Open World)', [
    'GTA V', 'Red Dead Redemption 2', 'Elden Ring', 'The Witcher 3', 'Skyrim', 'Cyberpunk 2077', 'Zelda', 'Assassin Creed', 'Far Cry',
  ]),
  gm('rr-gm-05', 'لعبة بقاء (Survival) مشهورة', [
    'Minecraft', 'Rust', 'Subnautica', 'The Forest', 'ARK', 'DayZ', 'Don’t Starve', 'Terraria', 'Valheim', 'Raft',
  ]),
  gm('rr-gm-06', 'شخصية كلاسيكية من ألعاب الفيديو', [
    'ماريو', 'سونيك', 'كراش', 'باك مان', 'لويجي', 'لارا كروفت', 'كريتوس', 'لينك', 'بيكاتشو', 'رايو',
  ]),
  gm('rr-gm-07', 'خريطة أو مدينة شهيرة داخل لعبة فيديو', [
    'لوس سانتوس', 'فايس سيتي', 'إيرانجل', 'ميرامار', 'Dust 2', 'Ascent', 'Bind', 'نيوكتاون', 'غوثام', 'بوشينكي',
  ]),
  gm('rr-gm-08', 'بطل من لعبة League of Legends أو Dota 2', [
    'Yasuo', 'Jinx', 'Ahri', 'Lux', 'Zed', 'Lee Sin', 'Teemo', 'Pudge', 'Invoker', 'Darius',
  ]),
  gm('rr-gm-09', 'سلاح أو أداة مشهورة في PUBG أو Fortnite', [
    'M416', 'AKM', 'AWM', 'Kar98k', 'سكار', 'طاسة', 'SCAR', 'Pump Shotgun', 'قنبلة دخان', 'ميدكيت',
  ]),
  gm('rr-gm-10', 'لعبة رعب مشهورة', [
    'Resident Evil', 'Outlast', 'Silent Hill', 'Phasmophobia', 'Five Nights at Freddy’s', 'Amnesia', 'Little Nightmares', 'Dead by Daylight',
  ]),
  gm('rr-gm-11', 'شركة تطوير أو نشر ألعاب عالمية', [
    'Rockstar', 'Ubisoft', 'EA', 'Nintendo', 'Riot Games', 'Valve', 'Capcom', 'Activision', 'FromSoftware', 'Epic Games',
  ]),
  gm('rr-gm-12', 'جهاز ألعاب (Console) قديم أو حديث', [
    'PlayStation 5', 'PlayStation 2', 'Xbox 360', 'Nintendo Switch', 'أتاري', 'سيجا', 'Game Boy', 'PSP', 'Wii', 'Steam Deck',
  ]),
  gm('rr-gm-13', 'لعبة سباق سيارات مشهورة', [
    'Need for Speed', 'Forza Horizon', 'Gran Turismo', 'Mario Kart', 'Asphalt', 'Rocket League', 'Blur', 'Crew', 'F1',
  ]),
  gm('rr-gm-14', 'زعيم أو عدو (Boss) مشهور في الألعاب', [
    'باوزر', 'نيميسيس', 'دكتور إيجمان', 'مالينيا', 'زيوس', 'إندر دراجون', 'فااس', 'دكتور كورتكس', 'ليدي ديميتريسكو',
  ]),
  gm('rr-gm-15', 'لعبة جماعية تلعبها مع أصحابك (Co-op / Party)', [
    'Among Us', 'Fall Guys', 'It Takes Two', 'Overcooked', 'Lethal Company', 'Rocket League', 'UNO', 'Human Fall Flat', 'Gang Beasts',
  ]),
  gm('rr-gm-16', 'شخصية من لعبة قتال (Mortal Kombat / Tekken / Street Fighter)', [
    'سكوربيون', 'سب زيرو', 'ليو كانج', 'جين كازاما', 'كازويا', 'رايو', 'كين', 'تشن لي', 'جوني كيج', 'رايدن',
  ]),
  gm('rr-gm-17', 'حاجة تقدر تصنعها أو تجمعها في Minecraft', [
    'دايموند', 'سيف', 'بيكاكس', 'تورش', 'سرير', 'كرافتنج تيبل', 'فرن', 'TNT', 'بوابة نيذر', 'قارب',
  ]),
  gm('rr-gm-18', 'شخصية من Overwatch أو Apex Legends', [
    'Tracer', 'Genji', 'Mercy', 'Reaper', 'D.Va', 'Wraith', 'Octane', 'Pathfinder', 'Bloodhound', 'Hanzo',
  ]),
  gm('rr-gm-19', 'لعبة موبايل إدمانية مشهورة', [
    'Clash Royale', 'Clash of Clans', 'Subway Surfers', 'Brawl Stars', 'Candy Crush', 'Temple Run', 'Free Fire', '8 Ball Pool', 'PUBG Mobile',
  ]),
  gm('rr-gm-20', 'شخصية رئيسية في سلسلة Assassin’s Creed أو Call of Duty', [
    'إيزيو', 'الطائر', 'بايك', 'كابتن برايس', 'جوست', 'سوب', 'ماسون', 'وودز', 'إدوارد كينواي', 'كونور',
  ]),
  gm('rr-gm-21', 'خريطة من لعبة Counter-Strike (CS2 / CS:GO)', [
    'Mirage', 'Inferno', 'Dust 2', 'Nuke', 'Overpass', 'Ancient', 'Anubis', 'Vertigo', 'Train', 'Cache',
  ]),
  gm('rr-gm-22', 'بطاقة مشهورة في لعبة Clash Royale', [
    'Hog Rider', 'P.E.K.A', 'Mega Knight', 'Goblin Barrel', 'Miner', 'Log', 'Princess', 'Wizard', 'Balloon', 'Electro Giant',
  ]),
  gm('rr-gm-23', 'بطل من لعبة Brawl Stars', [
    'Shelly', 'Colt', 'Spike', 'Crow', 'Leon', 'El Primo', 'Edgar', 'Mortis', 'Dynamike', 'Piper',
  ]),
  gm('rr-gm-24', 'وحش أو مخلوق في لعبة Minecraft', [
    'كريبر', 'إندرمان', 'زومبي', 'سكيليتون', 'سبايدر', 'بليز', 'غاست', 'ويذر', 'فانتوم', 'سلايم',
  ]),
  gm('rr-gm-25', 'خريطة في لعبة Valorant', [
    'Ascent', 'Bind', 'Haven', 'Split', 'Icebox', 'Breeze', 'Fracture', 'Pearl', 'Lotus', 'Sunset',
  ]),
  gm('rr-gm-26', 'لعبة من تطوير استوديو FromSoftware (السولز)', [
    'Elden Ring', 'Dark Souls', 'Dark Souls 3', 'Bloodborne', 'Sekiro', 'Demon’s Souls', 'Armored Core VI', 'Dark Souls 2',
  ]),
  gm('rr-gm-27', 'شخصية من لعبة Red Dead Redemption', [
    'آرثر مورجان', 'جون مارستون', 'داتش', 'مايكا بيل', 'سادي أدلر', 'تشارلز', 'هوزيا', 'خافيير', 'بيل ويليامسون',
  ]),
  gm('rr-gm-28', 'جزء من سلسلة ألعاب FIFA أو EA FC أو PES', [
    'FIFA 14', 'FIFA 17', 'FIFA 22', 'FIFA 23', 'EA FC 24', 'EA FC 25', 'PES 2013', 'PES 2021', 'eFootball',
  ]),
  gm('rr-gm-29', 'لعبة استراتيجية مشهورة على الكمبيوتر', [
    'Age of Empires', 'Red Alert 2', 'Generals', 'Civilization', 'StarCraft', 'Total War', 'Warcraft 3', 'Company of Heroes', 'Chess',
  ]),
  gm('rr-gm-30', 'لعبة باتل رويال (Battle Royale)', [
    'Fortnite', 'PUBG', 'Apex Legends', 'Warzone', 'Free Fire', 'Naraka Bladepoint', 'Fall Guys', 'Super Animal Royale',
  ]),
  gm('rr-gm-31', 'مركبة أو سيارة في ألعاب GTA أو PUBG', [
    'بانزر', 'باجي', 'داسيا', 'أوبريسور', 'كورفيت', 'إنفيرنوس', 'أواز', 'موتور', 'طائرة هيدرا', 'يخت',
  ]),
  gm('rr-gm-32', 'قطعة من مكونات الكمبيوتر (PC Hardware)', [
    'كرت الشاشة', 'المعالج', 'الرامات', 'اللوحة الأم', 'الهارد SSD', 'الباور سبلاي', 'المبرد المائي', 'الكيسة', 'المروحة',
  ]),
  gm('rr-gm-33', 'ماركة معدات قيمنج (ماوس / كيبورد / سماعة)', [
    'Logitech', 'Razer', 'HyperX', 'SteelSeries', 'Corsair', 'ASUS ROG', 'Redragon', 'Glorious', 'Zowie', 'MSI',
  ]),
  gm('rr-gm-34', 'شركة تصنيع معالجات أو كروت شاشة', [
    'Intel', 'AMD', 'NVIDIA', 'Qualcomm', 'Apple Silicon', 'MediaTek', 'ARM', 'Snapdragon',
  ]),
  gm('rr-gm-35', 'لغة برمجة مشهورة', [
    'Python', 'JavaScript', 'TypeScript', 'Java', 'C++', 'C#', 'Go', 'Rust', 'PHP', 'Swift', 'Kotlin',
  ]),
  gm('rr-gm-36', 'منصة بث ألعاب أو متجر ألعاب رقمي', [
    'Steam', 'Epic Games Store', 'Twitch', 'YouTube Gaming', 'Kick', 'PlayStation Store', 'Xbox Game Pass', 'GOG', 'Battle.net',
  ]),
  gm('rr-gm-37', 'رتبة أو تصنيف (Rank) في ألعاب التنافس', [
    'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Master', 'Grandmaster', 'Radiant', 'Immortal', 'Global Elite',
  ]),
  gm('rr-gm-38', 'شخصية من عالم ماريو (Super Mario)', [
    'ماريو', 'لويجي', 'الأميرة بيتش', 'يوشي', 'باوزر', 'تود', 'واريو', 'والويجي', 'دونكي كونج', 'ديزي',
  ]),
  gm('rr-gm-39', 'شخصية أو مخلوق بوكيمون مشهور', [
    'بيكاتشو', 'تشاريزارد', 'بولباسور', 'سكويرتل', 'ميوتو', 'إيفي', 'جينجار', 'سنورلاكس', 'لوكاريو', 'جيغليباف',
  ]),
  gm('rr-gm-40', 'سلاح ناري من سلسلة Call of Duty أو Counter-Strike', [
    'AK-47', 'M4A4', 'AWP', 'Desert Eagle', 'MP5', 'USP-S', 'Glock', 'P90', 'FAMAS', 'Galil',
  ]),
  gm('rr-gm-41', 'لعبة كرة قدم أو رياضة غير FIFA', [
    'NBA 2K', 'WWE 2K', 'Rocket League', 'Top Eleven', 'Dream League Soccer', 'Football Manager', 'Mario Strikers', 'UFC',
  ]),
  gm('rr-gm-42', 'لعبة بطاقات أو طاولة رقمية شهيرة', [
    'Hearthstone', 'Yu-Gi-Oh Master Duel', 'UNO', 'Balatro', 'Gwent', 'Marvel Snap', 'Legends of Runeterra', 'Poker',
  ]),
  gm('rr-gm-43', 'لعبة إندي (Indie) حققت نجاحاً عالمياً', [
    'Hollow Knight', 'Celeste', 'Hades', 'Stardew Valley', 'Undertale', 'Cuphead', 'Terraria', 'Dead Cells', 'Inside', 'Limbo',
  ]),
  gm('rr-gm-44', 'عالم أو بيئة (Biome) في Minecraft', [
    'الغابة', 'الصحراء', 'النذر', 'الإند', 'المحيط', 'التندرا الثلجية', 'المستنقع', 'الغابة المظلمة', 'الجانغل', 'الجبال',
  ]),
  gm('rr-gm-45', 'لعبة أبطال خارقين (Superheroes Game)', [
    'Spider-Man', 'Batman Arkham', 'Injustice', 'Marvel Rivals', 'Guardians of the Galaxy', 'Miles Morales', 'Deadpool', 'Wolverine',
  ]),
  gm('rr-gm-46', 'شخصية من سلسلة Resident Evil', [
    'ليون كينيدي', 'كريس ريدفيلد', 'جيل فالنتين', 'كلير ريدفيلد', 'آدا وونغ', 'ألبرت ويسكر', 'إيثان وينترز', 'ريبيكا',
  ]),
  gm('rr-gm-47', 'شخصية من سلسلة God of War', [
    'كريتوس', 'أتريوس', 'فريا', 'ثور', 'أودين', 'ميمير', 'بالدور', 'زيوس', 'أثينا', 'بوسيدون',
  ]),
  gm('rr-gm-48', 'فريق رياضات إلكترونية (Esports Team) عالمي أو عربي', [
    'Team Falcons', 'Natus Vincere', 'FaZe Clan', 'G2 Esports', 'Team Liquid', 'Fnatic', 'T1', 'Team Vitality', 'Cloud9', 'OG',
  ]),
  gm('rr-gm-49', 'نوع ألعاب فيديو (Game Genre)', [
    'أكشن', 'آر بي جي RPG', 'تصويب FPS', 'رعب', 'مغامرات', 'سباقات', 'استراتيجية', 'منصات Platformer', 'قتال', 'محاكاة',
  ]),
  gm('rr-gm-50', 'زر أو اختصار أساسي يستخدمه الجيمرز على الكيبورد', [
    'WASD', 'Space', 'Shift', 'Ctrl', 'Tab', 'Esc', 'Alt+F4', 'R لإعادة التلقيم', 'E للتفاعل', 'F',
  ]),
  gm('rr-gm-51', 'نظام تشغيل للكمبيوتر أو الهواتف', [
    'Windows 11', 'macOS', 'Linux', 'Ubuntu', 'Android', 'iOS', 'iPadOS', 'ChromeOS',
  ]),
  gm('rr-gm-52', 'متصفح إنترنت مشهور', [
    'Google Chrome', 'Safari', 'Mozilla Firefox', 'Microsoft Edge', 'Opera GX', 'Brave', 'Arc', 'Tor',
  ]),
  gm('rr-gm-53', 'أداة أو نموذج ذكاء اصطناعي معروف', [
    'ChatGPT', 'Gemini', 'Claude', 'Midjourney', 'Copilot', 'DALL-E', 'Sora', 'Perplexity', 'Stable Diffusion',
  ]),
  gm('rr-gm-54', 'تطبيق محادثة أو اجتماع صوتي ومرئي', [
    'Discord', 'Zoom', 'Microsoft Teams', 'Telegram', 'WhatsApp', 'Skype', 'Google Meet', 'Slack',
  ]),
  gm('rr-gm-55', 'امتداد ملف رقمي مشهور على الكمبيوتر', [
    'PDF', 'PNG', 'JPG', 'MP4', 'MP3', 'ZIP', 'EXE', 'TXT', 'DOCX', 'JSON',
  ]),
  gm('rr-gm-56', 'كابل أو منفذ توصيل إلكتروني معروف', [
    'USB-C', 'HDMI', 'DisplayPort', 'Ethernet', 'AUX', 'Lightning', 'VGA', 'Micro USB', 'Thunderbolt',
  ]),
  gm('rr-gm-57', 'لعبة محاكاة (Simulation) مشهورة', [
    'The Sims', 'Euro Truck Simulator', 'Microsoft Flight Simulator', 'Farming Simulator', 'Cities Skylines', 'PowerWash Simulator', 'PC Building Simulator',
  ]),
  gm('rr-gm-58', 'لعبة ألغاز ومنطق (Puzzle Game) شهيرة', [
    'Portal 2', 'Tetris', 'Candy Crush', 'Monument Valley', 'The Witness', 'Baba Is You', 'Sudoku', '2048', 'Cut the Rope',
  ]),
  gm('rr-gm-59', 'خامة أو معدن في ألعاب البقاء والـ RPG', [
    'حديد', 'ذهب', 'دايموند', 'نحاس', 'فحم', 'تيتانيوم', 'نيذرايت', 'سلفر', 'بلاتين', 'زمرد',
  ]),
  gm('rr-gm-60', 'شخصية من سلسلة The Witcher', [
    'جيرالت', 'سيري', 'ينيفر', 'تريس', 'داندليون', 'فيزيمير', 'إريدين', 'روش',
  ]),
  gm('rr-gm-61', 'شخصية من لعبة The Last of Us', [
    'جول', 'إيلي', 'تومي', 'تيس', 'آبي', 'دينا', 'مارلين', 'بيل',
  ]),
  gm('rr-gm-62', 'موقع عربي أو عالمي لتنزيل البرامج أو الأكواد أو العمل', [
    'GitHub', 'Stack Overflow', 'Figma', 'Notion', 'Trello', 'LinkedIn', 'Fiverr', 'Upwork',
  ]),
  gm('rr-gm-63', 'لعبة سباقات أركيد أو سيارات من سلسلة Need for Speed', [
    'Most Wanted', 'Underground 2', 'Heat', 'Unbound', 'Carbon', 'Hot Pursuit', 'Rivals', 'Payback',
  ]),
  gm('rr-gm-64', 'أداة مونتاج أو تصميم جرافيك مشهورة', [
    'Photoshop', 'Premiere Pro', 'After Effects', 'CapCut', 'DaVinci Resolve', 'Illustrator', 'Canva', 'Blender',
  ]),
  gm('rr-gm-65', 'ميزة أو إعداد رسومي داخل ألعاب PC', [
    'FPS', 'Ray Tracing', 'DLSS', 'FSR', 'V-Sync', 'Anti-Aliasing', 'Motion Blur', 'FOV', 'Shadows',
  ]),
  gm('rr-gm-66', 'خريطة أو طور لعب في Call of Duty', [
    'Nuketown', 'Shipment', 'Rust', 'Terminal', 'Zombies', 'Team Deathmatch', 'Search and Destroy', 'Domination', 'Warzone',
  ]),
  gm('rr-gm-67', 'جزء من سلسلة GTA (Grand Theft Auto)', [
    'GTA III', 'GTA Vice City', 'GTA San Andreas', 'GTA IV', 'GTA V', 'GTA Chinatown Wars', 'GTA Liberty City Stories', 'GTA VI',
  ]),
  gm('rr-gm-68', 'لعبة زومبي مشهورة', [
    'Left 4 Dead 2', 'Dying Light', 'Days Gone', 'World War Z', 'Plants vs Zombies', 'Dead Island', 'State of Decay', 'Project Zomboid',
  ]),
  gm('rr-gm-69', 'وحدة تخزين أو سعة رقمية معروفة', [
    'بايت', 'كيلوبايت', 'ميجابايت', 'جيجابايت', 'تيرابايت', 'بيتابايت', 'بت',
  ]),
  gm('rr-gm-70', 'دور أو مركز لاعب في ألعاب الـ MOBA مثل League of Legends', [
    'Top Lane', 'Jungle', 'Mid Lane', 'ADC', 'Support', 'Tank', 'Assassin', 'Mage',
  ]),
  gm('rr-gm-71', 'عنصر أو قدرة سحرية في ألعاب الفيديو', [
    'مانا', 'هيلث', 'ستامينا', 'شيلد', 'إنفيزيبيلتي', 'تليبورت', 'كولداون', 'ألتيمت',
  ]),
  gm('rr-gm-72', 'حركة أو مصطلح يستخدمه لاعبو الشوتر (FPS)', [
    'هيدشوت', 'كليتش', 'كلتش', 'نوك داون', 'ريفاش', 'سنايب', 'رش', 'كامبينج', 'بينج', 'فلاش',
  ]),
  gm('rr-gm-73', 'لعبة كورة أركيد أو سيارات أو مصارعة قديمة على PS1/PS2', [
    'بيبسي مان', 'كراش باش', 'كراش تيم ريسينج', 'هرقل', 'طرزان', 'درايفر', 'تويستد ميتال', 'سمك داون',
  ]),
  gm('rr-gm-74', 'جهاز ذكي قابل للارتداء أو ملحق تقني', [
    'ساعة ذكية', 'نظارة VR', 'سماعة بلوتوث', 'باور بانك', 'فلاشة USB', 'راوتر', 'ميكروفون', 'ويب كام',
  ]),
  gm('rr-gm-75', 'ميزة أمان أو خصوصية في الهواتف والتطبيقات', [
    'بصمة الإصبع', 'التعرف على الوجه', 'التحقق بخطوتين', 'كلمة مرور', 'تشفير', 'VPN', 'رمز PIN',
  ]),
  gm('rr-gm-76', 'منصة أو محرك تطوير ألعاب (Game Engine)', [
    'Unity', 'Unreal Engine', 'Godot', 'GameMaker', 'RPG Maker', 'CryEngine', 'Roblox Studio',
  ]),
  gm('rr-gm-77', 'طور أو ميني جيم مشهور في Roblox أو Fortnite Creative', [
    'باركور Obby', 'Brookhaven', 'Blox Fruits', 'Adopt Me', 'BedWars', 'Murder Mystery', 'Box Fights', 'Zone Wars',
  ]),
  gm('rr-gm-78', 'سلاح أبيض أو قتالي في ألعاب الأكشن', [
    'كاتانا', 'فأس', 'سيف طويل', 'خنجر', 'رمح', 'مطرقة', 'قوس وسهم', 'سلسلة',
  ]),
  gm('rr-gm-79', 'حاجة مزعجة تكرهها أثناء اللعب الأونلاين', [
    'اللاج', 'ارتفاع البينج', 'الهاكر', 'تقطيع النت', 'فصل الكهرباء', 'ترول في الفريق', 'أبديت طويل', 'تجميد الشاشة',
  ]),
  gm('rr-gm-80', 'لعبة فضاء أو خيال علمي شهيرة', [
    'Mass Effect', 'Halo', 'No Man’s Sky', 'Starfield', 'Destiny 2', 'Dead Space', 'Among Us', 'Star Wars Jedi',
  ]),
  gm('rr-gm-81', 'اختصار تقني من 3 حروف نسمعه يومياً', [
    'CPU', 'GPU', 'RAM', 'SSD', 'URL', 'VPN', 'Wi-Fi', 'PDF', 'USB', 'FPS',
  ]),
  gm('rr-gm-82', 'تطبيق توصيل أو خرائط أو تنقل على الموبايل', [
    'Google Maps', 'Uber', 'Careem', 'Waze', 'Talabat', 'HungerStation', 'InDrive', 'Bolt',
  ]),
  gm('rr-gm-83', 'شخصية مشهورة في ألعاب Sonic أو Crash Bandicoot', [
    'سونيك', 'تيلز', 'ناكلز', 'شادو', 'دكتور إيجمان', 'كراش', 'كوكو', 'أكو أكو', 'كورتكس',
  ]),
  gm('rr-gm-84', 'عملة أو نظام نقاط داخل لعبة فيديو', [
    'V-Bucks', 'Robux', 'UC', 'FC Points', 'RP', 'VP', 'Gems', 'Gold Coins',
  ]),
  gm('rr-gm-85', 'جزء من سلسلة Far Cry أو Crysis أو Tomb Raider', [
    'Far Cry 3', 'Far Cry 4', 'Far Cry 5', 'Far Cry 6', 'Shadow of the Tomb Raider', 'Rise of the Tomb Raider', 'Crysis 3',
  ]),
  gm('rr-gm-86', 'أداة تستخدمها لتنظيف أو تبريد اللابتوب والـ PC', [
    'بلاور هواء', 'معجون حراري', 'قاعدة تبريد', 'مبرد هوائي', 'مبرد مائي', 'فرشاة ناعمة', 'مناديل كحول',
  ]),
  gm('rr-gm-87', 'ميزة في شاشات الألعاب الحديثة (Gaming Monitors)', [
    '144Hz', '240Hz', '1ms', 'OLED', 'IPS', '4K', 'HDR', 'G-Sync', 'FreeSync', 'Curved',
  ]),
  gm('rr-gm-88', 'مهمة أو نشاط جانبي تفعله في ألعاب العالم المفتوح', [
    'صيد الحيوانات', 'جمع الكنوز', 'سباقات الشوارع', 'فتح الأبراج', 'تحرير المعسكرات', 'تطوير الأسلحة', 'تغيير الملابس',
  ]),
  gm('rr-gm-89', 'مستخدم أو رتبة في سيرفر Discord', [
    'Owner', 'Admin', 'Moderator', 'VIP', 'Booster', 'Bot', 'Member', 'Guest',
  ]),
  gm('rr-gm-90', 'خدمة سحابية لحفظ الملفات أو تشغيل الخوادم', [
    'Google Drive', 'Dropbox', 'OneDrive', 'iCloud', 'AWS', 'Firebase', 'Azure', 'Cloudflare',
  ]),
  gm('rr-gm-91', 'لعبة مقتبسة من أنمي مشهور', [
    'Dragon Ball Sparking Zero', 'Naruto Storm', 'Demon Slayer', 'Attack on Titan', 'One Piece Pirate Warriors', 'Jump Force', 'Captain Tsubasa',
  ]),
  gm('rr-gm-92', 'خريطة أو طور مشهور في لعبة PUBG Mobile', [
    'إيرانجل', 'ليفيك', 'ميرامار', 'سانهوك', 'فيكندي', 'TDM المستودع', 'المترو رويال', 'نوسا',
  ]),
  gm('rr-gm-93', 'قطعة عتاد (Loot) تلبسها شخصيتك في ألعاب الباتل رويال أو RPG', [
    'خوذة', 'درع', 'شنطة ظهر', 'حذاء سرعة', 'خاتم طاقة', 'قفازات', 'عباءة', 'حزام',
  ]),
  gm('rr-gm-94', 'لغة أو إطار عمل لتطوير مواقع الويب (Frontend / Backend)', [
    'React', 'Next.js', 'Vue', 'Angular', 'Tailwind CSS', 'Node.js', 'Express', 'Django', 'Laravel',
  ]),
  gm('rr-gm-95', 'نوع هجوم سيبراني أو تهديد رقمي معروف', [
    'تصيّد Phishing', 'فيروس', 'فدية Ransomware', 'DDoS', 'تروجان', 'سبام', 'اختراق كلمة المرور',
  ]),
  gm('rr-gm-96', 'مطور أو شخصية أيقونية في صناعة ألعاب الفيديو', [
    'هيديو كوجيما', 'شيغيرو مياموتو', 'هيديتاكا ميازاكي', 'غيب نيويل', 'تود هاورد', 'كوري بارلوغ', 'نيل دروكمان',
  ]),
  gm('rr-gm-97', 'لعبة تدور أحداثها في العصور الوسطى أو الأساطير', [
    'Elden Ring', 'Skyrim', 'The Witcher 3', 'Kingdom Come Deliverance', 'Chivalry 2', 'Mount and Blade', 'God of War', 'Age of Empires',
  ]),
  gm('rr-gm-98', 'صوت أو مؤثر مشهور في ألعاب الفيديو', [
    'صوت القنبلة', 'صوت الرصاص', 'أصوات الخطوات', 'صوت الـ Level Up', 'صوت الكوينز', 'صوت الجيم أوفر', 'صوت البورتال',
  ]),
  gm('rr-gm-99', 'لعبة تسلل وتخفي (Stealth Game) شهيرة', [
    'Hitman', 'Metal Gear Solid', 'Splinter Cell', 'Dishonored', 'Thief', 'Assassin’s Creed', 'A Plague Tale',
  ]),
  gm('rr-gm-100', 'حاجة في إعدادات الموبايل لتحسين الأداء أو البطارية', [
    'توفير الطاقة', 'الوضع الداكن', 'معدل التحديث', 'السطوع التلقائي', 'وضع الطيران', 'عدم الإزعاج', 'تنظيف الذاكرة',
  ]),
  gm('rr-gm-101', 'جائزة أو حدث سنوي ضخم لصناعة الألعاب', [
    'The Game Awards', 'Summer Game Fest', 'Gamescom', 'Tokyo Game Show', 'PlayStation Showcase', 'Xbox Games Showcase', 'Nintendo Direct',
  ]),
  gm('rr-gm-102', 'شخصية من لعبة Detroit: Become Human أو Heavy Rain', [
    'كونور', 'كارا', 'ماركوس', 'هانك', 'أليس', 'نورث', 'لوثر', 'إيثان مارس',
  ]),
  gm('rr-gm-103', 'لعبة من تطوير شركة Valve', [
    'Half-Life 2', 'Portal 2', 'Counter-Strike 2', 'Dota 2', 'Left 4 Dead 2', 'Team Fortress 2', 'Half-Life Alyx',
  ]),
  gm('rr-gm-104', 'لعبة من تطوير شركة Rockstar Games', [
    'GTA V', 'Red Dead Redemption 2', 'Bully', 'Max Payne 3', 'L.A. Noire', 'Midnight Club', 'GTA San Andreas',
  ]),
  gm('rr-gm-105', 'مركبة أو أداة تنقل في لعبة Fortnite', [
    'سيارة سبورت', 'قارب', 'مظلة Glider', 'كراشر', 'شوكويف', 'سيرف بورد', 'دراجة نارية', 'باص المعركة',
  ]),
  gm('rr-gm-106', 'تطبيق سوشيال ميديا أو مشاهدة فيديوهات قصيرة', [
    'TikTok', 'Instagram Reels', 'YouTube Shorts', 'Snapchat', 'X', 'Facebook', 'Threads',
  ]),
  gm('rr-gm-107', 'ميزة موجودة في يد التحكم (DualSense / Xbox Controller)', [
    'الاهتزاز', 'أزرار R2 و L2', 'الأنالوج ستيك', 'التاتش باد', 'السماعة المدمجة', 'منفذ السماعة', 'زر Share',
  ]),
  gm('rr-gm-108', 'سلاح خيالي أو أسطوري مشهور في الألعاب', [
    'فأس ليفياثان', 'سيف الماستر', 'بليدز أوف كايوس', 'بورتال غان', 'غرافيتي غان', 'بلازما سورد', 'ريفرز أوف بلاد',
  ]),
  gm('rr-gm-109', 'نوع قاعدة بيانات أو تقنية تخزين للبرمجة', [
    'MySQL', 'PostgreSQL', 'MongoDB', 'Firebase', 'Redis', 'SQLite', 'Supabase', 'Oracle',
  ]),
  gm('rr-gm-110', 'لعبة ألغاز أو تحقيق بوليسي شهيرة', [
    'L.A. Noire', 'Ace Attorney', 'Return of the Obra Dinn', 'Disco Elysium', 'Sherlock Holmes', 'Heavy Rain', 'Professor Layton',
  ]),
  gm('rr-gm-111', 'إضافة أو تعديل (Mod) شهير في الألعاب', [
    'OptiFine', 'RLCraft', 'SkyUI', 'NaturalVision', 'Pixelmon', 'Calamity Mod', 'Garry’s Mod',
  ]),
  gm('rr-gm-112', 'صوت أو عبارة أيقونية في لعبة فيديو', [
    'Ah shit here we go again', 'Wasted', 'Finish Him', 'You Died', 'Victory Royale', 'Counter-Terrorists Win', 'Headshot', 'Boy!',
  ]),
  gm('rr-gm-113', 'لعبة منصات (Platformer) ثلاثية أو ثنائية الأبعاد', [
    'Super Mario Odyssey', 'Crash Bandicoot', 'Rayman Legends', 'Astro Bot', 'Sonic Mania', 'Spyro', 'Cuphead', 'LittleBigPlanet',
  ]),
  gm('rr-gm-114', 'شخصية ميمز مشهورة بين الجيمرز', [
    'بيج سموك', 'سي جي', 'كراش', 'سولير', 'سيف', 'بيبي يودا', 'كيربي', 'ساندس',
  ]),
  gm('rr-gm-115', 'سلاح قنص (Sniper) في ألعاب التصويب', [
    'AWP', 'AWM', 'Kar98k', 'Operator', 'Intervention', 'Barrett .50', 'M24', 'Marshal',
  ]),
  gm('rr-gm-116', 'مصطلح في البرمجة أو هندسة البرمجيات', [
    'API', 'Bug', 'Commit', 'Branch', 'Loop', 'Array', 'Function', 'Database', 'Deploy',
  ]),
  gm('rr-gm-117', 'ماركة شاشات أو لابتوبات مشهورة', [
    'ASUS', 'Dell', 'HP', 'Lenovo', 'Acer', 'MSI', 'Apple MacBook', 'LG', 'Samsung', 'BenQ',
  ]),
  gm('rr-gm-118', 'لعبة مصارعة أو قتال أو فنون قتالية', [
    'Tekken 8', 'Mortal Kombat 1', 'Street Fighter 6', 'WWE 2K24', 'UFC 5', 'Dragon Ball FighterZ', 'Guilty Gear', 'Sifu',
  ]),
  gm('rr-gm-119', 'تحدي أو مود لعبه الجيمرز على يوتيوب أو تويتش', [
    'Speedrun', 'Hardcore', 'No Hit', 'Randomizer', '100 Days', 'Solo vs Squad', 'Nuzlocke', 'Only Pistols',
  ]),
  gm('rr-gm-120', 'لعبة رعب بقاء كورية أو يابانية شهيرة', [
    'Silent Hill 2', 'Resident Evil 4', 'Fatal Frame', 'The Evil Within', 'Siren', 'White Day', 'Signalis',
  ]),
  gm('rr-gm-121', 'شخصية من عالم League of Legends أو Arcane', [
    'Jinx', 'Vi', 'Caitlyn', 'Ekko', 'Jayce', 'Viktor', 'Heimerdinger', 'Silco', 'Mel',
  ]),
  gm('rr-gm-122', 'عنصر من واجهة أي لعبة (HUD)', [
    'شريط الصحة', 'الخريطة المصغرة', 'مؤشر الذخيرة', 'النتيجة', 'المؤقت', 'قائمة القتل Kill Feed', 'البوصلة', 'شريط الطاقة',
  ]),
  gm('rr-gm-123', 'خدمة اشتراك ألعاب شهيرة', [
    'Xbox Game Pass', 'PlayStation Plus', 'EA Play', 'Ubisoft+', 'Nintendo Switch Online', 'GeForce NOW', 'Apple Arcade',
  ]),
  gm('rr-gm-124', 'نوع من الكيبوردات أو السويتشات الخاصة بالقيمنج', [
    'Mechanical', 'Red Switch', 'Blue Switch', 'Brown Switch', 'Rapid Trigger', 'TKL', '60%', 'Wireless',
  ]),
  gm('rr-gm-125', 'لعبة حصرية لجهاز بلايستيشن من قبل', [
    'God of War', 'The Last of Us', 'Uncharted 4', 'Ghost of Tsushima', 'Bloodborne', 'Horizon Zero Dawn', 'Gran Turismo', 'Ratchet & Clank',
  ]),
  gm('rr-gm-126', 'لعبة حصرية لجهاز نينتندو سويتش', [
    'Zelda Tears of the Kingdom', 'Super Mario Odyssey', 'Mario Kart 8', 'Super Smash Bros Ultimate', 'Animal Crossing', 'Splatoon 3', 'Metroid Dread',
  ]),
  gm('rr-gm-127', 'أيقونة أو رمز مشهور على شاشة الهاتف', [
    'الواي فاي', 'البطارية', 'الشبكة', 'البلوتوث', 'الموقع GPS', 'المنبه', 'الكاميرا', 'الإشعارات',
  ]),
  gm('rr-gm-128', 'كلمة إنجليزية يستخدمها المبرمجون والجيمرز معرّبة في كلامهم', [
    'لاك / لاج', 'بج', 'أبديت', 'سيرفر', 'داونلود', 'بلوك', 'فولو', 'شير', 'كود', 'رانك',
  ]),
  gm('rr-gm-129', 'لعبة بناء مدن أو إدارة مستعمرات ومطاعم', [
    'Cities Skylines', 'SimCity', 'Frostpunk', 'Two Point Hospital', 'RollerCoaster Tycoon', 'Planet Zoo', 'Tropico', 'Overcooked',
  ]),
  gm('rr-gm-130', 'أمر أو ميزة في محركات البحث وتصفح الإنترنت', [
    'التصفح الخفي', 'المفضلة Bookmarks', 'التبويبات Tabs', 'سجل البحث', 'الترجمة الفورية', 'البحث بالصورة', 'حفظ الصفحة',
  ]),
];
