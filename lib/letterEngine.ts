import {
  BOT_LETTER_ANSWERS,
  DEFAULT_LETTER_SETTINGS,
  pickRandomPracticalLetter,
} from '../data/letterCategories';
import { getConnectedOrBotPlayerIds } from './playerPresence';
import type {
  BotDifficulty,
  LetterCategory,
  LetterGameState,
  LetterSettings,
  Player,
  RoomState,
} from '../types/game';

export const LETTER_MIN_PLAYERS = 2;
export const LETTER_UNIQUE_POINTS = 10;
export const LETTER_DUPLICATE_POINTS = 5;
export const LETTER_MAX_SPEED_BONUS = 20;

export function getEffectiveLetterSettings(room: RoomState): LetterSettings {
  const raw = room.letterSettings;
  const cats =
    raw?.categories && raw.categories.length > 0
      ? raw.categories
      : DEFAULT_LETTER_SETTINGS.categories;
  const totalRounds =
    typeof raw?.totalRounds === 'number' && Number.isFinite(raw.totalRounds)
      ? Math.max(3, Math.min(25, Math.round(raw.totalRounds)))
      : DEFAULT_LETTER_SETTINGS.totalRounds;
  const durationSec =
    typeof raw?.durationSec === 'number' && Number.isFinite(raw.durationSec)
      ? Math.max(15, Math.min(120, Math.round(raw.durationSec)))
      : DEFAULT_LETTER_SETTINGS.durationSec;
  const speedBonus =
    typeof raw?.speedBonus === 'boolean'
      ? raw.speedBonus
      : (DEFAULT_LETTER_SETTINGS.speedBonus ?? true);
  return {
    totalRounds,
    durationSec,
    speedBonus,
    categories: cats,
  };
}

/**
 * Strips Arabic diacritics, normalizes hamza/alef/taa-marbuta/yaa for fair matching.
 */
function stripArabicDiacritics(raw: string): string {
  return raw
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/\s+/g, ' ');
}

export function normalizeArabicLetterChar(ch: string): string {
  const cleaned = stripArabicDiacritics(ch);
  if (!cleaned) return '';
  const c = cleaned[0];
  if (c === 'أ' || c === 'إ' || c === 'آ' || c === 'ا') return 'ا';
  if (c === 'ة' || c === 'ه') return 'ه';
  if (c === 'ى' || c === 'ي') return 'ي';
  return c;
}

/**
 * Checks whether an Arabic answer starts with the round's letter.
 * Accepts optional definite article "ال" (e.g. "الأردن" for أ, "البحرين" for ب).
 */
export function doesAnswerMatchLetter(rawAnswer: string, targetLetter: string): boolean {
  const cleaned = stripArabicDiacritics(rawAnswer);
  if (cleaned.length < 2) return false;

  const targetNorm = normalizeArabicLetterChar(targetLetter);
  const firstNorm = normalizeArabicLetterChar(cleaned[0]);
  if (firstNorm === targetNorm) return true;

  // Accept leading "ال" followed by target letter (e.g. "الجزائر" for ج, "السعودية" for س)
  if (cleaned.length >= 4 && cleaned.startsWith('ال')) {
    const afterAl = normalizeArabicLetterChar(cleaned[2]);
    if (afterAl === targetNorm) return true;
  }

  return false;
}

export function normalizeAnswerKeyForDuplicates(rawAnswer: string): string {
  let s = stripArabicDiacritics(rawAnswer)
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();

  if (s.length >= 4 && s.startsWith('ال')) {
    s = s.slice(2);
  }
  return s.trim();
}

export type LetterAnswerStatus =
  | 'unique'
  | 'duplicate'
  | 'empty'
  | 'wrong-letter'
  | 'rejected';

export interface EvaluatedLetterAnswer {
  playerId: string;
  answer: string;
  status: LetterAnswerStatus;
  points: number;
}

