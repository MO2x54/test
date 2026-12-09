import type {
  BankColorGroup,
  BankMaxTurnsOption,
  BankSettings,
  BankStartingCashOption,
  BankTileKind,
} from '../types/game';

export const BANK_GRID_SIZE = 11;
export const BANK_BOARD_SIZE = 40;
export const BANK_START_BONUS = 200;
export const BANK_JAIL_TILE = 10;
export const BANK_PARKING_TILE = 20;
export const BANK_GOTO_JAIL_TILE = 30;
export const BANK_JAIL_BAIL = 100;
export const BANK_JAIL_MAX_TURNS = 3;

export interface BankTileDefinition {
  index: number;
  name: string;
  shortName: string;
  kind: BankTileKind;
  colorGroup?: BankColorGroup;
  price?: number;
  houseCost?: number;
  /** Rent tiers for cities: [base, 1 house, 2 houses, 3 houses, hotel] */
  rents?: [number, number, number, number, number];
  taxAmount?: number;
  /** 0-indexed row & col on an 11x11 CSS grid */
  row: number;
  col: number;
  side: 'corner' | 'bottom' | 'left' | 'top' | 'right';
  landmark?: string;
}

export interface BankGroupTheme {
  label: string;
  barClass: string;
  badgeTextClass: string;
  borderClass: string;
  hex: string;
}

export const BANK_GROUP_THEMES: Record<BankColorGroup, BankGroupTheme> = {
  amber: {
    label: 'الصعيد الجنوبي',
    barClass: 'bg-gradient-to-r from-amber-700 via-amber-600 to-amber-500',
    badgeTextClass: 'text-amber-300',
    borderClass: 'border-amber-500/60',
    hex: '#D97706',
  },
  sky: {
    label: 'مصر الوسطى والدلتا',
    barClass: 'bg-gradient-to-r from-sky-600 via-sky-500 to-cyan-400',
    badgeTextClass: 'text-sky-300',
    borderClass: 'border-sky-400/60',
    hex: '#0EA5E9',
  },
  violet: {
    label: 'الواحات والقناة',
    barClass: 'bg-gradient-to-r from-fuchsia-600 via-violet-500 to-purple-400',
    badgeTextClass: 'text-violet-300',
    borderClass: 'border-violet-400/60',
    hex: '#A855F7',
  },
  orange: {
    label: 'مدن القناة والبحر',
    barClass: 'bg-gradient-to-r from-orange-600 via-orange-500 to-amber-400',
    badgeTextClass: 'text-orange-300',
    borderClass: 'border-orange-400/60',
    hex: '#F97316',
  },
  rose: {
    label: 'عواصم الدلتا',
    barClass: 'bg-gradient-to-r from-rose-600 via-red-500 to-rose-400',
    badgeTextClass: 'text-rose-300',
    borderClass: 'border-rose-400/60',
    hex: '#EF4444',
  },
  gold: {
    label: 'السياحة والشواطئ',
    barClass: 'bg-gradient-to-r from-yellow-500 via-amber-400 to-yellow-300',
    badgeTextClass: 'text-yellow-300',
    borderClass: 'border-yellow-400/65',
    hex: '#EAB308',
  },
  emerald: {
    label: 'المدن الكبرى',
    barClass: 'bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-400',
    badgeTextClass: 'text-emerald-300',
    borderClass: 'border-emerald-400/60',
    hex: '#10B981',
  },
  cobalt: {
    label: 'الأحياء الراقية',
    barClass: 'bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-500',
    badgeTextClass: 'text-blue-300',
    borderClass: 'border-blue-400/65',
    hex: '#2563EB',
  },
};

/**
 * 40 tiles clockwise around an 11x11 perimeter (all 22 Egyptian cities):
 * - Bottom row (right -> left): 0 (10,10) -> 10 (10,0)
 * - Left col (bottom -> top): 11 (9,0) -> 20 (0,0)
 * - Top row (left -> right): 21 (0,1) -> 30 (0,10)
 * - Right col (top -> bottom): 31 (1,10) -> 39 (9,10)
 */
