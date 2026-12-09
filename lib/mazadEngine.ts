import {
  DEFAULT_MAZAD_SETTINGS,
  MAZAD_PROMPTS,
  pickMazadPromptDeck,
} from '../data/mazadPrompts';
import { normalizeSharedQuizCategoryId } from '../data/quizCategories';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { filterFreshQuizItems, mergeUsedQuizPromptsMap } from './quizDedupe';
import type {
  BotDifficulty,
  MazadBidEntry,
  MazadGameState,
  MazadPrompt,
  MazadRoundSummary,
  MazadSettings,
  MazadSubmittedAnswer,
  Player,
  RoomState,
} from '../types/game';

export const MAZAD_MIN_PLAYERS = 2;
export const MAZAD_MAX_PLAYERS = 16;
export const MAZAD_PROOF_DURATION_SEC = 30;
export const MAZAD_BID_INACTIVITY_SEC = 12;
export const MAZAD_REVIEW_DURATION_SEC = 20;

export const MAZAD_WIN_BASE_POINTS = 60;
export const MAZAD_WIN_PER_ANSWER_POINTS = 15;
export const MAZAD_MAX_SPEED_BONUS = 30;
export const MAZAD_FAIL_BIDDER_PENALTY = 25;
export const MAZAD_FAIL_OTHERS_BONUS = 30;

export function normalizeMazadText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip Arabic diacritics & tatweel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripLeadingAl(word: string): string {
  return word.startsWith('ال') && word.length > 3 ? word.slice(2) : word;
}

export function canonicalizeMazadAnswer(raw: string): string {
  const norm = normalizeMazadText(raw);
  if (!norm) return '';
  return norm
    .split(' ')
    .map(stripLeadingAl)
    .join(' ')
    .trim();
}

/**
 * Filters out empty entries, 1-char noise, repeated single-character spam (e.g. "ههههه"),
 * or pure symbol strings so basic gibberish is blocked immediately.
 */
export function isPlausibleMazadAnswerText(raw: string): boolean {
  const norm = normalizeMazadText(raw);
  if (norm.length < 2 || norm.length > 48) return false;
  // Require at least 2 letters (Arabic or Latin)
  const letters = norm.match(/\p{L}/gu) ?? [];
  if (letters.length < 2) return false;
  // Reject repeated identical character spam like "اااا" or "hhhh"
  const uniqueLetters = new Set(letters);
  if (uniqueLetters.size < 2) return false;
  return true;
}

/**
 * Checks whether a submitted answer matches the prompt's canonical sample dictionary.
 * Matching answers are auto-verified; non-matching plausible answers are still accepted
 * and can optionally be reviewed quickly if needed.
 */
export function isMazadAutoVerified(
  rawText: string,
  prompt: MazadPrompt,
): boolean {
  const canon = canonicalizeMazadAnswer(rawText);
  if (!canon) return false;

  for (const sample of prompt.validSamples ?? []) {
    const sampleCanon = canonicalizeMazadAnswer(sample);
    if (!sampleCanon) continue;
    if (canon === sampleCanon) return true;
    // Allow close partial match for multi-word names (e.g. "رونالدو" matching "كريستيانو رونالدو")
    if (
      canon.length >= 4 &&
      sampleCanon.length >= 4 &&
      (sampleCanon.split(' ').includes(canon) ||
        canon.split(' ').includes(sampleCanon))
    ) {
      return true;
    }
  }
  return false;
}

export function getActiveMazadPlayerIds(players: Record<string, Player>): string[] {
  return Object.values(players)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => p.id);
}

export function getNonPassedActivePlayerIds(
  players: Record<string, Player>,
  passedPlayerIds: Record<string, boolean>,
): string[] {
  return getActiveMazadPlayerIds(players).filter((id) => !passedPlayerIds[id]);
}

