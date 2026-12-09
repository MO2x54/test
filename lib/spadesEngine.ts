import type {
  BotDifficulty,
  Player,
  RoomState,
  SpadesCard,
  SpadesCompletedTrick,
  SpadesGameState,
  SpadesPlay,
  SpadesRank,
  SpadesSettings,
  SpadesSuit,
  SpadesTargetScoreOption,
  SpadesTeamRoundBreakdown,
} from '../types/game';

export const SPADES_MIN_PLAYERS = 1;
export const SPADES_MAX_PLAYERS = 4;

export const DEFAULT_SPADES_SETTINGS: SpadesSettings = {
  targetScore: 250,
};

export const SPADES_TARGET_SCORE_OPTIONS: {
  value: SpadesTargetScoreOption;
  label: string;
}[] = [
  { value: 100, label: '١٠٠ نقطة' },
  { value: 250, label: '٢٥٠ نقطة' },
  { value: 500, label: '٥٠٠ نقطة' },
];

const SUIT_ORDER: Record<SpadesSuit, number> = {
  spades: 0,
  hearts: 1,
  clubs: 2,
  diamonds: 3,
};

const SUITS: SpadesSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: { rank: SpadesRank; value: number }[] = [
  { rank: '2', value: 2 },
  { rank: '3', value: 3 },
  { rank: '4', value: 4 },
  { rank: '5', value: 5 },
  { rank: '6', value: 6 },
  { rank: '7', value: 7 },
  { rank: '8', value: 8 },
  { rank: '9', value: 9 },
  { rank: '10', value: 10 },
  { rank: 'J', value: 11 },
  { rank: 'Q', value: 12 },
  { rank: 'K', value: 13 },
  { rank: 'A', value: 14 },
];

export function sortSpadesHand(hand: SpadesCard[]): SpadesCard[] {
  return [...hand].sort((a, b) => {
    const suitDiff = SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
    if (suitDiff !== 0) return suitDiff;
    return b.value - a.value;
  });
}

