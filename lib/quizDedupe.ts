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
 * Normalizes Arabic & Latin quiz prompts for reliable duplicate detection across local banks.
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

export const LOCAL_USED_QUIZ_PROMPTS_KEY = 'lametna_used_quiz_prompts_v1';
export const LOCAL_USED_TRIVIA_IDS_KEY = 'lametna_used_trivia_ids_v1';
export const LOCAL_USED_TRIVIA_IDS_BY_ROOM_KEY = 'lametna_used_trivia_ids_by_room_v1';
export const LOCAL_USED_TRIVIA_PROMPTS_BY_ROOM_KEY = 'lametna_used_trivia_prompts_by_room_v1';
export const LOCAL_USED_BUZZER_IDS_KEY = 'lametna_used_buzzer_ids_v1';
export const LOCAL_USED_BUZZER_IDS_BY_ROOM_KEY = 'lametna_used_buzzer_ids_by_room_v1';
export const LOCAL_USED_BUZZER_PROMPTS_BY_ROOM_KEY = 'lametna_used_buzzer_prompts_by_room_v1';
export const LOCAL_USED_CLOSEST_IDS_KEY = 'lametna_used_closest_ids_v1';
export const LOCAL_USED_CLOSEST_IDS_BY_ROOM_KEY = 'lametna_used_closest_ids_by_room_v1';
export const LOCAL_USED_CLOSEST_PROMPTS_BY_ROOM_KEY = 'lametna_used_closest_prompts_by_room_v1';
export const LOCAL_USED_PROVERBS_IDS_KEY = 'lametna_used_proverbs_ids_v1';
export const LOCAL_USED_PROVERBS_IDS_BY_ROOM_KEY = 'lametna_used_proverbs_ids_by_room_v1';
export const LOCAL_USED_PROVERBS_PROMPTS_BY_ROOM_KEY = 'lametna_used_proverbs_prompts_by_room_v1';
export const LOCAL_USED_MEEN_IDS_KEY = 'lametna_used_meen_ids_v1';
export const LOCAL_USED_MEEN_IDS_BY_ROOM_KEY = 'lametna_used_meen_ids_by_room_v1';
export const LOCAL_USED_MEEN_PROMPTS_BY_ROOM_KEY = 'lametna_used_meen_prompts_by_room_v1';
export const LOCAL_USED_WYR_IDS_KEY = 'lametna_used_wyr_ids_v1';
export const LOCAL_USED_WYR_IDS_BY_ROOM_KEY = 'lametna_used_wyr_ids_by_room_v1';
export const LOCAL_USED_WYR_PROMPTS_BY_ROOM_KEY = 'lametna_used_wyr_prompts_by_room_v1';
export const LOCAL_USED_WHO_AM_I_IDS_KEY = 'lametna_used_who_am_i_ids_v1';
export const LOCAL_USED_WHO_AM_I_IDS_BY_ROOM_KEY = 'lametna_used_who_am_i_ids_by_room_v1';
export const LOCAL_USED_WHO_AM_I_PROMPTS_BY_ROOM_KEY =
  'lametna_used_who_am_i_prompts_by_room_v1';
export const LOCAL_USED_FLAGS_IDS_KEY = 'lametna_used_flags_ids_v1';
export const LOCAL_USED_FLAGS_IDS_BY_ROOM_KEY = 'lametna_used_flags_ids_by_room_v1';
export const LOCAL_USED_FLAGS_PROMPTS_BY_ROOM_KEY = 'lametna_used_flags_prompts_by_room_v1';
export const LOCAL_USED_REVERSED_WORDS_IDS_KEY = 'lametna_used_reversed_words_ids_v1';
export const LOCAL_USED_REVERSED_WORDS_IDS_BY_ROOM_KEY =
  'lametna_used_reversed_words_ids_by_room_v1';
export const LOCAL_USED_REVERSED_WORDS_PROMPTS_BY_ROOM_KEY =
  'lametna_used_reversed_words_prompts_by_room_v1';

const MAX_TRACKED_TRIVIA_ROOMS = 25;
const MAX_TRACKED_QUIZ_ENTRIES = 1500;

function normalizeRoomStorageKey(roomCode: string | undefined): string {
  return typeof roomCode === 'string' ? roomCode.trim().toUpperCase() : '';
}

function sanitizeIdList(raw: unknown, maxEntries = MAX_TRACKED_QUIZ_ENTRIES): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ).slice(-maxEntries);
}

