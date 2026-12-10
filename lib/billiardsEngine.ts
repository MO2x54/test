import type {
  BilliardsActiveShot,
  BilliardsBallState,
  BilliardsGameState,
  BilliardsGroup,
  BilliardsMode,
  BilliardsSettings,
  BilliardsShotSummary,
  BilliardsSpeedDuration,
  BotDifficulty,
  Player,
  RoomState,
} from '../types/game';
import {
  BILLIARDS_BALL_RADIUS,
  BILLIARDS_HEAD_STRING_X,
  BILLIARDS_POCKETS,
  BILLIARDS_TABLE_H,
  BILLIARDS_TABLE_W,
  createInitialBallsForMode,
  findSpotForResottedBall,
  findValidCueBallSpot,
  isValidCueBallPlacement,
  roundCoord,
  simulateBilliardsShot,
} from './billiardsPhysics';

export const DEFAULT_BILLIARDS_SETTINGS: BilliardsSettings = {
  mode: 'eight-ball',
  speedDurationSec: 90,
};

export interface BilliardsModeMeta {
  id: BilliardsMode;
  label: string;
  shortDesc: string;
  minPlayers: number;
}

export const BILLIARDS_MODES: BilliardsModeMeta[] = [
  {
    id: 'eight-ball',
    label: '8-Ball (كلاسيك)',
    shortDesc: 'كاملة ومخططة ثم الكرة السوداء رقم 8',
    minPlayers: 2,
  },
  {
    id: 'nine-ball',
    label: '9-Ball',
    shortDesc: 'لمس الكرة الأقل رقماً والفوز بالكرة 9',
    minPlayers: 2,
  },
  {
    id: 'speed-pool',
    label: 'تحدي النقاط / الوقت',
    shortDesc: 'أكبر عدد كرات قبل انتهاء الوقت بأقل ضربات',
    minPlayers: 1,
  },
];

export const BILLIARDS_SPEED_DURATIONS: BilliardsSpeedDuration[] = [60, 90, 120];

export function getBilliardsMinPlayers(
  settings?: Partial<BilliardsSettings> | null,
): number {
  return settings?.mode === 'speed-pool' ? 1 : 2;
}

export function normalizeBilliardsSettings(
  raw?: Partial<BilliardsSettings> | null,
): BilliardsSettings {
  const mode: BilliardsMode =
    raw?.mode === 'nine-ball' || raw?.mode === 'speed-pool'
      ? raw.mode
      : 'eight-ball';
  const speedDurationSec: BilliardsSpeedDuration =
    raw?.speedDurationSec === 60 || raw?.speedDurationSec === 120
      ? raw.speedDurationSec
      : 90;
  return { mode, speedDurationSec };
}

export function normalizeBilliardsGame(
  raw: Partial<BilliardsGameState> | null | undefined,
): BilliardsGameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const mode: BilliardsMode =
    raw.mode === 'nine-ball' || raw.mode === 'speed-pool'
      ? raw.mode
      : 'eight-ball';
  const speedDurationSec: BilliardsSpeedDuration =
    raw.speedDurationSec === 60 || raw.speedDurationSec === 120
      ? raw.speedDurationSec
      : 90;

  return {
    mode,
    speedDurationSec,
    phase: raw.phase === 'finished' ? 'finished' : 'playing',
    playerOrder: Array.isArray(raw.playerOrder) ? raw.playerOrder : [],
    turnPlayerId: raw.turnPlayerId ?? '',
    isBreakShot: Boolean(raw.isBreakShot),
    ballInHand: Boolean(raw.ballInHand),
    balls: Array.isArray(raw.balls) ? raw.balls : createInitialBallsForMode(mode),
    playerGroups: raw.playerGroups ?? {},
    playerScores: raw.playerScores ?? {},
    playerShots: raw.playerShots ?? {},
    playerPottedCount: raw.playerPottedCount ?? {},
    playerStreaks: raw.playerStreaks ?? {},
    activeShot: raw.activeShot ?? null,
    lastShotSummary: raw.lastShotSummary ?? null,
    timerEnabled:
      typeof raw.timerEnabled === 'boolean'
        ? raw.timerEnabled
        : mode === 'speed-pool',
    endsAt: typeof raw.endsAt === 'number' ? raw.endsAt : null,
    winnerId: raw.winnerId ?? null,
    winReason: raw.winReason ?? null,
    shotCount: typeof raw.shotCount === 'number' ? raw.shotCount : 0,
    startedAt: typeof raw.startedAt === 'number' ? raw.startedAt : Date.now(),
  };
}