export function isLetterAnswerRejectedByPeers(
  playerIds: string[],
  targetPlayerId: string,
  categoryId: string,
  objections: Record<string, Record<string, boolean>> = {},
  players: Record<string, Player> = {},
): boolean {
  const key = `${categoryId}:${targetPlayerId}`;
  const objMap = objections[key] ?? {};
  const isTargetAutomated = Boolean(
    players[targetPlayerId]?.isBot || players[targetPlayerId]?.isDemo,
  );

  const validHumanObjectors = Object.keys(objMap).filter(
    (voterId) =>
      Boolean(objMap[voterId]) &&
      voterId !== targetPlayerId &&
      Boolean(players[voterId]) &&
      !players[voterId]?.isBot &&
      !players[voterId]?.isDemo,
  );

  if (isTargetAutomated) {
    return validHumanObjectors.length >= 1;
  }

  const otherHumanIds = playerIds.filter(
    (id) =>
      id !== targetPlayerId &&
      Boolean(players[id]) &&
      !players[id]?.isBot &&
      !players[id]?.isDemo,
  );

  // In 1v1 human matches, rely strictly on automatic letter matching so neither rival can unilaterally veto the other
  if (otherHumanIds.length < 2) {
    return false;
  }

  const majorityThreshold = Math.floor(otherHumanIds.length / 2) + 1;
  return validHumanObjectors.length >= majorityThreshold;
}

export function isLetterAnswerCurrentlyRejected(
  playerIds: string[],
  targetPlayerId: string,
  categoryId: string,
  rejectedAnswers: Record<string, boolean> = {},
  objections: Record<string, Record<string, boolean>> = {},
  players: Record<string, Player> = {},
): boolean {
  const key = `${categoryId}:${targetPlayerId}`;
  const hostDecision = rejectedAnswers[key];
  if (hostDecision === true) return true;
  if (hostDecision === false) return false;
  return isLetterAnswerRejectedByPeers(
    playerIds,
    targetPlayerId,
    categoryId,
    objections,
    players,
  );
}

export function computeNextRejectedAnswersForHostToggle(
  playerIds: string[],
  targetPlayerId: string,
  categoryId: string,
  rejectedAnswers: Record<string, boolean> = {},
  objections: Record<string, Record<string, boolean>> = {},
  players: Record<string, Player> = {},
): Record<string, boolean> {
  const key = `${categoryId}:${targetPlayerId}`;
  const nextRejected = { ...rejectedAnswers };
  const hostDecision = nextRejected[key];
  const peerRejected = isLetterAnswerRejectedByPeers(
    playerIds,
    targetPlayerId,
    categoryId,
    objections,
    players,
  );
  const currentlyRejected =
    hostDecision === true || (hostDecision !== false && peerRejected);

  if (currentlyRejected) {
    if (peerRejected) {
      nextRejected[key] = false;
    } else {
      delete nextRejected[key];
    }
  } else {
    nextRejected[key] = true;
  }

  return nextRejected;
}

export function computeNextDuplicateAnswersForHostToggle(
  playerIds: string[],
  targetPlayerId: string,
  categoryId: string,
  submissions: Record<string, Record<string, string>>,
  targetLetter: string,
  rejectedAnswers: Record<string, boolean> = {},
  objections: Record<string, Record<string, boolean>> = {},
  duplicateAnswers: Record<string, boolean> = {},
  players: Record<string, Player> = {},
): Record<string, boolean> {
  const autoEvals = evaluateCategoryAnswers(
    playerIds,
    targetLetter,
    categoryId,
    submissions,
    rejectedAnswers,
    objections,
    players,
    {},
  );
  const autoStatus = autoEvals[targetPlayerId]?.status;
  if (!autoStatus || (autoStatus !== 'unique' && autoStatus !== 'duplicate')) {
    return duplicateAnswers;
  }

  const key = `${categoryId}:${targetPlayerId}`;
  const nextDuplicates = { ...duplicateAnswers };
  const autoIsDuplicate = autoStatus === 'duplicate';
  const hostDecision = nextDuplicates[key];
  const currentlyDuplicate =
    hostDecision === true || (hostDecision !== false && autoIsDuplicate);

  if (currentlyDuplicate) {
    if (autoIsDuplicate) {
      nextDuplicates[key] = false;
    } else {
      delete nextDuplicates[key];
    }
  } else {
    if (!autoIsDuplicate) {
      nextDuplicates[key] = true;
    } else {
      delete nextDuplicates[key];
    }
  }

  return nextDuplicates;
}

