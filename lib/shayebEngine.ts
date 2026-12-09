import type {
  BotDifficulty,
  Player,
  RoomState,
  ShayebCard,
  ShayebGameState,
  ShayebRank,
  ShayebSuit,
} from '../types/game';

export const SHAYEB_MIN_PLAYERS = 2;
export const SHAYEB_MAX_PLAYERS = 12;

const SUITS: ShayebSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const NON_KING_RANKS: ShayebRank[] = [
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
];

const RANK_ORDER: Record<ShayebRank, number> = {
  A: 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
};

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function sortShayebHand(hand: ShayebCard[]): ShayebCard[] {
  return [...hand].sort((a, b) => {
    const rankDiff = RANK_ORDER[a.rank] - RANK_ORDER[b.rank];
    if (rankDiff !== 0) return rankDiff;
    return a.suit.localeCompare(b.suit);
  });
}

/**
 * Standard 52-card deck minus 3 Kings, keeping exactly ONE King ("الشايب") => 49 cards.
 */
export function createShuffledShayebDeck(): ShayebCard[] {
  const deck: ShayebCard[] = [];
  for (const rank of NON_KING_RANKS) {
    for (const suit of SUITS) {
      deck.push({
        id: `sh_${rank}_${suit}`,
        suit,
        rank,
      });
    }
  }
  // Keep King of Spades as the single unique "الشايب" card
  deck.push({
    id: 'sh_K_spades',
    suit: 'spades',
    rank: 'K',
    isShayeb: true,
  });
  return shuffleArray(deck);
}

/**
 * Strips all matching rank pairs from a hand, returning the remaining unpaired cards
 * in randomized order (so the Shayeb isn't always pinned to the last hidden slot!)
 * and all removed pairs (guaranteed never to pair the single Shayeb King).
 */
export function stripMatchingPairsFromHand(hand: ShayebCard[]): {
  remaining: ShayebCard[];
  removedPairs: [ShayebCard, ShayebCard][];
} {
  const byRank = new Map<ShayebRank, ShayebCard>();
  const remaining: ShayebCard[] = [];
  const removedPairs: [ShayebCard, ShayebCard][] = [];

  for (const card of hand) {
    if (card.isShayeb || card.rank === 'K') {
      remaining.push(card);
      continue;
    }
    const existing = byRank.get(card.rank);
    if (existing) {
      removedPairs.push([existing, card]);
      byRank.delete(card.rank);
    } else {
      byRank.set(card.rank, card);
    }
  }

  for (const unpaired of byRank.values()) {
    remaining.push(unpaired);
  }

  return {
    remaining: shuffleArray(remaining),
    removedPairs,
  };
}

/**
 * Finds all matching non-Shayeb pairs currently held in a player's hand.
 */
export function findShayebPairsInHand(
  hand: ShayebCard[],
): [ShayebCard, ShayebCard][] {
  const byRank = new Map<ShayebRank, ShayebCard>();
  const pairs: [ShayebCard, ShayebCard][] = [];

  for (const card of hand) {
    if (card.isShayeb || card.rank === 'K') continue;
    const existing = byRank.get(card.rank);
    if (existing) {
      pairs.push([existing, card]);
      byRank.delete(card.rank);
    } else {
      byRank.set(card.rank, card);
    }
  }

  return pairs;
}

/**
 * Returns players in turnOrder who still hold at least 1 card (and exist in room players when provided).
 */
export function getShayebActiveCardHolders(
  game: ShayebGameState,
  players?: Record<string, Player>,
): string[] {
  return game.turnOrder.filter(
    (id) => (game.hands[id]?.length ?? 0) > 0 && (!players || Boolean(players[id])),
  );
}

/**
 * Resolves the effective turn stage, preventing any deadlock if turnStage is
 * 'discard-pair' while the active player holds no matching pairs.
 */
export function getEffectiveShayebTurnStage(
  game: ShayebGameState,
  activeDrawerId: string | null,
): 'draw' | 'discard-pair' {
  if (!activeDrawerId || (game.turnStage ?? 'draw') !== 'discard-pair') {
    return 'draw';
  }
  const pairs = findShayebPairsInHand(game.hands[activeDrawerId] ?? []);
  return pairs.length > 0 ? 'discard-pair' : 'draw';
}