export function getBallGroup(ballNumber: number): BilliardsGroup | null {
  if (ballNumber >= 1 && ballNumber <= 7) return 'solids';
  if (ballNumber >= 9 && ballNumber <= 15) return 'stripes';
  return null;
}

export function getLowestObjectBallNumber(
  balls: BilliardsBallState[],
  maxBall = 15,
): number | null {
  let min: number | null = null;
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (b.number === 0 || b.pocketed || b.number > maxBall) continue;
    if (min === null || b.number < min) {
      min = b.number;
    }
  }
  return min;
}

export function getEightBallTargetNumbers(
  game: BilliardsGameState,
  playerId: string,
): number[] {
  const group = game.playerGroups?.[playerId];
  const unpocketed = game.balls.filter((b) => b.number !== 0 && !b.pocketed);

  if (!group) {
    // Open table: any non-8 ball is legal
    const nonEight = unpocketed.filter((b) => b.number !== 8).map((b) => b.number);
    return nonEight.length > 0 ? nonEight : [8];
  }

  const ownBalls = unpocketed
    .filter((b) => getBallGroup(b.number) === group)
    .map((b) => b.number);
  if (ownBalls.length > 0) {
    return ownBalls;
  }
  // Group is cleared -> 8-ball is the legal target!
  return unpocketed.some((b) => b.number === 8) ? [8] : [];
}

function pickNextTurnPlayerId(
  playerOrder: string[],
  currentPlayerId: string,
  players?: Record<string, Player>,
): string {
  const active = players
    ? playerOrder.filter((id) => Boolean(players[id]))
    : playerOrder;
  const list = active.length > 0 ? active : playerOrder;
  if (list.length === 0) return currentPlayerId;
  const idx = list.indexOf(currentPlayerId);
  if (idx === -1) return list[0];
  return list[(idx + 1) % list.length];
}

export function createBilliardsGamePatch(
  room: RoomState,
  nowMs = Date.now(),
): {
  billiardsSettings: BilliardsSettings;
  billiardsGame: BilliardsGameState;
} {
  const settings = normalizeBilliardsSettings(room.billiardsSettings);
  const allPlayers = Object.values(room.players ?? {}).sort(
    (a, b) => a.joinedAt - b.joinedAt,
  );
  const playerOrder = allPlayers.map((p) => p.id);

  const playerScores: Record<string, number> = {};
  const playerShots: Record<string, number> = {};
  const playerPottedCount: Record<string, number> = {};
  const playerStreaks: Record<string, number> = {};
  for (const id of playerOrder) {
    playerScores[id] = 0;
    playerShots[id] = 0;
    playerPottedCount[id] = 0;
    playerStreaks[id] = 0;
  }

  const isSpeed = settings.mode === 'speed-pool';
  const billiardsGame: BilliardsGameState = {
    mode: settings.mode,
    speedDurationSec: settings.speedDurationSec,
    phase: 'playing',
    playerOrder,
    turnPlayerId: playerOrder[0] ?? room.hostId,
    isBreakShot: true,
    ballInHand: false,
    balls: createInitialBallsForMode(settings.mode),
    playerGroups: {},
    playerScores,
    playerShots,
    playerPottedCount,
    playerStreaks,
    activeShot: null,
    lastShotSummary: null,
    timerEnabled: isSpeed,
    endsAt: isSpeed ? nowMs + settings.speedDurationSec * 1000 : null,
    winnerId: null,
    winReason: null,
    shotCount: 0,
    startedAt: nowMs,
  };

  return {
    billiardsSettings: settings,
    billiardsGame,
  };
}

export function applyBilliardsCueBallPlacement(
  game: BilliardsGameState,
  playerId: string,
  x: number,
  y: number,
): BilliardsGameState {
  if (game.phase !== 'playing' || game.activeShot) return game;
  if (game.turnPlayerId !== playerId || !game.ballInHand) return game;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return game;

  const spot = isValidCueBallPlacement(game.balls, x, y)
    ? { x: roundCoord(x), y: roundCoord(y) }
    : findValidCueBallSpot(game.balls, x, y);

  const nextBalls = game.balls.map((b) =>
    b.number === 0 ? { ...b, x: spot.x, y: spot.y, pocketed: false } : b,
  );

  return {
    ...game,
    balls: nextBalls,
  };
}