export const BANK_TILES: BankTileDefinition[] = [
  {
    index: 0,
    name: 'البداية',
    shortName: 'البداية',
    kind: 'start',
    row: 10,
    col: 10,
    side: 'corner',
  },
  {
    index: 1,
    name: 'أسوان',
    shortName: 'أسوان',
    landmark: 'السد العالي',
    kind: 'city',
    colorGroup: 'amber',
    price: 60,
    houseCost: 50,
    rents: [6, 25, 70, 160, 280],
    row: 10,
    col: 9,
    side: 'bottom',
  },
  {
    index: 2,
    name: 'صندوق المفاجآت',
    shortName: 'مفاجآت',
    kind: 'chest',
    row: 10,
    col: 8,
    side: 'bottom',
  },
  {
    index: 3,
    name: 'الأقصر',
    shortName: 'الأقصر',
    landmark: 'معبد الكرنك',
    kind: 'city',
    colorGroup: 'amber',
    price: 80,
    houseCost: 50,
    rents: [10, 35, 95, 220, 360],
    row: 10,
    col: 7,
    side: 'bottom',
  },
  {
    index: 4,
    name: 'ضريبة الدخل',
    shortName: 'ضريبة',
    kind: 'tax',
    taxAmount: 150,
    row: 10,
    col: 6,
    side: 'bottom',
  },
  {
    index: 5,
    name: 'محطة القطار',
    shortName: 'محطة مصر',
    kind: 'station',
    price: 200,
    row: 10,
    col: 5,
    side: 'bottom',
  },
  {
    index: 6,
    name: 'المنيا',
    shortName: 'المنيا',
    landmark: 'عروس الصعيد',
    kind: 'city',
    colorGroup: 'sky',
    price: 100,
    houseCost: 50,
    rents: [12, 45, 115, 270, 420],
    row: 10,
    col: 4,
    side: 'bottom',
  },
  {
    index: 7,
    name: 'كارت الحظ',
    shortName: 'حظ',
    kind: 'chance',
    row: 10,
    col: 3,
    side: 'bottom',
  },
  {
    index: 8,
    name: 'كفر الشيخ',
    shortName: 'كفر الشيخ',
    landmark: 'مصيف بلطيم',
    kind: 'city',
    colorGroup: 'sky',
    price: 100,
    houseCost: 50,
    rents: [12, 45, 115, 270, 420],
    row: 10,
    col: 2,
    side: 'bottom',
  },
  {
    index: 9,
    name: 'سوهاج',
    shortName: 'سوهاج',
    landmark: 'معبد أبيدوس',
    kind: 'city',
    colorGroup: 'sky',
    price: 120,
    houseCost: 50,
    rents: [16, 55, 135, 310, 480],
    row: 10,
    col: 1,
    side: 'bottom',
  },
  {
    index: 10,
    name: 'السجن / زيارة',
    shortName: 'السجن',
    kind: 'jail',
    row: 10,
    col: 0,
    side: 'corner',
  },
  {
    index: 11,
    name: 'الفيوم',
    shortName: 'الفيوم',
    landmark: 'وادي الريان',
    kind: 'city',
    colorGroup: 'violet',
    price: 140,
    houseCost: 100,
    rents: [18, 65, 165, 380, 580],
    row: 9,
    col: 0,
    side: 'left',
  },
  {
    index: 12,
    name: 'شركة الكهرباء',
    shortName: 'الكهرباء',
    kind: 'utility',
    price: 150,
    row: 8,
    col: 0,
    side: 'left',
  },
  {
    index: 13,
    name: 'بني سويف',
    shortName: 'بني سويف',
    landmark: 'هرم ميدوم',
    kind: 'city',
    colorGroup: 'violet',
    price: 140,
    houseCost: 100,
    rents: [18, 65, 165, 380, 580],
    row: 7,
    col: 0,
    side: 'left',
  },
  {
    index: 14,
    name: 'الإسماعيلية',
    shortName: 'الإسماعيلية',
    landmark: 'بحيرة التمساح',
    kind: 'city',
    colorGroup: 'violet',
    price: 160,
    houseCost: 100,
    rents: [22, 80, 200, 440, 660],
    row: 6,
    col: 0,
    side: 'left',
  },
  {
    index: 15,
    name: 'مطار القاهرة',
    shortName: 'المطار',
    kind: 'station',
    price: 200,
    row: 5,
    col: 0,
    side: 'left',
  },
  {
    index: 16,
    name: 'السويس',
    shortName: 'السويس',
    landmark: 'قناة السويس',
    kind: 'city',
    colorGroup: 'orange',
    price: 180,
    houseCost: 100,
    rents: [24, 90, 220, 480, 720],
    row: 4,
    col: 0,
    side: 'left',
  },
  {
    index: 17,
    name: 'صندوق المفاجآت',
    shortName: 'مفاجآت',
    kind: 'chest',
    row: 3,
    col: 0,
    side: 'left',
  },
  {
    index: 18,
    name: 'بورسعيد',
    shortName: 'بورسعيد',
    landmark: 'الممشى السياحي',
    kind: 'city',
    colorGroup: 'orange',
    price: 180,
    houseCost: 100,
    rents: [24, 90, 220, 480, 720],
    row: 2,
    col: 0,
    side: 'left',
  },
  {
    index: 19,
    name: 'دمياط',
    shortName: 'دمياط',
    landmark: 'رأس البر',
    kind: 'city',
    colorGroup: 'orange',
    price: 200,
    houseCost: 100,
    rents: [28, 105, 250, 540, 800],
    row: 1,
    col: 0,
    side: 'left',
  },
  {
    index: 20,
    name: 'استراحة مجانية',
    shortName: 'استراحة',
    kind: 'parking',
    row: 0,
    col: 0,
    side: 'corner',
  },
  {
    index: 21,
    name: 'المنصورة',
    shortName: 'المنصورة',
    landmark: 'جزيرة الورد',
    kind: 'city',
    colorGroup: 'rose',
    price: 220,
    houseCost: 150,
    rents: [32, 120, 290, 620, 900],
    row: 0,
    col: 1,
    side: 'top',
  },
  {
    index: 22,
    name: 'كارت الحظ',
    shortName: 'حظ',
    kind: 'chance',
    row: 0,
    col: 2,
    side: 'top',
  },
  {
    index: 23,
    name: 'طنطا',
    shortName: 'طنطا',
    landmark: 'وسط الدلتا',
    kind: 'city',
    colorGroup: 'rose',
    price: 220,
    houseCost: 150,
    rents: [32, 120, 290, 620, 900],
    row: 0,
    col: 3,
    side: 'top',
  },
  {
    index: 24,
    name: 'الزقازيق',
    shortName: 'الزقازيق',
    landmark: 'تل بسطة',
    kind: 'city',
    colorGroup: 'rose',
    price: 240,
    houseCost: 150,
    rents: [36, 135, 320, 680, 960],
    row: 0,
    col: 4,
    side: 'top',
  },
  {
    index: 25,
    name: 'ميناء الإسكندرية',
    shortName: 'الميناء',
    kind: 'station',
    price: 200,
    row: 0,
    col: 5,
    side: 'top',
  },
  {
    index: 26,
    name: 'الغردقة',
    shortName: 'الغردقة',
    landmark: 'البحر الأحمر',
    kind: 'city',
    colorGroup: 'gold',
    price: 260,
    houseCost: 150,
    rents: [40, 150, 350, 740, 1020],
    row: 0,
    col: 6,
    side: 'top',
  },
  {
    index: 27,
    name: 'شرم الشيخ',
    shortName: 'شرم الشيخ',
    landmark: 'خليج نعمة',
    kind: 'city',
    colorGroup: 'gold',
    price: 260,
    houseCost: 150,
    rents: [40, 150, 350, 740, 1020],
    row: 0,
    col: 7,
    side: 'top',
  },
  {
    index: 28,
    name: 'شركة المياه',
    shortName: 'المياه',
    kind: 'utility',
    price: 150,
    row: 0,
    col: 8,
    side: 'top',
  },
  {
    index: 29,
    name: 'مرسى مطروح',
    shortName: 'مرسى مطروح',
    landmark: 'شاطئ عجيبة',
    kind: 'city',
    colorGroup: 'gold',
    price: 280,
    houseCost: 150,
    rents: [44, 165, 385, 800, 1100],
    row: 0,
    col: 9,
    side: 'top',
  },
  {
    index: 30,
    name: 'ادخل السجن',
    shortName: 'للسجن!',
    kind: 'goto-jail',
    row: 0,
    col: 10,
    side: 'corner',
  },
  {
    index: 31,
    name: 'إسكندرية',
    shortName: 'إسكندرية',
    landmark: 'قلعة قايتباي',
    kind: 'city',
    colorGroup: 'emerald',
    price: 300,
    houseCost: 200,
    rents: [48, 180, 420, 880, 1180],
    row: 1,
    col: 10,
    side: 'right',
  },
  {
    index: 32,
    name: 'الجيزة',
    shortName: 'الجيزة',
    landmark: 'أهرامات الجيزة',
    kind: 'city',
    colorGroup: 'emerald',
    price: 300,
    houseCost: 200,
    rents: [48, 180, 420, 880, 1180],
    row: 2,
    col: 10,
    side: 'right',
  },
  {
    index: 33,
    name: 'صندوق المفاجآت',
    shortName: 'مفاجآت',
    kind: 'chest',
    row: 3,
    col: 10,
    side: 'right',
  },
  {
    index: 34,
    name: 'الساحل',
    shortName: 'الساحل',
    landmark: 'الساحل الشمالي',
    kind: 'city',
    colorGroup: 'emerald',
    price: 320,
    houseCost: 200,
    rents: [54, 200, 460, 960, 1280],
    row: 4,
    col: 10,
    side: 'right',
  },
  {
    index: 35,
    name: 'القطار السريع',
    shortName: 'القطار السريع',
    kind: 'station',
    price: 200,
    row: 5,
    col: 10,
    side: 'right',
  },
  {
    index: 36,
    name: 'كارت الحظ',
    shortName: 'حظ',
    kind: 'chance',
    row: 6,
    col: 10,
    side: 'right',
  },
  {
    index: 37,
    name: 'الزمالك',
    shortName: 'الزمالك',
    landmark: 'برج القاهرة',
    kind: 'city',
    colorGroup: 'cobalt',
    price: 350,
    houseCost: 200,
    rents: [64, 230, 540, 1080, 1420],
    row: 7,
    col: 10,
    side: 'right',
  },
  {
    index: 38,
    name: 'ضريبة رفاهية',
    shortName: 'ضريبة',
    kind: 'tax',
    taxAmount: 100,
    row: 8,
    col: 10,
    side: 'right',
  },
  {
    index: 39,
    name: 'القاهرة الجديدة',
    shortName: 'القاهرة الجديدة',
    landmark: 'التجمع الخامس',
    kind: 'city',
    colorGroup: 'cobalt',
    price: 400,
    houseCost: 200,
    rents: [80, 280, 650, 1300, 1750],
    row: 9,
    col: 10,
    side: 'right',
  },
];

