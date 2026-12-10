import type { BilliardsBallState, BilliardsMode } from '../types/game';

export const BILLIARDS_TABLE_W = 1000;
export const BILLIARDS_TABLE_H = 500;
export const BILLIARDS_BALL_RADIUS = 13.5;
export const BILLIARDS_HEAD_STRING_X = 250;
export const BILLIARDS_FOOT_SPOT_X = 735;
export const BILLIARDS_FOOT_SPOT_Y = 250;

export const BILLIARDS_FIXED_DT = 1 / 120;
export const BILLIARDS_MIN_SHOT_SPEED = 135;
export const BILLIARDS_MAX_SHOT_SPEED = 1560;

export interface BilliardsPocket {
  id: string;
  x: number;
  y: number;
  radius: number;
  isSide: boolean;
}

export const BILLIARDS_POCKETS: BilliardsPocket[] = [
  { id: 'tl', x: 8, y: 8, radius: 26.5, isSide: false },
  { id: 'tm', x: BILLIARDS_TABLE_W / 2, y: -4, radius: 24.5, isSide: true },
  { id: 'tr', x: BILLIARDS_TABLE_W - 8, y: 8, radius: 26.5, isSide: false },
  { id: 'bl', x: 8, y: BILLIARDS_TABLE_H - 8, radius: 26.5, isSide: false },
  {
    id: 'bm',
    x: BILLIARDS_TABLE_W / 2,
    y: BILLIARDS_TABLE_H + 4,
    radius: 24.5,
    isSide: true,
  },
  {
    id: 'br',
    x: BILLIARDS_TABLE_W - 8,
    y: BILLIARDS_TABLE_H - 8,
    radius: 26.5,
    isSide: false,
  },
];

export interface PhysicsBall {
  number: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  pocketed: boolean;
  /** Cumulative visual roll phase (radians) along movement direction */
  rollPhase?: number;
  rollDirX?: number;
  rollDirY?: number;
}

export interface PocketDropEvent {
  number: number;
  pocketId: string;
  pocketX: number;
  pocketY: number;
  atMs: number;
}

export interface StepTickCallbacks {
  onBallHit?: (intensity: number, aNum: number, bNum: number) => void;
  onCushionHit?: (intensity: number, ballNum: number) => void;
  onPocket?: (event: PocketDropEvent) => void;
}

export function roundCoord(n: number): number {
  return Math.round(n * 100) / 100;
}

export function shotPowerToSpeed(power: number): number {
  const clamped = Math.max(0.05, Math.min(1, power));
  // Smooth progressive curve: tactile precision at 10-45%, explosive break at 90-100%
  const curved = Math.pow(clamped, 1.32);
  return (
    BILLIARDS_MIN_SHOT_SPEED +
    curved * (BILLIARDS_MAX_SHOT_SPEED - BILLIARDS_MIN_SHOT_SPEED)
  );
}

/**
 * Generates standard racked balls for 8-Ball, 9-Ball, or Speed Pool (15-ball rack).
 */
export function createInitialBallsForMode(
  mode: BilliardsMode,
): BilliardsBallState[] {
  const balls: BilliardsBallState[] = [
    {
      number: 0,
      x: BILLIARDS_HEAD_STRING_X,
      y: BILLIARDS_TABLE_H / 2,
      pocketed: false,
    },
  ];

  const r = BILLIARDS_BALL_RADIUS;
  const rowDx = r * Math.sqrt(3) + 0.35;
  const colDy = r * 2 + 0.35;

  if (mode === 'nine-ball') {
    const slots: { row: number; offset: number }[] = [
      { row: 0, offset: 0 },
      { row: 1, offset: -0.5 },
      { row: 1, offset: 0.5 },
      { row: 2, offset: -1 },
      { row: 2, offset: 0 },
      { row: 2, offset: 1 },
      { row: 3, offset: -0.5 },
      { row: 3, offset: 0.5 },
      { row: 4, offset: 0 },
    ];
    const order = [1, 2, 3, 4, 9, 5, 6, 7, 8];
    for (let i = 0; i < slots.length; i++) {
      balls.push({
        number: order[i],
        x: roundCoord(BILLIARDS_FOOT_SPOT_X + slots[i].row * rowDx),
        y: roundCoord(BILLIARDS_FOOT_SPOT_Y + slots[i].offset * colDy),
        pocketed: false,
      });
    }
    return balls;
  }

  const triangleNumbers = [
    1,
    9,
    2,
    10,
    8,
    3,
    11,
    4,
    12,
    5,
    6,
    13,
    7,
    14,
    15,
  ];
  let idx = 0;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col <= row; col++) {
      const yOffset = (col - row / 2) * colDy;
      balls.push({
        number: triangleNumbers[idx],
        x: roundCoord(BILLIARDS_FOOT_SPOT_X + row * rowDx),
        y: roundCoord(BILLIARDS_FOOT_SPOT_Y + yOffset),
        pocketed: false,
      });
      idx++;
    }
  }

  return balls;
}

