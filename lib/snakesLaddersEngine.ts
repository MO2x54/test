import {
  DEFAULT_SNAKES_SETTINGS,
  LADDER_MAP,
  SNAKE_MAP,
} from '../data/snakesLaddersBoard';
import type {
  Player,
  RoomState,
  SnakesLaddersGameState,
  SnakesLaddersMoveEffect,
  SnakesLaddersSettings,
} from '../types/game';

export const SNAKES_MIN_PLAYERS = 2;
export const SNAKES_WIN_SCORE_BONUS = 20;
export const SNAKES_RUNNER_UP_BONUS = 10;

export function getEffectiveSnakesSettings(room: RoomState): SnakesLaddersSettings {
  return {
    speed: room.snakesSettings?.speed ?? DEFAULT_SNAKES_SETTINGS.speed,
    exactFinish: room.snakesSettings?.exactFinish ?? DEFAULT_SNAKES_SETTINGS.exactFinish,
  };
}

/**
 * Resolves the active turn player ID safely even if previous players disconnected mid-game.
 */
export function getActiveSnakesTurnPlayerId(
  players: Record<string, Player>,
  game: SnakesLaddersGameState,
): string | null {
  const activeIds = Object.keys(players);
  if (activeIds.length === 0) return null;

  const order = game.turnOrder.length > 0 ? game.turnOrder : activeIds;
  const len = order.length;
  const startIdx = ((game.currentTurnIndex % len) + len) % len;

  for (let offset = 0; offset < len; offset++) {
    const candidate = order[(startIdx + offset) % len];
    if (players[candidate]) {
      return candidate;
    }
  }

  // Fallback if everyone in original turnOrder left and new players joined
  return activeIds[0] ?? null;
}

export function createSnakesGamePatch(room: RoomState): {
  snakesGame: SnakesLaddersGameState;
  scores: Record<string, number>;
} {
  const playersList = Object.values(room.players || {}).sort(
    (a, b) => a.joinedAt - b.joinedAt,
  );
  if (playersList.length < SNAKES_MIN_PLAYERS) {
    throw new Error('تحتاج لعبة السلم والثعبان إلى لاعبين على الأقل للبدء.');
  }

  const settings = getEffectiveSnakesSettings(room);
  // Shuffle turn order for fair variety each match
  const shuffledIds = [...playersList.map((p) => p.id)];
  for (let i = shuffledIds.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffledIds[i], shuffledIds[j]] = [shuffledIds[j], shuffledIds[i]];
  }

  const positions: Record<string, number> = {};
  const rollCounts: Record<string, number> = {};
  const laddersClimbed: Record<string, number> = {};
  const snakesBitten: Record<string, number> = {};
  const scores: Record<string, number> = { ...(room.scores ?? {}) };

  for (const p of playersList) {
    positions[p.id] = 0; // Start right before square 1
    rollCounts[p.id] = 0;
    laddersClimbed[p.id] = 0;
    snakesBitten[p.id] = 0;
    if (typeof scores[p.id] !== 'number') {
      scores[p.id] = 0;
    }
  }

  const snakesGame: SnakesLaddersGameState = {
    phase: 'playing',
    speed: settings.speed,
    exactFinish: settings.exactFinish,
    turnOrder: shuffledIds,
    currentTurnIndex: 0,
    positions,
    rollCounts,
    laddersClimbed,
    snakesBitten,
    consecutiveSixes: 0,
    lastMove: null,
    winnerId: null,
    turnCount: 0,
    startedAt: Date.now(),
  };

  return { snakesGame, scores };
}

/**
 * Pure atomic dice roll processor.
 * Computes dice 1..6, exactFinish rule, ladder climbs, snake drops, bonus turn on 6 (capped at 2 in a row),
 * disconnect-safe turn advancement, and winner scoring.
 */
