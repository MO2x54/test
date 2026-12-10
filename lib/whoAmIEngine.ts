import {
  DEFAULT_WHO_AM_I_SETTINGS,
  getWhoAmICharacterById,
  getWhoAmICharacterPool,
  normalizeWhoAmICategoryId,
  WHO_AM_I_CHARACTERS,
} from '../data/whoAmICharacters';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { getConnectedOrBotPlayerIds } from './playerPresence';
import { normalizeQuizDifficulty } from './quizDifficulty';
import {
  filterFreshQuizItems,
  mergeQuizPromptHistory,
  mergeUsedQuizPromptsMap,
  normalizeQuizPromptText,
  readLocalUsedWhoAmIIdsForRoom,
  readLocalUsedWhoAmIPromptsForRoom,
  writeLocalUsedWhoAmIIdsForRoom,
  writeLocalUsedWhoAmIPromptsForRoom,
} from './quizDedupe';
import type {
  BotDifficulty,
  GameId,
  RoomState,
  WhoAmIAnswerValue,
  WhoAmICategoryId,
  WhoAmICharacter,
  WhoAmIChatMessage,
  WhoAmIGameState,
  WhoAmIGuessEntry,
  WhoAmIQuestionEntry,
  WhoAmISettings,
  WhoAmITurnSummary,
} from '../types/game';

export const WHO_AM_I_MIN_PLAYERS = 2;
export const WHO_AM_I_MAX_PLAYERS = 16;
export const WHO_AM_I_MAX_HINTS = 4;
export const WHO_AM_I_MAX_GUESSES = 3;
export const WHO_AM_I_HINT_POINTS = [400, 300, 200, 100] as const;

const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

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

const GENERIC_TITLE_TOKENS = new Set([
  'ابو',
  'ابن',
  'بن',
  'بنت',
  'عبد',
  'ملك',
  'امير',
  'الامير',
  'دكتور',
  'الشيخ',
  'شيخ',
  'استاذ',
  'سيد',
  'السيد',
  'كابتن',
  'كوكب',
  'مدينه',
  'نهر',
  'جبل',
  'برج',
  'قصر',
  'مسجد',
  'جامع',
  'قلعه',
  'مضيق',
  'بحر',
  'محيط',
  'صحراء',
  'غابه',
  'جزيره',
  'امبراطوريه',
  'حضاره',
  'دوله',
  'مملكه',
  'معركه',
  'غزوه',
  'اله',
  'جهاز',
]);

function clampInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.max(min, Math.min(max, n));
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Smart Arabic normalization:
 * - Unifies أ / إ / آ / ٱ -> ا
 * - Unifies ة -> ه
 * - Unifies ى / ئ -> ي, ؤ -> و
 * - Strips Arabic diacritics & tatweel
 * - Converts Eastern Arabic numerals -> Western digits
 * - Trims punctuation & collapses repeated spaces
 */
export function normalizeWhoAmIGuessText(raw: string): string {
  return raw
    .trim()
    .replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGIT_MAP[ch] ?? ch)
    .toLowerCase()
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripAlFromTokens(normalized: string): string {
  return normalized
    .split(' ')
    .filter(Boolean)
    .map((tok) => (tok.startsWith('ال') && tok.length > 3 ? tok.slice(2) : tok))
    .join(' ')
    .trim();
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost,
      );
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }

  return prev[b.length];
}

/**
 * Resolves the full authoritative item from the local minAna.json bank by ID,
 * falling back to the passed object only for legacy/custom entries.
 */
export function resolveSecretWhoAmICharacter(
  character: WhoAmICharacter,
): WhoAmICharacter {
  const fromBank = getWhoAmICharacterById(character.id);
  if (fromBank) return fromBank;
  return character;
}

/**
 * Builds a leak-safe public payload for `playing-turn`:
 * - Strips `name` (answer) and `aliases` (acceptedAnswers) completely
 * - Includes ONLY clues revealed so far (1..WHO_AM_I_MAX_HINTS)
 */
