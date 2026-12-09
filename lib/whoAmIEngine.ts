import {
  DEFAULT_WHO_AM_I_SETTINGS,
  getWhoAmICharacterPool,
  normalizeWhoAmICategoryId,
  WHO_AM_I_CHARACTERS,
} from '../data/whoAmICharacters';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { filterFreshQuizItems, mergeUsedQuizPromptsMap } from './quizDedupe';
import type {
  BotDifficulty,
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
export const WHO_AM_I_MAX_HINTS = 5;
export const WHO_AM_I_MAX_GUESSES = 3;
export const WHO_AM_I_HINT_POINTS = [500, 400, 300, 200, 100] as const;

const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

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

export function normalizeWhoAmIGuessText(raw: string): string {
  return raw
    .trim()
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

export function calculateWhoAmIHintPoints(revealedHintsCount: number): number {
  const clampedIdx = Math.max(1, Math.min(WHO_AM_I_MAX_HINTS, Math.round(revealedHintsCount))) - 1;
  return WHO_AM_I_HINT_POINTS[clampedIdx] ?? 100;
}

export function computeWhoAmIHintIntervalSec(turnDurationSec: number): number {
  return Math.max(3, Math.floor(turnDurationSec / WHO_AM_I_MAX_HINTS));
}

export function evaluateWhoAmIGuess(
  rawGuess: string,
  character: WhoAmICharacter,
): 'correct' | 'close' | 'wrong' {
  const guessNorm = normalizeWhoAmIGuessText(rawGuess);
  if (!guessNorm) return 'wrong';
  const guessClean = stripAlFromTokens(guessNorm);
  const candidates = [character.name, ...(character.aliases ?? [])]
    .map(normalizeWhoAmIGuessText)
    .filter(Boolean);

  for (const cand of candidates) {
    if (guessNorm === cand || guessClean === stripAlFromTokens(cand)) {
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
      if (dist <= 2 || similarity >= 0.62) {
        return 'close';
      }
    }

    // Meaningful token overlap (e.g. "ميسي" for "ليونيل ميسي" if not already alias, or typo on surname)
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
  const cleanText = stripAlFromTokens(normalizeWhoAmIGuessText(rawText));
  if (!cleanText || cleanText.length < 2) return false;

  if (evaluateWhoAmIGuess(rawText, character) !== 'wrong') {
    return true;
  }

  const candidates = [character.name, ...(character.aliases ?? [])]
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
): { character: WhoAmICharacter; nextUsedIds: string[] } {
  const pool = getWhoAmICharacterPool(category);
  const safePool = pool.length > 0 ? pool : WHO_AM_I_CHARACTERS;
  const usedSet = new Set(usedIds);
  const unusedById = safePool.filter((c) => !usedSet.has(c.id));
  const freshByBoth = filterFreshQuizItems(unusedById, excludePrompts, (c) => c.name);
  const freshByPrompt =
    freshByBoth.length > 0
      ? freshByBoth
      : filterFreshQuizItems(safePool, excludePrompts, (c) => c.name);
  const candidates =
    freshByPrompt.length > 0
      ? freshByPrompt
      : unusedById.length > 0
        ? unusedById
        : safePool;
  const chosen =
    candidates[Math.floor(Math.random() * candidates.length)] ?? safePool[0];
  const baseUsed = unusedById.length > 0 ? usedIds : [];
  const nextUsedIds = Array.from(new Set([...baseUsed, chosen.id])).slice(
    -WHO_AM_I_CHARACTERS.length,
  );
  return { character: chosen, nextUsedIds };
}

export function canActorControlWhoAmITurn(
  room: RoomState,
  _game: WhoAmIGameState,
  actorId: string,
): boolean {
  return room.hostId === actorId;
}

export function createWhoAmIGamePatch(
  room: RoomState,
  overrideSettings?: WhoAmISettings,
  aiCharactersOverride?: WhoAmICharacter[],
): {
  whoAmISettings: WhoAmISettings;
  whoAmIGame: WhoAmIGameState;
  usedWhoAmICharacterIds: string[];
  usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>>;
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

  const usedRoomIds = room.usedWhoAmICharacterIds ?? [];
  const priorPrompts = room.usedQuizPrompts?.['who-am-i'] ?? [];
  const freshAi = Array.isArray(aiCharactersOverride)
    ? filterFreshQuizItems(aiCharactersOverride, priorPrompts, (c) => c.name)
    : [];
  const customCharacters =
    freshAi.length > 0 ? freshAi.slice(0, totalRounds) : undefined;
  const picked = customCharacters
    ? { character: customCharacters[0], nextUsedIds: usedRoomIds }
    : pickRandomWhoAmICharacter(settings.category, usedRoomIds, priorPrompts);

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
    speedBonus: settings.speedBonus,
    autoAdvanceSec: settings.autoAdvanceSec,
    turnOrder,
    turnIndex: 0,
    activePlayerId: '',
    currentCharacter: picked.character,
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
    ...(customCharacters ? { customCharacters } : {}),
    startedAt: now,
  };

  return {
    whoAmISettings: settings,
    whoAmIGame: game,
    usedWhoAmICharacterIds: picked.nextUsedIds,
    usedQuizPrompts: mergeUsedQuizPromptsMap(room.usedQuizPrompts, 'who-am-i', [
      picked.character.name,
    ]),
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
  const dueAuto =
    typeof game.nextHintAt === 'number' && now >= game.nextHintAt;

  if (forceManual) {
    if (!isHost) return game;
  } else if (!dueAuto && !isHost) {
    return game;
  }

  const nextCount = Math.min(WHO_AM_I_MAX_HINTS, Math.max(1, game.revealedHintsCount) + 1);
  const intervalSec = computeWhoAmIHintIntervalSec(game.turnDurationSec);
  const timerActive = game.turnEndsAt !== null && room.timerEnabled !== false;
  const nextHintAt =
    nextCount < WHO_AM_I_MAX_HINTS && timerActive
      ? now + intervalSec * 1000
      : null;

  return {
    ...game,
    revealedHintsCount: nextCount,
    nextHintAt,
  };
}

export function haveAllActiveWhoAmIPlayersExhaustedGuesses(
  room: RoomState,
  game: WhoAmIGameState,
): boolean {
  const activeIds = Object.keys(room.players ?? {});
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
  const resolvedWinnerId = reason === 'guessed' && winnerId ? winnerId : null;
  const solved = Boolean(resolvedWinnerId);
  const now = Date.now();
  const elapsedSec = game.turnStartedAt
    ? Math.max(1, Math.min(game.turnDurationSec, Math.round((now - game.turnStartedAt) / 1000)))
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
    characterId: game.currentCharacter.id,
    characterName: game.currentCharacter.name,
    category: game.currentCharacter.category,
    solved,
    reason,
    hintsUsed,
    guessesUsed,
    elapsedSec,
    pointsEarned,
  };

  return {
    whoAmIGame: {
      ...game,
      phase: 'turn-summary',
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

  const evalResult = evaluateWhoAmIGuess(clean, game.currentCharacter);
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

  if (
    game.phase === 'playing-turn' &&
    isWhoAmISpoilerText(clean, game.currentCharacter)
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
  usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>>;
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

  const combinedUsed = Array.from(
    new Set([
      ...(room.usedWhoAmICharacterIds ?? []),
      ...(game.usedCharacterIds ?? []),
    ]),
  );
  const priorPrompts = room.usedQuizPrompts?.['who-am-i'] ?? [];
  const rawCustomChar = game.customCharacters?.[nextIndex];
  const validCustomChar = rawCustomChar
    ? filterFreshQuizItems([rawCustomChar], priorPrompts, (c) => c.name)[0]
    : undefined;
  const picked = validCustomChar
    ? {
        character: validCustomChar,
        nextUsedIds: room.usedWhoAmICharacterIds ?? combinedUsed,
      }
    : pickRandomWhoAmICharacter(game.category, combinedUsed, priorPrompts);
  const now = Date.now();
  const timerEnabled = room.timerEnabled !== false;
  const intervalSec = computeWhoAmIHintIntervalSec(game.turnDurationSec);

  const nextGame: WhoAmIGameState = {
    ...game,
    phase: 'playing-turn',
    turnIndex: nextIndex,
    activePlayerId: '',
    currentCharacter: picked.character,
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
    usedQuizPrompts: mergeUsedQuizPromptsMap(room.usedQuizPrompts, 'who-am-i', [
      picked.character.name,
    ]),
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
        ? Math.min(4, attemptsUsed + 2)
        : Math.min(5, attemptsUsed + 3);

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
    return { shouldGuessNow: true, text: character.name };
  }

  const usedNorm = new Set(usedGuessTexts.map(normalizeWhoAmIGuessText));
  const decoys = getWhoAmICharacterPool(character.category).filter(
    (c) =>
      c.id !== character.id &&
      !usedNorm.has(normalizeWhoAmIGuessText(c.name)),
  );
  const pick =
    decoys[Math.floor(Math.random() * decoys.length)] ??
    WHO_AM_I_CHARACTERS.find((c) => c.id !== character.id) ??
    character;

  return { shouldGuessNow: true, text: pick.name };
}

export function chooseWhoAmIBotStep(
  game: WhoAmIGameState,
  difficulty: BotDifficulty,
): { type: 'reveal-hint' | 'guess'; text?: string } {
  const res = chooseWhoAmIBotGuess(
    game.currentCharacter,
    difficulty,
    game.revealedHintsCount,
    0,
    Math.max(0, Date.now() - (game.turnStartedAt ?? Date.now())),
    game.guesses.map((g) => g.text),
    'bot',
  );
  return { type: 'guess', text: res.text || game.currentCharacter.name };
}

// Keep unused type reference clean if caller inspects Q types
export type { WhoAmIQuestionEntry };