export function evaluateCategoryAnswers(
  playerIds: string[],
  targetLetter: string,
  categoryId: string,
  submissions: Record<string, Record<string, string>>,
  rejectedAnswers: Record<string, boolean> = {},
  objections: Record<string, Record<string, boolean>> = {},
  players: Record<string, Player> = {},
  duplicateAnswers: Record<string, boolean> = {},
): Record<string, EvaluatedLetterAnswer> {
  const prelim: Record<
    string,
    { answer: string; normKey: string | null; status?: LetterAnswerStatus }
  > = {};
  const keyCounts: Record<string, number> = {};

  for (const pid of playerIds) {
    const raw = (submissions[pid]?.[categoryId] ?? '').trim();
    if (!raw) {
      prelim[pid] = { answer: '', normKey: null, status: 'empty' };
      continue;
    }
    if (!doesAnswerMatchLetter(raw, targetLetter)) {
      prelim[pid] = { answer: raw, normKey: null, status: 'wrong-letter' };
      continue;
    }
    if (
      isLetterAnswerCurrentlyRejected(
        playerIds,
        pid,
        categoryId,
        rejectedAnswers,
        objections,
        players,
      )
    ) {
      prelim[pid] = { answer: raw, normKey: null, status: 'rejected' };
      continue;
    }
    const normKey = normalizeAnswerKeyForDuplicates(raw);
    prelim[pid] = { answer: raw, normKey };
    keyCounts[normKey] = (keyCounts[normKey] ?? 0) + 1;
  }

  const out: Record<string, EvaluatedLetterAnswer> = {};
  for (const pid of playerIds) {
    const item = prelim[pid];
    const key = `${categoryId}:${pid}`;
    const hostDuplicateDecision = duplicateAnswers[key];

    if (item.status) {
      out[pid] = {
        playerId: pid,
        answer: item.answer,
        status: item.status,
        points: 0,
      };
    } else if (
      hostDuplicateDecision === true ||
      (hostDuplicateDecision !== false &&
        Boolean(item.normKey && (keyCounts[item.normKey] ?? 0) > 1))
    ) {
      out[pid] = {
        playerId: pid,
        answer: item.answer,
        status: 'duplicate',
        points: LETTER_DUPLICATE_POINTS,
      };
    } else {
      out[pid] = {
        playerId: pid,
        answer: item.answer,
        status: 'unique',
        points: LETTER_UNIQUE_POINTS,
      };
    }
  }

  return out;
}

export function computeAllRoundPoints(
  players: Record<string, Player>,
  game: LetterGameState,
): Record<string, number> {
  const playerIds = Object.keys(players);
  const totals: Record<string, number> = {};
  for (const pid of playerIds) {
    totals[pid] = 0;
  }

  for (const cat of game.categories) {
    const evals = evaluateCategoryAnswers(
      playerIds,
      game.currentLetter,
      cat.id,
      game.submissions,
      game.rejectedAnswers,
      game.objections ?? {},
      players,
      game.duplicateAnswers ?? {},
    );
    for (const pid of playerIds) {
      totals[pid] = (totals[pid] ?? 0) + (evals[pid]?.points ?? 0);
    }
  }

  if (game.speedBonus !== false && typeof game.writingStartedAt === 'number') {
    const durationMs = Math.max(1000, game.durationSec * 1000);
    for (const pid of playerIds) {
      const submittedTs = game.submittedAt?.[pid];
      if (totals[pid] > 0 && typeof submittedTs === 'number') {
        const elapsedMs = Math.max(0, submittedTs - game.writingStartedAt);
        const ratio = Math.max(0, Math.min(1, 1 - elapsedMs / durationMs));
        totals[pid] += Math.round(ratio * LETTER_MAX_SPEED_BONUS);
      }
    }
  }

  return totals;
}

