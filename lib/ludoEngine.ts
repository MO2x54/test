import {
  getMainTrackIndexForProgress,
  LUDO_HOME_PROGRESS,
  LUDO_SAFE_TRACK_INDICES,
  LUDO_START_TRACK_INDEX,
  LUDO_TOTAL_MAIN_TILES,
} from '../data/ludoBoard';
import type {
  BotDifficulty,
  LudoColor,
  LudoGameState,
  LudoMoveEffect,
  Player,
  RoomState,
} from '../types/game';

export const LUDO_MIN_PLAYERS = 2;
export const LUDO_MAX_PLAYERS = 4;

export function getColorsForLudoCount(count: number): LudoColor[] {
  if (count <= 2) return ['red', 'yellow'];
  if (count === 3) return ['red', 'green', 'yellow'];
  return ['red', 'green', 'yellow', 'blue'];
}

export function getActiveLudoTurnPlayerId(
  players: Record<string, Player>,
  game: LudoGameState,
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

export function getMovableLudoPieceIndices(
  pieces: [number, number, number, number],
  diceValue: number,
): number[] {
  const movable: number[] = [];
  for (let i = 0; i < 4; i++) {
    const progress = pieces[i];
    if (progress === -1) {
      if (diceValue === 6) movable.push(i);
    } else if (progress >= 0 && progress < LUDO_HOME_PROGRESS) {
      if (progress + diceValue <= LUDO_HOME_PROGRESS) {
        movable.push(i);
      }
    }
  }
  return movable;
}

export function createLudoGamePatch(room: RoomState): {
  ludoGame: LudoGameState;
} {
  const playersList = Object.values(room.players ?? {});
  for (let i = playersList.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [playersList[i], playersList[j]] = [playersList[j], playersList[i]];
  }

  const activePlayers = playersList.slice(0, LUDO_MAX_PLAYERS);
  const turnOrder = activePlayers.map((p) => p.id);
  const colors = getColorsForLudoCount(turnOrder.length);

  const playerColors: Record<string, LudoColor> = {};
  const pieces: Record<string, [number, number, number, number]> = {};
  const capturesCount: Record<string, number> = {};
  const rollCounts: Record<string, number> = {};

  turnOrder.forEach((id, idx) => {
    playerColors[id] = colors[idx] ?? 'red';
    pieces[id] = [-1, -1, -1, -1];
    capturesCount[id] = 0;
    rollCounts[id] = 0;
  });

  const now = Date.now();

  return {
    ludoGame: {
      phase: 'playing',
      turnOrder,
      playerColors,
      currentTurnIndex: 0,
      turnStage: 'roll',
      lastDiceValue: null,
      pieces,
      capturesCount,
      rollCounts,
      consecutiveSixes: 0,
      lastMove: null,
      winnerId: null,
      turnCount: 0,
      startedAt: now,
    },
  };
}

export function applyLudoRoll(
  room: RoomState,
  game: LudoGameState,
  actorId: string,
  forcedDice?: number,
): {
  ludoGame: LudoGameState;
  scores: Record<string, number>;
} {
  const baseScores = { ...(room.scores ?? {}) };
  if (game.phase !== 'playing' || game.turnStage !== 'roll') {
    return { ludoGame: game, scores: baseScores };
  }

  const players = room.players ?? {};
  const activePlayerId = getActiveLudoTurnPlayerId(players, game);
  if (!activePlayerId || activePlayerId !== actorId) {
    return { ludoGame: game, scores: baseScores };
  }

  const activeIdx = game.turnOrder.indexOf(activePlayerId);
  const effectiveIdx = activeIdx >= 0 ? activeIdx : 0;
  const color = game.playerColors[actorId] ?? 'red';
  const diceValue =
    typeof forcedDice === 'number' && forcedDice >= 1 && forcedDice <= 6
      ? forcedDice
      : Math.floor(Math.random() * 6) + 1;

  const nextRollCounts = {
    ...game.rollCounts,
    [actorId]: (game.rollCounts[actorId] ?? 0) + 1,
  };
  const nextConsecutiveSixes = diceValue === 6 ? game.consecutiveSixes + 1 : 0;
  const now = Date.now();

  // Official Ludo rule: 3 consecutive sixes forfeits turn
  if (nextConsecutiveSixes >= 3) {
    const nextTurnIndex = getNextActiveTurnIndex(players, game.turnOrder, effectiveIdx);
    return {
      ludoGame: {
        ...game,
        currentTurnIndex: nextTurnIndex,
        turnStage: 'roll',
        lastDiceValue: diceValue,
        rollCounts: nextRollCounts,
        consecutiveSixes: 0,
        turnCount: game.turnCount + 1,
        lastMove: {
          id: `ludo_${now}_${Math.random().toString(36).slice(2, 6)}`,
          playerId: actorId,
          color,
          diceValue,
          pieceIndex: -1,
          fromProgress: -1,
          toProgress: -1,
          effect: 'triple-six',
          extraTurn: false,
          timestamp: now,
        },
      },
      scores: baseScores,
    };
  }

  const playerPieces = game.pieces[actorId] ?? [-1, -1, -1, -1];
  const movableIndices = getMovableLudoPieceIndices(playerPieces, diceValue);

  // No legal moves: pass turn immediately
  if (movableIndices.length === 0) {
    const nextTurnIndex = getNextActiveTurnIndex(players, game.turnOrder, effectiveIdx);
    return {
      ludoGame: {
        ...game,
        currentTurnIndex: nextTurnIndex,
        turnStage: 'roll',
        lastDiceValue: diceValue,
        rollCounts: nextRollCounts,
        consecutiveSixes: 0,
        turnCount: game.turnCount + 1,
        lastMove: {
          id: `ludo_${now}_${Math.random().toString(36).slice(2, 6)}`,
          playerId: actorId,
          color,
          diceValue,
          pieceIndex: -1,
          fromProgress: -1,
          toProgress: -1,
          effect: 'no-moves',
          extraTurn: false,
          timestamp: now,
        },
      },
      scores: baseScores,
    };
  }

  // Auto-move if there's only 1 movable piece OR all movable pieces share the exact same progress (e.g. all in base)
  const firstProgress = playerPieces[movableIndices[0]];
  const allIdenticalProgress = movableIndices.every((idx) => playerPieces[idx] === firstProgress);

  if (movableIndices.length === 1 || allIdenticalProgress) {
    const preparedGame: LudoGameState = {
      ...game,
      currentTurnIndex: effectiveIdx,
      turnStage: 'choose-piece',
      lastDiceValue: diceValue,
      rollCounts: nextRollCounts,
      consecutiveSixes: nextConsecutiveSixes,
    };
    return applyLudoMovePiece(room, preparedGame, actorId, movableIndices[0]);
  }

  // Otherwise let player/bot choose which piece to move
  return {
    ludoGame: {
      ...game,
      currentTurnIndex: effectiveIdx,
      turnStage: 'choose-piece',
      lastDiceValue: diceValue,
      rollCounts: nextRollCounts,
      consecutiveSixes: nextConsecutiveSixes,
    },
    scores: baseScores,
  };
}

export function applyLudoMovePiece(
  room: RoomState,
  game: LudoGameState,
  actorId: string,
  pieceIndex: number,
): {
  ludoGame: LudoGameState;
  scores: Record<string, number>;
} {
  const baseScores = { ...(room.scores ?? {}) };
  if (game.phase !== 'playing' || game.turnStage !== 'choose-piece' || game.lastDiceValue === null) {
    return { ludoGame: game, scores: baseScores };
  }

  const players = room.players ?? {};
  const activePlayerId = getActiveLudoTurnPlayerId(players, game);
  if (!activePlayerId || activePlayerId !== actorId) {
    return { ludoGame: game, scores: baseScores };
  }

  const diceValue = game.lastDiceValue;
  const currentPieces = [...(game.pieces[actorId] ?? [-1, -1, -1, -1])] as [
    number,
    number,
    number,
    number,
  ];
  const movableIndices = getMovableLudoPieceIndices(currentPieces, diceValue);
  if (!movableIndices.includes(pieceIndex)) {
    return { ludoGame: game, scores: baseScores };
  }

  const color = game.playerColors[actorId] ?? 'red';
  const fromProgress = currentPieces[pieceIndex];
  const toProgress = fromProgress === -1 ? 0 : fromProgress + diceValue;
  currentPieces[pieceIndex] = toProgress;

  const nextPieces: Record<string, [number, number, number, number]> = {
    ...game.pieces,
    [actorId]: currentPieces,
  };

  // Check captures on non-safe main track squares (progress 0..50)
  const capturedTargets: { playerId: string; color: LudoColor; pieceIndex: number }[] = [];
  if (toProgress >= 0 && toProgress <= 50) {
    const landedTrackIdx = getMainTrackIndexForProgress(color, toProgress);
    if (landedTrackIdx !== null && !LUDO_SAFE_TRACK_INDICES.has(landedTrackIdx)) {
      for (const otherId of game.turnOrder) {
        if (otherId === actorId) continue;
        const otherColor = game.playerColors[otherId];
        if (!otherColor) continue;
        const otherPieces = [...(nextPieces[otherId] ?? [-1, -1, -1, -1])] as [
          number,
          number,
          number,
          number,
        ];
        let changedOther = false;
        for (let idx = 0; idx < 4; idx++) {
          const oppProgress = otherPieces[idx];
          if (oppProgress >= 0 && oppProgress <= 50) {
            const oppTrackIdx = getMainTrackIndexForProgress(otherColor, oppProgress);
            if (oppTrackIdx === landedTrackIdx) {
              otherPieces[idx] = -1;
              changedOther = true;
              capturedTargets.push({
                playerId: otherId,
                color: otherColor,
                pieceIndex: idx,
              });
            }
          }
        }
        if (changedOther) {
          nextPieces[otherId] = otherPieces;
        }
      }
    }
  }

  const didCapture = capturedTargets.length > 0;
  const reachedHome = toProgress === LUDO_HOME_PROGRESS;
  const didWin = currentPieces.every((p) => p === LUDO_HOME_PROGRESS);

  let effect: LudoMoveEffect = 'move';
  if (didWin) {
    effect = 'win';
  } else if (didCapture) {
    effect = 'capture';
  } else if (reachedHome) {
    effect = 'home';
  } else if (fromProgress === -1) {
    effect = 'deploy';
  }

  const extraTurn = !didWin && (diceValue === 6 || didCapture || reachedHome);
  const activeIdx = game.turnOrder.indexOf(actorId);
  const effectiveIdx = activeIdx >= 0 ? activeIdx : 0;
  const nextTurnIndex = extraTurn
    ? effectiveIdx
    : getNextActiveTurnIndex(players, game.turnOrder, effectiveIdx);

  const nextCapturesCount = {
    ...game.capturesCount,
    [actorId]: (game.capturesCount[actorId] ?? 0) + capturedTargets.length,
  };

  if (didWin) {
    baseScores[actorId] = (baseScores[actorId] ?? 0) + 25;
    const runnerUp = game.turnOrder
      .filter((id) => id !== actorId && Boolean(players[id]))
      .sort((a, b) => {
        const sumA = (nextPieces[a] ?? [-1, -1, -1, -1]).reduce(
          (acc, p) => acc + (p < 0 ? 0 : p + 1),
          0,
        );
        const sumB = (nextPieces[b] ?? [-1, -1, -1, -1]).reduce(
          (acc, p) => acc + (p < 0 ? 0 : p + 1),
          0,
        );
        return sumB - sumA;
      })[0];
    if (runnerUp) {
      baseScores[runnerUp] = (baseScores[runnerUp] ?? 0) + 10;
    }
  }

  const now = Date.now();
  return {
    ludoGame: {
      ...game,
      phase: didWin ? 'finished' : 'playing',
      currentTurnIndex: nextTurnIndex,
      turnStage: 'roll',
      pieces: nextPieces,
      capturesCount: nextCapturesCount,
      consecutiveSixes: diceValue === 6 && !didWin ? game.consecutiveSixes : 0,
      winnerId: didWin ? actorId : null,
      turnCount: game.turnCount + 1,
      lastMove: {
        id: `ludo_${now}_${Math.random().toString(36).slice(2, 6)}`,
        playerId: actorId,
        color,
        diceValue,
        pieceIndex,
        fromProgress,
        toProgress,
        effect,
        extraTurn,
        capturedTargets: capturedTargets.length > 0 ? capturedTargets : undefined,
        timestamp: now,
      },
    },
    scores: baseScores,
  };
}

/**
 * Smart bot piece selector scaled by difficulty
 */
export function chooseBestLudoMove(
  room: RoomState,
  game: LudoGameState,
  botId: string,
  difficulty: BotDifficulty,
): number | null {
  const diceValue = game.lastDiceValue;
  if (diceValue === null) return null;

  const pieces = game.pieces[botId] ?? [-1, -1, -1, -1];
  const movable = getMovableLudoPieceIndices(pieces, diceValue);
  if (movable.length === 0) return null;
  if (movable.length === 1) return movable[0];

  if (difficulty === 'easy') {
    return movable[Math.floor(Math.random() * movable.length)];
  }

  const botColor = game.playerColors[botId] ?? 'red';
  let bestIdx = movable[0];
  let bestScore = -Infinity;

  for (const idx of movable) {
    const fromP = pieces[idx];
    const toP = fromP === -1 ? 0 : fromP + diceValue;
    let score = 0;

    // 1. Entering Home exact roll
    if (toP === LUDO_HOME_PROGRESS) {
      score += 120;
    }

    // 2. Deploying out of base on 6
    if (fromP === -1) {
      score += 65;
    }

    // 3. Entering safe home stretch (51..55)
    if (fromP <= 50 && toP >= 51 && toP < LUDO_HOME_PROGRESS) {
      score += 75;
    }

    // 4. Capturing an opponent piece on main track
    if (toP >= 0 && toP <= 50) {
      const targetTrack = getMainTrackIndexForProgress(botColor, toP);
      if (targetTrack !== null) {
        const isSafe = LUDO_SAFE_TRACK_INDICES.has(targetTrack);
        if (!isSafe) {
          for (const otherId of game.turnOrder) {
            if (otherId === botId) continue;
            const otherColor = game.playerColors[otherId];
            if (!otherColor) continue;
            const oppPieces = game.pieces[otherId] ?? [-1, -1, -1, -1];
            const hits = oppPieces.filter(
              (op) =>
                op >= 0 &&
                op <= 50 &&
                getMainTrackIndexForProgress(otherColor, op) === targetTrack,
            ).length;
            if (hits > 0) {
              score += 105 * hits;
            }
          }
        } else {
          score += 32; // Landing on a safe zone
        }

        // Check danger behind target square (1..6 steps behind) for hard bots
        if (difficulty === 'hard' && !isSafe) {
          let dangerScore = 0;
          for (const otherId of game.turnOrder) {
            if (otherId === botId) continue;
            const otherColor = game.playerColors[otherId];
            if (!otherColor) continue;
            const oppPieces = game.pieces[otherId] ?? [-1, -1, -1, -1];
            for (const op of oppPieces) {
              if (op >= 0 && op <= 50) {
                const oppTrack = getMainTrackIndexForProgress(otherColor, op);
                if (oppTrack !== null) {
                  const dist =
                    (targetTrack - oppTrack + LUDO_TOTAL_MAIN_TILES) %
                    LUDO_TOTAL_MAIN_TILES;
                  if (dist >= 1 && dist <= 6) {
                    dangerScore += 18;
                  }
                }
              }
            }
          }
          score -= dangerScore;
        }
      }
    }

    // 5. Leaving a safe zone when not forced is slightly discouraged if another good move exists
    if (fromP >= 0 && fromP <= 50) {
      const fromTrack = getMainTrackIndexForProgress(botColor, fromP);
      if (fromTrack !== null && LUDO_SAFE_TRACK_INDICES.has(fromTrack)) {
        score -= 12;
      }
      // Bonus for escaping danger behind current square
      if (difficulty === 'hard' && fromTrack !== null) {
        const startTrack = LUDO_START_TRACK_INDEX[botColor];
        if (fromTrack === startTrack) {
          // Moving off start frees space
          score += 4;
        }
      }
    }

    // 6. Prefer advancing further pieces slightly
    score += Math.max(0, toP) * 0.45;
    if (difficulty === 'medium') {
      score += Math.random() * 14;
    } else {
      score += Math.random() * 3;
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }

  return bestIdx;
}
