import type { GameId } from '../types/game';

const ARABIC_DIGIT_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

/**
 * Normalizes Arabic & Latin quiz prompts for reliable duplicate detection across AI & local banks.
 */
export function normalizeQuizPromptText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGIT_MAP[ch] ?? ch)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Keeps an ordered, deduplicated prompt history (oldest first, newest at end).
 */
export function mergeQuizPromptHistory(
  existing: string[] | undefined,
  newPrompts: string[],
  maxEntries = 200,
): string[] {
  const existingList = Array.isArray(existing) ? existing : [];
  const newNorms = new Set(
    newPrompts.map(normalizeQuizPromptText).filter(Boolean),
  );

  // Drop existing entries that are being re-recorded now so newest stays at the tail
  const deduped: string[] = [];
  const seen = new Set<string>();

  for (const item of existingList) {
    const clean = typeof item === 'string' ? item.trim() : '';
    const norm = normalizeQuizPromptText(clean);
    if (!norm || seen.has(norm) || newNorms.has(norm)) continue;
    seen.add(norm);
    deduped.push(norm);
  }

  for (const item of newPrompts) {
    const clean = typeof item === 'string' ? item.trim() : '';
    const norm = normalizeQuizPromptText(clean);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    deduped.push(norm);
  }

  return deduped.slice(-maxEntries);
}

export function mergeUsedQuizPromptsMap(
  current: Partial<Record<GameId, string[]>> | Record<string, string[]> | undefined,
  gameId: GameId,
  newPrompts: string[],
  maxEntries = 200,
): Partial<Record<GameId, string[]>> {
  const base: Partial<Record<GameId, string[]>> = { ...(current ?? {}) };
  base[gameId] = mergeQuizPromptHistory(base[gameId], newPrompts, maxEntries);
  return base;
}

export function normalizeUsedQuizPromptsMap(
  raw: unknown,
): Partial<Record<GameId, string[]>> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Partial<Record<GameId, string[]>> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(val)) continue;
    const cleaned = mergeQuizPromptHistory(
      [],
      val.filter((item): item is string => typeof item === 'string'),
      200,
    );
    if (cleaned.length > 0) {
      out[key as GameId] = cleaned;
    }
  }
  return out;
}

/**
 * Filters out AI or local candidates matching previously asked normalized prompts
 * and ensures zero duplicate prompts within the returned list itself.
 */
export function filterFreshQuizItems<T>(
  items: T[],
  excludePrompts: string[] | undefined,
  getPrompt: (item: T) => string,
  getExtraKeys?: (item: T) => string[],
): T[] {
  const blocked = new Set<string>();
  for (const raw of excludePrompts ?? []) {
    const norm = normalizeQuizPromptText(raw);
    if (norm) blocked.add(norm);
  }

  const fresh: T[] = [];
  for (const item of items) {
    const primaryNorm = normalizeQuizPromptText(getPrompt(item));
    const extras = getExtraKeys ? getExtraKeys(item).map(normalizeQuizPromptText).filter(Boolean) : [];
    const keys = [primaryNorm, ...extras].filter(Boolean);
    if (keys.length === 0) continue;
    if (keys.some((k) => blocked.has(k))) continue;
    for (const k of keys) blocked.add(k);
    fresh.push(item);
  }
  return fresh;
}