export function buildMaskedWhoAmICharacter(
  fullCharacter: WhoAmICharacter,
  revealedHintsCount: number,
): WhoAmICharacter {
  const safeCount = Math.max(
    1,
    Math.min(WHO_AM_I_MAX_HINTS, Math.round(revealedHintsCount)),
  );
  return {
    id: fullCharacter.id,
    category: fullCharacter.category,
    name: '',
    aliases: [],
    hints: fullCharacter.hints.slice(0, safeCount),
  };
}

export function calculateWhoAmIHintPoints(revealedHintsCount: number): number {
  const clampedIdx =
    Math.max(1, Math.min(WHO_AM_I_MAX_HINTS, Math.round(revealedHintsCount))) - 1;
  return WHO_AM_I_HINT_POINTS[clampedIdx] ?? 100;
}

export function computeWhoAmIHintIntervalSec(turnDurationSec: number): number {
  return Math.max(3, Math.floor(turnDurationSec / WHO_AM_I_MAX_HINTS));
}

export function evaluateWhoAmIGuess(
  rawGuess: string,
  character: WhoAmICharacter,
): 'correct' | 'close' | 'wrong' {
  const secret = resolveSecretWhoAmICharacter(character);
  const guessNorm = normalizeWhoAmIGuessText(rawGuess);
  if (!guessNorm) return 'wrong';
  const guessClean = stripAlFromTokens(guessNorm);
  const guessCompact = guessClean.replace(/\s+/g, '');

  const candidates = [secret.name, ...(secret.aliases ?? [])]
    .map(normalizeWhoAmIGuessText)
    .filter(Boolean);

  for (const cand of candidates) {
    const candClean = stripAlFromTokens(cand);
    const candCompact = candClean.replace(/\s+/g, '');
    if (
      guessNorm === cand ||
      guessClean === candClean ||
      (guessCompact.length >= 4 && guessCompact === candCompact)
    ) {
      return 'correct';
    }
  }

  // Closeness check: partial/token match or small typo distance
  const guessTokens = guessClean
    .split(' ')
    .filter((t) => t.length >= 3 && !GENERIC_TITLE_TOKENS.has(t));

  for (const cand of candidates) {
    const candClean = stripAlFromTokens(cand);
    const candTokens = candClean
      .split(' ')
      .filter((t) => t.length >= 3 && !GENERIC_TITLE_TOKENS.has(t));

    // Full-string edit distance or high similarity
    const maxLen = Math.max(guessClean.length, candClean.length);
    if (guessClean.length >= 3 && maxLen >= 4) {
      const dist = levenshteinDistance(guessClean, candClean);
      const similarity = 1 - dist / maxLen;
      if (dist <= 2 || similarity >= 0.65) {
        return 'close';
      }
    }

    // Meaningful token overlap (e.g., surname or close typo)
    for (const gt of guessTokens) {
      for (const ct of candTokens) {
        if (gt === ct) return 'close';
        if (gt.length >= 4 && ct.length >= 4) {
          if (levenshteinDistance(gt, ct) <= 1) return 'close';
          if (ct.includes(gt) || gt.includes(ct)) return 'close';
        }
      }
    }
  }

  return 'wrong';
}

export function isWhoAmIGuessCorrect(
  rawGuess: string,
  character: WhoAmICharacter,
): boolean {
  return evaluateWhoAmIGuess(rawGuess, character) === 'correct';
}

