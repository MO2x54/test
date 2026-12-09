import type {
  BotDifficulty,
  DominoGameState,
  DominoMode,
  DominoPlacedTile,
  DominoRoundSummary,
  DominoSettings,
  DominoSide,
  DominoTargetScoreOption,
  DominoTile,
  Player,
  RoomState,
} from '../types/game';

export const DOMINO_MIN_PLAYERS = 2;
export const DOMINO_MAX_PLAYERS = 4;

export const DEFAULT_DOMINO_SETTINGS: DominoSettings = {
  targetScore: 100,
  partnerMode: true,
};

export const DOMINO_TARGET_SCORE_OPTIONS: {
  value: DominoTargetScoreOption;
  label: string;
}[] = [
  { value: 100, label: '١٠٠ نقطة' },
  { value: 150, label: '١٥٠ نقطة' },
];

export function createShuffledDominoDeck(): DominoTile[] {
  const deck: DominoTile[] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      deck.push({ id: `d_${a}_${b}`, a, b });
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

export function getTilePipSum(tile: DominoTile): number {
  return tile.a + tile.b;
}

export function getHandPipSum(hand: DominoTile[]): number {
  return hand.reduce((sum, t) => sum + t.a + t.b, 0);
}

export function getActiveDominoTurnPlayerId(
  players: Record<string, Player>,
  game: DominoGameState,
): string | null {
  if (game.turnOrder.length === 0) return null;
  const startIdx = game.currentTurnIndex % game.turnOrder.length;
  for (let offset = 0; offset < game.turnOrder.length; offset++) {
    const idx = (startIdx + offset) % game.turnOrder.length;
    const candidateId = game.turnOrder[idx];
    if (players[candidateId]) {
      return candidateId;
    }
  }
  return null;
}

function getNextActiveTurnIndex(
  players: Record<string, Player>,
  turnOrder: string[],
  currentIdx: number,
): number {
  if (turnOrder.length === 0) return 0;
  for (let offset = 1; offset <= turnOrder.length; offset++) {
    const idx = (currentIdx + offset) % turnOrder.length;
    if (players[turnOrder[idx]]) {
      return idx;
    }
  }
  return currentIdx % turnOrder.length;
}

export function getPlayableSidesForTile(
  tile: DominoTile,
  leftEnd: number | null,
  rightEnd: number | null,
  isChainEmpty: boolean,
): 'left' | 'right' | 'both' | null {
  if (isChainEmpty || leftEnd === null || rightEnd === null) {
    return 'right';
  }
  const fitsLeft = tile.a === leftEnd || tile.b === leftEnd;
  const fitsRight = tile.a === rightEnd || tile.b === rightEnd;
  if (fitsLeft && fitsRight) return 'both';
  if (fitsLeft) return 'left';
  if (fitsRight) return 'right';
  return null;
}

export function getPlayableDominoTiles(
  hand: DominoTile[],
  leftEnd: number | null,
  rightEnd: number | null,
  isChainEmpty: boolean,
): DominoTile[] {
  return hand.filter(
    (t) => getPlayableSidesForTile(t, leftEnd, rightEnd, isChainEmpty) !== null,
  );
}

function findHighestDoubleOpener(
  turnOrder: string[],
  hands: Record<string, DominoTile[]>,
): string {
  for (let d = 6; d >= 0; d--) {
    for (const pid of turnOrder) {
      const hand = hands[pid] ?? [];
      if (hand.some((t) => t.a === d && t.b === d)) {
        return pid;
      }
    }
  }
  // Fallback if no doubles dealt: highest total pip tile
  let bestPid = turnOrder[0];
  let bestWeight = -1;
  for (const pid of turnOrder) {
    for (const t of hands[pid] ?? []) {
      const weight = (t.a + t.b) * 10 + Math.max(t.a, t.b);
      if (weight > bestWeight) {
        bestWeight = weight;
        bestPid = pid;
      }
    }
  }
  return bestPid;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createDominoGamePatch(
  room: RoomState,
  continuation?: {
    roundNumber: number;
    scores: Record<string, number>;
    teamScores: [number, number];
    previousWinnerId: string | null;
    previousTurnOrder?: string[];
  },
): {
  dominoSettings: DominoSettings;
  dominoGame: DominoGameState;
} {
  const settings: DominoSettings = {
    targetScore: room.dominoSettings?.targetScore === 150 ? 150 : 100,
    partnerMode: room.dominoSettings?.partnerMode ?? true,
  };

  const playersList = shuffleArray(Object.values(room.players ?? {}));

  const activePlayers = playersList.slice(0, DOMINO_MAX_PLAYERS);
  const defaultOrder = activePlayers.map((p) => p.id);

  // Preserve seat order across rounds in the same match if all players are still present
  const prevOrder = continuation?.previousTurnOrder ?? [];
  const canReuseOrder =
    prevOrder.length >= DOMINO_MIN_PLAYERS &&
    prevOrder.length === defaultOrder.length &&
    prevOrder.every((id) => Boolean(room.players?.[id]));
  const turnOrder = canReuseOrder ? prevOrder : defaultOrder;

  const mode: DominoMode =
    turnOrder.length === 4 && settings.partnerMode ? 'teams' : 'solo';

  const deck = createShuffledDominoDeck();
  const hands: Record<string, DominoTile[]> = {};
  let cursor = 0;
  for (const pid of turnOrder) {
    hands[pid] = deck.slice(cursor, cursor + 7);
    cursor += 7;
  }
  const boneyard = deck.slice(cursor);

  const roundNumber = continuation?.roundNumber ?? 1;
  const scores: Record<string, number> = {};
  for (const pid of turnOrder) {
    scores[pid] = continuation?.scores[pid] ?? 0;
  }
  const teamScores: [number, number] = continuation
    ? [continuation.teamScores[0], continuation.teamScores[1]]
    : [0, 0];

  const openingPlayerId =
    roundNumber > 1 &&
    continuation?.previousWinnerId &&
    turnOrder.includes(continuation.previousWinnerId)
      ? continuation.previousWinnerId
      : findHighestDoubleOpener(turnOrder, hands);

  const openingIdx = Math.max(0, turnOrder.indexOf(openingPlayerId));

  return {
    dominoSettings: settings,
    dominoGame: {
      roundNumber,
      targetScore: settings.targetScore,
      mode,
      phase: 'playing',
      turnOrder,
      currentTurnIndex: openingIdx,
      openingPlayerId,
      hands,
      boneyard,
      chain: [],
      leftEnd: null,
      rightEnd: null,
      consecutivePasses: 0,
      scores,
      teamScores,
      roundSummary: null,
      lastMove: null,
      winnerId: null,
      winnerTeamIndex: null,
      startedAt: Date.now(),
    },
  };
}

function resolveRoundOutcome(
  room: RoomState,
  game: DominoGameState,
  hands: Record<string, DominoTile[]>,
  chain: DominoPlacedTile[],
  leftEnd: number | null,
  rightEnd: number | null,
  reason: 'domino' | 'blocked',
  dominoPlayerId: string | null,
  lastActionPlayerId: string,
  lastActionTile?: { left: number; right: number },
  lastActionSide?: DominoSide,
): {
  dominoGame: DominoGameState;
  scores: Record<string, number>;
} {
  const roomScores = { ...(room.scores ?? {}) };
  const players = room.players ?? {};
  const activeIds = game.turnOrder.filter((id) => Boolean(players[id]));
  const remainingPipsByPlayer: Record<string, number> = {};
  const remainingHandsByPlayer: Record<string, DominoTile[]> = {};

  for (const pid of game.turnOrder) {
    const h = hands[pid] ?? [];
    remainingHandsByPlayer[pid] = h;
    remainingPipsByPlayer[pid] = getHandPipSum(h);
  }

  let winnerIds: string[] = [];
  let winnerTeamIndex: 0 | 1 | null = null;
  let pointsEarned = 0;

  if (reason === 'domino' && dominoPlayerId) {
    if (game.mode === 'teams') {
      const seatIdx = game.turnOrder.indexOf(dominoPlayerId);
      const teamIdx: 0 | 1 = seatIdx % 2 === 0 ? 0 : 1;
      winnerTeamIndex = teamIdx;
      winnerIds = game.turnOrder.filter((_, idx) => idx % 2 === teamIdx);
      pointsEarned = game.turnOrder.reduce((sum, pid, idx) => {
        if (idx % 2 !== teamIdx) {
          return sum + (remainingPipsByPlayer[pid] ?? 0);
        }
        return sum;
      }, 0);
    } else {
      winnerIds = [dominoPlayerId];
      pointsEarned = game.turnOrder.reduce((sum, pid) => {
        if (pid !== dominoPlayerId) {
          return sum + (remainingPipsByPlayer[pid] ?? 0);
        }
        return sum;
      }, 0);
    }
  } else {
    // Blocked game ("قفلة"): lowest remaining pips wins
    if (game.mode === 'teams') {
      const team0Total = game.turnOrder.reduce(
        (sum, pid, idx) => (idx % 2 === 0 ? sum + (remainingPipsByPlayer[pid] ?? 0) : sum),
        0,
      );
      const team1Total = game.turnOrder.reduce(
        (sum, pid, idx) => (idx % 2 === 1 ? sum + (remainingPipsByPlayer[pid] ?? 0) : sum),
        0,
      );
      if (team0Total !== team1Total) {
        winnerTeamIndex = team0Total < team1Total ? 0 : 1;
        winnerIds = game.turnOrder.filter((_, idx) => idx % 2 === winnerTeamIndex);
        pointsEarned = winnerTeamIndex === 0 ? team1Total : team0Total;
      }
    } else {
      const candidateIds = activeIds.length > 0 ? activeIds : game.turnOrder;
      let minPips = Infinity;
      let minHolders: string[] = [];
      for (const pid of candidateIds) {
        const pips = remainingPipsByPlayer[pid] ?? 0;
        if (pips < minPips) {
          minPips = pips;
          minHolders = [pid];
        } else if (pips === minPips) {
          minHolders.push(pid);
        }
      }
      if (minHolders.length === 1) {
        const winId = minHolders[0];
        winnerIds = [winId];
        pointsEarned = game.turnOrder.reduce(
          (sum, pid) => (pid !== winId ? sum + (remainingPipsByPlayer[pid] ?? 0) : sum),
          0,
        );
      }
    }
  }

  const nextMatchScores = { ...game.scores };
  const nextTeamScores: [number, number] = [game.teamScores[0], game.teamScores[1]];

  if (game.mode === 'teams' && winnerTeamIndex !== null && pointsEarned > 0) {
    nextTeamScores[winnerTeamIndex] += pointsEarned;
    for (const wid of winnerIds) {
      nextMatchScores[wid] = (nextMatchScores[wid] ?? 0) + pointsEarned;
    }
  } else if (game.mode === 'solo' && winnerIds.length === 1 && pointsEarned > 0) {
    const wid = winnerIds[0];
    nextMatchScores[wid] = (nextMatchScores[wid] ?? 0) + pointsEarned;
  }

  // Check if match target score has been reached
  let matchWon = false;
  let matchWinnerId: string | null = null;
  let matchWinnerTeamIndex: 0 | 1 | null = null;

  if (game.mode === 'teams') {
    if (nextTeamScores[0] >= game.targetScore || nextTeamScores[1] >= game.targetScore) {
      matchWon = true;
      matchWinnerTeamIndex = nextTeamScores[0] >= nextTeamScores[1] ? 0 : 1;
      const winTeamPlayers = game.turnOrder.filter(
        (_, idx) => idx % 2 === matchWinnerTeamIndex,
      );
      matchWinnerId = winTeamPlayers[0] ?? null;
      for (const wid of winTeamPlayers) {
        roomScores[wid] = (roomScores[wid] ?? 0) + 30;
      }
    }
  } else {
    const reached = game.turnOrder.filter(
      (pid) => (nextMatchScores[pid] ?? 0) >= game.targetScore,
    );
    if (reached.length > 0) {
      matchWon = true;
      reached.sort((a, b) => (nextMatchScores[b] ?? 0) - (nextMatchScores[a] ?? 0));
      matchWinnerId = reached[0];
      roomScores[matchWinnerId] = (roomScores[matchWinnerId] ?? 0) + 30;
    }
  }

  const summary: DominoRoundSummary = {
    roundNumber: game.roundNumber,
    reason,
    winnerIds,
    winnerTeamIndex,
    pointsEarned,
    remainingPipsByPlayer,
    remainingHandsByPlayer,
  };

  const now = Date.now();
  return {
    dominoGame: {
      ...game,
      phase: matchWon ? 'finished' : 'round-results',
      hands,
      chain,
      leftEnd,
      rightEnd,
      consecutivePasses: reason === 'blocked' ? game.consecutivePasses + 1 : 0,
      scores: nextMatchScores,
      teamScores: nextTeamScores,
      roundSummary: summary,
      winnerId: matchWinnerId,
      winnerTeamIndex: matchWinnerTeamIndex,
      lastMove: {
        id: `dom_${now}_${Math.random().toString(36).slice(2, 6)}`,
        playerId: lastActionPlayerId,
        side: lastActionSide,
        tile: lastActionTile,
        effect: matchWon
          ? 'match-win'
          : reason === 'domino'
            ? 'domino-win'
            : 'blocked-win',
        timestamp: now,
      },
    },
    scores: roomScores,
  };
}

export function applyDominoPlay(
  room: RoomState,
  game: DominoGameState,
  actorId: string,
  tileId: string,
  side: DominoSide,
): {
  dominoGame: DominoGameState;
  scores: Record<string, number>;
} {
  const baseScores = { ...(room.scores ?? {}) };
  if (game.phase !== 'playing') {
    return { dominoGame: game, scores: baseScores };
  }

  const players = room.players ?? {};
  const activePlayerId = getActiveDominoTurnPlayerId(players, game);
  if (!activePlayerId || activePlayerId !== actorId) {
    return { dominoGame: game, scores: baseScores };
  }

  const hand = [...(game.hands[actorId] ?? [])];
  const tileIdx = hand.findIndex((t) => t.id === tileId);
  if (tileIdx < 0) {
    return { dominoGame: game, scores: baseScores };
  }

  const tile = hand[tileIdx];
  const isChainEmpty = game.chain.length === 0;
  let placed: DominoPlacedTile;
  let nextLeftEnd = game.leftEnd;
  let nextRightEnd = game.rightEnd;
  let nextChain: DominoPlacedTile[];

  if (isChainEmpty || game.leftEnd === null || game.rightEnd === null) {
    placed = {
      id: tile.id,
      left: tile.a,
      right: tile.b,
      isDouble: tile.a === tile.b,
      playedById: actorId,
    };
    nextLeftEnd = placed.left;
    nextRightEnd = placed.right;
    nextChain = [placed];
  } else if (side === 'left') {
    if (tile.b === game.leftEnd) {
      placed = {
        id: tile.id,
        left: tile.a,
        right: tile.b,
        isDouble: tile.a === tile.b,
        playedById: actorId,
      };
    } else if (tile.a === game.leftEnd) {
      placed = {
        id: tile.id,
        left: tile.b,
        right: tile.a,
        isDouble: tile.a === tile.b,
        playedById: actorId,
      };
    } else {
      return { dominoGame: game, scores: baseScores };
    }
    nextLeftEnd = placed.left;
    nextChain = [placed, ...game.chain];
  } else {
    if (tile.a === game.rightEnd) {
      placed = {
        id: tile.id,
        left: tile.a,
        right: tile.b,
        isDouble: tile.a === tile.b,
        playedById: actorId,
      };
    } else if (tile.b === game.rightEnd) {
      placed = {
        id: tile.id,
        left: tile.b,
        right: tile.a,
        isDouble: tile.a === tile.b,
        playedById: actorId,
      };
    } else {
      return { dominoGame: game, scores: baseScores };
    }
    nextRightEnd = placed.right;
    nextChain = [...game.chain, placed];
  }

  hand.splice(tileIdx, 1);
  const nextHands = {
    ...game.hands,
    [actorId]: hand,
  };

  if (hand.length === 0) {
    return resolveRoundOutcome(
      room,
      game,
      nextHands,
      nextChain,
      nextLeftEnd,
      nextRightEnd,
      'domino',
      actorId,
      actorId,
      { left: placed.left, right: placed.right },
      side,
    );
  }

  const activeIdx = game.turnOrder.indexOf(actorId);
  const nextTurnIndex = getNextActiveTurnIndex(
    players,
    game.turnOrder,
    activeIdx >= 0 ? activeIdx : 0,
  );
  const now = Date.now();

  return {
    dominoGame: {
      ...game,
      currentTurnIndex: nextTurnIndex,
      hands: nextHands,
      chain: nextChain,
      leftEnd: nextLeftEnd,
      rightEnd: nextRightEnd,
      consecutivePasses: 0,
      lastMove: {
        id: `dom_${now}_${Math.random().toString(36).slice(2, 6)}`,
        playerId: actorId,
        side,
        tile: { left: placed.left, right: placed.right },
        effect: isChainEmpty ? 'open' : 'play',
        timestamp: now,
      },
    },
    scores: baseScores,
  };
}

export function applyDominoDraw(
  room: RoomState,
  game: DominoGameState,
  actorId: string,
): DominoGameState {
  if (game.phase !== 'playing' || game.boneyard.length === 0) {
    return game;
  }

  const players = room.players ?? {};
  const activePlayerId = getActiveDominoTurnPlayerId(players, game);
  if (!activePlayerId || activePlayerId !== actorId) {
    return game;
  }

  const hand = game.hands[actorId] ?? [];
  const playable = getPlayableDominoTiles(
    hand,
    game.leftEnd,
    game.rightEnd,
    game.chain.length === 0,
  );
  if (playable.length > 0) {
    return game;
  }

  const nextBoneyard = [...game.boneyard];
  const drawn = nextBoneyard.shift();
  if (!drawn) return game;

  const nextHand = [...hand, drawn];
  const now = Date.now();
  const prevMove = game.lastMove;
  const drewCount =
    prevMove && prevMove.playerId === actorId && prevMove.effect === 'draw'
      ? (prevMove.drewCount ?? 1) + 1
      : 1;

  return {
    ...game,
    hands: {
      ...game.hands,
      [actorId]: nextHand,
    },
    boneyard: nextBoneyard,
    consecutivePasses: 0,
    lastMove: {
      id: `dom_${now}_${Math.random().toString(36).slice(2, 6)}`,
      playerId: actorId,
      drewCount,
      effect: 'draw',
      timestamp: now,
    },
  };
}

export function applyDominoPass(
  room: RoomState,
  game: DominoGameState,
  actorId: string,
): {
  dominoGame: DominoGameState;
  scores: Record<string, number>;
} {
  const baseScores = { ...(room.scores ?? {}) };
  if (game.phase !== 'playing' || game.boneyard.length > 0) {
    return { dominoGame: game, scores: baseScores };
  }

  const players = room.players ?? {};
  const activePlayerId = getActiveDominoTurnPlayerId(players, game);
  if (!activePlayerId || activePlayerId !== actorId) {
    return { dominoGame: game, scores: baseScores };
  }

  const hand = game.hands[actorId] ?? [];
  const playable = getPlayableDominoTiles(
    hand,
    game.leftEnd,
    game.rightEnd,
    game.chain.length === 0,
  );
  if (playable.length > 0) {
    return { dominoGame: game, scores: baseScores };
  }

  const connectedCount = Math.max(
    1,
    game.turnOrder.filter((id) => Boolean(players[id])).length,
  );
  const nextPasses = game.consecutivePasses + 1;

  if (nextPasses >= connectedCount) {
    return resolveRoundOutcome(
      room,
      game,
      game.hands,
      game.chain,
      game.leftEnd,
      game.rightEnd,
      'blocked',
      null,
      actorId,
    );
  }

  const activeIdx = game.turnOrder.indexOf(actorId);
  const nextTurnIndex = getNextActiveTurnIndex(
    players,
    game.turnOrder,
    activeIdx >= 0 ? activeIdx : 0,
  );
  const now = Date.now();

  return {
    dominoGame: {
      ...game,
      currentTurnIndex: nextTurnIndex,
      consecutivePasses: nextPasses,
      lastMove: {
        id: `dom_${now}_${Math.random().toString(36).slice(2, 6)}`,
        playerId: actorId,
        effect: 'pass',
        timestamp: now,
      },
    },
    scores: baseScores,
  };
}

export type DominoBotAction =
  | { kind: 'play'; tileId: string; side: DominoSide }
  | { kind: 'draw' }
  | { kind: 'pass' };

export function chooseBestDominoBotAction(
  game: DominoGameState,
  botId: string,
  difficulty: BotDifficulty,
): DominoBotAction | null {
  if (game.phase !== 'playing') return null;

  const hand = game.hands[botId] ?? [];
  const isEmpty = game.chain.length === 0;
  const playable = getPlayableDominoTiles(hand, game.leftEnd, game.rightEnd, isEmpty);

  if (playable.length === 0) {
    if (game.boneyard.length > 0) {
      return { kind: 'draw' };
    }
    return { kind: 'pass' };
  }

  const candidates: { tile: DominoTile; side: DominoSide; score: number }[] = [];

  // Count how many times each pip (0..6) appears in bot's hand
  const pipFreq = [0, 0, 0, 0, 0, 0, 0];
  for (const t of hand) {
    pipFreq[t.a]++;
    if (t.b !== t.a) pipFreq[t.b]++;
  }

  for (const tile of playable) {
    const sides: DominoSide[] = isEmpty
      ? ['right']
      : (() => {
          const fit = getPlayableSidesForTile(tile, game.leftEnd, game.rightEnd, false);
          if (fit === 'both') return ['left', 'right'];
          if (fit === 'left') return ['left'];
          if (fit === 'right') return ['right'];
          return [];
        })();

    for (const side of sides) {
      if (difficulty === 'easy') {
        candidates.push({ tile, side, score: Math.random() * 10 });
        continue;
      }

      let score = getTilePipSum(tile) * 2.2;
      if (tile.a === tile.b) {
        score += 10; // Shed doubles early so we aren't stuck with dead doubles
      }

      // Compute exposed end after playing
      let exposedEnd = tile.b;
      if (!isEmpty && game.leftEnd !== null && game.rightEnd !== null) {
        if (side === 'left') {
          exposedEnd = tile.b === game.leftEnd ? tile.a : tile.b;
        } else {
          exposedEnd = tile.a === game.rightEnd ? tile.b : tile.a;
        }
      }

      // Prefer keeping ends that match more tiles remaining in our hand
      const remainingSamePip = pipFreq[exposedEnd] - (tile.a === exposedEnd ? 1 : 0) - (tile.b === exposedEnd && tile.b !== tile.a ? 1 : 0);
      score += remainingSamePip * (difficulty === 'hard' ? 8 : 5);

      // In teams mode, if partner is low on tiles and hard bot, try to leave favorable end
      if (difficulty === 'hard') {
        const otherEnd = side === 'left' ? game.rightEnd : game.leftEnd;
        if (otherEnd !== null && pipFreq[otherEnd] > 0) {
          score += 3;
        }
      } else {
        score += Math.random() * 6;
      }

      candidates.push({ tile, side, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  if (!best) return null;
  return { kind: 'play', tileId: best.tile.id, side: best.side };
}