export const BANK_STATION_RENTS = [25, 50, 100, 200] as const;

export function getBankTile(index: number): BankTileDefinition {
  const safe = ((index % BANK_BOARD_SIZE) + BANK_BOARD_SIZE) % BANK_BOARD_SIZE;
  return BANK_TILES[safe];
}

export function getGroupTileIndices(group: BankColorGroup): number[] {
  return BANK_TILES.filter((t) => t.colorGroup === group).map((t) => t.index);
}

export function isBuyableTile(tile: BankTileDefinition): boolean {
  return tile.kind === 'city' || tile.kind === 'station' || tile.kind === 'utility';
}

export interface BankCardDefinition {
  id: string;
  deck: 'chance' | 'chest';
  title: string;
  description: string;
  effect:
    | { type: 'cash'; amount: number }
    | { type: 'collect-from-all'; amount: number }
    | { type: 'pay-all'; amount: number }
    | { type: 'move-to'; tileIndex: number; collectStartBonus: boolean }
    | { type: 'move-steps'; steps: number }
    | { type: 'go-to-jail' };
}

export const BANK_CHANCE_CARDS: BankCardDefinition[] = [
  {
    id: 'ch_1',
    deck: 'chance',
    title: 'صفقة رابحة!',
    description: 'نجح استثمارك العقاري وحصلت على أرباح قدرها ٢٠٠.',
    effect: { type: 'cash', amount: 200 },
  },
  {
    id: 'ch_2',
    deck: 'chance',
    title: 'تقدم إلى البداية',
    description: 'انطلق فوراً إلى نقطة البداية واحصل على مكافأة ٢٠٠.',
    effect: { type: 'move-to', tileIndex: 0, collectStartBonus: true },
  },
  {
    id: 'ch_3',
    deck: 'chance',
    title: 'تذكرة إلى القاهرة الجديدة',
    description: 'توجه مباشرة إلى القاهرة الجديدة! وإن مررت بالبداية فلك ٢٠٠.',
    effect: { type: 'move-to', tileIndex: 39, collectStartBonus: true },
  },
  {
    id: 'ch_4',
    deck: 'chance',
    title: 'غرامة سرعة',
    description: 'ادفع غرامة مرورية ١٠٠ وتُضاف إلى صندوق الاستراحة.',
    effect: { type: 'cash', amount: -100 },
  },
  {
    id: 'ch_5',
    deck: 'chance',
    title: 'ارجع ٣ خطوات',
    description: 'أخطأت الطريق! تراجع للخلف ٣ مربعات.',
    effect: { type: 'move-steps', steps: -3 },
  },
  {
    id: 'ch_6',
    deck: 'chance',
    title: 'عزومة القعدة عليك!',
    description: 'ادفع ٤٠ لكل لاعب نشط في الغرفة.',
    effect: { type: 'pay-all', amount: 40 },
  },
  {
    id: 'ch_7',
    deck: 'chance',
    title: 'مكافأة المستثمر الذكي',
    description: 'تلقّيت منحة بنك الحظ بقيمة ١٥٠.',
    effect: { type: 'cash', amount: 150 },
  },
  {
    id: 'ch_8',
    deck: 'chance',
    title: 'توقيف مفاجئ!',
    description: 'توجه مباشرة إلى السجن دون الحصول على مكافأة البداية.',
    effect: { type: 'go-to-jail' },
  },
];