function readRoomScopedMap(storageKey: string): Record<string, string[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const code = normalizeRoomStorageKey(k);
      const list = sanitizeIdList(v);
      if (code && list.length > 0) {
        out[code] = list;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeRoomScopedMap(
  storageKey: string,
  map: Record<string, string[]>,
): void {
  if (typeof window === 'undefined') return;
  try {
    const entries = Object.entries(map).slice(-MAX_TRACKED_TRIVIA_ROOMS);
    window.localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function readLocalUsedTriviaIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_USED_TRIVIA_IDS_KEY);
    if (!raw) return [];
    return sanitizeIdList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeLocalUsedTriviaIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_USED_TRIVIA_IDS_KEY,
      JSON.stringify(sanitizeIdList(ids)),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function readLocalUsedTriviaIdsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedTriviaIds();
  const map = readRoomScopedMap(LOCAL_USED_TRIVIA_IDS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedTriviaIdsForRoom(
  roomCode: string | undefined,
  ids: string[],
): void {
  const clean = sanitizeIdList(ids);
  writeLocalUsedTriviaIds(clean);
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const map = readRoomScopedMap(LOCAL_USED_TRIVIA_IDS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_TRIVIA_IDS_BY_ROOM_KEY, map);
}

export function readLocalUsedTriviaPromptsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedQuizPrompts().trivia ?? [];
  const map = readRoomScopedMap(LOCAL_USED_TRIVIA_PROMPTS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedTriviaPromptsForRoom(
  roomCode: string | undefined,
  prompts: string[],
): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const clean = mergeQuizPromptHistory([], prompts, MAX_TRACKED_QUIZ_ENTRIES);
  const map = readRoomScopedMap(LOCAL_USED_TRIVIA_PROMPTS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_TRIVIA_PROMPTS_BY_ROOM_KEY, map);
}

export function clearLocalUsedTriviaForRoom(roomCode?: string): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code || typeof window === 'undefined') return;
  const idMap = readRoomScopedMap(LOCAL_USED_TRIVIA_IDS_BY_ROOM_KEY);
  if (code in idMap) {
    delete idMap[code];
    writeRoomScopedMap(LOCAL_USED_TRIVIA_IDS_BY_ROOM_KEY, idMap);
  }
  const promptMap = readRoomScopedMap(LOCAL_USED_TRIVIA_PROMPTS_BY_ROOM_KEY);
  if (code in promptMap) {
    delete promptMap[code];
    writeRoomScopedMap(LOCAL_USED_TRIVIA_PROMPTS_BY_ROOM_KEY, promptMap);
  }
}

export function readLocalUsedBuzzerIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_USED_BUZZER_IDS_KEY);
    if (!raw) return [];
    return sanitizeIdList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeLocalUsedBuzzerIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_USED_BUZZER_IDS_KEY,
      JSON.stringify(sanitizeIdList(ids)),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function readLocalUsedBuzzerIdsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedBuzzerIds();
  const map = readRoomScopedMap(LOCAL_USED_BUZZER_IDS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedBuzzerIdsForRoom(
  roomCode: string | undefined,
  ids: string[],
): void {
  const clean = sanitizeIdList(ids);
  writeLocalUsedBuzzerIds(clean);
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const map = readRoomScopedMap(LOCAL_USED_BUZZER_IDS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_BUZZER_IDS_BY_ROOM_KEY, map);
}

export function readLocalUsedBuzzerPromptsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedQuizPrompts().buzzer ?? [];
  const map = readRoomScopedMap(LOCAL_USED_BUZZER_PROMPTS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedBuzzerPromptsForRoom(
  roomCode: string | undefined,
  prompts: string[],
): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const clean = mergeQuizPromptHistory([], prompts, MAX_TRACKED_QUIZ_ENTRIES);
  const map = readRoomScopedMap(LOCAL_USED_BUZZER_PROMPTS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_BUZZER_PROMPTS_BY_ROOM_KEY, map);
}

export function clearLocalUsedBuzzerForRoom(roomCode?: string): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code || typeof window === 'undefined') return;
  const idMap = readRoomScopedMap(LOCAL_USED_BUZZER_IDS_BY_ROOM_KEY);
  if (code in idMap) {
    delete idMap[code];
    writeRoomScopedMap(LOCAL_USED_BUZZER_IDS_BY_ROOM_KEY, idMap);
  }
  const promptMap = readRoomScopedMap(LOCAL_USED_BUZZER_PROMPTS_BY_ROOM_KEY);
  if (code in promptMap) {
    delete promptMap[code];
    writeRoomScopedMap(LOCAL_USED_BUZZER_PROMPTS_BY_ROOM_KEY, promptMap);
  }
}