export function isInsidePocketMouth(x: number, y: number): boolean {
  const cornerClearance = 36;
  const nearLeft = x < cornerClearance;
  const nearRight = x > BILLIARDS_TABLE_W - cornerClearance;
  const nearTop = y < cornerClearance;
  const nearBottom = y > BILLIARDS_TABLE_H - cornerClearance;
  if ((nearLeft || nearRight) && (nearTop || nearBottom)) return true;

  const sideX = Math.abs(x - BILLIARDS_TABLE_W / 2);
  if (sideX < 23.5 && (y < 24 || y > BILLIARDS_TABLE_H - 24)) return true;

  return false;
}

/**
 * Advances the simulation by a single deterministic fixed timestep (1/120s)
 * internally split into continuous sub-steps (240Hz-480Hz effective) to prevent
 * fast-ball tunneling or cushion overlap while staying 100% deterministic.
 * Returns `true` if any ball is still moving.
 */
export function stepBilliardsPhysicsTick(
  balls: PhysicsBall[],
  elapsedMs: number,
  stateTracker: {
    firstHitNumber: number | null;
    cushionHitCount: number;
    pocketedEvents: PocketDropEvent[];
  },
  callbacks?: StepTickCallbacks,
): boolean {
  const r = BILLIARDS_BALL_RADIUS;
  const twoR = r * 2;
  const twoR2 = twoR * twoR;

  let maxSpeed = 0;
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (b.pocketed) continue;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > maxSpeed) maxSpeed = sp;
  }

  const subSteps = maxSpeed > 420 ? 4 : 2;
  const dt = BILLIARDS_FIXED_DT / subSteps;

  for (let sub = 0; sub < subSteps; sub++) {
    // 1) Integrate positions, visual roll phase, and smooth 8-Ball-Pool cloth friction
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.pocketed) continue;

      const stepDx = b.vx * dt;
      const stepDy = b.vy * dt;
      b.x += stepDx;
      b.y += stepDy;

      const stepDist = Math.hypot(stepDx, stepDy);
      if (stepDist > 1e-4) {
        b.rollPhase = (b.rollPhase ?? 0) + stepDist / r;
        b.rollDirX = stepDx / stepDist;
        b.rollDirY = stepDy / stepDist;
      }

      const speed = Math.hypot(b.vx, b.vy);
      if (speed > 0) {
        // Combination of sliding/air drag at high speed and smooth cloth rolling decel
        const dragFactor = Math.exp(-(0.42 + 0.00028 * speed) * dt);
        const linearDecel = 118 * dt;
        const nextSpeed = speed * dragFactor - linearDecel;
        if (nextSpeed <= 2.8) {
          b.vx = 0;
          b.vy = 0;
        } else {
          const scale = nextSpeed / speed;
          b.vx *= scale;
          b.vy *= scale;
        }
      }
    }

    // 2) Pocket captures BEFORE cushion bounce near pocket mouths
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.pocketed) continue;
      for (let p = 0; p < BILLIARDS_POCKETS.length; p++) {
        const pocket = BILLIARDS_POCKETS[p];
        const dx = b.x - pocket.x;
        const dy = b.y - pocket.y;
        if (dx * dx + dy * dy <= pocket.radius * pocket.radius) {
          b.pocketed = true;
          b.vx = 0;
          b.vy = 0;
          const evt: PocketDropEvent = {
            number: b.number,
            pocketId: pocket.id,
            pocketX: pocket.x,
            pocketY: pocket.y,
            atMs: elapsedMs,
          };
          stateTracker.pocketedEvents.push(evt);
          callbacks?.onPocket?.(evt);
          break;
        }
      }
    }

    // 3) Cushion rebounds (skip pocket mouths)
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.pocketed) continue;
      if (isInsidePocketMouth(b.x, b.y)) continue;

      let hitCushion = false;
      let impactSpeed = 0;

      if (b.x < r) {
        b.x = r;
        if (b.vx < 0) {
          impactSpeed = Math.max(impactSpeed, Math.abs(b.vx));
          b.vx = -b.vx * 0.84;
          hitCushion = true;
        }
      } else if (b.x > BILLIARDS_TABLE_W - r) {
        b.x = BILLIARDS_TABLE_W - r;
        if (b.vx > 0) {
          impactSpeed = Math.max(impactSpeed, Math.abs(b.vx));
          b.vx = -b.vx * 0.84;
          hitCushion = true;
        }
      }

      if (b.y < r) {
        b.y = r;
        if (b.vy < 0) {
          impactSpeed = Math.max(impactSpeed, Math.abs(b.vy));
          b.vy = -b.vy * 0.84;
          hitCushion = true;
        }
      } else if (b.y > BILLIARDS_TABLE_H - r) {
        b.y = BILLIARDS_TABLE_H - r;
        if (b.vy > 0) {
          impactSpeed = Math.max(impactSpeed, Math.abs(b.vy));
          b.vy = -b.vy * 0.84;
          hitCushion = true;
        }
      }

      if (hitCushion) {
        stateTracker.cushionHitCount++;
        callbacks?.onCushionHit?.(
          Math.min(1, impactSpeed / 950),
          b.number,
        );
      }
    }

    // 4) Elastic ball-to-ball collisions (2 solver passes prevent cluster overlap)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < balls.length; i++) {
        const a = balls[i];
        if (a.pocketed) continue;
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          if (b.pocketed) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist2 = dx * dx + dy * dy;
          if (dist2 >= twoR2 || dist2 < 1e-8) continue;

          const dist = Math.sqrt(dist2);
          const nx = dx / dist;
          const ny = dy / dist;

          const overlap = twoR - dist;
          if (overlap > 0) {
            const half = overlap * 0.5 + 0.008;
            a.x -= nx * half;
            a.y -= ny * half;
            b.x += nx * half;
            b.y += ny * half;
          }

          const rvx = a.vx - b.vx;
          const rvy = a.vy - b.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal > 0) {
            const impulse = velAlongNormal * 0.97;
            a.vx -= impulse * nx;
            a.vy -= impulse * ny;
            b.vx += impulse * nx;
            b.vy += impulse * ny;

            if (pass === 0) {
              if (stateTracker.firstHitNumber === null) {
                if (a.number === 0 && b.number !== 0) {
                  stateTracker.firstHitNumber = b.number;
                } else if (b.number === 0 && a.number !== 0) {
                  stateTracker.firstHitNumber = a.number;
                }
              }
              callbacks?.onBallHit?.(
                Math.min(1, velAlongNormal / 900),
                a.number,
                b.number,
              );
            }
          }
        }
      }
    }
  }

  // 5) Keep active until EVERY ball on the table has completely stopped
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (!b.pocketed && (b.vx !== 0 || b.vy !== 0)) {
      return true;
    }
  }
  return false;
}