export function haveAllActiveLetterPlayersSubmitted(
  players: Record<string, Player>,
  submittedPlayerIds: Record<string, boolean>,
): boolean {
  const ids = getConnectedOrBotPlayerIds(players);
  if (ids.length === 0) return false;
  return ids.every((id) => Boolean(submittedPlayerIds[id]));
}

export function createLetterGamePatch(
  room: RoomState,
  roundNumber = 1,
  prevMatchScores?: Record<string, number>,
  prevUsedLetters: string[] = [],
): {
  letterGame: LetterGameState;
  scores: Record<string, number>;
} {
  const players = Object.values(room.players || {});
  if (players.length < LETTER_MIN_PLAYERS) {
    throw new Error('تحتاج لعبة أتوبيس كومبليت إلى لاعبين على الأقل للبدء.');
  }

  const settings = getEffectiveLetterSettings(room);
  const nextLetter = pickRandomPracticalLetter(prevUsedLetters);

  const matchScores: Record<string, number> = { ...(prevMatchScores ?? {}) };
  const roomScores: Record<string, number> = { ...(room.scores ?? {}) };

  for (const p of players) {
    if (typeof matchScores[p.id] !== 'number') {
      matchScores[p.id] = 0;
    }
    if (typeof roomScores[p.id] !== 'number') {
      roomScores[p.id] = 0;
    }
  }

  const now = Date.now();
  const letterGame: LetterGameState = {
    roundNumber,
    totalRounds: settings.totalRounds,
    phase: 'writing',
    durationSec: settings.durationSec,
    speedBonus: settings.speedBonus !== false,
    categories: settings.categories,
    currentLetter: nextLetter,
    usedLetters: [...prevUsedLetters, nextLetter],
    writingStartedAt: now,
    timerEnabled: room.timerEnabled !== false,
    writingEndsAt:
      room.timerEnabled !== false ? now + settings.durationSec * 1000 : null,
    submissions: {},
    submittedPlayerIds: {},
    submittedAt: {},
    reviewCategoryIndex: 0,
    rejectedAnswers: {},
    duplicateAnswers: {},
    objections: {},
    busStoppedById: null,
    roundPoints: {},
    matchScores,
  };

  return { letterGame, scores: roomScores };
}

export function applyLetterSubmission(
  room: RoomState,
  game: LetterGameState,
  playerId: string,
  answers: Record<string, string>,
  lockFinal: boolean,
): LetterGameState {
  if (game.phase !== 'writing' || !room.players[playerId]) return game;

  const cleanedAnswers: Record<string, string> = {};
  for (const cat of game.categories) {
    cleanedAnswers[cat.id] = (answers[cat.id] ?? '').trim().slice(0, 42);
  }

  const nextSubmissions: Record<string, Record<string, string>> = {
    ...game.submissions,
    [playerId]: cleanedAnswers,
  };

  const nextSubmittedIds: Record<string, boolean> = lockFinal
    ? { ...game.submittedPlayerIds, [playerId]: true }
    : { ...game.submittedPlayerIds };

  const nextSubmittedAt: Record<string, number> = lockFinal
    ? {
        ...(game.submittedAt ?? {}),
        [playerId]: game.submittedAt?.[playerId] ?? Date.now(),
      }
    : { ...(game.submittedAt ?? {}) };

  const updated: LetterGameState = {
    ...game,
    submissions: nextSubmissions,
    submittedPlayerIds: nextSubmittedIds,
    submittedAt: nextSubmittedAt,
  };

  if (lockFinal && haveAllActiveLetterPlayersSubmitted(room.players, nextSubmittedIds)) {
    return finalizeLetterWritingPhase(updated);
  }

  return updated;
}

export function finalizeLetterWritingPhase(game: LetterGameState): LetterGameState {
  if (game.phase !== 'writing') return game;
  return {
    ...game,
    phase: 'review',
    writingEndsAt: null,
    reviewCategoryIndex: 0,
  };
}