export const BANK_CHEST_CARDS: BankCardDefinition[] = [
  {
    id: 'cs_1',
    deck: 'chest',
    title: 'خطأ بنكي لصالحك',
    description: 'استلمت تحويل إضافي من البنك بقيمة ٢٠٠.',
    effect: { type: 'cash', amount: 200 },
  },
  {
    id: 'cs_2',
    deck: 'chest',
    title: 'هدية عيد ميلادك!',
    description: 'كل لاعب نشط يدفع لك ٥٠ احتفالاً بك.',
    effect: { type: 'collect-from-all', amount: 50 },
  },
  {
    id: 'cs_3',
    deck: 'chest',
    title: 'أرباح أسهم',
    description: 'حصلت على توزيع أرباح بقيمة ١٢٠.',
    effect: { type: 'cash', amount: 120 },
  },
  {
    id: 'cs_4',
    deck: 'chest',
    title: 'صيانة عاجلة',
    description: 'ادفع رسوم صيانة ١٠٠ لصندوق الاستراحة.',
    effect: { type: 'cash', amount: -100 },
  },
  {
    id: 'cs_5',
    deck: 'chest',
    title: 'استرداد ضريبي',
    description: 'حصلت على استرداد ضرائب قدره ٩٠.',
    effect: { type: 'cash', amount: 90 },
  },
  {
    id: 'cs_6',
    deck: 'chest',
    title: 'فاتورة فندق فاخر',
    description: 'ادفع ١٢٠ مقابل إقامتك الفاخرة.',
    effect: { type: 'cash', amount: -120 },
  },
  {
    id: 'cs_7',
    deck: 'chest',
    title: 'جائزة أجمل مشروع',
    description: 'فزت بمسابقة العمارة وحصلت على ١٥٠.',
    effect: { type: 'cash', amount: 150 },
  },
  {
    id: 'cs_8',
    deck: 'chest',
    title: 'رحلة إلى إسكندرية',
    description: 'انتقل إلى إسكندرية وإن مررت بالبداية احصل على ٢٠٠.',
    effect: { type: 'move-to', tileIndex: 31, collectStartBonus: true },
  },
];