export interface SimulatedShotOutcome {
  settledBalls: BilliardsBallState[];
  firstHitNumber: number | null;
  cushionHitCount: number;
  pocketedEvents: PocketDropEvent[];
  simDurationMs: number;
}

/**
 * Pure deterministic simulation of an entire shot from start to complete rest.
 * Used identically for authoritative host/local evaluation and bot/watchdog resolution.
 */
export function simulateBilliardsShot(
  initialBalls: BilliardsBallState[],
  shot: {
    angle: number;
    power: number;
    cueStartX: number;
    cueStartY: number;
  },
): SimulatedShotOutcome {
  const simBalls: PhysicsBall[] = initialBalls.map((b) => {
    if (b.number === 0) {
      const speed = shotPowerToSpeed(shot.power);
      return {
        number: 0,
        x: shot.cueStartX,
        y: shot.cueStartY,
        vx: Math.cos(shot.angle) * speed,
        vy: Math.sin(shot.angle) * speed,
        pocketed: false,
      };
    }
    return {
      number: b.number,
      x: b.x,
      y: b.y,
      vx: 0,
      vy: 0,
      pocketed: b.pocketed,
    };
  });

  const tracker = {
    firstHitNumber: null as number | null,
    cushionHitCount: 0,
    pocketedEvents: [] as PocketDropEvent[],
  };

  const maxTicks = 120 * 16; // Hard safety cap of 16s simulation
  let tick = 0;
  let moving = true;
  while (moving && tick < maxTicks) {
    tick++;
    const elapsedMs = tick * BILLIARDS_FIXED_DT * 1000;
    moving = stepBilliardsPhysicsTick(simBalls, elapsedMs, tracker);
  }

  const settledBalls: BilliardsBallState[] = simBalls.map((b) => ({
    number: b.number,
    x: roundCoord(b.x),
    y: roundCoord(b.y),
    pocketed: b.pocketed,
  }));

  return {
    settledBalls,
    firstHitNumber: tracker.firstHitNumber,
    cushionHitCount: tracker.cushionHitCount,
    pocketedEvents: tracker.pocketedEvents,
    simDurationMs: Math.max(380, Math.round(tick * BILLIARDS_FIXED_DT * 1000)),
  };
}