export function isWhoAmISpoilerText(
  rawText: string,
  character: WhoAmICharacter,
): boolean {
  const secret = resolveSecretWhoAmICharacter(character);
  const cleanText = stripAlFromTokens(normalizeWhoAmIGuessText(rawText));
  if (!cleanText || cleanText.length < 2) return false;

  if (evaluateWhoAmIGuess(rawText, secret) !== 'wrong') {
    return true;
  }

  const candidates = [secret.name, ...(secret.aliases ?? [])]
    .map((v) => stripAlFromTokens(normalizeWhoAmIGuessText(v)))
    .filter(Boolean);

  for (const cand of candidates) {
    if (cand.length >= 3 && cleanText.includes(cand)) {
      return true;
    }
    const candTokens = cand
      .split(' ')
      .filter((t) => t.length >= 4 && !GENERIC_TITLE_TOKENS.has(t));
    for (const ct of candTokens) {
      const words = cleanText.split(' ');
      for (const w of words) {
        if (w.length >= 4 && (w === ct || levenshteinDistance(w, ct) <= 1)) {
          return true;
        }
      }
    }
  }

  return false;
}

export function pickRandomWhoAmICharacter(
  category: WhoAmICategoryId,
  usedIds: string[],
  excludePrompts?: string[],
  difficulty: import('../types/game').QuizDifficulty = 'random',
): {
  character: WhoAmICharacter;
  nextUsedIds: string[];
  recycledPool: boolean;
  recycledPrompts: string[];
} {
  const pool = getWhoAmICharacterPool(category, difficulty);
  const safePool = pool.length > 0 ? pool : WHO_AM_I_CHARACTERS;
  const usedSet = new Set(usedIds);
  const unusedById = safePool.filter((c) => !usedSet.has(c.id));
  const freshByBoth = filterFreshQuizItems(unusedById, excludePrompts, (c) => c.name);
  const freshByPrompt =
    freshByBoth.length > 0
      ? freshByBoth
      : filterFreshQuizItems(safePool, excludePrompts, (c) => c.name);

  let candidates: WhoAmICharacter[];
  let recycledPool = false;

  if (freshByBoth.length > 0) {
    candidates = freshByBoth;
  } else if (unusedById.length > 0) {
    candidates = unusedById;
  } else if (freshByPrompt.length > 0) {
    candidates = freshByPrompt;
    recycledPool = true;
  } else {
    candidates = safePool;
    recycledPool = true;
  }

  const chosen =
    candidates[Math.floor(Math.random() * candidates.length)] ?? safePool[0];

  const poolIdSet = new Set(safePool.map((c) => c.id));
  const baseUsed = recycledPool
    ? usedIds.filter((id) => !poolIdSet.has(id))
    : usedIds;

  const nextUsedIds = Array.from(new Set([...baseUsed, chosen.id])).slice(
    -Math.max(WHO_AM_I_CHARACTERS.length, 500),
  );

  const recycledPrompts = recycledPool
    ? safePool.map((c) => c.name)
    : [];

  return { character: chosen, nextUsedIds, recycledPool, recycledPrompts };
}

export function canActorControlWhoAmITurn(
  room: RoomState,
  _game: WhoAmIGameState,
  actorId: string,
): boolean {
  return room.hostId === actorId;
}

function resolveRoomWhoAmIAntiRepeat(
  room: RoomState,
  extraUsedIds: string[] = [],
): {
  combinedUsedIds: string[];
  combinedUsedPrompts: string[];
} {
  const localIds = readLocalUsedWhoAmIIdsForRoom(room.code);
  const combinedUsedIds = Array.from(
    new Set([
      ...(room.usedWhoAmICharacterIds ?? []),
      ...extraUsedIds,
      ...localIds,
    ]),
  );

  const localPrompts = readLocalUsedWhoAmIPromptsForRoom(room.code);
  const combinedUsedPrompts = mergeQuizPromptHistory(
    room.usedQuizPrompts?.['who-am-i'] ?? [],
    localPrompts,
  );

  return { combinedUsedIds, combinedUsedPrompts };
}