export function createMazadGamePatch(
  room: RoomState,
  aiDeckOverride?: MazadPrompt[],
): {
  mazadSettings: MazadSettings;
  mazadGame: MazadGameState;
  usedMazadPromptIds: string[];
  usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>>;
  scores: Record<string, number>;
} {
  const players = room.players ?? {};
  const playerIds = getActiveMazadPlayerIds(players);
  if (playerIds.length < MAZAD_MIN_PLAYERS) {
    throw new Error(`تحتاج لعبة مزاد إلى ${MAZAD_MIN_PLAYERS} لاعبين على الأقل.`);
  }

  const rawSettings = room.mazadSettings ?? DEFAULT_MAZAD_SETTINGS;
  const totalRounds =
    typeof rawSettings.totalRounds === 'number' && Number.isFinite(rawSettings.totalRounds)
      ? Math.max(3, Math.min(30, Math.round(rawSettings.totalRounds)))
      : DEFAULT_MAZAD_SETTINGS.totalRounds;
  const proofDurationSec =
    typeof rawSettings.proofDurationSec === 'number' &&
    Number.isFinite(rawSettings.proofDurationSec)
      ? Math.max(10, Math.min(60, Math.round(rawSettings.proofDurationSec)))
      : (DEFAULT_MAZAD_SETTINGS.proofDurationSec ?? MAZAD_PROOF_DURATION_SEC);
  const speedBonus =
    typeof rawSettings.speedBonus === 'boolean'
      ? rawSettings.speedBonus
      : (DEFAULT_MAZAD_SETTINGS.speedBonus ?? true);
  const category = normalizeSharedQuizCategoryId(rawSettings.category);
  const autoAdvanceSec = normalizeAutoAdvanceSec(rawSettings.autoAdvanceSec);
  const settings: MazadSettings = {
    totalRounds,
    proofDurationSec,
    speedBonus,
    category,
    autoAdvanceSec,
  };

  const priorPrompts = room.usedQuizPrompts?.mazad ?? [];
  const freshAi = Array.isArray(aiDeckOverride)
    ? filterFreshQuizItems(aiDeckOverride, priorPrompts, (p) => p.title)
    : [];

  let deck: MazadPrompt[];
  let nextUsedIds: string[];
  if (freshAi.length >= totalRounds) {
    deck = freshAi.slice(0, totalRounds);
    nextUsedIds = room.usedMazadPromptIds ?? [];
  } else if (freshAi.length > 0) {
    const picked = pickMazadPromptDeck(
      category,
      totalRounds - freshAi.length,
      room.usedMazadPromptIds ?? [],
      [...priorPrompts, ...freshAi.map((p) => p.title)],
    );
    deck = [...freshAi, ...picked.deck].slice(0, totalRounds);
    nextUsedIds = picked.nextUsedIds;
  } else {
    const picked = pickMazadPromptDeck(
      category,
      totalRounds,
      room.usedMazadPromptIds ?? [],
      priorPrompts,
    );
    deck = picked.deck;
    nextUsedIds = picked.nextUsedIds;
  }

  const safeDeck = deck.length > 0 ? deck : [MAZAD_PROMPTS[0]];
  const firstPrompt = safeDeck[0];

  const now = Date.now();
  const matchScores: Record<string, number> = {};
  const successfulBidsByPlayer: Record<string, number> = {};
  const wonAuctionsByPlayer: Record<string, number> = {};
  const scores: Record<string, number> = { ...(room.scores ?? {}) };

  for (const id of playerIds) {
    matchScores[id] = 0;
    successfulBidsByPlayer[id] = 0;
    wonAuctionsByPlayer[id] = 0;
    if (typeof scores[id] !== 'number') scores[id] = 0;
  }

  const timerEnabled = room.timerEnabled !== false;

  return {
    mazadSettings: settings,
    mazadGame: {
      roundNumber: 1,
      totalRounds: safeDeck.length,
      proofDurationSec,
      timerEnabled,
      speedBonus,
      autoAdvanceSec,
      category,
      phase: 'bidding',
      promptDeck: safeDeck,
      currentPrompt: firstPrompt,
      highestBid: 0,
      highestBidderId: null,
      passedPlayerIds: {},
      bidHistory: [],
      biddingEndsAt: timerEnabled ? now + MAZAD_BID_INACTIVITY_SEC * 1000 : null,
      proofStartedAt: null,
      proofEndsAt: null,
      reviewEndsAt: null,
      answers: [],
      roundSummary: null,
      matchScores,
      successfulBidsByPlayer,
      wonAuctionsByPlayer,
      startedAt: now,
    },
    usedMazadPromptIds: nextUsedIds,
    usedQuizPrompts: mergeUsedQuizPromptsMap(
      room.usedQuizPrompts,
      'mazad',
      safeDeck.map((p) => p.title),
    ),
    scores,
  };
}