export function isValidCueBallPlacement(
  balls: BilliardsBallState[],
  x: number,
  y: number,
): boolean {
  const r = BILLIARDS_BALL_RADIUS;
  if (
    x < r + 2 ||
    x > BILLIARDS_TABLE_W - r - 2 ||
    y < r + 2 ||
    y > BILLIARDS_TABLE_H - r - 2
  ) {
    return false;
  }
  const minDist2 = (r * 2 + 1.5) * (r * 2 + 1.5);
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (b.number === 0 || b.pocketed) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    if (dx * dx + dy * dy < minDist2) return false;
  }
  return true;
}

export function findValidCueBallSpot(
  balls: BilliardsBallState[],
  preferredX = BILLIARDS_HEAD_STRING_X,
  preferredY = BILLIARDS_TABLE_H / 2,
): { x: number; y: number } {
  const r = BILLIARDS_BALL_RADIUS;
  const clampedX = Math.max(r + 4, Math.min(BILLIARDS_TABLE_W - r - 4, preferredX));
  const clampedY = Math.max(r + 4, Math.min(BILLIARDS_TABLE_H - r - 4, preferredY));
  if (isValidCueBallPlacement(balls, clampedX, clampedY)) {
    return { x: roundCoord(clampedX), y: roundCoord(clampedY) };
  }

  for (let radius = 12; radius <= 320; radius += 14) {
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const tx = clampedX + Math.cos(ang) * radius;
      const ty = clampedY + Math.sin(ang) * radius;
      if (isValidCueBallPlacement(balls, tx, ty)) {
        return { x: roundCoord(tx), y: roundCoord(ty) };
      }
    }
  }
  return { x: BILLIARDS_HEAD_STRING_X, y: BILLIARDS_TABLE_H / 2 };
}

export function findSpotForResottedBall(
  balls: BilliardsBallState[],
  targetBallNumber: number,
): { x: number; y: number } {
  const r = BILLIARDS_BALL_RADIUS;
  const minDist2 = (r * 2 + 1.5) * (r * 2 + 1.5);
  const candidates: { x: number; y: number }[] = [];
  for (let dx = 0; dx <= 240; dx += 8) {
    candidates.push({ x: BILLIARDS_FOOT_SPOT_X + dx, y: BILLIARDS_FOOT_SPOT_Y });
    candidates.push({ x: BILLIARDS_FOOT_SPOT_X - dx, y: BILLIARDS_FOOT_SPOT_Y });
  }
  for (const c of candidates) {
    if (c.x < r + 4 || c.x > BILLIARDS_TABLE_W - r - 4) continue;
    const overlaps = balls.some((b) => {
      if (b.number === targetBallNumber || b.pocketed) return false;
      const dx = b.x - c.x;
      const dy = b.y - c.y;
      return dx * dx + dy * dy < minDist2;
    });
    if (!overlaps) {
      return { x: roundCoord(c.x), y: roundCoord(c.y) };
    }
  }
  return { x: BILLIARDS_FOOT_SPOT_X, y: BILLIARDS_FOOT_SPOT_Y };
}