function persistRoomWhoAmIAntiRepeat(
  room: RoomState,
  nextUsedIds: string[],
  newPrompt: string,
  recycledPrompts: string[],
): Partial<Record<GameId, string[]>> {
  const updatedPromptsMap = mergeUsedQuizPromptsMap(
    room.usedQuizPrompts,
    'who-am-i',
    [newPrompt],
    1500,
    recycledPrompts,
  );

  const pruneSet = new Set(
    recycledPrompts.map(normalizeQuizPromptText).filter(Boolean),
  );
  const roomLocalPrompts = mergeQuizPromptHistory(
    readLocalUsedWhoAmIPromptsForRoom(room.code).filter(
      (p) => !pruneSet.has(normalizeQuizPromptText(p)),
    ),
    [...(updatedPromptsMap['who-am-i'] ?? []), newPrompt],
  );

  writeLocalUsedWhoAmIIdsForRoom(room.code, nextUsedIds);
  writeLocalUsedWhoAmIPromptsForRoom(room.code, roomLocalPrompts);

  return {
    ...updatedPromptsMap,
    'who-am-i': roomLocalPrompts,
  };
}

export function createWhoAmIGamePatch(
  room: RoomState,
  overrideSettings?: WhoAmISettings,
): {
  whoAmISettings: WhoAmISettings;
  whoAmIGame: WhoAmIGameState;
  usedWhoAmICharacterIds: string[];
  usedQuizPrompts: Partial<Record<GameId, string[]>>;
  scores: Record<string, number>;
} {
  const playerIds = Object.keys(room.players ?? {});
  if (playerIds.length < WHO_AM_I_MIN_PLAYERS) {
    throw new Error('تحتاج لعبة "من أنا؟" إلى لاعبين على الأقل للبدء.');
  }
  if (playerIds.length > WHO_AM_I_MAX_PLAYERS) {
    throw new Error('الحد الأقصى للعبة "من أنا؟" هو ١٦ لاعباً.');
  }

  const rawSettings = overrideSettings ?? room.whoAmISettings ?? DEFAULT_WHO_AM_I_SETTINGS;
  const settings: WhoAmISettings = {
    roundsPerPlayer: clampInt(
      rawSettings.roundsPerPlayer,
      1,
      15,
      DEFAULT_WHO_AM_I_SETTINGS.roundsPerPlayer,
    ),
    turnDurationSec: clampInt(
      rawSettings.turnDurationSec,
      15,
      120,
      DEFAULT_WHO_AM_I_SETTINGS.turnDurationSec,
    ),
    category: normalizeWhoAmICategoryId(rawSettings.category),
    difficulty: normalizeQuizDifficulty(rawSettings.difficulty),
    speedBonus:
      typeof rawSettings.speedBonus === 'boolean' ? rawSettings.speedBonus : true,
    autoAdvanceSec: normalizeAutoAdvanceSec(rawSettings.autoAdvanceSec),
  };

  const totalRounds = settings.roundsPerPlayer;
  const orderedIds = shuffleArray(playerIds);
  const turnOrder: string[] = Array.from(
    { length: totalRounds },
    (_, i) => orderedIds[i % orderedIds.length],
  );

  const { combinedUsedIds, combinedUsedPrompts } = resolveRoomWhoAmIAntiRepeat(room);
  const picked = pickRandomWhoAmICharacter(
    settings.category,
    combinedUsedIds,
    combinedUsedPrompts,
    settings.difficulty,
  );
  const nextUsedQuizPrompts = persistRoomWhoAmIAntiRepeat(
    room,
    picked.nextUsedIds,
    picked.character.name,
    picked.recycledPrompts,
  );

  const matchScores: Record<string, number> = {};
  const solvedCountByPlayer: Record<string, number> = {};
  const nextRoomScores: Record<string, number> = { ...(room.scores ?? {}) };
  for (const pid of playerIds) {
    matchScores[pid] = 0;
    solvedCountByPlayer[pid] = 0;
    nextRoomScores[pid] = nextRoomScores[pid] ?? 0;
  }

  const now = Date.now();
  const timerEnabled = room.timerEnabled !== false;
  const intervalSec = computeWhoAmIHintIntervalSec(settings.turnDurationSec);

  const game: WhoAmIGameState = {
    phase: 'playing-turn',
    roundsPerPlayer: settings.roundsPerPlayer,
    turnDurationSec: settings.turnDurationSec,
    category: settings.category,
    difficulty: settings.difficulty,
    speedBonus: settings.speedBonus,
    autoAdvanceSec: settings.autoAdvanceSec,
    turnOrder,
    turnIndex: 0,
    activePlayerId: '',
    currentCharacter: buildMaskedWhoAmICharacter(picked.character, 1),
    revealedHintsCount: 1,
    nextHintAt: timerEnabled ? now + intervalSec * 1000 : null,
    guesses: [],
    chatMessages: [],
    questions: [],
    turnStartedAt: now,
    timerEnabled,
    turnEndsAt: timerEnabled ? now + settings.turnDurationSec * 1000 : null,
    turnSummary: null,
    matchScores,
    solvedCountByPlayer,
    usedCharacterIds: [picked.character.id],
    startedAt: now,
  };

  return {
    whoAmISettings: settings,
    whoAmIGame: game,
    usedWhoAmICharacterIds: picked.nextUsedIds,
    usedQuizPrompts: nextUsedQuizPrompts,
    scores: nextRoomScores,
  };
}