export function createShuffledSpadesDeck(): SpadesCard[] {
  const deck: SpadesCard[] = [];
  for (const suit of SUITS) {
    for (const r of RANKS) {
      deck.push({
        id: `sp_${r.rank}_${suit}`,
        suit,
        rank: r.rank,
        value: r.value,
      });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function getSpadesTeamIndex(
  turnOrder: string[],
  playerId: string,
): 0 | 1 | null {
  const idx = turnOrder.indexOf(playerId);
  if (idx < 0) return null;
  return idx % 2 === 0 ? 0 : 1;
}

export function getSpadesPartnerId(
  turnOrder: string[],
  playerId: string,
): string | null {
  const idx = turnOrder.indexOf(playerId);
  if (idx < 0 || turnOrder.length < 4) return null;
  return turnOrder[(idx + 2) % 4] ?? null;
}

/**
 * Returns the active seat ID for bidding or playing.
 * Even if a human player leaves mid-game, their seat stays active in turnOrder
 * so automated fallback / host can keep the 4-seat trick cycle flowing seamlessly.
 */
export function getActiveSpadesTurnPlayerId(game: SpadesGameState): string | null {
  if (game.phase !== 'bidding' && game.phase !== 'playing') return null;
  if (game.turnOrder.length !== 4) return null;
  return game.turnOrder[game.currentTurnIndex % 4] ?? null;
}

export function getLegalSpadesCards(
  hand: SpadesCard[],
  currentTrick: SpadesPlay[],
  spadesBroken: boolean,
): SpadesCard[] {
  if (hand.length === 0) return [];

  if (currentTrick.length === 0) {
    if (spadesBroken) return hand;
    const nonSpades = hand.filter((c) => c.suit !== 'spades');
    return nonSpades.length > 0 ? nonSpades : hand;
  }

  const leadSuit = currentTrick[0].card.suit;
  const matching = hand.filter((c) => c.suit === leadSuit);
  return matching.length > 0 ? matching : hand;
}

export function determineSpadesTrickWinner(plays: SpadesPlay[]): string {
  if (plays.length === 0) return '';
  const leadSuit = plays[0].card.suit;
  let winning = plays[0];

  for (let i = 1; i < plays.length; i++) {
    const candidate = plays[i];
    const winIsSpade = winning.card.suit === 'spades';
    const candIsSpade = candidate.card.suit === 'spades';

    if (candIsSpade && !winIsSpade) {
      winning = candidate;
    } else if (candIsSpade && winIsSpade) {
      if (candidate.card.value > winning.card.value) {
        winning = candidate;
      }
    } else if (!winIsSpade && candidate.card.suit === leadSuit) {
      if (candidate.card.value > winning.card.value) {
        winning = candidate;
      }
    }
  }

  return winning.playerId;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createSpadesGamePatch(
  room: RoomState,
  continuation?: {
    roundNumber: number;
    dealerIndex: number;
    teamScores: [number, number];
    teamBags: [number, number];
    previousTurnOrder?: string[];
  },
): {
  spadesSettings: SpadesSettings;
  spadesGame: SpadesGameState;
} {
  const settings: SpadesSettings = {
    targetScore:
      room.spadesSettings?.targetScore === 100 ||
      room.spadesSettings?.targetScore === 500
        ? room.spadesSettings.targetScore
        : 250,
  };

  const playersList = shuffleArray(Object.values(room.players ?? {}));

  const defaultOrder = playersList.slice(0, 4).map((p) => p.id);
  const prevOrder = continuation?.previousTurnOrder ?? [];
  const canReuseOrder =
    prevOrder.length === 4 && prevOrder.every((id) => Boolean(room.players?.[id]));
  const turnOrder = canReuseOrder ? prevOrder : defaultOrder;

  const deck = createShuffledSpadesDeck();
  const hands: Record<string, SpadesCard[]> = {};
  const tricksWon: Record<string, number> = {};

  for (let i = 0; i < 4; i++) {
    const pid = turnOrder[i];
    if (pid) {
      hands[pid] = sortSpadesHand(deck.slice(i * 13, (i + 1) * 13));
      tricksWon[pid] = 0;
    }
  }

  const roundNumber = continuation?.roundNumber ?? 1;
  const dealerIndex = continuation ? continuation.dealerIndex % 4 : 0;
  const firstTurnIndex = (dealerIndex + 1) % 4;

  return {
    spadesSettings: settings,
    spadesGame: {
      roundNumber,
      targetScore: settings.targetScore,
      phase: 'bidding',
      turnOrder,
      dealerIndex,
      currentTurnIndex: firstTurnIndex,
      hands,
      bids: {},
      tricksWon,
      spadesBroken: false,
      currentTrick: [],
      completedTricksCount: 0,
      lastCompletedTrick: null,
      teamScores: continuation
        ? [continuation.teamScores[0], continuation.teamScores[1]]
        : [0, 0],
      teamBags: continuation
        ? [continuation.teamBags[0], continuation.teamBags[1]]
        : [0, 0],
      roundSummary: null,
      winnerTeamIndex: null,
      startedAt: Date.now(),
    },
  };
}

export function applySpadesBid(
  game: SpadesGameState,
  actorId: string,
  rawBid: number,
): SpadesGameState {
  if (game.phase !== 'bidding' || game.turnOrder.length !== 4) return game;
  const activeId = getActiveSpadesTurnPlayerId(game);
  if (!activeId || activeId !== actorId) return game;
  if (typeof game.bids[actorId] === 'number') return game;

  const bid = Math.max(0, Math.min(13, Math.round(rawBid)));
  const nextBids = { ...game.bids, [actorId]: bid };

  if (Object.keys(nextBids).length === 4) {
    return {
      ...game,
      phase: 'playing',
      bids: nextBids,
      currentTurnIndex: (game.dealerIndex + 1) % 4,
      currentTrick: [],
    };
  }

  return {
    ...game,
    bids: nextBids,
    currentTurnIndex: (game.currentTurnIndex + 1) % 4,
  };
}

function computeTeamRoundBreakdown(
  teamIndex: 0 | 1,
  playerIds: [string, string],
  bids: Record<string, number>,
  tricksWon: Record<string, number>,
  prevScore: number,
  prevBags: number,
): SpadesTeamRoundBreakdown {
  let teamBid = 0;
  let teamTricks = 0;
  let nilPoints = 0;

  for (const pid of playerIds) {
    const b = bids[pid] ?? 0;
    const t = tricksWon[pid] ?? 0;
    if (b === 0) {
      nilPoints += t === 0 ? 100 : -100;
    } else {
      teamBid += b;
      teamTricks += t;
    }
  }

  let contractPoints = 0;
  let bagsGained = 0;
  if (teamBid > 0) {
    if (teamTricks >= teamBid) {
      bagsGained = teamTricks - teamBid;
      contractPoints = teamBid * 10 + bagsGained;
    } else {
      contractPoints = -(teamBid * 10);
    }
  } else {
    // Both teammates bid Nil — any tricks taken add as bags
    bagsGained = playerIds.reduce((sum, pid) => sum + (tricksWon[pid] ?? 0), 0);
  }

  const accumulatedBags = prevBags + bagsGained;
  const bagPenaltiesTriggered = Math.floor(accumulatedBags / 10);
  const bagPenalty = bagPenaltiesTriggered > 0 ? -(bagPenaltiesTriggered * 100) : 0;
  const newBags = accumulatedBags % 10;

  const totalDelta = contractPoints + nilPoints + bagPenalty;
  const newScore = prevScore + totalDelta;

  return {
    teamIndex,
    playerIds,
    teamBid,
    teamTricks,
    contractPoints,
    nilPoints,
    bagsGained,
    bagPenalty,
    totalDelta,
    newScore,
    newBags,
  };
}

export function applySpadesPlayCard(
  room: RoomState,
  game: SpadesGameState,
  actorId: string,
  cardId: string,
): {
  spadesGame: SpadesGameState;
  scores: Record<string, number>;
} {
  const baseScores = { ...(room.scores ?? {}) };
  if (game.phase !== 'playing' || game.turnOrder.length !== 4) {
    return { spadesGame: game, scores: baseScores };
  }

  const activeId = getActiveSpadesTurnPlayerId(game);
  if (!activeId || activeId !== actorId) {
    return { spadesGame: game, scores: baseScores };
  }

  const hand = [...(game.hands[actorId] ?? [])];
  const cardIdx = hand.findIndex((c) => c.id === cardId);
  if (cardIdx < 0) {
    return { spadesGame: game, scores: baseScores };
  }

  const legalCards = getLegalSpadesCards(hand, game.currentTrick, game.spadesBroken);
  const chosenCard = hand[cardIdx];
  if (!legalCards.some((c) => c.id === chosenCard.id)) {
    return { spadesGame: game, scores: baseScores };
  }

  hand.splice(cardIdx, 1);
  const nextHands = {
    ...game.hands,
    [actorId]: hand,
  };
  const nextTrick: SpadesPlay[] = [
    ...game.currentTrick,
    { playerId: actorId, card: chosenCard },
  ];
  const nextSpadesBroken = game.spadesBroken || chosenCard.suit === 'spades';

  if (nextTrick.length < 4) {
    return {
      spadesGame: {
        ...game,
        hands: nextHands,
        spadesBroken: nextSpadesBroken,
        currentTrick: nextTrick,
        currentTurnIndex: (game.currentTurnIndex + 1) % 4,
      },
      scores: baseScores,
    };
  }

  // Trick complete (4 cards played)
  const winnerId = determineSpadesTrickWinner(nextTrick);
  const winnerSeatIdx = Math.max(0, game.turnOrder.indexOf(winnerId));
  const nextTricksWon = {
    ...game.tricksWon,
    [winnerId]: (game.tricksWon[winnerId] ?? 0) + 1,
  };
  const nextCompletedCount = game.completedTricksCount + 1;
  const completedTrick: SpadesCompletedTrick = {
    trickNumber: nextCompletedCount,
    plays: nextTrick,
    winnerId,
    leadSuit: nextTrick[0].card.suit,
  };

  if (nextCompletedCount < 13) {
    return {
      spadesGame: {
        ...game,
        hands: nextHands,
        tricksWon: nextTricksWon,
        spadesBroken: nextSpadesBroken,
        currentTrick: [],
        completedTricksCount: nextCompletedCount,
        lastCompletedTrick: completedTrick,
        currentTurnIndex: winnerSeatIdx,
      },
      scores: baseScores,
    };
  }

  // All 13 tricks complete -> score round
  const team0Players: [string, string] = [game.turnOrder[0], game.turnOrder[2]];
  const team1Players: [string, string] = [game.turnOrder[1], game.turnOrder[3]];

  const team0Breakdown = computeTeamRoundBreakdown(
    0,
    team0Players,
    game.bids,
    nextTricksWon,
    game.teamScores[0],
    game.teamBags[0],
  );
  const team1Breakdown = computeTeamRoundBreakdown(
    1,
    team1Players,
    game.bids,
    nextTricksWon,
    game.teamScores[1],
    game.teamBags[1],
  );

  const nextTeamScores: [number, number] = [
    team0Breakdown.newScore,
    team1Breakdown.newScore,
  ];
  const nextTeamBags: [number, number] = [
    team0Breakdown.newBags,
    team1Breakdown.newBags,
  ];

  const reachedTarget =
    nextTeamScores[0] >= game.targetScore || nextTeamScores[1] >= game.targetScore;
  const matchFinished = reachedTarget && nextTeamScores[0] !== nextTeamScores[1];
  const winnerTeamIndex: 0 | 1 | null = matchFinished
    ? nextTeamScores[0] > nextTeamScores[1]
      ? 0
      : 1
    : null;

  const nextRoomScores = { ...baseScores };
  if (matchFinished && winnerTeamIndex !== null) {
    const winIds = winnerTeamIndex === 0 ? team0Players : team1Players;
    for (const wid of winIds) {
      nextRoomScores[wid] = (nextRoomScores[wid] ?? 0) + 30;
    }
  }

  return {
    spadesGame: {
      ...game,
      phase: matchFinished ? 'finished' : 'round-results',
      hands: nextHands,
      tricksWon: nextTricksWon,
      spadesBroken: nextSpadesBroken,
      currentTrick: [],
      completedTricksCount: 13,
      lastCompletedTrick: completedTrick,
      teamScores: nextTeamScores,
      teamBags: nextTeamBags,
      winnerTeamIndex,
      roundSummary: {
        roundNumber: game.roundNumber,
        teams: [team0Breakdown, team1Breakdown],
        bidsByPlayer: { ...game.bids },
        tricksByPlayer: nextTricksWon,
      },
    },
    scores: nextRoomScores,
  };
}

export function chooseSpadesBotBid(
  game: SpadesGameState,
  botId: string,
  difficulty: BotDifficulty,
): number {
  const hand = game.hands[botId] ?? [];
  if (hand.length === 0) return 1;

  let strength = 0;
  let spadesCount = 0;
  let highCards = 0;

  for (const card of hand) {
    if (card.suit === 'spades') {
      spadesCount++;
      if (card.value === 14) {
        strength += 1.05;
        highCards++;
      } else if (card.value === 13) {
        strength += 0.9;
        highCards++;
      } else if (card.value === 12) {
        strength += 0.65;
      } else if (card.value === 11) {
        strength += 0.35;
      }
    } else {
      if (card.value === 14) {
        strength += 0.95;
        highCards++;
      } else if (card.value === 13) {
        strength += 0.6;
        highCards++;
      } else if (card.value === 12 && difficulty !== 'easy') {
        strength += 0.25;
      }
    }
  }

  if (spadesCount >= 4) {
    strength += (spadesCount - 3) * 0.55;
  }

  // Hard/medium bot can strategically bid Nil (0) on very weak hands
  if (
    difficulty !== 'easy' &&
    highCards === 0 &&
    spadesCount <= 2 &&
    !hand.some((c) => c.suit === 'spades' && c.value >= 10)
  ) {
    return 0;
  }

  let estimated = Math.round(strength);
  if (difficulty === 'easy') {
    estimated += Math.floor(Math.random() * 3) - 1;
  }
  return Math.max(1, Math.min(8, estimated));
}

export function chooseSpadesBotCard(
  game: SpadesGameState,
  botId: string,
  difficulty: BotDifficulty,
): SpadesCard | null {
  const hand = game.hands[botId] ?? [];
  const legal = getLegalSpadesCards(hand, game.currentTrick, game.spadesBroken);
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  if (difficulty === 'easy') {
    return legal[Math.floor(Math.random() * legal.length)];
  }

  const myBid = game.bids[botId] ?? 1;
  const myTricks = game.tricksWon[botId] ?? 0;
  const partnerId = getSpadesPartnerId(game.turnOrder, botId);
  const partnerBid = partnerId ? game.bids[partnerId] ?? 1 : 1;
  const partnerTricks = partnerId ? game.tricksWon[partnerId] ?? 0 : 0;
  const partnerGoingNil = partnerBid === 0 && partnerTricks === 0;
  const iAmGoingNil = myBid === 0;

  const sortedAsc = [...legal].sort((a, b) => a.value - b.value);
  const sortedDesc = [...legal].sort((a, b) => b.value - a.value);

  // Leading a trick
  if (game.currentTrick.length === 0) {
    if (iAmGoingNil) {
      return sortedAsc[0];
    }
    const nonSpadeAces = sortedDesc.filter(
      (c) => c.suit !== 'spades' && c.value === 14,
    );
    if (nonSpadeAces.length > 0) return nonSpadeAces[0];

    if (myTricks < myBid) {
      const strong = sortedDesc.find((c) => c.value >= 12);
      if (strong) return strong;
    }
    return sortedAsc[0];
  }

  // Following in a trick
  const currentWinnerId = determineSpadesTrickWinner(game.currentTrick);
  const partnerWinning = Boolean(partnerId && currentWinnerId === partnerId);

  const beatingCards = legal
    .filter((card) => {
      const testWinner = determineSpadesTrickWinner([
        ...game.currentTrick,
        { playerId: botId, card },
      ]);
      return testWinner === botId;
    })
    .sort((a, b) => a.value - b.value);

  const losingCards = legal
    .filter((c) => !beatingCards.some((bc) => bc.id === c.id))
    .sort((a, b) => b.value - a.value); // highest safe card to dump if avoiding tricks

  if (iAmGoingNil) {
    // Dump highest card that still loses the trick, otherwise lowest card
    if (losingCards.length > 0) return losingCards[0];
    return sortedAsc[0];
  }

  if (partnerWinning && !partnerGoingNil) {
    // Partner already has the trick — play lowest card (non-spade preferred)
    const nonSpade = sortedAsc.find((c) => c.suit !== 'spades');
    return nonSpade ?? sortedAsc[0];
  }

  // Try to win if opponent is winning OR partner needs protection for Nil
  if (beatingCards.length > 0 && (partnerGoingNil || myTricks < myBid || game.currentTrick.length === 3)) {
    // Use cheapest non-spade winner first if available
    const nonSpadeWin = beatingCards.find((c) => c.suit !== 'spades');
    return nonSpadeWin ?? beatingCards[0];
  }

  // Can't win cleanly — dump lowest non-spade
  const lowestNonSpade = sortedAsc.find((c) => c.suit !== 'spades');
  return lowestNonSpade ?? sortedAsc[0];
}