export interface AimRaycastResult {
  endX: number;
  endY: number;
  hitBall: BilliardsBallState | null;
  targetDirX?: number;
  targetDirY?: number;
  cueDeflectX?: number;
  cueDeflectY?: number;
  wallBounceX?: number;
  wallBounceY?: number;
}

/**
 * Raycasts a swept circle of radius R from cue ball along `angle`
 * to find exact first object ball collision (ghost ball + target vector + cue deflection tangent)
 * or cushion bounce preview.
 */
export function raycastBilliardsAim(
  balls: BilliardsBallState[],
  cueX: number,
  cueY: number,
  angle: number,
): AimRaycastResult {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const r = BILLIARDS_BALL_RADIUS;
  const twoR = r * 2;
  const twoR2 = twoR * twoR;

  let bestT = Infinity;
  let hitWall: 'left' | 'right' | 'top' | 'bottom' | null = null;
  let hitBall: BilliardsBallState | null = null;

  if (dx > 1e-6) {
    const tRight = (BILLIARDS_TABLE_W - r - cueX) / dx;
    if (tRight > 0 && tRight < bestT) {
      bestT = tRight;
      hitWall = 'right';
    }
  } else if (dx < -1e-6) {
    const tLeft = (r - cueX) / dx;
    if (tLeft > 0 && tLeft < bestT) {
      bestT = tLeft;
      hitWall = 'left';
    }
  }
  if (dy > 1e-6) {
    const tBottom = (BILLIARDS_TABLE_H - r - cueY) / dy;
    if (tBottom > 0 && tBottom < bestT) {
      bestT = tBottom;
      hitWall = 'bottom';
    }
  } else if (dy < -1e-6) {
    const tTop = (r - cueY) / dy;
    if (tTop > 0 && tTop < bestT) {
      bestT = tTop;
      hitWall = 'top';
    }
  }

  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (b.number === 0 || b.pocketed) continue;
    const ocX = b.x - cueX;
    const ocY = b.y - cueY;
    const proj = ocX * dx + ocY * dy;
    if (proj <= 0) continue;
    const perp2 = ocX * ocX + ocY * ocY - proj * proj;
    if (perp2 > twoR2) continue;
    const offset = Math.sqrt(Math.max(0, twoR2 - perp2));
    const t = proj - offset;
    if (t >= 0 && t < bestT) {
      bestT = t;
      hitBall = b;
      hitWall = null;
    }
  }

  if (!Number.isFinite(bestT)) {
    bestT = 400;
  }

  const endX = cueX + dx * bestT;
  const endY = cueY + dy * bestT;

  if (hitBall) {
    const tdx = hitBall.x - endX;
    const tdy = hitBall.y - endY;
    const len = Math.hypot(tdx, tdy) || 1;
    const nx = tdx / len;
    const ny = tdy / len;

    // Tangent direction for cue ball deflection (perpendicular to impact normal, aligned with incoming ray)
    const dotN = dx * nx + dy * ny;
    const rawDeflectX = dx - dotN * nx;
    const rawDeflectY = dy - dotN * ny;
    const dLen = Math.hypot(rawDeflectX, rawDeflectY);

    return {
      endX,
      endY,
      hitBall,
      targetDirX: nx,
      targetDirY: ny,
      cueDeflectX: dLen > 0.05 ? rawDeflectX / dLen : undefined,
      cueDeflectY: dLen > 0.05 ? rawDeflectY / dLen : undefined,
    };
  }

  if (hitWall) {
    const rdx = hitWall === 'left' || hitWall === 'right' ? -dx : dx;
    const rdy = hitWall === 'top' || hitWall === 'bottom' ? -dy : dy;
    return {
      endX,
      endY,
      hitBall: null,
      wallBounceX: endX + rdx * 72,
      wallBounceY: endY + rdy * 72,
    };
  }

  return { endX, endY, hitBall: null };
}