export function applyWhoAmIRevealHint(
  room: RoomState,
  game: WhoAmIGameState,
  actorId: string,
  forceManual = false,
): WhoAmIGameState {
  if (game.phase !== 'playing-turn') return game;
  if (!room.players?.[actorId]) return game;
  if (game.revealedHintsCount >= WHO_AM_I_MAX_HINTS) return game;

  const now = Date.now();
  const isHost = room.hostId === actorId;
  const timerActive = game.turnEndsAt !== null && room.timerEnabled !== false;
  const dueAuto =
    typeof game.nextHintAt === 'number' && now >= game.nextHintAt;

  if (forceManual) {
    // Only permit manual hint reveal when timer is off (no mid-timer host advantage)
    if (!isHost || timerActive) return game;
  } else if (!dueAuto && (!isHost || timerActive)) {
    return game;
  }

  const nextCount = Math.min(
    WHO_AM_I_MAX_HINTS,
    Math.max(1, game.revealedHintsCount) + 1,
  );
  const intervalSec = computeWhoAmIHintIntervalSec(game.turnDurationSec);
  const nextHintAt =
    nextCount < WHO_AM_I_MAX_HINTS && timerActive
      ? now + intervalSec * 1000
      : null;

  const secretChar = resolveSecretWhoAmICharacter(game.currentCharacter);

  return {
    ...game,
    currentCharacter: buildMaskedWhoAmICharacter(secretChar, nextCount),
    revealedHintsCount: nextCount,
    nextHintAt,
  };
}

export function haveAllActiveWhoAmIPlayersExhaustedGuesses(
  room: RoomState,
  game: WhoAmIGameState,
): boolean {
  const activeIds = getConnectedOrBotPlayerIds(room.players ?? {});
  if (activeIds.length === 0) return false;
  return activeIds.every(
    (pid) =>
      game.guesses.filter((g) => g.playerId === pid).length >= WHO_AM_I_MAX_GUESSES,
  );
}