/**
 * Resolves the active drawer's ID (preferring present players with >= 1 card).
 */
export function getActiveShayebTurnPlayerId(
  players: Record<string, Player>,
  game: ShayebGameState,
): string | null {
  if (game.phase !== 'playing') return null;
  const activeHolders = getShayebActiveCardHolders(game, players);
  if (activeHolders.length <= 1) return null;

  if (activeHolders.includes(game.currentTurnId)) {
    return game.currentTurnId;
  }

  const startIdx = Math.max(0, game.turnOrder.indexOf(game.currentTurnId));
  for (let offset = 0; offset < game.turnOrder.length; offset++) {
    const pid = game.turnOrder[(startIdx + offset) % game.turnOrder.length];
    if (activeHolders.includes(pid)) {
      return pid;
    }
  }
  return activeHolders[0] ?? null;
}

/**
 * Finds the previous active player in the circle who still holds >= 1 card (the donor to draw from).
 */
export function getShayebDonorPlayerId(
  game: ShayebGameState,
  drawerId: string,
  players?: Record<string, Player>,
): string | null {
  const activeHolders = getShayebActiveCardHolders(game, players);
  if (activeHolders.length <= 1) return null;

  const drawerIdx = activeHolders.indexOf(drawerId);
  if (drawerIdx < 0) {
    return activeHolders[0] === drawerId ? activeHolders[1] ?? null : activeHolders[0];
  }
  const prevIdx = (drawerIdx - 1 + activeHolders.length) % activeHolders.length;
  const donorId = activeHolders[prevIdx];
  return donorId === drawerId ? null : donorId;
}

function findNextTurnId(
  players: Record<string, Player>,
  turnOrder: string[],
  hands: Record<string, ShayebCard[]>,
  fromPlayerId: string,
): string {
  const startIdx = Math.max(0, turnOrder.indexOf(fromPlayerId));
  for (let offset = 1; offset <= turnOrder.length; offset++) {
    const candidate = turnOrder[(startIdx + offset) % turnOrder.length];
    if ((hands[candidate]?.length ?? 0) > 0 && players[candidate]) {
      return candidate;
    }
  }
  const fallback = turnOrder.find((id) => (hands[id]?.length ?? 0) > 0);
  return fallback ?? fromPlayerId;
}

/**
 * Prioritizes the room host and connected human players before bots if a room
 * ever exceeds SHAYEB_MAX_PLAYERS, then shuffles the seating order.
 */
function selectSeatedShayebPlayers(room: RoomState): Player[] {
  const all = Object.values(room.players ?? {});
  const prioritized = [...all].sort((a, b) => {
    const aHost = a.id === room.hostId ? 0 : 1;
    const bHost = b.id === room.hostId ? 0 : 1;
    if (aHost !== bHost) return aHost - bHost;
    const aBot = a.isBot ? 1 : 0;
    const bBot = b.isBot ? 1 : 0;
    if (aBot !== bBot) return aBot - bBot;
    return a.joinedAt - b.joinedAt;
  });
  return shuffleArray(prioritized.slice(0, SHAYEB_MAX_PLAYERS));
}

