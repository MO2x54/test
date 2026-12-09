import {
  ARABIC_LETTERS_ALL,
  ARABIC_LETTERS_EASY,
  DEFAULT_WORD_RUSH_SETTINGS,
  normalizeWordRushLetterMode,
  normalizeWordRushTieRule,
  WORD_RUSH_BOT_DICTIONARY,
} from '../data/wordRushData';
import type {
  BotDifficulty,
  RoomState,
  WordRushGameState,
  WordRushRoundResultEntry,
  WordRushRoundSummary,
  WordRushSettings,
  WordRushWordItem,
} from '../types/game';

export function normalizeArabicChar(ch: string): string {
  return ch
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي');
}

export function normalizeWordRushWord(raw: string): string {
  return normalizeArabicChar(raw.trim().toLowerCase())
    .replace(/[^\u0621-\u064A0-9a-z\s]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function doesWordStartWithLetter(
  rawWord: string,
  requiredLetter: string,
): boolean {
  const normWord = normalizeWordRushWord(rawWord);
  const normLetter = normalizeArabicChar(requiredLetter.trim());
  if (!normWord || !normLetter) return false;
  return normWord.startsWith(normLetter);
}

export interface WordRushValidationResult {
  ok: boolean;
  reason?: string;
  normalized?: string;
}

export function validateWordRushSubmission(
  rawWord: string,
  requiredLetter: string,
  existingWords: WordRushWordItem[],
): WordRushValidationResult {
  const trimmed = rawWord.trim();
  if (!trimmed) {
    return { ok: false, reason: 'اكتب كلمة أولاً قبل الإضافة.' };
  }
  const normalized = normalizeWordRushWord(trimmed);
  const compact = normalized.replace(/\s+/g, '');
  if (compact.length < 2) {
    return { ok: false, reason: 'اكتب كلمة من حرفين على الأقل.' };
  }
  const normLetter = normalizeArabicChar(requiredLetter);
  if (!normalized.startsWith(normLetter)) {
    if (
      normalized.startsWith(`ال${normLetter}`) &&
      normLetter !== 'ا'
    ) {
      return {
        ok: false,
        reason: `اكتب الكلمة بدون «ال» لتبدأ مباشرة بحرف «${requiredLetter}».`,
      };
    }
    return {
      ok: false,
      reason: `يجب أن تبدأ الكلمة بحرف «${requiredLetter}»!`,
    };
  }

  const alreadyExists = existingWords.some(
    (item) => item.normalized === normalized,
  );
  if (alreadyExists) {
    return {
      ok: false,
      reason: 'كتبت هذه الكلمة من قبل في هذه الجولة!',
    };
  }

  return { ok: true, normalized };
}

/**
 * Assistant heuristic pre-check shown during Host review (never locks Host decision).
 */
export function detectWordAutoFlagReason(
  rawWord: string,
  requiredLetter: string,
): string | null {
  const normalized = normalizeWordRushWord(rawWord);
  const compact = normalized.replace(/\s+/g, '');
  if (compact.length < 2) {
    return 'قصيرة جداً';
  }
  if (!doesWordStartWithLetter(rawWord, requiredLetter)) {
    return 'لا تبدأ بالحرف المطلوب';
  }
  if (/[^\u0621-\u064A\s]/.test(normalized)) {
    return 'تحتوي على رموز أو أحرف غير عربية';
  }
  // Obvious keyboard smash: 3+ repeated identical letters in a row, or only 1 unique character
  if (/(.)\1{2,}/u.test(compact) || new Set(compact.split('')).size <= 1) {
    return 'أحرف متكررة / عشوائية';
  }
  return null;
}

export function normalizeWordRushSettings(
  raw?: Partial<WordRushSettings> | null,
): WordRushSettings {
  const base = raw ?? DEFAULT_WORD_RUSH_SETTINGS;
  const totalRounds = Math.min(
    20,
    Math.max(
      2,
      Math.round(Number(base.totalRounds) || DEFAULT_WORD_RUSH_SETTINGS.totalRounds),
    ),
  );
  const roundDurationSec = Math.min(
    120,
    Math.max(
      15,
      Math.round(
        Number(base.roundDurationSec) || DEFAULT_WORD_RUSH_SETTINGS.roundDurationSec,
      ),
    ),
  );

  return {
    totalRounds,
    roundDurationSec,
    letterMode: normalizeWordRushLetterMode(base.letterMode),
    tieRule: normalizeWordRushTieRule(base.tieRule),
  };
}

export function pickNextWordRushLetter(
  letterMode: WordRushSettings['letterMode'],
  usedLetters: string[],
): string {
  const pool =
    letterMode === 'easy-random' ? ARABIC_LETTERS_EASY : ARABIC_LETTERS_ALL;
  const usedSet = new Set(usedLetters);
  const fresh = pool.filter((l) => !usedSet.has(l));
  const candidates = fresh.length > 0 ? fresh : pool;
  return candidates[Math.floor(Math.random() * candidates.length)] ?? 'م';
}

export function createWordRushGamePatch(
  room: RoomState,
  now = Date.now(),
): {
  wordRushSettings: WordRushSettings;
  wordRushGame: WordRushGameState;
} {
  const settings = normalizeWordRushSettings(room.wordRushSettings);
  const players = Object.values(room.players ?? {});
  const matchScores: Record<string, number> = {};
  const totalAcceptedWords: Record<string, number> = {};
  const wordsByPlayer: Record<string, WordRushWordItem[]> = {};

  for (const p of players) {
    matchScores[p.id] = 0;
    totalAcceptedWords[p.id] = 0;
    wordsByPlayer[p.id] = [];
  }

  if (settings.letterMode === 'host-pick') {
    return {
      wordRushSettings: settings,
      wordRushGame: {
        phase: 'letter-setup',
        roundNumber: 1,
        totalRounds: settings.totalRounds,
        roundDurationSec: settings.roundDurationSec,
        letterMode: settings.letterMode,
        tieRule: settings.tieRule,
        currentLetter: '',
        usedLetters: [],
        writingStartedAt: null,
        writingEndsAt: null,
        wordsByPlayer,
        roundSummary: null,
        matchScores,
        totalAcceptedWords,
        startedAt: now,
      },
    };
  }

  const firstLetter = pickNextWordRushLetter(settings.letterMode, []);
  const writingEndsAt =
    room.timerEnabled === false ? null : now + settings.roundDurationSec * 1000;

  return {
    wordRushSettings: settings,
    wordRushGame: {
      phase: 'writing',
      roundNumber: 1,
      totalRounds: settings.totalRounds,
      roundDurationSec: settings.roundDurationSec,
      letterMode: settings.letterMode,
      tieRule: settings.tieRule,
      currentLetter: firstLetter,
      usedLetters: [firstLetter],
      writingStartedAt: now,
      writingEndsAt,
      wordsByPlayer,
      roundSummary: null,
      matchScores,
      totalAcceptedWords,
      startedAt: now,
    },
  };
}

export function applyStartWordRushLetterRound(
  room: RoomState,
  game: WordRushGameState,
  rawLetter: string,
  durationSecOverride?: number,
  now = Date.now(),
): WordRushGameState {
  if (game.phase !== 'letter-setup') return game;
  const cleanLetter = normalizeArabicChar(rawLetter.trim()).slice(0, 1);
  const letter = ARABIC_LETTERS_ALL.includes(cleanLetter)
    ? cleanLetter
    : pickNextWordRushLetter('random', game.usedLetters ?? []);

  const roundDurationSec =
    typeof durationSecOverride === 'number' && Number.isFinite(durationSecOverride)
      ? Math.min(120, Math.max(15, Math.round(durationSecOverride)))
      : game.roundDurationSec;

  const wordsByPlayer: Record<string, WordRushWordItem[]> = {};
  for (const pid of Object.keys(room.players ?? {})) {
    wordsByPlayer[pid] = [];
  }

  const writingEndsAt =
    room.timerEnabled === false ? null : now + roundDurationSec * 1000;

  return {
    ...game,
    phase: 'writing',
    roundDurationSec,
    currentLetter: letter,
    usedLetters: Array.from(new Set([...(game.usedLetters ?? []), letter])),
    writingStartedAt: now,
    writingEndsAt,
    wordsByPlayer,
    roundSummary: null,
  };
}

export function applyAddWordRushWord(
  room: RoomState,
  game: WordRushGameState,
  playerId: string,
  rawText: string,
  now = Date.now(),
): WordRushGameState {
  if (game.phase !== 'writing') return game;
  if (!room.players?.[playerId]) return game;

  const trimmed = rawText.trim().slice(0, 36);
  const existing = Array.isArray(game.wordsByPlayer?.[playerId])
    ? game.wordsByPlayer[playerId]
    : [];

  const check = validateWordRushSubmission(trimmed, game.currentLetter, existing);
  if (!check.ok || !check.normalized) return game;

  const autoFlagReason = detectWordAutoFlagReason(trimmed, game.currentLetter);
  const item: WordRushWordItem = {
    id: `w-${now}-${Math.random().toString(36).slice(2, 7)}`,
    text: trimmed,
    normalized: check.normalized,
    submittedAt: now,
    approved: autoFlagReason === null,
    autoFlagReason,
  };

  return {
    ...game,
    wordsByPlayer: {
      ...(game.wordsByPlayer ?? {}),
      [playerId]: [...existing, item],
    },
  };
}

export function applyRemoveWordRushWord(
  room: RoomState,
  game: WordRushGameState,
  playerId: string,
  wordId: string,
): WordRushGameState {
  if (game.phase !== 'writing') return game;
  if (!room.players?.[playerId]) return game;

  const existing = Array.isArray(game.wordsByPlayer?.[playerId])
    ? game.wordsByPlayer[playerId]
    : [];
  const filtered = existing.filter((w) => w.id !== wordId);
  if (filtered.length === existing.length) return game;

  return {
    ...game,
    wordsByPlayer: {
      ...(game.wordsByPlayer ?? {}),
      [playerId]: filtered,
    },
  };
}

export function applyEndWordRushWriting(
  room: RoomState,
  game: WordRushGameState,
): WordRushGameState {
  if (game.phase !== 'writing') return game;

  // Run fresh pre-check pass and ensure every active player has an array entry
  const nextWordsByPlayer: Record<string, WordRushWordItem[]> = {};
  for (const pid of Object.keys(room.players ?? {})) {
    const rawList = Array.isArray(game.wordsByPlayer?.[pid])
      ? game.wordsByPlayer[pid]
      : [];
    const seen = new Set<string>();
    const checked: WordRushWordItem[] = [];
    for (const item of rawList) {
      let flag = detectWordAutoFlagReason(item.text, game.currentLetter);
      if (!flag && seen.has(item.normalized)) {
        flag = 'كلمة مكررة';
      }
      seen.add(item.normalized);
      checked.push({
        ...item,
        autoFlagReason: flag,
        approved: flag === null,
      });
    }
    nextWordsByPlayer[pid] = checked;
  }

  return {
    ...game,
    phase: 'review',
    writingEndsAt: null,
    wordsByPlayer: nextWordsByPlayer,
  };
}

export function applyToggleWordRushWordApproval(
  game: WordRushGameState,
  targetPlayerId: string,
  wordId: string,
  explicitApproved?: boolean,
): WordRushGameState {
  if (game.phase !== 'review') return game;
  const list = Array.isArray(game.wordsByPlayer?.[targetPlayerId])
    ? game.wordsByPlayer[targetPlayerId]
    : [];
  let changed = false;
  const nextList = list.map((item) => {
    if (item.id !== wordId) return item;
    const nextApproved =
      typeof explicitApproved === 'boolean' ? explicitApproved : !item.approved;
    if (nextApproved === item.approved) return item;
    changed = true;
    return {
      ...item,
      approved: nextApproved,
    };
  });

  if (!changed) return game;
  return {
    ...game,
    wordsByPlayer: {
      ...(game.wordsByPlayer ?? {}),
      [targetPlayerId]: nextList,
    },
  };
}

export function applyBulkWordRushPlayerWords(
  game: WordRushGameState,
  targetPlayerId: string,
  mode: 'approve-all' | 'reject-flagged',
): WordRushGameState {
  if (game.phase !== 'review') return game;
  const list = Array.isArray(game.wordsByPlayer?.[targetPlayerId])
    ? game.wordsByPlayer[targetPlayerId]
    : [];
  if (list.length === 0) return game;

  const nextList = list.map((item) => {
    if (mode === 'approve-all') {
      return { ...item, approved: true };
    }
    return { ...item, approved: !item.autoFlagReason };
  });

  return {
    ...game,
    wordsByPlayer: {
      ...(game.wordsByPlayer ?? {}),
      [targetPlayerId]: nextList,
    },
  };
}

export function applyFinalizeWordRushRound(
  room: RoomState,
  game: WordRushGameState,
): {
  wordRushGame: WordRushGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'review') {
    return { wordRushGame: game, scores: room.scores ?? {} };
  }

  const players = Object.values(room.players ?? {});
  const counts = players.map((p) => {
    const list = Array.isArray(game.wordsByPlayer?.[p.id])
      ? game.wordsByPlayer[p.id]
      : [];
    const acceptedCount = list.filter((w) => w.approved).length;
    return {
      playerId: p.id,
      acceptedCount,
      totalSubmitted: list.length,
    };
  });

  const topAcceptedCount = counts.reduce(
    (max, item) => Math.max(max, item.acceptedCount),
    0,
  );
  const topCandidates =
    topAcceptedCount > 0
      ? counts
          .filter((item) => item.acceptedCount === topAcceptedCount)
          .map((item) => item.playerId)
      : [];

  const isTie = topCandidates.length > 1;
  const tieNoPoints = isTie && game.tieRule === 'none';
  const winnerIds = tieNoPoints ? [] : topCandidates;
  const winnerSet = new Set(winnerIds);

  const nextMatchScores = { ...(game.matchScores ?? {}) };
  const nextTotalAccepted = { ...(game.totalAcceptedWords ?? {}) };
  const nextRoomScores = { ...(room.scores ?? {}) };

  const entries: WordRushRoundResultEntry[] = counts
    .map((item) => {
      const isRoundWinner = winnerSet.has(item.playerId);
      const pointsEarned = isRoundWinner ? 1 : 0;
      nextMatchScores[item.playerId] =
        (nextMatchScores[item.playerId] ?? 0) + pointsEarned;
      nextRoomScores[item.playerId] =
        (nextRoomScores[item.playerId] ?? 0) + pointsEarned;
      nextTotalAccepted[item.playerId] =
        (nextTotalAccepted[item.playerId] ?? 0) + item.acceptedCount;
      return {
        playerId: item.playerId,
        acceptedCount: item.acceptedCount,
        totalSubmitted: item.totalSubmitted,
        pointsEarned,
        isRoundWinner,
      };
    })
    .sort((a, b) => {
      if (b.acceptedCount !== a.acceptedCount) {
        return b.acceptedCount - a.acceptedCount;
      }
      return b.totalSubmitted - a.totalSubmitted;
    });

  const roundSummary: WordRushRoundSummary = {
    roundNumber: game.roundNumber,
    letter: game.currentLetter,
    winnerIds,
    topAcceptedCount,
    isTie,
    tieNoPoints,
    entries,
  };

  return {
    wordRushGame: {
      ...game,
      phase: 'round-results',
      roundSummary,
      matchScores: nextMatchScores,
      totalAcceptedWords: nextTotalAccepted,
    },
    scores: nextRoomScores,
  };
}

export function applyNextWordRushRound(
  room: RoomState,
  game: WordRushGameState,
  options?: { nextDurationSec?: number; nextLetter?: string },
  now = Date.now(),
): WordRushGameState {
  if (game.phase !== 'round-results') return game;

  const nextRoundNumber = game.roundNumber + 1;
  if (nextRoundNumber > game.totalRounds) {
    return {
      ...game,
      phase: 'finished',
      writingEndsAt: null,
    };
  }

  const nextDurationSec =
    typeof options?.nextDurationSec === 'number' &&
    Number.isFinite(options.nextDurationSec)
      ? Math.min(120, Math.max(15, Math.round(options.nextDurationSec)))
      : game.roundDurationSec;

  const wordsByPlayer: Record<string, WordRushWordItem[]> = {};
  for (const pid of Object.keys(room.players ?? {})) {
    wordsByPlayer[pid] = [];
  }

  // If host-pick mode and no explicit nextLetter passed, go to letter-setup screen
  const explicitLetter = options?.nextLetter
    ? normalizeArabicChar(options.nextLetter.trim()).slice(0, 1)
    : '';

  if (game.letterMode === 'host-pick' && !ARABIC_LETTERS_ALL.includes(explicitLetter)) {
    return {
      ...game,
      phase: 'letter-setup',
      roundNumber: nextRoundNumber,
      roundDurationSec: nextDurationSec,
      currentLetter: '',
      writingStartedAt: null,
      writingEndsAt: null,
      wordsByPlayer,
      roundSummary: null,
      aiReview: null,
    };
  }

  const nextLetter = ARABIC_LETTERS_ALL.includes(explicitLetter)
    ? explicitLetter
    : pickNextWordRushLetter(game.letterMode, game.usedLetters ?? []);
  const writingEndsAt =
    room.timerEnabled === false ? null : now + nextDurationSec * 1000;

  return {
    ...game,
    phase: 'writing',
    roundNumber: nextRoundNumber,
    roundDurationSec: nextDurationSec,
    currentLetter: nextLetter,
    usedLetters: Array.from(new Set([...(game.usedLetters ?? []), nextLetter])),
    writingStartedAt: now,
    writingEndsAt,
    wordsByPlayer,
    roundSummary: null,
    aiReview: null,
  };
}

export function pickBotWordRushWord(
  letter: string,
  difficulty: BotDifficulty,
  existingWords: WordRushWordItem[],
): string | null {
  const maxTarget =
    difficulty === 'hard' ? 11 : difficulty === 'medium' ? 7 : 4;
  if (existingWords.length >= maxTarget) return null;

  const normLetter = normalizeArabicChar(letter);
  const bank = WORD_RUSH_BOT_DICTIONARY[normLetter] ?? [];
  const used = new Set(existingWords.map((w) => w.normalized));
  const available = bank.filter(
    (word) => !used.has(normalizeWordRushWord(word)),
  );
  if (available.length === 0) return null;
  return available[Math.floor(Math.random() * available.length)];
}

export function normalizeWordRushGame(raw: unknown): WordRushGameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Partial<WordRushGameState>;
  if (!g.phase) return null;

  const rawWordsByPlayer =
    g.wordsByPlayer && typeof g.wordsByPlayer === 'object'
      ? g.wordsByPlayer
      : {};
  const wordsByPlayer: Record<string, WordRushWordItem[]> = {};
  for (const [pid, list] of Object.entries(rawWordsByPlayer)) {
    wordsByPlayer[pid] = Array.isArray(list)
      ? list.filter(Boolean)
      : list && typeof list === 'object'
        ? (Object.values(list) as WordRushWordItem[]).filter(Boolean)
        : [];
  }

  const roundSummary = g.roundSummary
    ? {
        ...g.roundSummary,
        winnerIds: Array.isArray(g.roundSummary.winnerIds)
          ? g.roundSummary.winnerIds
          : [],
        entries: Array.isArray(g.roundSummary.entries)
          ? g.roundSummary.entries
          : [],
      }
    : null;

  return {
    phase:
      g.phase === 'letter-setup' ||
      g.phase === 'writing' ||
      g.phase === 'review' ||
      g.phase === 'round-results' ||
      g.phase === 'finished'
        ? g.phase
        : 'writing',
    roundNumber: Math.max(1, Number(g.roundNumber) || 1),
    totalRounds: Math.max(1, Number(g.totalRounds) || DEFAULT_WORD_RUSH_SETTINGS.totalRounds),
    roundDurationSec: Math.min(
      120,
      Math.max(15, Number(g.roundDurationSec) || DEFAULT_WORD_RUSH_SETTINGS.roundDurationSec),
    ),
    letterMode: normalizeWordRushLetterMode(g.letterMode),
    tieRule: normalizeWordRushTieRule(g.tieRule),
    currentLetter: typeof g.currentLetter === 'string' ? g.currentLetter : '',
    usedLetters: Array.isArray(g.usedLetters) ? g.usedLetters : [],
    writingStartedAt:
      typeof g.writingStartedAt === 'number' && Number.isFinite(g.writingStartedAt)
        ? g.writingStartedAt
        : null,
    writingEndsAt:
      typeof g.writingEndsAt === 'number' && Number.isFinite(g.writingEndsAt)
        ? g.writingEndsAt
        : null,
    wordsByPlayer,
    roundSummary,
    matchScores:
      g.matchScores && typeof g.matchScores === 'object' ? g.matchScores : {},
    totalAcceptedWords:
      g.totalAcceptedWords && typeof g.totalAcceptedWords === 'object'
        ? g.totalAcceptedWords
        : {},
    aiReview: g.aiReview && typeof g.aiReview === 'object' ? g.aiReview : null,
    startedAt: Number(g.startedAt) || Date.now(),
  };
}