export function finalizeWhoAmITurn(
  room: RoomState,
  game: WhoAmIGameState,
  reason: WhoAmITurnSummary['reason'],
  winnerId: string | null = null,
): {
  whoAmIGame: WhoAmIGameState;
  scores: Record<string, number>;
} {
  const secretChar = resolveSecretWhoAmICharacter(game.currentCharacter);
  const resolvedWinnerId = reason === 'guessed' && winnerId ? winnerId : null;
  const solved = Boolean(resolvedWinnerId);
  const now = Date.now();
  const elapsedSec = game.turnStartedAt
    ? Math.max(
        1,
        Math.min(game.turnDurationSec, Math.round((now - game.turnStartedAt) / 1000)),
      )
    : game.turnDurationSec;

  const hintsUsed = Math.max(1, Math.min(WHO_AM_I_MAX_HINTS, game.revealedHintsCount));
  const pointsEarned = solved ? calculateWhoAmIHintPoints(hintsUsed) : 0;

  const nextMatchScores = { ...(game.matchScores ?? {}) };
  const nextSolvedCounts = { ...(game.solvedCountByPlayer ?? {}) };
  const nextRoomScores = { ...(room.scores ?? {}) };

  if (resolvedWinnerId && pointsEarned > 0) {
    nextMatchScores[resolvedWinnerId] =
      (nextMatchScores[resolvedWinnerId] ?? 0) + pointsEarned;
    nextSolvedCounts[resolvedWinnerId] =
      (nextSolvedCounts[resolvedWinnerId] ?? 0) + 1;
    nextRoomScores[resolvedWinnerId] =
      (nextRoomScores[resolvedWinnerId] ?? 0) + pointsEarned;
  }

  const guessesUsed = resolvedWinnerId
    ? game.guesses.filter((g) => g.playerId === resolvedWinnerId).length
    : game.guesses.length;

  const summary: WhoAmITurnSummary = {
    turnNumber: game.turnIndex + 1,
    playerId: resolvedWinnerId ?? '',
    winnerId: resolvedWinnerId,
    characterId: secretChar.id,
    characterName: secretChar.name,
    category: secretChar.category,
    solved,
    reason,
    hintsUsed,
    guessesUsed,
    elapsedSec,
    pointsEarned,
  };

  // Reveal answer & all 4 clues ONLY when transitioning to turn-summary
  const revealedCharacter: WhoAmICharacter = {
    id: secretChar.id,
    category: secretChar.category,
    name: secretChar.name,
    aliases: [],
    hints: secretChar.hints.slice(0, WHO_AM_I_MAX_HINTS),
  };

  return {
    whoAmIGame: {
      ...game,
      phase: 'turn-summary',
      currentCharacter: revealedCharacter,
      nextHintAt: null,
      turnSummary: summary,
      matchScores: nextMatchScores,
      solvedCountByPlayer: nextSolvedCounts,
    },
    scores: nextRoomScores,
  };
}

export function applyWhoAmIGuess(
  room: RoomState,
  game: WhoAmIGameState,
  actorId: string,
  guessText: string,
): {
  whoAmIGame: WhoAmIGameState;
  scores: Record<string, number>;
  outcome: 'correct' | 'close' | 'wrong' | 'ignored';
} {
  if (game.phase !== 'playing-turn') {
    return { whoAmIGame: game, scores: room.scores ?? {}, outcome: 'ignored' };
  }
  if (!room.players?.[actorId]) {
    return { whoAmIGame: game, scores: room.scores ?? {}, outcome: 'ignored' };
  }

  const clean = guessText.trim().slice(0, 60);
  if (!clean) {
    return { whoAmIGame: game, scores: room.scores ?? {}, outcome: 'ignored' };
  }

  const myGuesses = game.guesses.filter((g) => g.playerId === actorId);
  if (myGuesses.length >= WHO_AM_I_MAX_GUESSES) {
    return { whoAmIGame: game, scores: room.scores ?? {}, outcome: 'ignored' };
  }

  const secretChar = resolveSecretWhoAmICharacter(game.currentCharacter);
  const evalResult = evaluateWhoAmIGuess(clean, secretChar);
  const entry: WhoAmIGuessEntry = {
    id: `wg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    playerId: actorId,
    text: clean,
    isCorrect: evalResult === 'correct',
    isClose: evalResult === 'close',
    attemptNumber: myGuesses.length + 1,
    createdAt: Date.now(),
  };

  const nextGame: WhoAmIGameState = {
    ...game,
    guesses: [...game.guesses, entry],
  };

  if (evalResult === 'correct') {
    const finalized = finalizeWhoAmITurn(room, nextGame, 'guessed', actorId);
    return {
      whoAmIGame: finalized.whoAmIGame,
      scores: finalized.scores,
      outcome: 'correct',
    };
  }

  if (haveAllActiveWhoAmIPlayersExhaustedGuesses(room, nextGame)) {
    const finalized = finalizeWhoAmITurn(room, nextGame, 'out-of-guesses', null);
    return {
      whoAmIGame: finalized.whoAmIGame,
      scores: finalized.scores,
      outcome: evalResult,
    };
  }

  return {
    whoAmIGame: nextGame,
    scores: room.scores ?? {},
    outcome: evalResult,
  };
}

export function applyWhoAmIChatMessage(
  room: RoomState,
  game: WhoAmIGameState,
  actorId: string,
  rawText: string,
): {
  whoAmIGame: WhoAmIGameState;
  outcome: 'sent' | 'blocked-spoiler' | 'ignored';
} {
  if (!room.players?.[actorId] || game.phase === 'final-results') {
    return { whoAmIGame: game, outcome: 'ignored' };
  }
  const clean = rawText.trim().slice(0, 140);
  if (!clean) {
    return { whoAmIGame: game, outcome: 'ignored' };
  }

  const secretChar = resolveSecretWhoAmICharacter(game.currentCharacter);
  if (
    game.phase === 'playing-turn' &&
    isWhoAmISpoilerText(clean, secretChar)
  ) {
    return { whoAmIGame: game, outcome: 'blocked-spoiler' };
  }

  const msg: WhoAmIChatMessage = {
    id: `wcm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    playerId: actorId,
    text: clean,
    createdAt: Date.now(),
  };

  const prev = game.chatMessages ?? [];
  return {
    whoAmIGame: {
      ...game,
      chatMessages: [...prev, msg].slice(-40),
    },
    outcome: 'sent',
  };
}