export function applySnakesLaddersRoll(
  room: RoomState,
  game: SnakesLaddersGameState,
  actorId: string,
  forcedDice?: number,
): {
  changed: boolean;
  snakesGame: SnakesLaddersGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'playing') {
    return { changed: false, snakesGame: game, scores: room.scores ?? {} };
  }

  const activePlayerId = getActiveSnakesTurnPlayerId(room.players, game);
  if (!activePlayerId) {
    return { changed: false, snakesGame: game, scores: room.scores ?? {} };
  }

  // Only the active turn holder can roll
  if (actorId !== activePlayerId) {
    return { changed: false, snakesGame: game, scores: room.scores ?? {} };
  }

  // Prune disconnected players from turnOrder while keeping activePlayerId anchored
  const activeTurnOrder = game.turnOrder.filter((id) => Boolean(room.players[id]));
  for (const pid of Object.keys(room.players)) {
    if (!activeTurnOrder.includes(pid)) {
      activeTurnOrder.push(pid);
    }
  }
  const activeIdx = Math.max(0, activeTurnOrder.indexOf(activePlayerId));

  const diceValue =
    typeof forcedDice === 'number' && forcedDice >= 1 && forcedDice <= 6
      ? Math.round(forcedDice)
      : Math.floor(Math.random() * 6) + 1;

  const fromSquare = game.positions[activePlayerId] ?? 0;
  let landedSquare = fromSquare + diceValue;
  let finalSquare = landedSquare;
  let effect: SnakesLaddersMoveEffect = 'none';

  const nextLaddersClimbed = { ...game.laddersClimbed };
  const nextSnakesBitten = { ...game.snakesBitten };

  if (landedSquare > 100) {
    if (game.exactFinish) {
      // Exact 100 required: stay on current square
      landedSquare = fromSquare;
      finalSquare = fromSquare;
      effect = 'bounce';
    } else {
      // Any roll reaching or exceeding 100 lands on 100 and wins
      landedSquare = 100;
      finalSquare = 100;
    }
  }

  if (effect !== 'bounce') {
    if (LADDER_MAP[landedSquare]) {
      finalSquare = LADDER_MAP[landedSquare];
      effect = 'ladder';
      nextLaddersClimbed[activePlayerId] = (nextLaddersClimbed[activePlayerId] ?? 0) + 1;
    } else if (SNAKE_MAP[landedSquare]) {
      finalSquare = SNAKE_MAP[landedSquare];
      effect = 'snake';
      nextSnakesBitten[activePlayerId] = (nextSnakesBitten[activePlayerId] ?? 0) + 1;
    }
  }

  const didWin = finalSquare >= 100;
  if (didWin) {
    finalSquare = 100;
    effect = 'win';
  }

  const nextPositions: Record<string, number> = {
    ...game.positions,
    [activePlayerId]: finalSquare,
  };
  const nextRollCounts: Record<string, number> = {
    ...game.rollCounts,
    [activePlayerId]: (game.rollCounts[activePlayerId] ?? 0) + 1,
  };

  // Bonus turn on rolling 6 (unless already rolled two 6s in a row or won)
  const canGrantExtraTurn = !didWin && diceValue === 6 && game.consecutiveSixes < 2;
  const nextConsecutiveSixes = canGrantExtraTurn ? game.consecutiveSixes + 1 : 0;
  const nextTurnIndex = canGrantExtraTurn
    ? activeIdx
    : (activeIdx + 1) % Math.max(1, activeTurnOrder.length);

  const now = Date.now();
  const moveId = `sl_${game.turnCount + 1}_${now}_${Math.random().toString(36).slice(2, 5)}`;

  const nextScores: Record<string, number> = { ...(room.scores ?? {}) };
  if (didWin) {
    nextScores[activePlayerId] = (nextScores[activePlayerId] ?? 0) + SNAKES_WIN_SCORE_BONUS;
    // Award runner-up bonus to highest-positioned non-winner
    const othersSorted = activeTurnOrder
      .filter((id) => id !== activePlayerId)
      .sort((a, b) => (nextPositions[b] ?? 0) - (nextPositions[a] ?? 0));
    if (othersSorted[0] && (nextPositions[othersSorted[0]] ?? 0) > 0) {
      nextScores[othersSorted[0]] =
        (nextScores[othersSorted[0]] ?? 0) + SNAKES_RUNNER_UP_BONUS;
    }
  }

  const nextGame: SnakesLaddersGameState = {
    ...game,
    phase: didWin ? 'finished' : 'playing',
    turnOrder: activeTurnOrder,
    currentTurnIndex: nextTurnIndex,
    positions: nextPositions,
    rollCounts: nextRollCounts,
    laddersClimbed: nextLaddersClimbed,
    snakesBitten: nextSnakesBitten,
    consecutiveSixes: nextConsecutiveSixes,
    lastMove: {
      id: moveId,
      playerId: activePlayerId,
      diceValue,
      fromSquare,
      landedSquare,
      finalSquare,
      effect,
      extraTurn: canGrantExtraTurn,
      timestamp: now,
    },
    winnerId: didWin ? activePlayerId : null,
    turnCount: game.turnCount + 1,
  };

  return {
    changed: true,
    snakesGame: nextGame,
    scores: nextScores,
  };
}