export function transitionMazadToProving(
  room: RoomState,
  game: MazadGameState,
  forcedBidderId?: string,
): MazadGameState {
  if (game.phase !== 'bidding') return game;
  const players = room.players ?? {};
  const activeIds = getActiveMazadPlayerIds(players);
  if (activeIds.length === 0) return game;

  let winnerId =
    forcedBidderId && players[forcedBidderId]
      ? forcedBidderId
      : game.highestBidderId && players[game.highestBidderId]
        ? game.highestBidderId
        : null;

  let targetBid = game.highestBid;

  if (!winnerId || targetBid < game.currentPrompt.minBid) {
    // Fallback if nobody bid before timer expired: assign rotating active player at minBid
    const remaining = getNonPassedActivePlayerIds(players, game.passedPlayerIds);
    const pool = remaining.length > 0 ? remaining : activeIds;
    winnerId = pool[(game.roundNumber - 1) % pool.length];
    targetBid = game.currentPrompt.minBid;
  }

  const now = Date.now();
  const proofDurationSec = Math.max(
    10,
    Math.min(60, Math.round(game.proofDurationSec ?? MAZAD_PROOF_DURATION_SEC)),
  );
  const nextWonAuctions = { ...(game.wonAuctionsByPlayer ?? {}) };
  nextWonAuctions[winnerId] = (nextWonAuctions[winnerId] ?? 0) + 1;

  return {
    ...game,
    phase: 'proving',
    highestBidderId: winnerId,
    highestBid: targetBid,
    biddingEndsAt: null,
    proofStartedAt: now,
    proofEndsAt: game.timerEnabled !== false ? now + proofDurationSec * 1000 : null,
    reviewEndsAt: null,
    answers: [],
    wonAuctionsByPlayer: nextWonAuctions,
  };
}

export function applyMazadBid(
  room: RoomState,
  game: MazadGameState,
  actorId: string,
  amount: number,
): MazadGameState {
  if (game.phase !== 'bidding') return game;
  const players = room.players ?? {};
  if (!players[actorId]) return game;
  if (game.passedPlayerIds[actorId]) return game;

  const minAllowed = Math.max(game.currentPrompt.minBid, game.highestBid + 1);
  const maxAllowed = game.currentPrompt.maxBid;
  const cleanAmount = Math.floor(amount);

  if (!Number.isFinite(cleanAmount) || cleanAmount < minAllowed || cleanAmount > maxAllowed) {
    return game;
  }

  // Prevent outbidding yourself
  if (game.highestBidderId === actorId) {
    return game;
  }

  const now = Date.now();
  const entry: MazadBidEntry = {
    id: `bid-${now}-${Math.random().toString(36).slice(2, 6)}`,
    playerId: actorId,
    amount: cleanAmount,
    createdAt: now,
  };

  const nextGame: MazadGameState = {
    ...game,
    highestBid: cleanAmount,
    highestBidderId: actorId,
    bidHistory: [...(game.bidHistory ?? []), entry].slice(-30),
    biddingEndsAt: game.timerEnabled !== false ? now + MAZAD_BID_INACTIVITY_SEC * 1000 : null,
  };

  // Auto-lock if bid hit maxBid or everyone else has already passed
  const nonPassedOthers = getNonPassedActivePlayerIds(
    players,
    nextGame.passedPlayerIds,
  ).filter((id) => id !== actorId);

  if (cleanAmount >= maxAllowed || nonPassedOthers.length === 0) {
    return transitionMazadToProving(room, nextGame, actorId);
  }

  return nextGame;
}

