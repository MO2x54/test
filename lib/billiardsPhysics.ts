import type { BilliardsBallState, BilliardsMode } from '../types/game';

export const BILLIARDS_TABLE_W = 1000;
export const BILLIARDS_TABLE_H = 500;
export const BILLIARDS_BALL_RADIUS = 13.5;
export const BILLIARDS_HEAD_STRING_X = 250;
export const BILLIARDS_FOOT_SPOT_X = 735;
export const BILLIARDS_FOOT_SPOT_Y = 250;

export const BILLIARDS_FIXED_DT = 1 / 120;
export const BILLIARDS_MAX_FRAME_DT = 0.05;
export const BILLIARDS_MAX_STEPS_PER_FRAME = 6;
export const BILLIARDS_MIN_SHOT_SPEED = 150;
export const BILLIARDS_MAX_SHOT_SPEED = 2050;

export function safeFinite(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export function clampBallCoordX(x: number): number {
  const r = BILLIARDS_BALL_RADIUS;
  return Math.max(r, Math.min(BILLIARDS_TABLE_W - r, safeFinite(x, BILLIARDS_HEAD_STRING_X)));
}

export function clampBallCoordY(y: number): number {
  const r = BILLIARDS_BALL_RADIUS;
  return Math.max(r, Math.min(BILLIARDS_TABLE_H - r, safeFinite(y, BILLIARDS_TABLE_H / 2)));
}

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

export type BallQuaternion = [number, number, number, number];

export interface PhysicsBall {
  number: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  pocketed: boolean;
  /** Excess surface spin velocity (top/back/side spin transfer) */
  svx?: number;
  svy?: number;
  /** Side English spin around vertical Z-axis */
  spinZ?: number;
  /** 3D orientation quaternion [w, x, y, z] for realistic number & stripe rolling */
  quat?: BallQuaternion;
}

export function createBallInitialQuat(ballNumber: number): BallQuaternion {
  // Slight deterministic tilt per ball number so racked balls look natural & varied
  if (ballNumber === 0) return [1, 0, 0, 0];
  const yaw = ((ballNumber * 47) % 360) * (Math.PI / 180) * 0.25;
  const pitch = (((ballNumber * 29) % 40) - 20) * (Math.PI / 180) * 0.5;
  const cy = Math.cos(yaw * 0.5);
  const sy = Math.sin(yaw * 0.5);
  const cp = Math.cos(pitch * 0.5);
  const sp = Math.sin(pitch * 0.5);
  return [cy * cp, sp * cy, sy * sp, sy * cp];
}

export function sanitizeBallQuat(
  q: BallQuaternion | undefined | null,
  ballNumber = 0,
): BallQuaternion {
  if (
    !Array.isArray(q) ||
    q.length !== 4 ||
    !Number.isFinite(q[0]) ||
    !Number.isFinite(q[1]) ||
    !Number.isFinite(q[2]) ||
    !Number.isFinite(q[3])
  ) {
    return createBallInitialQuat(ballNumber);
  }
  const norm = Math.hypot(q[0], q[1], q[2], q[3]);
  if (!Number.isFinite(norm) || norm < 1e-6) {
    return createBallInitialQuat(ballNumber);
  }
  return [q[0] / norm, q[1] / norm, q[2] / norm, q[3] / norm];
}

export function rotateBallQuat(
  q: BallQuaternion,
  dx: number,
  dy: number,
  radius: number,
  spinZDelta = 0,
): BallQuaternion {
  let [w, x, y, z] = sanitizeBallQuat(q, 0);
  if (
    !Number.isFinite(dx) ||
    !Number.isFinite(dy) ||
    !Number.isFinite(radius) ||
    radius <= 1e-4
  ) {
    return [w, x, y, z];
  }
  const dist = Math.hypot(dx, dy);
  if (dist > 1e-5 && Number.isFinite(dist)) {
    // Rolling axis perpendicular to displacement on table plane: (-dy, dx, 0)
    const ax = -dy / dist;
    const ay = dx / dist;
    const halfAngle = (dist / radius) * 0.5;
    const s = Math.sin(halfAngle);
    const c = Math.cos(halfAngle);
    // dq = [c, ax*s, ay*s, 0], q_new = dq * q
    const qw = c * w - ax * s * x - ay * s * y;
    const qx = c * x + ax * s * w - ay * s * z;
    const qy = c * y + ay * s * w + ax * s * z;
    const qz = c * z + ax * s * y - ay * s * x;
    w = qw;
    x = qx;
    y = qy;
    z = qz;
  }

  if (Number.isFinite(spinZDelta) && Math.abs(spinZDelta) > 1e-6) {
    const halfZ = spinZDelta * 0.5;
    const cz = Math.cos(halfZ);
    const sz = Math.sin(halfZ);
    const qw = cz * w - sz * z;
    const qx = cz * x - sz * y;
    const qy = cz * y + sz * x;
    const qz = cz * z + sz * w;
    w = qw;
    x = qx;
    y = qy;
    z = qz;
  }

  const norm = Math.hypot(w, x, y, z);
  if (!Number.isFinite(norm) || norm < 1e-6) {
    return [1, 0, 0, 0];
  }
  return [w / norm, x / norm, y / norm, z / norm];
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
  const safe = safeFinite(n, 0);
  return Math.round(safe * 100) / 100;
}

export function shotPowerToSpeed(power: number): number {
  const safePower = safeFinite(power, 0.5);
  const clamped = Math.max(0.05, Math.min(1, safePower));
  // Punchy, responsive progressive curve: precise soft control at low pull, explosive break at 80-100%
  const curved = Math.pow(clamped, 1.08);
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
  if (!Array.isArray(balls) || balls.length === 0) return false;
  const r = BILLIARDS_BALL_RADIUS;
  const twoR = r * 2;
  const twoR2 = twoR * twoR;

  let maxSpeed = 0;
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (!b || b.pocketed) continue;
    if (!Number.isFinite(b.x)) b.x = BILLIARDS_HEAD_STRING_X;
    if (!Number.isFinite(b.y)) b.y = BILLIARDS_TABLE_H / 2;
    if (!Number.isFinite(b.vx)) b.vx = 0;
    if (!Number.isFinite(b.vy)) b.vy = 0;
    if (b.svx !== undefined && !Number.isFinite(b.svx)) b.svx = 0;
    if (b.svy !== undefined && !Number.isFinite(b.svy)) b.svy = 0;
    if (b.spinZ !== undefined && !Number.isFinite(b.spinZ)) b.spinZ = 0;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > maxSpeed) maxSpeed = sp;
  }

  const subSteps =
    maxSpeed > 1250 ? 10 : maxSpeed > 650 ? 7 : maxSpeed > 300 ? 5 : 3;
  const dt = BILLIARDS_FIXED_DT / subSteps;

  for (let sub = 0; sub < subSteps; sub++) {
    // 1) Integrate positions, spin transfer (draw/follow), 3D quaternion rolling & cloth friction
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (!b || b.pocketed) continue;

      const stepDx = b.vx * dt;
      const stepDy = b.vy * dt;
      if (Number.isFinite(stepDx) && Number.isFinite(stepDy)) {
        b.x += stepDx;
        b.y += stepDy;
      }

      const svx = safeFinite(b.svx, 0);
      const svy = safeFinite(b.svy, 0);
      const spinZ = safeFinite(b.spinZ, 0);
      const speed = Math.hypot(b.vx, b.vy);
      const svMag = Math.hypot(svx, svy);

      // Visual 3D quaternion rotation reflects both linear travel and surface spin
      const effDx = stepDx + svx * dt * 0.65;
      const effDy = stepDy + svy * dt * 0.65;
      const effDist = Math.hypot(effDx, effDy);
      if (effDist > 1e-4 || Math.abs(spinZ) > 0.02) {
        const baseQ = sanitizeBallQuat(b.quat, b.number);
        b.quat = rotateBallQuat(baseQ, effDx, effDy, r, spinZ * dt * 4.2);
      }

      // Transfer cue-ball follow/draw spin into linear motion via cloth friction
      if (svMag > 4) {
        const gripRate = speed < 260 ? 320 : 95;
        const maxDelta = gripRate * dt;
        const transfer = Math.min(svMag, maxDelta);
        const sux = svx / svMag;
        const suy = svy / svMag;
        b.vx += sux * transfer;
        b.vy += suy * transfer;
        const remain = Math.max(0, svMag - transfer * 1.04) * Math.exp(-0.55 * dt);
        b.svx = remain > 4 ? sux * remain : 0;
        b.svy = remain > 4 ? suy * remain : 0;
      } else if (svx !== 0 || svy !== 0) {
        b.svx = 0;
        b.svy = 0;
      }

      if (Math.abs(spinZ) > 0.02) {
        // Subtle swerve perpendicular to travel when side-spin is strong
        if (speed > 20) {
          const perpX = -b.vy / speed;
          const perpY = b.vx / speed;
          const swerve = spinZ * 18 * dt;
          b.vx += perpX * swerve;
          b.vy += perpY * swerve;
        }
        b.spinZ = spinZ * Math.exp(-1.15 * dt);
      } else if (spinZ !== 0) {
        b.spinZ = 0;
      }

      const nextSpeedNow = Math.hypot(b.vx, b.vy);
      if (nextSpeedNow > 0 && Number.isFinite(nextSpeedNow)) {
        const dragFactor = Math.exp(-(0.42 + 0.00028 * nextSpeedNow) * dt);
        // Slightly firmer progressive roll-out below 30 px/s prevents micro-creep & turn lag
        const lowSpeedBoost =
          nextSpeedNow < 30 ? (1 - nextSpeedNow / 30) * 42 : 0;
        const linearDecel = (118 + lowSpeedBoost) * dt;
        const nextSpeed = nextSpeedNow * dragFactor - linearDecel;
        const remainingSv = Math.hypot(b.svx ?? 0, b.svy ?? 0);
        if (nextSpeed <= 4.2 && remainingSv <= 6) {
          b.vx = 0;
          b.vy = 0;
          b.svx = 0;
          b.svy = 0;
          b.spinZ = 0;
        } else if (nextSpeed <= 0.6) {
          b.vx = 0;
          b.vy = 0;
          b.svx = 0;
          b.svy = 0;
          b.spinZ = 0;
        } else {
          const scale = nextSpeed / nextSpeedNow;
          b.vx *= scale;
          b.vy *= scale;
        }
      } else if (!Number.isFinite(nextSpeedNow)) {
        b.vx = 0;
        b.vy = 0;
        b.svx = 0;
        b.svy = 0;
        b.spinZ = 0;
      }
    }

    // 2) Gentle pocket-jaw funnel pull & pocket captures BEFORE cushion bounce
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (!b || b.pocketed) continue;
      for (let p = 0; p < BILLIARDS_POCKETS.length; p++) {
        const pocket = BILLIARDS_POCKETS[p];
        const toPx = pocket.x - b.x;
        const toPy = pocket.y - b.y;
        const dist2 = toPx * toPx + toPy * toPy;
        const captureR = pocket.radius * 0.96;
        const attractR = pocket.radius * 1.48;

        if (dist2 <= captureR * captureR) {
          b.pocketed = true;
          b.vx = 0;
          b.vy = 0;
          b.svx = 0;
          b.svy = 0;
          b.spinZ = 0;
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

        if (dist2 <= attractR * attractR && dist2 > 1e-4) {
          const dist = Math.sqrt(dist2);
          const nx = toPx / dist;
          const ny = toPy / dist;
          const approaching = b.vx * nx + b.vy * ny > -30 || dist < pocket.radius * 1.18;
          if (approaching) {
            const pullStrength =
              (1 - (dist - captureR) / Math.max(1, attractR - captureR)) * 210;
            b.vx += nx * pullStrength * dt;
            b.vy += ny * pullStrength * dt;
          }
        }
      }
    }

    // 3) Cushion rebounds (skip pocket mouths) + Side-English cushion throw
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (!b || b.pocketed) continue;
      if (isInsidePocketMouth(b.x, b.y)) continue;

      let hitCushion = false;
      let impactSpeed = 0;
      const sideSpin = safeFinite(b.spinZ, 0);

      if (b.x < r) {
        b.x = r;
        if (b.vx < 0) {
          impactSpeed = Math.max(impactSpeed, Math.abs(b.vx));
          b.vx = -b.vx * 0.84;
          if (Math.abs(sideSpin) > 0.05) {
            b.vy += sideSpin * 28;
            b.spinZ = sideSpin * 0.62;
          }
          hitCushion = true;
        }
      } else if (b.x > BILLIARDS_TABLE_W - r) {
        b.x = BILLIARDS_TABLE_W - r;
        if (b.vx > 0) {
          impactSpeed = Math.max(impactSpeed, Math.abs(b.vx));
          b.vx = -b.vx * 0.84;
          if (Math.abs(sideSpin) > 0.05) {
            b.vy -= sideSpin * 28;
            b.spinZ = sideSpin * 0.62;
          }
          hitCushion = true;
        }
      }

      if (b.y < r) {
        b.y = r;
        if (b.vy < 0) {
          impactSpeed = Math.max(impactSpeed, Math.abs(b.vy));
          b.vy = -b.vy * 0.84;
          if (Math.abs(sideSpin) > 0.05) {
            b.vx -= sideSpin * 28;
            b.spinZ = sideSpin * 0.62;
          }
          hitCushion = true;
        }
      } else if (b.y > BILLIARDS_TABLE_H - r) {
        b.y = BILLIARDS_TABLE_H - r;
        if (b.vy > 0) {
          impactSpeed = Math.max(impactSpeed, Math.abs(b.vy));
          b.vy = -b.vy * 0.84;
          if (Math.abs(sideSpin) > 0.05) {
            b.vx += sideSpin * 28;
            b.spinZ = sideSpin * 0.62;
          }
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
        if (!a || a.pocketed) continue;
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          if (!b || b.pocketed) continue;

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

    // Final non-finite recovery guard after collision resolution
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (!b || b.pocketed) continue;
      if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) {
        b.x = clampBallCoordX(b.x);
        b.y = clampBallCoordY(b.y);
      }
      if (!Number.isFinite(b.vx) || !Number.isFinite(b.vy)) {
        b.vx = 0;
        b.vy = 0;
      }
    }
  }

  // 5) Keep active until EVERY ball on the table has completely stopped (including residual spin)
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (
      b &&
      !b.pocketed &&
      (b.vx !== 0 ||
        b.vy !== 0 ||
        Math.hypot(b.svx ?? 0, b.svy ?? 0) > 6)
    ) {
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
    spinX?: number;
    spinY?: number;
  },
): SimulatedShotOutcome {
  const safeBalls =
    Array.isArray(initialBalls) && initialBalls.length > 0
      ? initialBalls
      : createInitialBallsForMode('eight-ball');

  const safeAngle = safeFinite(shot.angle, 0);
  const safePower = Math.max(0.05, Math.min(1, safeFinite(shot.power, 0.5)));
  const safeCueX = clampBallCoordX(shot.cueStartX);
  const safeCueY = clampBallCoordY(shot.cueStartY);
  const rawSpinX = Number.isFinite(shot.spinX) ? (shot.spinX ?? 0) : 0;
  const rawSpinY = Number.isFinite(shot.spinY) ? (shot.spinY ?? 0) : 0;
  const spinMag = Math.hypot(rawSpinX, rawSpinY);
  const spinScale = spinMag > 1 ? 1 / spinMag : 1;
  const sx = rawSpinX * spinScale;
  const sy = rawSpinY * spinScale;

  const simBalls: PhysicsBall[] = safeBalls.map((b) => {
    if (b.number === 0) {
      const speed = shotPowerToSpeed(safePower);
      const ux = Math.cos(safeAngle);
      const uy = Math.sin(safeAngle);
      return {
        number: 0,
        x: safeCueX,
        y: safeCueY,
        vx: ux * speed,
        vy: uy * speed,
        svx: ux * (sy * speed * 0.56),
        svy: uy * (sy * speed * 0.56),
        spinZ: sx * Math.min(4.5, speed / 220),
        pocketed: false,
      };
    }
    return {
      number: b.number,
      x: clampBallCoordX(b.x),
      y: clampBallCoordY(b.y),
      vx: 0,
      vy: 0,
      svx: 0,
      svy: 0,
      spinZ: 0,
      pocketed: Boolean(b.pocketed),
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
    x: roundCoord(clampBallCoordX(b.x)),
    y: roundCoord(clampBallCoordY(b.y)),
    pocketed: Boolean(b.pocketed),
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
  const safeBalls = Array.isArray(balls) ? balls : [];
  const minDist2 = (r * 2 + 1.5) * (r * 2 + 1.5);
  for (let i = 0; i < safeBalls.length; i++) {
    const b = safeBalls[i];
    if (!b || b.number === 0 || b.pocketed) continue;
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
  const safeBalls = Array.isArray(balls) ? balls : [];
  for (const c of candidates) {
    if (c.x < r + 4 || c.x > BILLIARDS_TABLE_W - r - 4) continue;
    const overlaps = safeBalls.some((b) => {
      if (!b || b.number === targetBallNumber || b.pocketed) return false;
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

  const safeBalls = Array.isArray(balls) ? balls : [];
  for (let i = 0; i < safeBalls.length; i++) {
    const b = safeBalls[i];
    if (!b || b.number === 0 || b.pocketed) continue;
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