export function stopLetterBusPhase(
  room: RoomState,
  game: LetterGameState,
  stopperPlayerId: string,
  answers?: Record<string, string>,
): LetterGameState {
  if (game.phase !== 'writing' || !room.players[stopperPlayerId]) return game;

  let nextSubmissions = game.submissions;
  if (answers && typeof answers === 'object') {
    const cleanedAnswers: Record<string, string> = {};
    for (const cat of game.categories) {
      cleanedAnswers[cat.id] = (answers[cat.id] ?? '').trim().slice(0, 42);
    }
    nextSubmissions = {
      ...game.submissions,
      [stopperPlayerId]: cleanedAnswers,
    };
  }

  return {
    ...game,
    submissions: nextSubmissions,
    submittedPlayerIds: {
      ...(game.submittedPlayerIds ?? {}),
      [stopperPlayerId]: true,
    },
    submittedAt: {
      ...(game.submittedAt ?? {}),
      [stopperPlayerId]: game.submittedAt?.[stopperPlayerId] ?? Date.now(),
    },
    busStoppedById: stopperPlayerId,
    phase: 'review',
    writingEndsAt: null,
    reviewCategoryIndex: 0,
  };
}

export function finalizeLetterReviewToResults(
  room: RoomState,
  game: LetterGameState,
): {
  letterGame: LetterGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'review') {
    return { letterGame: game, scores: room.scores ?? {} };
  }

  const roundPoints = computeAllRoundPoints(room.players, game);
  const nextMatchScores: Record<string, number> = { ...game.matchScores };
  const nextRoomScores: Record<string, number> = { ...(room.scores ?? {}) };

  for (const [pid, pts] of Object.entries(roundPoints)) {
    nextMatchScores[pid] = (nextMatchScores[pid] ?? 0) + pts;
    nextRoomScores[pid] = (nextRoomScores[pid] ?? 0) + pts;
  }

  return {
    letterGame: {
      ...game,
      phase: 'round-results',
      roundPoints,
      matchScores: nextMatchScores,
    },
    scores: nextRoomScores,
  };
}

export function advanceLetterToNextRound(
  room: RoomState,
  game: LetterGameState,
): {
  letterGame: LetterGameState;
  scores: Record<string, number>;
} {
  if (game.roundNumber >= game.totalRounds) {
    return {
      letterGame: {
        ...game,
        phase: 'final-results',
        writingEndsAt: null,
      },
      scores: room.scores ?? {},
    };
  }

  return createLetterGamePatch(
    room,
    game.roundNumber + 1,
    game.matchScores,
    game.usedLetters,
  );
}

/**
 * Generates authentic difficulty-scaled Arabic answers for a bot player.
 * - `easy`: leaves ~35% empty or makes occasional funny miss
 * - `medium`: fills ~80% accurately
 * - `hard`: fills ~95% accurately with rarer options
 */
export function buildBotLetterAnswers(
  letter: string,
  categories: LetterCategory[],
  difficulty: BotDifficulty,
): Record<string, string> {
  const dict = BOT_LETTER_ANSWERS[letter] ?? {};
  const answers: Record<string, string> = {};

  const fillChance = difficulty === 'hard' ? 0.96 : difficulty === 'medium' ? 0.8 : 0.6;
  const wrongChance = difficulty === 'easy' ? 0.14 : difficulty === 'medium' ? 0.05 : 0;

  for (const cat of categories) {
    if (Math.random() > fillChance) {
      answers[cat.id] = '';
      continue;
    }

    const candidates = dict[cat.id];
    if (candidates && candidates.length > 0) {
      if (Math.random() < wrongChance) {
        // Playful off-letter slip on easy difficulty
        answers[cat.id] = 'شاي بالنعناع';
      } else {
        // Hard bots prefer rarer later entries in the array to avoid duplicates!
        const idx =
          difficulty === 'hard' && candidates.length > 1
            ? Math.floor(Math.random() * candidates.length)
            : Math.floor(Math.random() * Math.min(2, candidates.length));
        answers[cat.id] = candidates[idx];
      }
    } else {
      // Custom category fallback: pick any real Arabic word starting with the letter
      const anyPool = Object.values(dict).flat();
      if (anyPool.length > 0 && Math.random() < 0.7) {
        answers[cat.id] = anyPool[Math.floor(Math.random() * anyPool.length)];
      } else {
        answers[cat.id] = '';
      }
    }
  }

  return answers;
}