export function createShayebGamePatch(room: RoomState): {
  shayebGame: ShayebGameState;
} {
  const activePlayers = selectSeatedShayebPlayers(room);
  const turnOrder = activePlayers.map((p) => p.id);

  let hands: Record<string, ShayebCard[]> = {};
  let discardedCount = 0;
  let lastDiscardedPair: [ShayebCard, ShayebCard] | null = null;
  let removedPairsPool: [ShayebCard, ShayebCard][] = [];

  // Retry shuffled deals until EVERY single player starts with >= 1 card after stripping initial pairs
  for (let attempt = 0; attempt < 40; attempt++) {
    const deck = createShuffledShayebDeck();
    const rawHands: Record<string, ShayebCard[]> = {};
    for (const pid of turnOrder) {
      rawHands[pid] = [];
    }
    deck.forEach((card, idx) => {
      const targetPid = turnOrder[idx % turnOrder.length];
      if (targetPid) {
        rawHands[targetPid].push(card);
      }
    });

    hands = {};
    discardedCount = 0;
    lastDiscardedPair = null;
    removedPairsPool = [];

    for (const pid of turnOrder) {
      const stripped = stripMatchingPairsFromHand(rawHands[pid]);
      hands[pid] = stripped.remaining;
      discardedCount += stripped.removedPairs.length * 2;
      if (stripped.removedPairs.length > 0) {
        removedPairsPool.push(...stripped.removedPairs);
        lastDiscardedPair =
          stripped.removedPairs[stripped.removedPairs.length - 1];
      }
    }

    const everyPlayerHasCards =
      turnOrder.length > 0 && turnOrder.every((id) => (hands[id]?.length ?? 0) >= 1);
    if (everyPlayerHasCards) {
      break;
    }
  }

  // Deterministic safety net: guarantee 100% that NO player starts with 0 cards
  const emptyPlayers = turnOrder.filter((id) => (hands[id]?.length ?? 0) === 0);
  if (emptyPlayers.length > 0 && turnOrder.length >= 2) {
    for (const emptyPid of emptyPlayers) {
      // Split one removed pair across this empty player and another player who doesn't hold that rank
      const pairIdx = removedPairsPool.findIndex(([c1]) =>
        turnOrder.some(
          (otherId) =>
            otherId !== emptyPid &&
            !(hands[otherId] ?? []).some((c) => c.rank === c1.rank),
        ),
      );
      if (pairIdx >= 0) {
        const [pair] = removedPairsPool.splice(pairIdx, 1);
        const partnerId = turnOrder.find(
          (otherId) =>
            otherId !== emptyPid &&
            !(hands[otherId] ?? []).some((c) => c.rank === pair[0].rank),
        );
        if (partnerId) {
          hands[emptyPid] = [pair[0]];
          hands[partnerId] = shuffleArray([...(hands[partnerId] ?? []), pair[1]]);
          discardedCount = Math.max(0, discardedCount - 2);
          continue;
        }
      }
      // Fallback: transfer 1 unpaired card from the largest hand
      const richest = [...turnOrder].sort(
        (a, b) => (hands[b]?.length ?? 0) - (hands[a]?.length ?? 0),
      )[0];
      if (richest && (hands[richest]?.length ?? 0) >= 2) {
        const moved = hands[richest].pop();
        if (moved) {
          hands[emptyPid] = [moved];
        }
      }
    }
    lastDiscardedPair =
      removedPairsPool.length > 0
        ? removedPairsPool[removedPairsPool.length - 1]
        : null;
  }

  const remainingHolders = turnOrder.filter((id) => (hands[id]?.length ?? 0) > 0);
  const isAlreadyFinished = remainingHolders.length <= 1;
  const loserId = isAlreadyFinished ? remainingHolders[0] ?? null : null;
  const currentTurnId = remainingHolders[0] ?? turnOrder[0] ?? '';

  return {
    shayebGame: {
      phase: isAlreadyFinished ? 'finished' : 'playing',
      turnOrder,
      currentTurnId,
      turnStage: 'draw',
      lastDrawnCardId: null,
      hands,
      discardedCount,
      lastDiscardedPair,
      winnersOrder: [],
      loserId,
      lastMove: null,
      turnCount: 0,
      startedAt: Date.now(),
    },
  };
}

