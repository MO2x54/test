const TEMP_BOT_SUFFIX = ' (بوت مؤقت)';

export const RANDOM_PLAYER_NAMES = [
  'سيف',
  'نورة',
  'كريم',
  'ليلى',
  'عمر',
  'سارة',
  'طارق',
  'دانة',
  'زيد',
  'ريم',
  'فيصل',
  'جنى',
  'مهند',
  'شهد',
  'بدر',
  'غلا',
  'يزن',
  'مرام',
  'نايف',
  'حلا',
];

export function stripTempBotSuffix(name: string): string {
  const trimmed = name.trim();
  if (trimmed.endsWith(TEMP_BOT_SUFFIX)) {
    return trimmed.slice(0, -TEMP_BOT_SUFFIX.length).trim();
  }
  return trimmed;
}

export function formatTempBotName(baseName: string): string {
  const clean = stripTempBotSuffix(baseName);
  return `${clean || 'لاعب'}${TEMP_BOT_SUFFIX}`;
}

export function normalizePlayerName(name: string): string {
  return stripTempBotSuffix(name)
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function pickRandomArabicPlayerName(currentName?: string): string {
  const normalizedCurrent = currentName ? normalizePlayerName(currentName) : '';
  const candidates = RANDOM_PLAYER_NAMES.filter(
    (n) => normalizePlayerName(n) !== normalizedCurrent,
  );
  const pool = candidates.length > 0 ? candidates : RANDOM_PLAYER_NAMES;
  return pool[Math.floor(Math.random() * pool.length)];
}