export function applyMazadPass(
  room: RoomState,
  game: MazadGameState,
  actorId: string,
): MazadGameState {
  if (game.phase !== 'bidding') return game;
  const players = room.players ?? {};
  if (!players[actorId]) return game;
  if (game.passedPlayerIds[actorId]) return game;
  // Current highest bidder cannot pass on their own winning bid
  if (game.highestBidderId === actorId) return game;

  const nextPassed = {
    ...(game.passedPlayerIds ?? {}),
    [actorId]: true,
  };

  const nextGame: MazadGameState = {
    ...game,
    passedPlayerIds: nextPassed,
  };

  const remaining = getNonPassedActivePlayerIds(players, nextPassed);

  // If highest bidder exists and all other active players passed -> lock auction immediately
  if (
    nextGame.highestBidderId &&
    players[nextGame.highestBidderId] &&
    remaining.filter((id) => id !== nextGame.highestBidderId).length === 0
  ) {
    return transitionMazadToProving(room, nextGame, nextGame.highestBidderId);
  }

  // If nobody has bid yet and only 1 active player remains -> that last player wins at minBid
  if (!nextGame.highestBidderId && remaining.length <= 1) {
    const winner = remaining[0] ?? getActiveMazadPlayerIds(players)[0];
    return transitionMazadToProving(room, nextGame, winner);
  }

  return nextGame;
}

export function resolveMazadRound(
  room: RoomState,
  game: MazadGameState,
  reason: 'completed' | 'timeout' | 'reviewed' | 'left',
): {
  mazadGame: MazadGameState;
  scores: Record<string, number>;
} {
  const players = room.players ?? {};
  const activeIds = getActiveMazadPlayerIds(players);
  const bidderId = game.highestBidderId ?? activeIds[0] ?? '';
  const targetBid = Math.max(game.currentPrompt.minBid, game.highestBid);

  const answers = game.answers ?? [];
  const acceptedCount = answers.filter((a) => !a.rejected).length;
  const rejectedCount = answers.filter((a) => a.rejected).length;
  const succeeded = reason !== 'left' && acceptedCount >= targetBid;

  const pointsDelta: Record<string, number> = {};
  const nextMatchScores: Record<string, number> = { ...(game.matchScores ?? {}) };
  const nextRoomScores: Record<string, number> = { ...(room.scores ?? {}) };
  const nextSuccessful = { ...(game.successfulBidsByPlayer ?? {}) };

  const trackedIds = Array.from(
    new Set([...activeIds, ...Object.keys(nextMatchScores), bidderId].filter(Boolean)),
  );

  if (succeeded) {
    let speedBonusPoints = 0;
    if (game.speedBonus !== false && typeof game.proofStartedAt === 'number') {
      const acceptedAnswers = answers.filter((a) => !a.rejected);
      const lastSubmittedAt =
        acceptedAnswers.length > 0
          ? Math.max(...acceptedAnswers.map((a) => a.submittedAt))
          : Date.now();
      const durationMs = Math.max(
        1000,
        (game.proofDurationSec ?? MAZAD_PROOF_DURATION_SEC) * 1000,
      );
      const elapsedMs = Math.max(0, lastSubmittedAt - game.proofStartedAt);
      const ratio = Math.max(0, Math.min(1, 1 - elapsedMs / durationMs));
      speedBonusPoints = Math.round(ratio * MAZAD_MAX_SPEED_BONUS);
    }
    const reward =
      MAZAD_WIN_BASE_POINTS +
      targetBid * MAZAD_WIN_PER_ANSWER_POINTS +
      speedBonusPoints;
    for (const id of trackedIds) {
      if (id === bidderId) {
        pointsDelta[id] = reward;
        nextMatchScores[id] = (nextMatchScores[id] ?? 0) + reward;
        nextRoomScores[id] = (nextRoomScores[id] ?? 0) + reward;
        nextSuccessful[id] = (nextSuccessful[id] ?? 0) + 1;
      } else {
        pointsDelta[id] = 0;
      }
    }
  } else {
    for (const id of trackedIds) {
      if (id === bidderId) {
        const prevMatch = nextMatchScores[id] ?? 0;
        const actualDeduction = Math.min(prevMatch, MAZAD_FAIL_BIDDER_PENALTY);
        pointsDelta[id] = -MAZAD_FAIL_BIDDER_PENALTY;
        nextMatchScores[id] = Math.max(0, prevMatch - actualDeduction);
        nextRoomScores[id] = Math.max(
          0,
          (nextRoomScores[id] ?? 0) - Math.min(nextRoomScores[id] ?? 0, MAZAD_FAIL_BIDDER_PENALTY),
        );
      } else if (players[id]) {
        pointsDelta[id] = MAZAD_FAIL_OTHERS_BONUS;
        nextMatchScores[id] = (nextMatchScores[id] ?? 0) + MAZAD_FAIL_OTHERS_BONUS;
        nextRoomScores[id] = (nextRoomScores[id] ?? 0) + MAZAD_FAIL_OTHERS_BONUS;
      } else {
        pointsDelta[id] = 0;
      }
    }
  }

  const summary: MazadRoundSummary = {
    roundNumber: game.roundNumber,
    promptTitle: game.currentPrompt.title,
    promptCategory: game.currentPrompt.category,
    bidderId,
    targetBid,
    acceptedCount,
    rejectedCount,
    succeeded,
    reason,
    pointsDelta,
    answers,
  };

  return {
    mazadGame: {
      ...game,
      phase: 'round-results',
      biddingEndsAt: null,
      proofEndsAt: null,
      reviewEndsAt: null,
      roundSummary: summary,
      matchScores: nextMatchScores,
      successfulBidsByPlayer: nextSuccessful,
    },
    scores: nextRoomScores,
  };
}