export function applyBilliardsShotStart(
  room: RoomState,
  game: BilliardsGameState,
  playerId: string,
  payload: {
    angle: number;
    power: number;
    cueStartX: number;
    cueStartY: number;
  },
  nowMs = Date.now(),
): BilliardsGameState {
  if (game.phase !== 'playing' || game.activeShot) return game;
  if (game.turnPlayerId !== playerId) return game;
  if (!room.players?.[playerId]) return game;

  const angle = Number.isFinite(payload.angle) ? payload.angle : 0;
  const power = Number.isFinite(payload.power)
    ? Math.max(0.06, Math.min(1, payload.power))
    : 0.45;

  const currentCue = game.balls.find((b) => b.number === 0);
  let cueX = currentCue && !currentCue.pocketed ? currentCue.x : BILLIARDS_HEAD_STRING_X;
  let cueY = currentCue && !currentCue.pocketed ? currentCue.y : BILLIARDS_TABLE_H / 2;

  if (game.ballInHand) {
    const valid = isValidCueBallPlacement(
      game.balls,
      payload.cueStartX,
      payload.cueStartY,
    );
    const chosen = valid
      ? { x: roundCoord(payload.cueStartX), y: roundCoord(payload.cueStartY) }
      : findValidCueBallSpot(game.balls, cueX, cueY);
    cueX = chosen.x;
    cueY = chosen.y;
  }

  const normalizedBalls = game.balls.map((b) =>
    b.number === 0 ? { ...b, x: cueX, y: cueY, pocketed: false } : b,
  );

  const sim = simulateBilliardsShot(normalizedBalls, {
    angle,
    power,
    cueStartX: cueX,
    cueStartY: cueY,
  });

  const activeShot: BilliardsActiveShot = {
    id: `shot_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
    shooterId: playerId,
    angle: Math.round(angle * 10000) / 10000,
    power: Math.round(power * 1000) / 1000,
    cueStartX: cueX,
    cueStartY: cueY,
    firedAt: nowMs,
    simDurationMs: sim.simDurationMs,
  };

  return {
    ...game,
    balls: normalizedBalls,
    activeShot,
  };
}

export function applyBilliardsShotCommit(
  room: RoomState,
  game: BilliardsGameState,
  shotId: string,
  nowMs = Date.now(),
): {
  billiardsGame: BilliardsGameState;
  scores?: Record<string, number>;
} {
  if (game.phase !== 'playing' || !game.activeShot) {
    return { billiardsGame: game };
  }
  if (game.activeShot.id !== shotId) {
    return { billiardsGame: game };
  }

  const shot = game.activeShot;
  const shooterId = shot.shooterId;
  const shooterName = room.players?.[shooterId]?.name ?? 'لاعب';
  const sim = simulateBilliardsShot(game.balls, {
    angle: shot.angle,
    power: shot.power,
    cueStartX: shot.cueStartX,
    cueStartY: shot.cueStartY,
  });

  const pocketedNumbers = sim.pocketedEvents.map((e) => e.number);
  const cueScratched = pocketedNumbers.includes(0);
  const pocketedObjectNums = pocketedNumbers.filter((n) => n !== 0);

  let nextBalls = sim.settledBalls.map((b) => ({ ...b }));
  const nextGroups: Record<string, BilliardsGroup> = {
    ...(game.playerGroups ?? {}),
  };
  const nextScores = { ...(game.playerScores ?? {}) };
  const nextShots = { ...(game.playerShots ?? {}) };
  const nextPotted = { ...(game.playerPottedCount ?? {}) };
  const nextStreaks = { ...(game.playerStreaks ?? {}) };

  nextShots[shooterId] = (nextShots[shooterId] ?? 0) + 1;

  let foul = false;
  let foulReason: string | null = null;
  let nextBallInHand = false;
  let keepTurn = false;
  let assignedGroup: BilliardsGroup | null = null;
  let winnerId: string | null = null;
  let winReason: string | null = null;
  let pointsDelta = 0;

  if (game.mode === 'eight-ball') {
    const shooterGroup = nextGroups[shooterId] ?? null;
    const preShotLegalTargets = getEightBallTargetNumbers(game, shooterId);
    const eightClearedBeforeShot =
      Boolean(shooterGroup) &&
      !game.balls.some(
        (b) => !b.pocketed && getBallGroup(b.number) === shooterGroup,
      );

    if (cueScratched) {
      foul = true;
      foulReason = 'سقطت الكرة البيضاء (فاول)';
    } else if (sim.firstHitNumber === null) {
      foul = true;
      foulReason = 'لم تلمس الكرة البيضاء أي كرة';
    } else if (!game.isBreakShot) {
      if (!preShotLegalTargets.includes(sim.firstHitNumber)) {
        foul = true;
        if (sim.firstHitNumber === 8) {
          foulReason = 'تم لمس الكرة رقم 8 قبل إنهاء المجموعة';
        } else {
          foulReason = 'تم لمس كرة الخصم أولاً (فاول)';
        }
      }
    }

    const eightPotted = pocketedObjectNums.includes(8);
    if (eightPotted) {
      if (game.isBreakShot) {
        // Re-spot 8-ball on the break so break never causes an accidental instant loss
        const spot8 = findSpotForResottedBall(nextBalls, 8);
        nextBalls = nextBalls.map((b) =>
          b.number === 8 ? { ...b, x: spot8.x, y: spot8.y, pocketed: false } : b,
        );
        if (foul) {
          nextBallInHand = true;
        } else {
          keepTurn = pocketedObjectNums.some((n) => n !== 8);
        }
      } else if (eightClearedBeforeShot && !foul) {
        // Legal 8-ball pot -> shooter wins!
        winnerId = shooterId;
        winReason = `أسقط ${shooterName} الكرة السوداء رقم 8 بشكل قانوني!`;
        nextPotted[shooterId] = (nextPotted[shooterId] ?? 0) + pocketedObjectNums.length;
        nextScores[shooterId] = (nextScores[shooterId] ?? 0) + 100;
        pointsDelta = 100;
      } else {
        // Illegal early 8-ball pot or scratched on the 8-ball -> opponent wins!
        const opponentId = pickNextTurnPlayerId(
          game.playerOrder,
          shooterId,
          room.players,
        );
        winnerId = opponentId !== shooterId ? opponentId : null;
        const winnerName = winnerId
          ? room.players?.[winnerId]?.name ?? 'المنافس'
          : 'المنافس';
        winReason = foul
          ? `فوز ${winnerName} بسبب خطأ على الكرة رقم 8`
          : `فوز ${winnerName} بعد إسقاط الكرة رقم 8 مبكراً`;
        foul = true;
        if (!foulReason) {
          foulReason = 'إسقاط الكرة رقم 8 قبل أوانها';
        }
        if (winnerId) {
          nextScores[winnerId] = (nextScores[winnerId] ?? 0) + 100;
        }
      }
    } else {
      // Assign Solids / Stripes on first non-break legal object pot when open
      if (!game.isBreakShot && !foul && !shooterGroup && pocketedObjectNums.length > 0) {
        const firstNonEight = pocketedObjectNums.find((n) => n !== 8);
        const pickedGroup = firstNonEight ? getBallGroup(firstNonEight) : null;
        if (pickedGroup) {
          assignedGroup = pickedGroup;
          const oppGroup: BilliardsGroup =
            pickedGroup === 'solids' ? 'stripes' : 'solids';
          nextGroups[shooterId] = pickedGroup;
          for (const pid of game.playerOrder) {
            if (pid !== shooterId && !nextGroups[pid]) {
              nextGroups[pid] = oppGroup;
            }
          }
        }
      }

      if (foul) {
        nextBallInHand = true;
        keepTurn = false;
      } else if (game.isBreakShot) {
        keepTurn = pocketedObjectNums.length > 0;
      } else {
        const effectiveGroup = nextGroups[shooterId] ?? null;
        if (!effectiveGroup) {
          keepTurn = pocketedObjectNums.length > 0;
        } else {
          keepTurn = pocketedObjectNums.some(
            (n) => getBallGroup(n) === effectiveGroup,
          );
        }
      }

      if (!foul && pocketedObjectNums.length > 0) {
        const effectiveGroup = nextGroups[shooterId] ?? null;
        const ownPotted = effectiveGroup
          ? pocketedObjectNums.filter((n) => getBallGroup(n) === effectiveGroup)
              .length
          : pocketedObjectNums.length;
        nextPotted[shooterId] = (nextPotted[shooterId] ?? 0) + ownPotted;
        pointsDelta = ownPotted * 15;
        nextScores[shooterId] = (nextScores[shooterId] ?? 0) + pointsDelta;
      }
    }
  } else if (game.mode === 'nine-ball') {
    const lowestTarget = getLowestObjectBallNumber(game.balls, 9);

    if (cueScratched) {
      foul = true;
      foulReason = 'سقطت الكرة البيضاء (فاول)';
    } else if (sim.firstHitNumber === null) {
      foul = true;
      foulReason = 'لم تلمس الكرة البيضاء أي كرة';
    } else if (lowestTarget !== null && sim.firstHitNumber !== lowestTarget) {
      foul = true;
      foulReason = `كان يجب لمس الكرة رقم ${lowestTarget} أولاً`;
    }

    const ninePotted = pocketedObjectNums.includes(9);
    if (ninePotted) {
      if (!foul) {
        winnerId = shooterId;
        winReason = `أسقط ${shooterName} الكرة رقم 9 بشكل قانوني!`;
        nextPotted[shooterId] = (nextPotted[shooterId] ?? 0) + pocketedObjectNums.length;
        pointsDelta = 100;
        nextScores[shooterId] = (nextScores[shooterId] ?? 0) + pointsDelta;
      } else {
        // Re-spot 9-ball on a foul
        const spot9 = findSpotForResottedBall(nextBalls, 9);
        nextBalls = nextBalls.map((b) =>
          b.number === 9 ? { ...b, x: spot9.x, y: spot9.y, pocketed: false } : b,
        );
        nextBallInHand = true;
      }
    } else if (foul) {
      nextBallInHand = true;
      keepTurn = false;
    } else if (pocketedObjectNums.length > 0) {
      keepTurn = true;
      nextPotted[shooterId] = (nextPotted[shooterId] ?? 0) + pocketedObjectNums.length;
      pointsDelta = pocketedObjectNums.length * 15;
      nextScores[shooterId] = (nextScores[shooterId] ?? 0) + pointsDelta;
    }
  } else {
    // speed-pool
    if (cueScratched) {
      foul = true;
      foulReason = 'سقطت الكرة البيضاء (-40 نقطة)';
    } else if (sim.firstHitNumber === null) {
      foul = true;
      foulReason = 'ضربة ضائعة دون لمس أي كرة (-40 نقطة)';
    }

    if (foul) {
      nextBallInHand = true;
      nextStreaks[shooterId] = 0;
      const beforeScore = nextScores[shooterId] ?? 0;
      const afterScore = Math.max(0, beforeScore - 40);
      pointsDelta = afterScore - beforeScore;
      nextScores[shooterId] = afterScore;
      keepTurn = game.playerOrder.length <= 1;
    } else if (pocketedObjectNums.length > 0) {
      let earned = 0;
      let streak = nextStreaks[shooterId] ?? 0;
      for (const n of pocketedObjectNums) {
        const base = n === 8 ? 150 : 100;
        const streakBonus = Math.min(4, streak) * 25;
        earned += base + streakBonus;
        streak++;
      }
      nextStreaks[shooterId] = streak;
      nextPotted[shooterId] =
        (nextPotted[shooterId] ?? 0) + pocketedObjectNums.length;
      pointsDelta = earned;
      nextScores[shooterId] = (nextScores[shooterId] ?? 0) + earned;
      keepTurn = true;
    } else {
      nextStreaks[shooterId] = 0;
      keepTurn = game.playerOrder.length <= 1;
    }

    // Check if all 15 object balls are cleared
    const remainingObjectBalls = nextBalls.filter(
      (b) => b.number !== 0 && !b.pocketed,
    ).length;
    if (remainingObjectBalls === 0) {
      const timeRemainingSec =
        game.endsAt !== null ? Math.max(0, Math.round((game.endsAt - nowMs) / 1000)) : 0;
      const timeBonus = timeRemainingSec * 8;
      nextScores[shooterId] = (nextScores[shooterId] ?? 0) + timeBonus;
      pointsDelta += timeBonus;

      const sortedByPoints = [...game.playerOrder].sort(
        (a, b) => (nextScores[b] ?? 0) - (nextScores[a] ?? 0),
      );
      winnerId = sortedByPoints[0] ?? shooterId;
      const topName = room.players?.[winnerId]?.name ?? shooterName;
      winReason = `تم مسح الطاولة بالكامل! الفوز من نصيب ${topName} (+${timeBonus} مكافأة وقت)`;
    }
  }

  // Ensure cue ball is back on table if scratched (ready for ball-in-hand)
  if (cueScratched) {
    const validCueSpot = findValidCueBallSpot(nextBalls);
    nextBalls = nextBalls.map((b) =>
      b.number === 0
        ? { ...b, x: validCueSpot.x, y: validCueSpot.y, pocketed: false }
        : b,
    );
    nextBallInHand = true;
  }

  const nextTurnId = winnerId
    ? shooterId
    : keepTurn
      ? shooterId
      : pickNextTurnPlayerId(game.playerOrder, shooterId, room.players);

  const summary: BilliardsShotSummary = {
    id: shot.id,
    shooterId,
    shooterName,
    pocketedNumbers: pocketedObjectNums,
    foul,
    foulReason,
    pointsDelta,
    nextTurnId,
    assignedGroup,
    at: nowMs,
  };

  const nextGame: BilliardsGameState = {
    ...game,
    phase: winnerId ? 'finished' : 'playing',
    turnPlayerId: nextTurnId,
    isBreakShot: false,
    ballInHand: winnerId ? false : nextBallInHand,
    balls: nextBalls,
    playerGroups: nextGroups,
    playerScores: nextScores,
    playerShots: nextShots,
    playerPottedCount: nextPotted,
    playerStreaks: nextStreaks,
    activeShot: null,
    lastShotSummary: summary,
    winnerId,
    winReason,
    shotCount: game.shotCount + 1,
  };

  let updatedRoomScores: Record<string, number> | undefined;
  if (winnerId && winnerId !== shooterId && game.mode === 'eight-ball') {
    updatedRoomScores = {
      ...(room.scores ?? {}),
      [winnerId]: (room.scores?.[winnerId] ?? 0) + 100,
    };
  } else if (pointsDelta > 0) {
    updatedRoomScores = {
      ...(room.scores ?? {}),
      [shooterId]: (room.scores?.[shooterId] ?? 0) + pointsDelta,
    };
  }

  return {
    billiardsGame: nextGame,
    scores: updatedRoomScores,
  };
}

export function resolveBilliardsSpeedTimeout(
  room: RoomState,
  game: BilliardsGameState,
  nowMs = Date.now(),
): {
  billiardsGame: BilliardsGameState;
  scores?: Record<string, number>;
} {
  if (game.phase !== 'playing' || game.mode !== 'speed-pool') {
    return { billiardsGame: game };
  }

  // If a shot was still animating when clock expired, commit it cleanly first
  let workingGame = game;
  let roomScores = room.scores;
  if (workingGame.activeShot) {
    const committed = applyBilliardsShotCommit(
      room,
      workingGame,
      workingGame.activeShot.id,
      nowMs,
    );
    workingGame = committed.billiardsGame;
    if (committed.scores) roomScores = committed.scores;
    if (workingGame.phase === 'finished') {
      return { billiardsGame: workingGame, scores: roomScores };
    }
  }

  const order = workingGame.playerOrder;
  const sorted = [...order].sort((a, b) => {
    const scoreDiff =
      (workingGame.playerScores[b] ?? 0) - (workingGame.playerScores[a] ?? 0);
    if (scoreDiff !== 0) return scoreDiff;
    const potDiff =
      (workingGame.playerPottedCount[b] ?? 0) -
      (workingGame.playerPottedCount[a] ?? 0);
    if (potDiff !== 0) return potDiff;
    return (workingGame.playerShots[a] ?? 0) - (workingGame.playerShots[b] ?? 0);
  });

  const winnerId = sorted[0] ?? workingGame.turnPlayerId;
  const winnerName = room.players?.[winnerId]?.name ?? 'اللاعب';
  const topScore = workingGame.playerScores[winnerId] ?? 0;

  return {
    billiardsGame: {
      ...workingGame,
      phase: 'finished',
      activeShot: null,
      ballInHand: false,
      winnerId,
      winReason:
        order.length <= 1
          ? `انتهى الوقت! حققت ${topScore} نقطة`
          : `انتهى الوقت! الفائز ${winnerName} بـ ${topScore} نقطة`,
    },
    scores: roomScores,
  };
}

export function recoverBilliardsAfterPlayerRemoval(
  roomAfterRemoval: RoomState,
  game: BilliardsGameState,
  removedPlayerId: string,
): { billiardsGame: BilliardsGameState; scores?: Record<string, number> } | null {
  if (game.phase !== 'playing') return null;

  const remainingOrder = game.playerOrder.filter((id) =>
    Boolean(roomAfterRemoval.players?.[id]),
  );

  // If 1 player remains in 8-ball or 9-ball, award victory
  if (remainingOrder.length === 1 && game.mode !== 'speed-pool') {
    const survivorId = remainingOrder[0];
    const survivorName = roomAfterRemoval.players?.[survivorId]?.name ?? 'اللاعب';
    return {
      billiardsGame: {
        ...game,
        playerOrder: remainingOrder,
        phase: 'finished',
        activeShot: null,
        ballInHand: false,
        turnPlayerId: survivorId,
        winnerId: survivorId,
        winReason: `فوز ${survivorName} بعد مغادرة المنافس`,
      },
      scores: {
        ...(roomAfterRemoval.scores ?? {}),
        [survivorId]: (roomAfterRemoval.scores?.[survivorId] ?? 0) + 50,
      },
    };
  }

  if (remainingOrder.length === 0) {
    return {
      billiardsGame: {
        ...game,
        playerOrder: [],
        phase: 'finished',
        activeShot: null,
        winnerId: null,
        winReason: 'انتهت المباراة لعدم وجود لاعبين',
      },
    };
  }

  const wasActive = game.turnPlayerId === removedPlayerId;
  const activeWasRemoved = game.activeShot?.shooterId === removedPlayerId;

  if (!wasActive && !activeWasRemoved && remainingOrder.length === game.playerOrder.length) {
    return null;
  }

  const nextTurnId = wasActive
    ? remainingOrder[0]
    : remainingOrder.includes(game.turnPlayerId)
      ? game.turnPlayerId
      : remainingOrder[0];

  return {
    billiardsGame: {
      ...game,
      playerOrder: remainingOrder,
      turnPlayerId: nextTurnId,
      activeShot: activeWasRemoved ? null : game.activeShot,
      ballInHand: activeWasRemoved ? false : game.ballInHand,
    },
  };
}

// ============================================================================
// Smart Billiards Bot AI (Easy / Medium / Hard)
// ============================================================================

function distancePointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const c1 = wx * vx + wy * vy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const b = c1 / c2;
  const pbx = ax + b * vx;
  const pby = ay + b * vy;
  return Math.hypot(px - pbx, py - pby);
}

function isSegmentObstructed(
  balls: BilliardsBallState[],
  ignoreNumbers: number[],
  ax: number,
  ay: number,
  bx: number,
  by: number,
): boolean {
  const clearance = BILLIARDS_BALL_RADIUS * 2 - 1.5;
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (b.pocketed || ignoreNumbers.includes(b.number)) continue;
    const dist = distancePointToSegment(b.x, b.y, ax, ay, bx, by);
    if (dist < clearance) return true;
  }
  return false;
}

export function chooseBilliardsBotShot(
  game: BilliardsGameState,
  botId: string,
  difficulty: BotDifficulty,
): {
  angle: number;
  power: number;
  cueStartX: number;
  cueStartY: number;
} {
  const cueBall = game.balls.find((b) => b.number === 0);
  let cueX = cueBall && !cueBall.pocketed ? cueBall.x : BILLIARDS_HEAD_STRING_X;
  let cueY = cueBall && !cueBall.pocketed ? cueBall.y : BILLIARDS_TABLE_H / 2;

  // Break shot: aim briskly at apex ball with slight variation
  if (game.isBreakShot) {
    const apex = game.balls.find((b) => !b.pocketed && b.number !== 0);
    const baseAngle = apex ? Math.atan2(apex.y - cueY, apex.x - cueX) : 0;
    const breakNoise =
      difficulty === 'easy'
        ? (Math.random() - 0.5) * 0.14
        : (Math.random() - 0.5) * 0.04;
    return {
      angle: baseAngle + breakNoise,
      power: difficulty === 'easy' ? 0.72 : 0.92,
      cueStartX: cueX,
      cueStartY: cueY,
    };
  }

  // Determine legal target balls
  let targetNums: number[] = [];
  if (game.mode === 'eight-ball') {
    targetNums = getEightBallTargetNumbers(game, botId);
  } else if (game.mode === 'nine-ball') {
    const low = getLowestObjectBallNumber(game.balls, 9);
    targetNums = low !== null ? [low] : [];
  } else {
    targetNums = game.balls
      .filter((b) => b.number !== 0 && !b.pocketed)
      .map((b) => b.number);
  }

  const targetBalls = game.balls.filter(
    (b) => !b.pocketed && targetNums.includes(b.number),
  );

  // If Ball-in-Hand, try placing cue ball cleanly behind an easy straight-in shot
  if (game.ballInHand && targetBalls.length > 0 && difficulty !== 'easy') {
    let bestPlacement: { x: number; y: number; score: number } | null = null;
    for (const tb of targetBalls) {
      for (const pocket of BILLIARDS_POCKETS) {
        const dx = pocket.x - tb.x;
        const dy = pocket.y - tb.y;
        const distP = Math.hypot(dx, dy);
        if (distP < 5) continue;
        const ux = dx / distP;
        const uy = dy / distP;
        if (isSegmentObstructed(game.balls, [0, tb.number], tb.x, tb.y, pocket.x, pocket.y)) {
          continue;
        }
        const ghostX = tb.x - ux * (BILLIARDS_BALL_RADIUS * 2);
        const ghostY = tb.y - uy * (BILLIARDS_BALL_RADIUS * 2);
        const placeDist = difficulty === 'hard' ? 115 : 155;
        const candX = ghostX - ux * placeDist;
        const candY = ghostY - uy * placeDist;
        if (isValidCueBallPlacement(game.balls, candX, candY)) {
          const score = 1000 - distP;
          if (!bestPlacement || score > bestPlacement.score) {
            bestPlacement = { x: roundCoord(candX), y: roundCoord(candY), score };
          }
        }
      }
    }
    if (bestPlacement) {
      cueX = bestPlacement.x;
      cueY = bestPlacement.y;
    } else {
      const fallbackSpot = findValidCueBallSpot(game.balls, cueX, cueY);
      cueX = fallbackSpot.x;
      cueY = fallbackSpot.y;
    }
  } else if (game.ballInHand) {
    const fallbackSpot = findValidCueBallSpot(game.balls, cueX, cueY);
    cueX = fallbackSpot.x;
    cueY = fallbackSpot.y;
  }

  // Evaluate ghost-ball pocket shots across all legal target balls x 6 pockets
  interface ShotCandidate {
    angle: number;
    power: number;
    score: number;
  }
  const candidates: ShotCandidate[] = [];

  for (const tb of targetBalls) {
    for (const pocket of BILLIARDS_POCKETS) {
      const pDx = pocket.x - tb.x;
      const pDy = pocket.y - tb.y;
      const pDist = Math.hypot(pDx, pDy);
      if (pDist < 5) continue;
      const pux = pDx / pDist;
      const puy = pDy / pDist;

      // Ghost cue ball impact position
      const ghostX = tb.x - pux * (BILLIARDS_BALL_RADIUS * 2);
      const ghostY = tb.y - puy * (BILLIARDS_BALL_RADIUS * 2);

      // Ensure ghost position is inside playable table
      if (
        ghostX < BILLIARDS_BALL_RADIUS ||
        ghostX > BILLIARDS_TABLE_W - BILLIARDS_BALL_RADIUS ||
        ghostY < BILLIARDS_BALL_RADIUS ||
        ghostY > BILLIARDS_TABLE_H - BILLIARDS_BALL_RADIUS
      ) {
        continue;
      }

      const cDx = ghostX - cueX;
      const cDy = ghostY - cueY;
      const cDist = Math.hypot(cDx, cDy);
      if (cDist < 4) continue;
      const cux = cDx / cDist;
      const cuy = cDy / cDist;

      // Alignment dot product (> 0.25 means workable cut <= ~75 deg)
      const cutCos = cux * pux + cuy * puy;
      if (cutCos < 0.22) continue;

      const cuePathBlocked = isSegmentObstructed(
        game.balls,
        [0, tb.number],
        cueX,
        cueY,
        ghostX,
        ghostY,
      );
      const objPathBlocked = isSegmentObstructed(
        game.balls,
        [0, tb.number],
        tb.x,
        tb.y,
        pocket.x,
        pocket.y,
      );

      if (cuePathBlocked || objPathBlocked) continue;

      const shotAngle = Math.atan2(cDy, cDx);
      const totalDist = cDist + pDist;
      const idealPower = Math.max(
        0.34,
        Math.min(0.84, 0.28 + totalDist / 1250 + (1 - cutCos) * 0.14),
      );
      const qualityScore =
        cutCos * 260 - totalDist * 0.22 + (tb.number === 9 ? 40 : 0);

      candidates.push({
        angle: shotAngle,
        power: idealPower,
        score: qualityScore,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  const angularJitter =
    difficulty === 'hard'
      ? (Math.random() - 0.5) * 0.016
      : difficulty === 'medium'
        ? (Math.random() - 0.5) * 0.065
        : (Math.random() - 0.5) * 0.17;

  if (candidates.length > 0) {
    const pickIdx =
      difficulty === 'easy' && candidates.length > 1
        ? Math.min(candidates.length - 1, Math.floor(Math.random() * 3))
        : 0;
    const chosen = candidates[pickIdx];
    return {
      angle: chosen.angle + angularJitter,
      power: Math.max(0.28, Math.min(0.9, chosen.power)),
      cueStartX: cueX,
      cueStartY: cueY,
    };
  }

  // Safety / direct contact fallback: hit closest legal target ball directly
  if (targetBalls.length > 0) {
    let bestTarget = targetBalls[0];
    let bestDist = Infinity;
    for (const tb of targetBalls) {
      const d = Math.hypot(tb.x - cueX, tb.y - cueY);
      const blocked = isSegmentObstructed(
        game.balls,
        [0, tb.number],
        cueX,
        cueY,
        tb.x,
        tb.y,
      );
      const effDist = blocked ? d + 500 : d;
      if (effDist < bestDist) {
        bestDist = effDist;
        bestTarget = tb;
      }
    }
    const directAngle = Math.atan2(bestTarget.y - cueY, bestTarget.x - cueX);
    return {
      angle: directAngle + angularJitter * 0.7,
      power: difficulty === 'hard' ? 0.56 : 0.62,
      cueStartX: cueX,
      cueStartY: cueY,
    };
  }

  return {
    angle: 0,
    power: 0.5,
    cueStartX: cueX,
    cueStartY: cueY,
  };
}