export function applyShayebDraw(
  room: RoomState,
  game: ShayebGameState,
  actorId: string,
  cardIndex: number,
): {
  shayebGame: ShayebGameState;
  scores: Record<string, number>;
} {
  const baseScores = { ...(room.scores ?? {}) };
  if (game.phase !== 'playing') {
    return { shayebGame: game, scores: baseScores };
  }

  const players = room.players ?? {};
  const activeDrawerId = getActiveShayebTurnPlayerId(players, game);
  if (!activeDrawerId || activeDrawerId !== actorId) {
    return { shayebGame: game, scores: baseScores };
  }

  const effectiveStage = getEffectiveShayebTurnStage(game, activeDrawerId);
  if (effectiveStage !== 'draw') {
    return { shayebGame: game, scores: baseScores };
  }

  const donorId = getShayebDonorPlayerId(game, actorId, players);
  if (!donorId) {
    return { shayebGame: game, scores: baseScores };
  }

  const donorHand = [...(game.hands[donorId] ?? [])];
  if (donorHand.length === 0) {
    return { shayebGame: game, scores: baseScores };
  }

  const safeIdx = Math.max(0, Math.min(donorHand.length - 1, Math.floor(cardIndex)));
  const [drawnCard] = donorHand.splice(safeIdx, 1);
  if (!drawnCard) {
    return { shayebGame: game, scores: baseScores };
  }

  // Keep hands in shuffled order in state so future draws from this player are truly unpredictable
  const nextActorHand = shuffleArray([...(game.hands[actorId] ?? []), drawnCard]);

  const nextHands: Record<string, ShayebCard[]> = {
    ...game.hands,
    [donorId]: donorHand,
    [actorId]: nextActorHand,
  };

  const nextWinnersOrder = [...game.winnersOrder];
  const donorFinished = donorHand.length === 0;

  if (donorFinished && !nextWinnersOrder.includes(donorId)) {
    nextWinnersOrder.push(donorId);
  }

  const remainingHolders = game.turnOrder.filter(
    (id) => (nextHands[id]?.length ?? 0) > 0 && Boolean(players[id]),
  );

  const now = Date.now();
  const moveEvent = {
    id: `shmv_${now}_${Math.random().toString(36).slice(2, 6)}`,
    drawerId: actorId,
    donorId,
    matchedPair: null,
    drawerFinished: false,
    donorFinished,
    timestamp: now,
  };

  if (remainingHolders.length <= 1) {
    const loserId = remainingHolders[0] ?? null;
    const nextRoomScores = { ...baseScores };
    nextWinnersOrder.forEach((wid, idx) => {
      const pts = Math.max(10, 25 - idx * 5);
      nextRoomScores[wid] = (nextRoomScores[wid] ?? 0) + pts;
    });

    return {
      shayebGame: {
        ...game,
        phase: 'finished',
        turnStage: 'draw',
        lastDrawnCardId: drawnCard.id,
        hands: nextHands,
        winnersOrder: nextWinnersOrder,
        loserId,
        lastMove: moveEvent,
        turnCount: game.turnCount + 1,
      },
      scores: nextRoomScores,
    };
  }

  const hasMatchablePairs = findShayebPairsInHand(nextActorHand).length > 0;
  if (hasMatchablePairs) {
    return {
      shayebGame: {
        ...game,
        currentTurnId: actorId,
        turnStage: 'discard-pair',
        lastDrawnCardId: drawnCard.id,
        hands: nextHands,
        winnersOrder: nextWinnersOrder,
        lastMove: moveEvent,
      },
      scores: baseScores,
    };
  }

  const nextTurnId = findNextTurnId(players, game.turnOrder, nextHands, actorId);

  return {
    shayebGame: {
      ...game,
      currentTurnId: nextTurnId,
      turnStage: 'draw',
      lastDrawnCardId: drawnCard.id,
      hands: nextHands,
      winnersOrder: nextWinnersOrder,
      lastMove: moveEvent,
      turnCount: game.turnCount + 1,
    },
    scores: baseScores,
  };
}