export function applyWhoAmIAskQuestion(
  room: RoomState,
  game: WhoAmIGameState,
  actorId: string,
  questionText: string,
): WhoAmIGameState {
  // Legacy compatibility shim: route through anti-spoiler chat messages
  const res = applyWhoAmIChatMessage(room, game, actorId, questionText);
  return res.whoAmIGame;
}

export function applyWhoAmIAnswerQuestion(
  _room: RoomState,
  game: WhoAmIGameState,
  _responderId: string,
  _questionId: string,
  _answer: WhoAmIAnswerValue,
): WhoAmIGameState {
  return game;
}

export function answerWhoAmIQuestionByBot(
  _character: WhoAmICharacter,
  _questionText: string,
): WhoAmIAnswerValue {
  return 'maybe';
}

export function advanceWhoAmITurn(
  room: RoomState,
  game: WhoAmIGameState,
): {
  whoAmIGame: WhoAmIGameState;
  usedWhoAmICharacterIds: string[];
  usedQuizPrompts: Partial<Record<GameId, string[]>>;
} {
  const nextIndex = game.turnIndex + 1;
  if (nextIndex >= game.turnOrder.length) {
    return {
      whoAmIGame: {
        ...game,
        phase: 'final-results',
        nextHintAt: null,
        turnEndsAt: null,
      },
      usedWhoAmICharacterIds: room.usedWhoAmICharacterIds ?? game.usedCharacterIds,
      usedQuizPrompts: room.usedQuizPrompts ?? {},
    };
  }

  const { combinedUsedIds, combinedUsedPrompts } = resolveRoomWhoAmIAntiRepeat(
    room,
    game.usedCharacterIds ?? [],
  );

  const picked = pickRandomWhoAmICharacter(
    game.category,
    combinedUsedIds,
    combinedUsedPrompts,
    game.difficulty,
  );
  const nextUsedQuizPrompts = persistRoomWhoAmIAntiRepeat(
    room,
    picked.nextUsedIds,
    picked.character.name,
    picked.recycledPrompts,
  );

  const now = Date.now();
  const timerEnabled = room.timerEnabled !== false;
  const intervalSec = computeWhoAmIHintIntervalSec(game.turnDurationSec);

  const nextGame: WhoAmIGameState = {
    ...game,
    phase: 'playing-turn',
    turnIndex: nextIndex,
    activePlayerId: '',
    currentCharacter: buildMaskedWhoAmICharacter(picked.character, 1),
    revealedHintsCount: 1,
    nextHintAt: timerEnabled ? now + intervalSec * 1000 : null,
    guesses: [],
    chatMessages: [],
    questions: [],
    turnStartedAt: now,
    timerEnabled,
    turnEndsAt: timerEnabled ? now + game.turnDurationSec * 1000 : null,
    turnSummary: null,
    usedCharacterIds: [...game.usedCharacterIds, picked.character.id],
  };

  return {
    whoAmIGame: nextGame,
    usedWhoAmICharacterIds: picked.nextUsedIds,
    usedQuizPrompts: nextUsedQuizPrompts,
  };
}