export function readLocalUsedClosestIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_USED_CLOSEST_IDS_KEY);
    if (!raw) return [];
    return sanitizeIdList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeLocalUsedClosestIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_USED_CLOSEST_IDS_KEY,
      JSON.stringify(sanitizeIdList(ids)),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function readLocalUsedClosestIdsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedClosestIds();
  const map = readRoomScopedMap(LOCAL_USED_CLOSEST_IDS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedClosestIdsForRoom(
  roomCode: string | undefined,
  ids: string[],
): void {
  const clean = sanitizeIdList(ids);
  writeLocalUsedClosestIds(clean);
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const map = readRoomScopedMap(LOCAL_USED_CLOSEST_IDS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_CLOSEST_IDS_BY_ROOM_KEY, map);
}

export function readLocalUsedClosestPromptsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedQuizPrompts()['meen-elaqrab'] ?? [];
  const map = readRoomScopedMap(LOCAL_USED_CLOSEST_PROMPTS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedClosestPromptsForRoom(
  roomCode: string | undefined,
  prompts: string[],
): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const clean = mergeQuizPromptHistory([], prompts, MAX_TRACKED_QUIZ_ENTRIES);
  const map = readRoomScopedMap(LOCAL_USED_CLOSEST_PROMPTS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_CLOSEST_PROMPTS_BY_ROOM_KEY, map);
}

export function clearLocalUsedClosestForRoom(roomCode?: string): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code || typeof window === 'undefined') return;
  const idMap = readRoomScopedMap(LOCAL_USED_CLOSEST_IDS_BY_ROOM_KEY);
  if (code in idMap) {
    delete idMap[code];
    writeRoomScopedMap(LOCAL_USED_CLOSEST_IDS_BY_ROOM_KEY, idMap);
  }
  const promptMap = readRoomScopedMap(LOCAL_USED_CLOSEST_PROMPTS_BY_ROOM_KEY);
  if (code in promptMap) {
    delete promptMap[code];
    writeRoomScopedMap(LOCAL_USED_CLOSEST_PROMPTS_BY_ROOM_KEY, promptMap);
  }
}

export function readLocalUsedProverbsIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_USED_PROVERBS_IDS_KEY);
    if (!raw) return [];
    return sanitizeIdList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeLocalUsedProverbsIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_USED_PROVERBS_IDS_KEY,
      JSON.stringify(sanitizeIdList(ids)),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function readLocalUsedProverbsIdsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedProverbsIds();
  const map = readRoomScopedMap(LOCAL_USED_PROVERBS_IDS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedProverbsIdsForRoom(
  roomCode: string | undefined,
  ids: string[],
): void {
  const clean = sanitizeIdList(ids);
  writeLocalUsedProverbsIds(clean);
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const map = readRoomScopedMap(LOCAL_USED_PROVERBS_IDS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_PROVERBS_IDS_BY_ROOM_KEY, map);
}

export function readLocalUsedProverbsPromptsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedQuizPrompts().proverbs ?? [];
  const map = readRoomScopedMap(LOCAL_USED_PROVERBS_PROMPTS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedProverbsPromptsForRoom(
  roomCode: string | undefined,
  prompts: string[],
): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const clean = mergeQuizPromptHistory([], prompts, MAX_TRACKED_QUIZ_ENTRIES);
  const map = readRoomScopedMap(LOCAL_USED_PROVERBS_PROMPTS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_PROVERBS_PROMPTS_BY_ROOM_KEY, map);
}

export function clearLocalUsedProverbsForRoom(roomCode?: string): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code || typeof window === 'undefined') return;
  const idMap = readRoomScopedMap(LOCAL_USED_PROVERBS_IDS_BY_ROOM_KEY);
  if (code in idMap) {
    delete idMap[code];
    writeRoomScopedMap(LOCAL_USED_PROVERBS_IDS_BY_ROOM_KEY, idMap);
  }
  const promptMap = readRoomScopedMap(LOCAL_USED_PROVERBS_PROMPTS_BY_ROOM_KEY);
  if (code in promptMap) {
    delete promptMap[code];
    writeRoomScopedMap(LOCAL_USED_PROVERBS_PROMPTS_BY_ROOM_KEY, promptMap);
  }
}