export function transitionFromMazadProving(
  room: RoomState,
  game: MazadGameState,
  reason: 'completed' | 'timeout',
): {
  mazadGame: MazadGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'proving') {
    return { mazadGame: game, scores: room.scores ?? {} };
  }

  const answers = game.answers ?? [];
  const targetBid = Math.max(game.currentPrompt.minBid, game.highestBid);
  const nonRejected = answers.filter((a) => !a.rejected);
  const hasUnverified = nonRejected.some((a) => !a.autoVerified);

  const players = room.players ?? {};
  const bidder = game.highestBidderId ? players[game.highestBidderId] : undefined;
  const hasHumanReviewers = Object.values(players).some(
    (p) => !p.isBot && !p.isDemo && p.id !== game.highestBidderId,
  );

  // Enter quick fairness review ONLY if bidder reached target with at least 1 non-dictionary answer
  // and there is a human reviewer (or host) to inspect it.
  if (
    nonRejected.length >= targetBid &&
    hasUnverified &&
    !bidder?.isBot &&
    (hasHumanReviewers || Object.values(players).some((p) => !p.isBot && !p.isDemo))
  ) {
    return {
      mazadGame: {
        ...game,
        phase: 'review',
        proofEndsAt: null,
        reviewEndsAt: game.timerEnabled !== false ? Date.now() + MAZAD_REVIEW_DURATION_SEC * 1000 : null,
      },
      scores: room.scores ?? {},
    };
  }

  return resolveMazadRound(room, game, reason);
}

export function applyMazadAnswerSubmission(
  room: RoomState,
  game: MazadGameState,
  actorId: string,
  rawText: string,
): {
  outcome: 'accepted' | 'duplicate' | 'invalid' | 'ignored';
  mazadGame: MazadGameState;
  scores: Record<string, number>;
} {
  const baseScores = room.scores ?? {};
  if (game.phase !== 'proving' || game.highestBidderId !== actorId) {
    return { outcome: 'ignored', mazadGame: game, scores: baseScores };
  }

  const trimmed = rawText.trim();
  if (!isPlausibleMazadAnswerText(trimmed)) {
    return { outcome: 'invalid', mazadGame: game, scores: baseScores };
  }

  const normalized = canonicalizeMazadAnswer(trimmed);
  const existing = game.answers ?? [];
  if (existing.some((a) => a.normalized === normalized)) {
    return { outcome: 'duplicate', mazadGame: game, scores: baseScores };
  }

  const now = Date.now();
  const autoVerified = isMazadAutoVerified(trimmed, game.currentPrompt);
  const nextEntry: MazadSubmittedAnswer = {
    id: `ans-${now}-${Math.random().toString(36).slice(2, 6)}`,
    text: trimmed.slice(0, 48),
    normalized,
    autoVerified,
    rejected: false,
    submittedAt: now,
  };

  const nextAnswers = [...existing, nextEntry];
  const updatedGame: MazadGameState = {
    ...game,
    answers: nextAnswers,
  };

  const targetBid = Math.max(game.currentPrompt.minBid, game.highestBid);
  if (nextAnswers.length >= targetBid) {
    const transitioned = transitionFromMazadProving(room, updatedGame, 'completed');
    return {
      outcome: 'accepted',
      mazadGame: transitioned.mazadGame,
      scores: transitioned.scores,
    };
  }

  return {
    outcome: 'accepted',
    mazadGame: updatedGame,
    scores: baseScores,
  };
}