export function applyShayebDropPair(
  room: RoomState,
  game: ShayebGameState,
  actorId: string,
  cardIds: [string, string],
): {
  shayebGame: ShayebGameState;
  scores: Record<string, number>;
} {
  const baseScores = { ...(room.scores ?? {}) };
  if (game.phase !== 'playing') {
    return { shayebGame: game, scores: baseScores };
  }

  const [id1, id2] = cardIds;
  if (!id1 || !id2 || id1 === id2) {
    return { shayebGame: game, scores: baseScores };
  }

  const actorHand = [...(game.hands[actorId] ?? [])];
  const card1 = actorHand.find((c) => c.id === id1);
  const card2 = actorHand.find((c) => c.id === id2);
  if (
    !card1 ||
    !card2 ||
    card1.isShayeb ||
    card2.isShayeb ||
    card1.rank === 'K' ||
    card1.rank !== card2.rank
  ) {
    return { shayebGame: game, scores: baseScores };
  }

  const nextActorHand = shuffleArray(
    actorHand.filter((c) => c.id !== id1 && c.id !== id2),
  );

  const nextHands: Record<string, ShayebCard[]> = {
    ...game.hands,
    [actorId]: nextActorHand,
  };

  const players = room.players ?? {};
  const nextWinnersOrder = [...game.winnersOrder];
  const drawerFinished = nextActorHand.length === 0;
  if (drawerFinished && !nextWinnersOrder.includes(actorId)) {
    nextWinnersOrder.push(actorId);
  }

  const remainingHolders = game.turnOrder.filter(
    (id) => (nextHands[id]?.length ?? 0) > 0 && Boolean(players[id]),
  );

  const matchedPair: [ShayebCard, ShayebCard] = [card1, card2];
  const now = Date.now();
  const moveEvent = {
    id: `shmv_${now}_${Math.random().toString(36).slice(2, 6)}`,
    drawerId: actorId,
    donorId: actorId,
    matchedPair,
    drawerFinished,
    donorFinished: false,
    timestamp: now,
  };

  const nextLastDrawnCardId =
    game.lastDrawnCardId === id1 || game.lastDrawnCardId === id2
      ? null
      : (game.lastDrawnCardId ?? null);

  if (remainingHolders.length <= 1) {
    const loserId = remainingHolders[0] ?? null;
    const nextRoomScores = { ...baseScores };
    nextWinnersOrder.forEach((wid, idx) => {
      const pts = Math.max(10, 25 - idx * 5);
      nextRoomScores[wid] = (nextRoomScores[wid] ?? 0) + pts;
    });

    return {
      shayebGame: {
        ...game,
        phase: 'finished',
        turnStage: 'draw',
        lastDrawnCardId: nextLastDrawnCardId,
        hands: nextHands,
        discardedCount: game.discardedCount + 2,
        lastDiscardedPair: matchedPair,
        winnersOrder: nextWinnersOrder,
        loserId,
        lastMove: moveEvent,
        turnCount: game.turnCount + 1,
      },
      scores: nextRoomScores,
    };
  }

  const activeDrawerId = getActiveShayebTurnPlayerId(players, game);
  const wasWaitingPairDrop =
    activeDrawerId === actorId &&
    getEffectiveShayebTurnStage(game, activeDrawerId) === 'discard-pair';
  const stillHasPairs = findShayebPairsInHand(nextActorHand).length > 0;

  let nextTurnId = activeDrawerId ?? game.currentTurnId;
  let nextTurnStage: 'draw' | 'discard-pair' = getEffectiveShayebTurnStage(
    game,
    activeDrawerId,
  );
  let nextTurnCount = game.turnCount;

  if (wasWaitingPairDrop && !stillHasPairs) {
    nextTurnId = findNextTurnId(players, game.turnOrder, nextHands, actorId);
    nextTurnStage = 'draw';
    nextTurnCount = game.turnCount + 1;
  } else if (!remainingHolders.includes(nextTurnId)) {
    nextTurnId = findNextTurnId(players, game.turnOrder, nextHands, nextTurnId);
    nextTurnStage = 'draw';
  }

  return {
    shayebGame: {
      ...game,
      currentTurnId: nextTurnId,
      turnStage: nextTurnStage,
      lastDrawnCardId: nextLastDrawnCardId,
      hands: nextHands,
      discardedCount: game.discardedCount + 2,
      lastDiscardedPair: matchedPair,
      winnersOrder: nextWinnersOrder,
      lastMove: moveEvent,
      turnCount: nextTurnCount,
    },
    scores: baseScores,
  };
}

export function chooseBotShayebDrawIndex(
  game: ShayebGameState,
  botId: string,
  difficulty: BotDifficulty,
  players?: Record<string, Player>,
): number | null {
  if (game.phase !== 'playing') return null;
  const donorId = getShayebDonorPlayerId(game, botId, players);
  if (!donorId) return null;
  const donorHand = game.hands[donorId] ?? [];
  if (donorHand.length === 0) return null;

  if (difficulty === 'easy' || donorHand.length <= 2) {
    return Math.floor(Math.random() * donorHand.length);
  }
  return Math.floor(Math.random() * donorHand.length);
}