export function readLocalUsedMeenIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_USED_MEEN_IDS_KEY);
    if (!raw) return [];
    return sanitizeIdList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeLocalUsedMeenIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_USED_MEEN_IDS_KEY,
      JSON.stringify(sanitizeIdList(ids)),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function readLocalUsedMeenIdsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedMeenIds();
  const map = readRoomScopedMap(LOCAL_USED_MEEN_IDS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedMeenIdsForRoom(
  roomCode: string | undefined,
  ids: string[],
): void {
  const clean = sanitizeIdList(ids);
  writeLocalUsedMeenIds(clean);
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const map = readRoomScopedMap(LOCAL_USED_MEEN_IDS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_MEEN_IDS_BY_ROOM_KEY, map);
}

export function readLocalUsedMeenPromptsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedQuizPrompts()['meen-feena'] ?? [];
  const map = readRoomScopedMap(LOCAL_USED_MEEN_PROMPTS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedMeenPromptsForRoom(
  roomCode: string | undefined,
  prompts: string[],
): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const clean = mergeQuizPromptHistory([], prompts, MAX_TRACKED_QUIZ_ENTRIES);
  const map = readRoomScopedMap(LOCAL_USED_MEEN_PROMPTS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_MEEN_PROMPTS_BY_ROOM_KEY, map);
}

export function clearLocalUsedMeenForRoom(roomCode?: string): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code || typeof window === 'undefined') return;
  const idMap = readRoomScopedMap(LOCAL_USED_MEEN_IDS_BY_ROOM_KEY);
  if (code in idMap) {
    delete idMap[code];
    writeRoomScopedMap(LOCAL_USED_MEEN_IDS_BY_ROOM_KEY, idMap);
  }
  const promptMap = readRoomScopedMap(LOCAL_USED_MEEN_PROMPTS_BY_ROOM_KEY);
  if (code in promptMap) {
    delete promptMap[code];
    writeRoomScopedMap(LOCAL_USED_MEEN_PROMPTS_BY_ROOM_KEY, promptMap);
  }
}

export function readLocalUsedWyrIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_USED_WYR_IDS_KEY);
    if (!raw) return [];
    return sanitizeIdList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeLocalUsedWyrIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_USED_WYR_IDS_KEY,
      JSON.stringify(sanitizeIdList(ids)),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function readLocalUsedWyrIdsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedWyrIds();
  const map = readRoomScopedMap(LOCAL_USED_WYR_IDS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedWyrIdsForRoom(
  roomCode: string | undefined,
  ids: string[],
): void {
  const clean = sanitizeIdList(ids);
  writeLocalUsedWyrIds(clean);
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const map = readRoomScopedMap(LOCAL_USED_WYR_IDS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_WYR_IDS_BY_ROOM_KEY, map);
}

export function readLocalUsedWyrPromptsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedQuizPrompts()['would-you-rather'] ?? [];
  const map = readRoomScopedMap(LOCAL_USED_WYR_PROMPTS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedWyrPromptsForRoom(
  roomCode: string | undefined,
  prompts: string[],
): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const clean = mergeQuizPromptHistory([], prompts, MAX_TRACKED_QUIZ_ENTRIES);
  const map = readRoomScopedMap(LOCAL_USED_WYR_PROMPTS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_WYR_PROMPTS_BY_ROOM_KEY, map);
}

export function clearLocalUsedWyrForRoom(roomCode?: string): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code || typeof window === 'undefined') return;
  const idMap = readRoomScopedMap(LOCAL_USED_WYR_IDS_BY_ROOM_KEY);
  if (code in idMap) {
    delete idMap[code];
    writeRoomScopedMap(LOCAL_USED_WYR_IDS_BY_ROOM_KEY, idMap);
  }
  const promptMap = readRoomScopedMap(LOCAL_USED_WYR_PROMPTS_BY_ROOM_KEY);
  if (code in promptMap) {
    delete promptMap[code];
    writeRoomScopedMap(LOCAL_USED_WYR_PROMPTS_BY_ROOM_KEY, promptMap);
  }
}

export function readLocalUsedWhoAmIIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_USED_WHO_AM_I_IDS_KEY);
    if (!raw) return [];
    return sanitizeIdList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeLocalUsedWhoAmIIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_USED_WHO_AM_I_IDS_KEY,
      JSON.stringify(sanitizeIdList(ids)),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function readLocalUsedWhoAmIIdsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedWhoAmIIds();
  const map = readRoomScopedMap(LOCAL_USED_WHO_AM_I_IDS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedWhoAmIIdsForRoom(
  roomCode: string | undefined,
  ids: string[],
): void {
  const clean = sanitizeIdList(ids);
  writeLocalUsedWhoAmIIds(clean);
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const map = readRoomScopedMap(LOCAL_USED_WHO_AM_I_IDS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_WHO_AM_I_IDS_BY_ROOM_KEY, map);
}

export function readLocalUsedWhoAmIPromptsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedQuizPrompts()['who-am-i'] ?? [];
  const map = readRoomScopedMap(LOCAL_USED_WHO_AM_I_PROMPTS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedWhoAmIPromptsForRoom(
  roomCode: string | undefined,
  prompts: string[],
): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const clean = mergeQuizPromptHistory([], prompts, MAX_TRACKED_QUIZ_ENTRIES);
  const map = readRoomScopedMap(LOCAL_USED_WHO_AM_I_PROMPTS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_WHO_AM_I_PROMPTS_BY_ROOM_KEY, map);
}

export function clearLocalUsedWhoAmIForRoom(roomCode?: string): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code || typeof window === 'undefined') return;
  const idMap = readRoomScopedMap(LOCAL_USED_WHO_AM_I_IDS_BY_ROOM_KEY);
  if (code in idMap) {
    delete idMap[code];
    writeRoomScopedMap(LOCAL_USED_WHO_AM_I_IDS_BY_ROOM_KEY, idMap);
  }
  const promptMap = readRoomScopedMap(LOCAL_USED_WHO_AM_I_PROMPTS_BY_ROOM_KEY);
  if (code in promptMap) {
    delete promptMap[code];
    writeRoomScopedMap(LOCAL_USED_WHO_AM_I_PROMPTS_BY_ROOM_KEY, promptMap);
  }
}

export function readLocalUsedFlagsIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_USED_FLAGS_IDS_KEY);
    if (!raw) return [];
    return sanitizeIdList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeLocalUsedFlagsIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_USED_FLAGS_IDS_KEY,
      JSON.stringify(sanitizeIdList(ids)),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function readLocalUsedFlagsIdsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedFlagsIds();
  const map = readRoomScopedMap(LOCAL_USED_FLAGS_IDS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedFlagsIdsForRoom(
  roomCode: string | undefined,
  ids: string[],
): void {
  const clean = sanitizeIdList(ids);
  writeLocalUsedFlagsIds(clean);
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const map = readRoomScopedMap(LOCAL_USED_FLAGS_IDS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_FLAGS_IDS_BY_ROOM_KEY, map);
}

export function readLocalUsedFlagsPromptsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedQuizPrompts().flags ?? [];
  const map = readRoomScopedMap(LOCAL_USED_FLAGS_PROMPTS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedFlagsPromptsForRoom(
  roomCode: string | undefined,
  prompts: string[],
): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const clean = mergeQuizPromptHistory([], prompts, MAX_TRACKED_QUIZ_ENTRIES);
  const map = readRoomScopedMap(LOCAL_USED_FLAGS_PROMPTS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_FLAGS_PROMPTS_BY_ROOM_KEY, map);
}

export function clearLocalUsedFlagsForRoom(roomCode?: string): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code || typeof window === 'undefined') return;
  const idMap = readRoomScopedMap(LOCAL_USED_FLAGS_IDS_BY_ROOM_KEY);
  if (code in idMap) {
    delete idMap[code];
    writeRoomScopedMap(LOCAL_USED_FLAGS_IDS_BY_ROOM_KEY, idMap);
  }
  const promptMap = readRoomScopedMap(LOCAL_USED_FLAGS_PROMPTS_BY_ROOM_KEY);
  if (code in promptMap) {
    delete promptMap[code];
    writeRoomScopedMap(LOCAL_USED_FLAGS_PROMPTS_BY_ROOM_KEY, promptMap);
  }
}

export function readLocalUsedReversedWordsIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_USED_REVERSED_WORDS_IDS_KEY);
    if (!raw) return [];
    return sanitizeIdList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeLocalUsedReversedWordsIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_USED_REVERSED_WORDS_IDS_KEY,
      JSON.stringify(sanitizeIdList(ids)),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function readLocalUsedReversedWordsIdsForRoom(roomCode?: string): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedReversedWordsIds();
  const map = readRoomScopedMap(LOCAL_USED_REVERSED_WORDS_IDS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedReversedWordsIdsForRoom(
  roomCode: string | undefined,
  ids: string[],
): void {
  const clean = sanitizeIdList(ids);
  writeLocalUsedReversedWordsIds(clean);
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const map = readRoomScopedMap(LOCAL_USED_REVERSED_WORDS_IDS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_REVERSED_WORDS_IDS_BY_ROOM_KEY, map);
}

export function readLocalUsedReversedWordsPromptsForRoom(
  roomCode?: string,
): string[] {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return readLocalUsedQuizPrompts()['reversed-words'] ?? [];
  const map = readRoomScopedMap(LOCAL_USED_REVERSED_WORDS_PROMPTS_BY_ROOM_KEY);
  return map[code] ?? [];
}

export function writeLocalUsedReversedWordsPromptsForRoom(
  roomCode: string | undefined,
  prompts: string[],
): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code) return;
  const clean = mergeQuizPromptHistory([], prompts, MAX_TRACKED_QUIZ_ENTRIES);
  const map = readRoomScopedMap(LOCAL_USED_REVERSED_WORDS_PROMPTS_BY_ROOM_KEY);
  delete map[code];
  if (clean.length > 0) {
    map[code] = clean;
  }
  writeRoomScopedMap(LOCAL_USED_REVERSED_WORDS_PROMPTS_BY_ROOM_KEY, map);
}

export function clearLocalUsedReversedWordsForRoom(roomCode?: string): void {
  const code = normalizeRoomStorageKey(roomCode);
  if (!code || typeof window === 'undefined') return;
  const idMap = readRoomScopedMap(LOCAL_USED_REVERSED_WORDS_IDS_BY_ROOM_KEY);
  if (code in idMap) {
    delete idMap[code];
    writeRoomScopedMap(LOCAL_USED_REVERSED_WORDS_IDS_BY_ROOM_KEY, idMap);
  }
  const promptMap = readRoomScopedMap(
    LOCAL_USED_REVERSED_WORDS_PROMPTS_BY_ROOM_KEY,
  );
  if (code in promptMap) {
    delete promptMap[code];
    writeRoomScopedMap(LOCAL_USED_REVERSED_WORDS_PROMPTS_BY_ROOM_KEY, promptMap);
  }
}

export function readLocalUsedQuizPrompts(): Partial<Record<GameId, string[]>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_USED_QUIZ_PROMPTS_KEY);
    if (!raw) return {};
    return normalizeUsedQuizPromptsMap(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function writeLocalUsedQuizPrompts(
  map: Partial<Record<GameId, string[]>>,
): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = normalizeUsedQuizPromptsMap(map);
    window.localStorage.setItem(LOCAL_USED_QUIZ_PROMPTS_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

/**
 * Keeps an ordered, deduplicated prompt history (oldest first, newest at end).
 */
export function mergeQuizPromptHistory(
  existing: string[] | undefined,
  newPrompts: string[],
  maxEntries = MAX_TRACKED_QUIZ_ENTRIES,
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
  maxEntries = MAX_TRACKED_QUIZ_ENTRIES,
  prunePrompts?: string[],
): Partial<Record<GameId, string[]>> {
  const localBase = readLocalUsedQuizPrompts();
  const base: Partial<Record<GameId, string[]>> = {
    ...localBase,
    ...(current ?? {}),
  };
  const pruneSet = new Set(
    (prunePrompts ?? []).map(normalizeQuizPromptText).filter(Boolean),
  );
  const combinedExisting = mergeQuizPromptHistory(
    localBase[gameId],
    current?.[gameId] ?? [],
    maxEntries,
  ).filter((p) => !pruneSet.has(normalizeQuizPromptText(p)));
  base[gameId] = mergeQuizPromptHistory(combinedExisting, newPrompts, maxEntries);
  writeLocalUsedQuizPrompts(base);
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
      MAX_TRACKED_QUIZ_ENTRIES,
    );
    if (cleaned.length > 0) {
      out[key as GameId] = cleaned;
    }
  }
  return out;
}

/**
 * Filters out candidates matching previously asked normalized prompts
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