export function applyMazadToggleAnswerRejection(
  room: RoomState,
  game: MazadGameState,
  actorId: string,
  answerId: string,
): MazadGameState {
  if (game.phase !== 'review') return game;
  const players = room.players ?? {};
  if (!players[actorId]) return game;

  // Prefer non-bidder reviewers; allow host if host is the only human
  const hasOtherHuman = Object.values(players).some(
    (p) => !p.isBot && !p.isDemo && p.id !== game.highestBidderId,
  );
  if (actorId === game.highestBidderId && hasOtherHuman) {
    return game;
  }

  const nextAnswers = (game.answers ?? []).map((ans) =>
    ans.id === answerId ? { ...ans, rejected: !ans.rejected } : ans,
  );

  return {
    ...game,
    answers: nextAnswers,
  };
}

export function applyNextMazadRound(
  room: RoomState,
  game: MazadGameState,
): MazadGameState {
  if (game.phase !== 'round-results') return game;

  const nextRoundNumber = game.roundNumber + 1;
  if (nextRoundNumber > game.totalRounds) {
    return {
      ...game,
      phase: 'final-results',
      biddingEndsAt: null,
      proofEndsAt: null,
      reviewEndsAt: null,
    };
  }

  const nextPrompt =
    game.promptDeck[nextRoundNumber - 1] ??
    MAZAD_PROMPTS[(nextRoundNumber - 1) % MAZAD_PROMPTS.length];

  const now = Date.now();
  return {
    ...game,
    roundNumber: nextRoundNumber,
    phase: 'bidding',
    currentPrompt: nextPrompt,
    highestBid: 0,
    highestBidderId: null,
    passedPlayerIds: {},
    bidHistory: [],
    biddingEndsAt: game.timerEnabled !== false ? now + MAZAD_BID_INACTIVITY_SEC * 1000 : null,
    proofStartedAt: null,
    proofEndsAt: null,
    reviewEndsAt: null,
    answers: [],
    roundSummary: null,
  };
}

/**
 * Ensures Mazad never soft-locks if a player leaves or is kicked mid-auction, mid-proving, or mid-review.
 */