export const DEFAULT_BANK_SETTINGS: BankSettings = {
  startingCash: 1500,
  maxTurns: 0,
};

export const BANK_STARTING_CASH_OPTIONS: {
  value: BankStartingCashOption;
  label: string;
}[] = [
  { value: 1500, label: '١٥٠٠ (كلاسيكي)' },
  { value: 2000, label: '٢٠٠٠ (ثري)' },
];

export const BANK_MAX_TURNS_OPTIONS: {
  value: BankMaxTurnsOption;
  label: string;
}[] = [
  { value: 0, label: 'مفتوح (حتى الإفلاس)' },
  { value: 40, label: 'سريع (٤٠ دور)' },
  { value: 60, label: 'متوسط (٦٠ دور)' },
];

export const BANK_PLAYER_TOKEN_COLORS: string[] = [
  '#F59E0B', // amber
  '#38BDF8', // sky
  '#F43F5E', // rose
  '#10B981', // emerald
  '#A78BFA', // violet
  '#FB923C', // orange
];

/** Returns normalized percentage center (0..100) for a tile on the 11x11 board */
export function getBankTileCenterPercent(tileIndex: number): {
  xPercent: number;
  yPercent: number;
} {
  const tile = getBankTile(tileIndex);
  return {
    xPercent: ((tile.col + 0.5) / BANK_GRID_SIZE) * 100,
    yPercent: ((tile.row + 0.5) / BANK_GRID_SIZE) * 100,
  };
}