export function chooseWhoAmIBotGuess(
  character: WhoAmICharacter,
  difficulty: BotDifficulty,
  revealedHintsCount: number,
  attemptsUsed: number,
  elapsedMs: number,
  usedGuessTexts: string[],
  botId: string,
): { shouldGuessNow: boolean; text: string } {
  if (attemptsUsed >= WHO_AM_I_MAX_GUESSES) {
    return { shouldGuessNow: false, text: '' };
  }

  const secret = resolveSecretWhoAmICharacter(character);

  // Deterministic per-bot stagger so bots don't guess instantly on frame 0
  let hash = 0;
  for (let i = 0; i < botId.length; i++) {
    hash = (hash * 31 + botId.charCodeAt(i)) | 0;
  }
  const staggerMs = (Math.abs(hash) % 5) * 1800;

  const baseDelayMs =
    difficulty === 'hard'
      ? 10000
      : difficulty === 'medium'
        ? 16000
        : 24000;

  const targetElapsed = baseDelayMs + attemptsUsed * 11000 + staggerMs;
  const minHints =
    difficulty === 'hard'
      ? Math.min(2, attemptsUsed + 1)
      : difficulty === 'medium'
        ? Math.min(3, attemptsUsed + 2)
        : Math.min(WHO_AM_I_MAX_HINTS, attemptsUsed + 3);

  if (elapsedMs < targetElapsed && revealedHintsCount < minHints) {
    return { shouldGuessNow: false, text: '' };
  }

  const solveProb =
    difficulty === 'hard'
      ? revealedHintsCount >= 2
        ? 0.52
        : 0.25
      : difficulty === 'medium'
        ? revealedHintsCount >= 3
          ? 0.4
          : 0.14
        : revealedHintsCount >= 4
          ? 0.28
          : 0.08;

  if (Math.random() < solveProb) {
    return { shouldGuessNow: true, text: secret.name };
  }

  const usedNorm = new Set(usedGuessTexts.map(normalizeWhoAmIGuessText));
  const decoys = getWhoAmICharacterPool(secret.category).filter(
    (c) =>
      c.id !== secret.id &&
      !usedNorm.has(normalizeWhoAmIGuessText(c.name)),
  );
  const pick =
    decoys[Math.floor(Math.random() * decoys.length)] ??
    WHO_AM_I_CHARACTERS.find((c) => c.id !== secret.id) ??
    secret;

  return { shouldGuessNow: true, text: pick.name };
}

export function chooseWhoAmIBotStep(
  game: WhoAmIGameState,
  difficulty: BotDifficulty,
): { type: 'reveal-hint' | 'guess'; text?: string } {
  const secret = resolveSecretWhoAmICharacter(game.currentCharacter);
  const res = chooseWhoAmIBotGuess(
    secret,
    difficulty,
    game.revealedHintsCount,
    0,
    Math.max(0, Date.now() - (game.turnStartedAt ?? Date.now())),
    game.guesses.map((g) => g.text),
    'bot',
  );
  return { type: 'guess', text: res.text || secret.name };
}

// Keep unused type reference clean if caller inspects Q types
export type { WhoAmIQuestionEntry };