export function recoverMazadAfterPlayerRemoval(
  roomAfterRemoval: RoomState,
  game: MazadGameState,
  removedPlayerId: string,
): {
  mazadGame: MazadGameState;
  scores?: Record<string, number>;
} | null {
  const players = roomAfterRemoval.players ?? {};
  const activeIds = getActiveMazadPlayerIds(players);

  if (game.phase === 'final-results') return null;

  if (activeIds.length < 2) {
    return {
      mazadGame: {
        ...game,
        phase: 'final-results',
        biddingEndsAt: null,
        proofEndsAt: null,
        reviewEndsAt: null,
      },
    };
  }

  if (game.phase === 'bidding') {
    const nextPassed = {
      ...(game.passedPlayerIds ?? {}),
      [removedPlayerId]: true,
    };
    const remaining = getNonPassedActivePlayerIds(players, nextPassed);

    let nextHighestBidderId = game.highestBidderId;
    let nextHighestBid = game.highestBid;
    const nextHistory = (game.bidHistory ?? []).filter(
      (b) => b.playerId !== removedPlayerId && Boolean(players[b.playerId]),
    );

    if (game.highestBidderId === removedPlayerId) {
      const prevBid = nextHistory[nextHistory.length - 1];
      if (prevBid) {
        nextHighestBidderId = prevBid.playerId;
        nextHighestBid = prevBid.amount;
      } else {
        nextHighestBidderId = null;
        nextHighestBid = 0;
      }
    }

    const updated: MazadGameState = {
      ...game,
      passedPlayerIds: nextPassed,
      highestBidderId: nextHighestBidderId,
      highestBid: nextHighestBid,
      bidHistory: nextHistory,
      biddingEndsAt: game.timerEnabled !== false ? Date.now() + MAZAD_BID_INACTIVITY_SEC * 1000 : null,
    };

    if (
      updated.highestBidderId &&
      players[updated.highestBidderId] &&
      remaining.filter((id) => id !== updated.highestBidderId).length === 0
    ) {
      return {
        mazadGame: transitionMazadToProving(
          roomAfterRemoval,
          updated,
          updated.highestBidderId,
        ),
      };
    }

    if (!updated.highestBidderId && remaining.length <= 1) {
      return {
        mazadGame: transitionMazadToProving(
          roomAfterRemoval,
          updated,
          remaining[0] ?? activeIds[0],
        ),
      };
    }

    return { mazadGame: updated };
  }

  if (
    (game.phase === 'proving' || game.phase === 'review') &&
    game.highestBidderId === removedPlayerId
  ) {
    const resolved = resolveMazadRound(roomAfterRemoval, game, 'left');
    return {
      mazadGame: resolved.mazadGame,
      scores: resolved.scores,
    };
  }

  return null;
}

// ============================================================================
// Bot Decision Helpers for Mazad
// ============================================================================

function computeBotRoundSeed(botId: string, roundNumber: number, promptId: string): number {
  const key = `${botId}:${roundNumber}:${promptId}`;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) % 10007;
  }
  return hash;
}

export function chooseMazadBotBidDecision(
  game: MazadGameState,
  botId: string,
  difficulty: BotDifficulty,
): { action: 'bid'; amount: number } | { action: 'pass' } {
  const prompt = game.currentPrompt;
  const seed = computeBotRoundSeed(botId, game.roundNumber, prompt.id);

  const availableSamples = prompt.validSamples.length;
  const minBid = prompt.minBid;
  const maxBid = Math.min(prompt.maxBid, availableSamples);

  const ceilingOffset =
    difficulty === 'easy'
      ? 1 + (seed % 3) // +1..3 above minBid
      : difficulty === 'medium'
        ? 2 + (seed % 5) // +2..6 above minBid
        : 4 + (seed % 6); // +4..9 above minBid

  const personalCeiling = Math.min(maxBid, minBid + ceilingOffset);
  const nextMin = Math.max(minBid, game.highestBid + 1);

  if (nextMin > personalCeiling) {
    return { action: 'pass' };
  }

  // Occasional conservative fold near ceiling for easy/medium bots
  if (
    game.highestBid > 0 &&
    nextMin === personalCeiling &&
    difficulty !== 'hard' &&
    seed % 3 === 0
  ) {
    return { action: 'pass' };
  }

  // Occasionally jump +2 early when confident
  const jump =
    difficulty === 'hard' &&
    game.highestBid > 0 &&
    nextMin + 1 <= personalCeiling &&
    seed % 4 === 0
      ? 1
      : 0;

  return {
    action: 'bid',
    amount: Math.min(maxBid, nextMin + jump),
  };
}

export function chooseMazadBotNextAnswer(
  game: MazadGameState,
  difficulty: BotDifficulty,
): string | null {
  const existingNorm = new Set((game.answers ?? []).map((a) => a.normalized));
  const pool = (game.currentPrompt.validSamples ?? []).filter(
    (s) => !existingNorm.has(canonicalizeMazadAnswer(s)),
  );
  if (pool.length === 0) return null;

  // Calibrate chance a bot runs out of ideas on overly ambitious bids
  const answeredCount = (game.answers ?? []).length;
  const stallChance =
    difficulty === 'easy'
      ? answeredCount >= 4
        ? 0.25
        : 0.08
      : difficulty === 'medium'
        ? answeredCount >= 7
          ? 0.14
          : 0.03
        : 0.01;

  if (Math.random() < stallChance) {
    return null;
  }

  return pool[Math.floor(Math.random() * pool.length)];
}
