import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Crosshair,
  Hand,
  Lock,
  RotateCcw,
  Target,
  Trophy,
  Undo2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import {
  BILLIARDS_MODES,
  getEightBallTargetNumbers,
  getLowestObjectBallNumber,
} from '../../lib/billiardsEngine';
import {
  BILLIARDS_BALL_RADIUS,
  BILLIARDS_FIXED_DT,
  BILLIARDS_POCKETS,
  BILLIARDS_TABLE_H,
  BILLIARDS_TABLE_W,
  findValidCueBallSpot,
  isValidCueBallPlacement,
  raycastBilliardsAim,
  shotPowerToSpeed,
  stepBilliardsPhysicsTick,
  type PhysicsBall,
} from '../../lib/billiardsPhysics';
import { getServerNow } from '../../lib/serverTime';
import { sound } from '../../lib/sound';
import type {
  BilliardsBallState,
  BilliardsGameState,
  Player,
  RoomState,
} from '../../types/game';

interface BilliardsGameProps {
  room: RoomState;
  game: BilliardsGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onPlaceCueBall: (x: number, y: number) => Promise<void> | void;
  onTakeShot: (payload: {
    angle: number;
    power: number;
    cueStartX: number;
    cueStartY: number;
  }) => Promise<void> | void;
  onCommitShot: (shotId: string) => Promise<void> | void;
  onFinishSpeedTimer: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => Promise<void> | void;
}

const RAIL_MARGIN = 46;
const LANDSCAPE_W = BILLIARDS_TABLE_W + RAIL_MARGIN * 2;
const LANDSCAPE_H = BILLIARDS_TABLE_H + RAIL_MARGIN * 2;
const PORTRAIT_W = BILLIARDS_TABLE_H + RAIL_MARGIN * 2;
const PORTRAIT_H = BILLIARDS_TABLE_W + RAIL_MARGIN * 2;

const BALL_COLORS: Record<number, { base: string; rim: string }> = {
  0: { base: '#F8FAFC', rim: '#CBD5E1' },
  1: { base: '#FACC15', rim: '#CA8A04' },
  2: { base: '#2563EB', rim: '#1D4ED8' },
  3: { base: '#EF4444', rim: '#B91C1C' },
  4: { base: '#7C3AED', rim: '#5B21B6' },
  5: { base: '#F97316', rim: '#C2410C' },
  6: { base: '#16A34A', rim: '#15803D' },
  7: { base: '#9F1239', rim: '#881337' },
  8: { base: '#111827', rim: '#030712' },
  9: { base: '#FACC15', rim: '#CA8A04' },
  10: { base: '#2563EB', rim: '#1D4ED8' },
  11: { base: '#EF4444', rim: '#B91C1C' },
  12: { base: '#7C3AED', rim: '#5B21B6' },
  13: { base: '#F97316', rim: '#C2410C' },
  14: { base: '#16A34A', rim: '#15803D' },
  15: { base: '#9F1239', rim: '#881337' },
};

function normalizeAngleDiff(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function clientToTableXY(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  isPortrait: boolean,
): { tx: number; ty: number } {
  const logicalW = isPortrait ? PORTRAIT_W : LANDSCAPE_W;
  const logicalH = isPortrait ? PORTRAIT_H : LANDSCAPE_H;
  const cx = ((clientX - rect.left) / Math.max(1, rect.width)) * logicalW;
  const cy = ((clientY - rect.top) / Math.max(1, rect.height)) * logicalH;

  if (!isPortrait) {
    return {
      tx: cx - RAIL_MARGIN,
      ty: cy - RAIL_MARGIN,
    };
  }
  return {
    tx: cy - RAIL_MARGIN,
    ty: BILLIARDS_TABLE_H - (cx - RAIL_MARGIN),
  };
}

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
  const t = c1 / c2;
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function formatClockMmSs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface DroppingBallAnim {
  number: number;
  startX: number;
  startY: number;
  pocketX: number;
  pocketY: number;
  startTime: number;
}

interface DrawableBall extends BilliardsBallState {
  rollPhase?: number;
  rollDirX?: number;
  rollDirY?: number;
}

export function BilliardsGame({
  game,
  players,
  currentPlayerId,
  isHost,
  onPlaceCueBall,
  onTakeShot,
  onCommitShot,
  onFinishSpeedTimer,
  onRestartGame,
  onReturnToLobby,
}: BilliardsGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sliderTrackRef = useRef<HTMLDivElement | null>(null);
  const feltPatternRef = useRef<CanvasPattern | null>(null);

  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  const [aimAngle, setAimAngle] = useState<number>(0);
  const [pullPower, setPullPower] = useState<number>(0);
  const [isDraggingSlider, setIsDraggingSlider] = useState<boolean>(false);
  const [isCancelPull, setIsCancelPull] = useState<boolean>(false);
  const [ballInHandTool, setBallInHandTool] = useState<'move' | 'aim'>('move');
  const [localCueDrag, setLocalCueDrag] = useState<{ x: number; y: number } | null>(
    null,
  );
  const [isSubmittingShot, setIsSubmittingShot] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => getServerNow());

  // Pointer-aim session refs (supports both tap-to-aim & cue-stick lever rotation without hover chasing)
  const aimDragSessionRef = useRef<{
    active: boolean;
    mode: 'table' | 'lever';
    lastPointerAngle: number;
    moved: boolean;
  }>({
    active: false,
    mode: 'table',
    lastPointerAngle: 0,
    moved: false,
  });

  // Refs synced for 60fps Canvas loop
  const gameRef = useRef(game);
  gameRef.current = game;
  const aimAngleRef = useRef(aimAngle);
  aimAngleRef.current = aimAngle;
  const pullPowerRef = useRef(pullPower);
  pullPowerRef.current = pullPower;
  const isCancelPullRef = useRef(isCancelPull);
  isCancelPullRef.current = isCancelPull;
  const isDraggingSliderRef = useRef(isDraggingSlider);
  isDraggingSliderRef.current = isDraggingSlider;
  const localCueDragRef = useRef(localCueDrag);
  localCueDragRef.current = localCueDrag;
  const isPortraitRef = useRef(isPortraitMobile);
  isPortraitRef.current = isPortraitMobile;
  const isMyTurnRef = useRef(false);

  const onCommitShotRef = useRef(onCommitShot);
  onCommitShotRef.current = onCommitShot;

  const simRef = useRef<{
    activeShotId: string | null;
    balls: PhysicsBall[];
    ticksProcessed: number;
    physicsSettledAtPerf: number | null;
    commitSent: boolean;
    dropping: DroppingBallAnim[];
    strikeAnim: {
      angle: number;
      cueX: number;
      cueY: number;
      power: number;
      startedAtPerf: number;
    } | null;
    lastSoundAtPerf: number;
  }>({
    activeShotId: null,
    balls: [],
    ticksProcessed: 0,
    physicsSettledAtPerf: null,
    commitSent: false,
    dropping: [],
    strikeAnim: null,
    lastSoundAtPerf: 0,
  });

  const playersMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const orderedPlayers = useMemo(() => {
    const arr: Player[] = [];
    for (const id of game.playerOrder) {
      if (playersMap[id]) arr.push(playersMap[id]);
    }
    return arr;
  }, [game.playerOrder, playersMap]);

  const isMyTurn =
    game.phase === 'playing' &&
    game.turnPlayerId === currentPlayerId &&
    !game.activeShot;
  isMyTurnRef.current = isMyTurn;

  const isAimLocked = isDraggingSlider || pullPower > 0.01;

  const modeMeta = useMemo(
    () => BILLIARDS_MODES.find((m) => m.id === game.mode) ?? BILLIARDS_MODES[0],
    [game.mode],
  );

  // Detect responsive orientation (< 640px vertical table)
  useEffect(() => {
    const onResize = () => {
      setIsPortraitMobile(window.innerWidth < 640);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Reset ball-in-hand tool & pull state cleanly on turn/shot change
  useEffect(() => {
    if (game.ballInHand && isMyTurn) {
      setBallInHandTool('move');
    } else {
      setBallInHandTool('aim');
      setLocalCueDrag(null);
    }
    setPullPower(0);
    setIsDraggingSlider(false);
    setIsCancelPull(false);
  }, [game.ballInHand, isMyTurn, game.turnPlayerId, game.shotCount]);

  // Speed Pool countdown clock + auto-expiration trigger
  const speedTimeoutTriggeredRef = useRef(false);
  useEffect(() => {
    speedTimeoutTriggeredRef.current = false;
  }, [game.startedAt, game.mode]);

  useEffect(() => {
    if (game.mode !== 'speed-pool' || game.phase !== 'playing' || !game.endsAt) {
      return;
    }
    const interval = window.setInterval(() => {
      const current = getServerNow();
      setNowMs(current);
      if (
        game.endsAt &&
        current >= game.endsAt &&
        !speedTimeoutTriggeredRef.current &&
        (isHost || game.turnPlayerId === currentPlayerId)
      ) {
        speedTimeoutTriggeredRef.current = true;
        void onFinishSpeedTimer();
      }
    }, 200);
    return () => window.clearInterval(interval);
  }, [
    game.mode,
    game.phase,
    game.endsAt,
    isHost,
    game.turnPlayerId,
    currentPlayerId,
    onFinishSpeedTimer,
  ]);

  // Smart default initial aim angle pointing toward lowest / legal target ball on turn start
  useEffect(() => {
    if (!isMyTurn) return;
    const cue = game.balls.find((b) => b.number === 0);
    if (!cue || cue.pocketed) return;

    let target: BilliardsBallState | undefined;
    if (game.mode === 'nine-ball') {
      const lowNum = getLowestObjectBallNumber(game.balls, 9);
      target = game.balls.find((b) => b.number === lowNum && !b.pocketed);
    } else if (game.mode === 'eight-ball') {
      const legalNums = getEightBallTargetNumbers(game, currentPlayerId);
      target = game.balls.find((b) => legalNums.includes(b.number) && !b.pocketed);
    } else {
      target = game.balls.find((b) => b.number !== 0 && !b.pocketed);
    }

    if (target) {
      setAimAngle(Math.atan2(target.y - cue.y, target.x - cue.x));
    }
  }, [game.shotCount, game.turnPlayerId, isMyTurn]); // eslint-disable-line react-hooks/exhaustive-deps

  // Watchdog fallback for activeShot commit if tab throttled or shooter dropped
  useEffect(() => {
    if (!game.activeShot || game.phase !== 'playing') return;
    const shot = game.activeShot;
    const waitMs = Math.max(
      350,
      shot.firedAt + shot.simDurationMs + 950 - getServerNow(),
    );
    const shouldAct = isHost || shot.shooterId === currentPlayerId;
    if (!shouldAct) return;
    const timer = window.setTimeout(() => {
      if (gameRef.current.activeShot?.id === shot.id) {
        void onCommitShotRef.current(shot.id);
      }
    }, waitMs);
    return () => window.clearTimeout(timer);
  }, [game.activeShot, game.phase, isHost, currentPlayerId]);

  const legalTargetSet = useMemo(() => {
    if (game.mode === 'eight-ball') {
      return new Set(getEightBallTargetNumbers(game, game.turnPlayerId));
    }
    if (game.mode === 'nine-ball') {
      const low = getLowestObjectBallNumber(game.balls, 9);
      return new Set(low !== null ? [low] : []);
    }
    return new Set(
      game.balls.filter((b) => b.number !== 0 && !b.pocketed).map((b) => b.number),
    );
  }, [game.mode, game.balls, game.turnPlayerId, game.playerGroups]);
  const legalTargetSetRef = useRef(legalTargetSet);
  legalTargetSetRef.current = legalTargetSet;

  // ============================================================================
  // 60FPS Sub-Stepped Canvas Physics & 8-Ball-Pool Rendering Loop
  // ============================================================================
  useEffect(() => {
    let rafId = 0;

    const getFeltPattern = (ctx: CanvasRenderingContext2D) => {
      if (feltPatternRef.current) return feltPatternRef.current;
      const off = document.createElement('canvas');
      off.width = 48;
      off.height = 48;
      const octx = off.getContext('2d');
      if (octx) {
        octx.clearRect(0, 0, 48, 48);
        for (let y = 0; y < 48; y += 3) {
          for (let x = 0; x < 48; x += 3) {
            const odd = ((x + y) / 3) % 2 === 0;
            octx.fillStyle = odd
              ? 'rgba(255, 255, 255, 0.018)'
              : 'rgba(0, 0, 0, 0.025)';
            octx.fillRect(x, y, 1.5, 1.5);
          }
        }
        feltPatternRef.current = ctx.createPattern(off, 'repeat');
      }
      return feltPatternRef.current;
    };

    const renderFrame = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }

      const g = gameRef.current;
      const isPortrait = isPortraitRef.current;
      const logicalW = isPortrait ? PORTRAIT_W : LANDSCAPE_W;
      const logicalH = isPortrait ? PORTRAIT_H : LANDSCAPE_H;
      const dpr = Math.min(2, window.devicePixelRatio || 1);

      const targetPxW = Math.round(logicalW * dpr);
      const targetPxH = Math.round(logicalH * dpr);
      if (canvas.width !== targetPxW || canvas.height !== targetPxH) {
        canvas.width = targetPxW;
        canvas.height = targetPxH;
      }

      const sim = simRef.current;
      const activeShot = g.activeShot;
      const nowPerf = performance.now();

      if (activeShot) {
        if (sim.activeShotId !== activeShot.id) {
          const speed = shotPowerToSpeed(activeShot.power);
          sim.activeShotId = activeShot.id;
          sim.balls = g.balls.map((b) => {
            if (b.number === 0) {
              return {
                number: 0,
                x: activeShot.cueStartX,
                y: activeShot.cueStartY,
                vx: Math.cos(activeShot.angle) * speed,
                vy: Math.sin(activeShot.angle) * speed,
                pocketed: false,
                rollPhase: 0,
                rollDirX: Math.cos(activeShot.angle),
                rollDirY: Math.sin(activeShot.angle),
              };
            }
            return {
              number: b.number,
              x: b.x,
              y: b.y,
              vx: 0,
              vy: 0,
              pocketed: b.pocketed,
              rollPhase: 0,
              rollDirX: 1,
              rollDirY: 0,
            };
          });
          sim.ticksProcessed = 0;
          sim.physicsSettledAtPerf = null;
          sim.commitSent = false;
          sim.dropping = [];
          sim.strikeAnim = {
            angle: activeShot.angle,
            cueX: activeShot.cueStartX,
            cueY: activeShot.cueStartY,
            power: activeShot.power,
            startedAtPerf: nowPerf,
          };
          sound.billiardCueHit(activeShot.power);
        }

        if (sim.physicsSettledAtPerf === null) {
          const elapsedServerMs = Math.max(0, getServerNow() - activeShot.firedAt);
          const targetTicks = Math.min(
            120 * 16,
            Math.floor(elapsedServerMs / (BILLIARDS_FIXED_DT * 1000)),
          );
          let stepsThisFrame = 0;
          const maxStepsPerFrame = 24;
          let stillMoving = true;

          while (
            sim.ticksProcessed < targetTicks &&
            stepsThisFrame < maxStepsPerFrame &&
            stillMoving
          ) {
            sim.ticksProcessed++;
            stepsThisFrame++;
            const tracker = {
              firstHitNumber: null as number | null,
              cushionHitCount: 0,
              pocketedEvents: [],
            };
            stillMoving = stepBilliardsPhysicsTick(
              sim.balls,
              sim.ticksProcessed * BILLIARDS_FIXED_DT * 1000,
              tracker,
              {
                onBallHit: (intensity) => {
                  const t = performance.now();
                  if (t - sim.lastSoundAtPerf > 32) {
                    sim.lastSoundAtPerf = t;
                    sound.billiardBallHit(intensity);
                  }
                },
                onCushionHit: (intensity) => {
                  const t = performance.now();
                  if (t - sim.lastSoundAtPerf > 42) {
                    sim.lastSoundAtPerf = t;
                    sound.billiardCushion(intensity);
                  }
                },
                onPocket: (evt) => {
                  sound.billiardPocket();
                  const ballObj = sim.balls.find((bb) => bb.number === evt.number);
                  sim.dropping.push({
                    number: evt.number,
                    startX: ballObj ? ballObj.x : evt.pocketX,
                    startY: ballObj ? ballObj.y : evt.pocketY,
                    pocketX: evt.pocketX,
                    pocketY: evt.pocketY,
                    startTime: performance.now(),
                  });
                },
              },
            );
            if (!stillMoving || sim.ticksProcessed >= 120 * 16) {
              sim.physicsSettledAtPerf = nowPerf;
              break;
            }
          }
        }

        // Wait until EVERY ball has stopped AND pocket drop animations finish cleanly
        const hasDroppingAnim = sim.dropping.some((d) => nowPerf - d.startTime < 280);
        if (
          sim.physicsSettledAtPerf !== null &&
          !hasDroppingAnim &&
          !sim.commitSent &&
          nowPerf - sim.physicsSettledAtPerf >= 90
        ) {
          if (activeShot.shooterId === currentPlayerId || isHost) {
            sim.commitSent = true;
            void onCommitShotRef.current(activeShot.id);
          }
        }
      } else if (sim.activeShotId !== null) {
        sim.activeShotId = null;
        sim.balls = [];
        sim.ticksProcessed = 0;
        sim.physicsSettledAtPerf = null;
        sim.commitSent = false;
        sim.strikeAnim = null;
      }

      const drawableBalls: DrawableBall[] = activeShot
        ? sim.balls
        : g.balls.map((b) => {
            if (b.number === 0 && localCueDragRef.current) {
              return {
                ...b,
                x: localCueDragRef.current.x,
                y: localCueDragRef.current.y,
                pocketed: false,
              };
            }
            return b;
          });

      sim.dropping = sim.dropping.filter((d) => nowPerf - d.startTime < 280);

      // ---------------- DRAWING ----------------
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, logicalW, logicalH);

      ctx.save();
      if (isPortrait) {
        ctx.translate(RAIL_MARGIN + BILLIARDS_TABLE_H, RAIL_MARGIN);
        ctx.rotate(Math.PI / 2);
      } else {
        ctx.translate(RAIL_MARGIN, RAIL_MARGIN);
      }

      // 1) Outer Mahogany Tournament Rails + Metallic Corner Brackets
      const outerGrad = ctx.createLinearGradient(
        -RAIL_MARGIN,
        -RAIL_MARGIN,
        BILLIARDS_TABLE_W + RAIL_MARGIN,
        BILLIARDS_TABLE_H + RAIL_MARGIN,
      );
      outerGrad.addColorStop(0, '#5A2D14');
      outerGrad.addColorStop(0.45, '#3E1C0B');
      outerGrad.addColorStop(1, '#261006');
      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      ctx.roundRect(
        -RAIL_MARGIN,
        -RAIL_MARGIN,
        BILLIARDS_TABLE_W + RAIL_MARGIN * 2,
        BILLIARDS_TABLE_H + RAIL_MARGIN * 2,
        28,
      );
      ctx.fill();

      // Satin bevel rim
      ctx.strokeStyle = 'rgba(245, 200, 130, 0.24)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Brushed metallic corner & side pocket brackets
      drawCornerAndSidePlates(ctx);

      // Inner wooden edge shadow
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.52)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(
        -13,
        -13,
        BILLIARDS_TABLE_W + 26,
        BILLIARDS_TABLE_H + 26,
        13,
      );
      ctx.stroke();

      // Cushion nose band (rich tournament emerald dark rail)
      ctx.fillStyle = '#064027';
      ctx.beginPath();
      ctx.roundRect(
        -11,
        -11,
        BILLIARDS_TABLE_W + 22,
        BILLIARDS_TABLE_H + 22,
        11,
      );
      ctx.fill();

      // Inlaid Pearl Diamond Sights along the wood rails
      drawRailDiamonds(ctx);

      // 2) Emerald Baize Felt Surface with Overhead Lamp Glow & Weave Texture
      const feltGrad = ctx.createRadialGradient(
        BILLIARDS_TABLE_W * 0.5,
        BILLIARDS_TABLE_H * 0.48,
        55,
        BILLIARDS_TABLE_W * 0.5,
        BILLIARDS_TABLE_H * 0.5,
        BILLIARDS_TABLE_W * 0.68,
      );
      feltGrad.addColorStop(0, '#138252');
      feltGrad.addColorStop(0.62, '#0C5D39');
      feltGrad.addColorStop(1, '#073A23');
      ctx.fillStyle = feltGrad;
      ctx.fillRect(0, 0, BILLIARDS_TABLE_W, BILLIARDS_TABLE_H);

      const pattern = getFeltPattern(ctx);
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, BILLIARDS_TABLE_W, BILLIARDS_TABLE_H);
      }

      // Cushion bevel segments & cast shadow onto felt
      drawCushionRails(ctx);

      // Head string baulk line, D-semi-circle & foot spot
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(250, 4);
      ctx.lineTo(250, BILLIARDS_TABLE_H - 4);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(250, BILLIARDS_TABLE_H / 2, 74, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.arc(735, 250, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 3) 6 Deep Recessed 3D Pockets
      for (const pocket of BILLIARDS_POCKETS) {
        // Outer metallic socket ring
        const rimGrad = ctx.createRadialGradient(
          pocket.x,
          pocket.y,
          pocket.radius * 0.6,
          pocket.x,
          pocket.y,
          pocket.radius + 6.5,
        );
        rimGrad.addColorStop(0, '#451A03');
        rimGrad.addColorStop(0.55, '#B4833E');
        rimGrad.addColorStop(1, '#6E4B1E');
        ctx.fillStyle = rimGrad;
        ctx.beginPath();
        ctx.arc(pocket.x, pocket.y, pocket.radius + 5.5, 0, Math.PI * 2);
        ctx.fill();

        // Deep leather pit
        const pitGrad = ctx.createRadialGradient(
          pocket.x,
          pocket.y,
          pocket.radius * 0.25,
          pocket.x,
          pocket.y,
          pocket.radius,
        );
        pitGrad.addColorStop(0, '#020305');
        pitGrad.addColorStop(0.75, '#07090E');
        pitGrad.addColorStop(1, '#161B26');
        ctx.fillStyle = pitGrad;
        ctx.beginPath();
        ctx.arc(pocket.x, pocket.y, pocket.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // 4) Dropping Ball Shrink & Glide Animations
      for (const drop of sim.dropping) {
        const progress = Math.min(1, (nowPerf - drop.startTime) / 280);
        const eased = progress * progress;
        const bx = drop.startX + (drop.pocketX - drop.startX) * eased;
        const by = drop.startY + (drop.pocketY - drop.startY) * eased;
        const scale = Math.max(0.22, 1 - progress * 0.78);
        const alpha = 1 - progress * 0.92;
        drawSingleBall(
          ctx,
          { number: drop.number, x: bx, y: by, pocketed: false },
          BILLIARDS_BALL_RADIUS * scale,
          alpha,
          isPortrait,
        );
      }

      // 5) Pro 8-Ball-Pool Aim Guide + Ghost Ring + Target & Deflection Lines
      const cueBall = drawableBalls.find((b) => b.number === 0);
      const showAimGuide =
        isMyTurnRef.current &&
        !activeShot &&
        cueBall &&
        !cueBall.pocketed &&
        !(g.ballInHand && localCueDragRef.current);

      if (showAimGuide && cueBall) {
        const ray = raycastBilliardsAim(
          drawableBalls,
          cueBall.x,
          cueBall.y,
          aimAngleRef.current,
        );
        const hitIsLegal = ray.hitBall
          ? legalTargetSetRef.current.has(ray.hitBall.number)
          : true;

        const mainColor = !ray.hitBall
          ? 'rgba(255, 255, 255, 0.72)'
          : hitIsLegal
            ? 'rgba(255, 255, 255, 0.9)'
            : 'rgba(251, 113, 133, 0.9)';

        ctx.save();
        // Crisp dotted cue trajectory
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(cueBall.x, cueBall.y);
        ctx.lineTo(ray.endX, ray.endY);
        ctx.stroke();

        // Ghost cue ball impact circle
        ctx.setLineDash([]);
        ctx.fillStyle = !ray.hitBall
          ? 'rgba(255,255,255,0.08)'
          : hitIsLegal
            ? 'rgba(255,255,255,0.14)'
            : 'rgba(244,63,94,0.16)';
        ctx.beginPath();
        ctx.arc(ray.endX, ray.endY, BILLIARDS_BALL_RADIUS, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = mainColor;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Illegal target warning X or legal center aim dot
        if (ray.hitBall && !hitIsLegal) {
          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ray.endX - 4.5, ray.endY - 4.5);
          ctx.lineTo(ray.endX + 4.5, ray.endY + 4.5);
          ctx.moveTo(ray.endX + 4.5, ray.endY - 4.5);
          ctx.lineTo(ray.endX - 4.5, ray.endY + 4.5);
          ctx.stroke();
        } else {
          ctx.fillStyle = mainColor;
          ctx.beginPath();
          ctx.arc(ray.endX, ray.endY, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Target object ball vector + Cue ball tangent deflection line
        if (
          ray.hitBall &&
          typeof ray.targetDirX === 'number' &&
          typeof ray.targetDirY === 'number'
        ) {
          ctx.strokeStyle = hitIsLegal
            ? 'rgba(52, 211, 153, 0.92)'
            : 'rgba(251, 113, 133, 0.85)';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ray.hitBall.x, ray.hitBall.y);
          ctx.lineTo(
            ray.hitBall.x + ray.targetDirX * 105,
            ray.hitBall.y + ray.targetDirY * 105,
          );
          ctx.stroke();

          if (
            typeof ray.cueDeflectX === 'number' &&
            typeof ray.cueDeflectY === 'number'
          ) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(ray.endX, ray.endY);
            ctx.lineTo(
              ray.endX + ray.cueDeflectX * 54,
              ray.endY + ray.cueDeflectY * 54,
            );
            ctx.stroke();
          }
        } else if (
          typeof ray.wallBounceX === 'number' &&
          typeof ray.wallBounceY === 'number'
        ) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(ray.endX, ray.endY);
          ctx.lineTo(ray.wallBounceX, ray.wallBounceY);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 6) Active Table Balls (3D Shaded + Rolling Spin)
      for (const b of drawableBalls) {
        if (b.pocketed) continue;

        if (b.number === 0 && g.ballInHand && isMyTurnRef.current && !activeShot) {
          const validPos = isValidCueBallPlacement(drawableBalls, b.x, b.y);
          const pulse = 0.5 + 0.5 * Math.sin(nowPerf * 0.008);
          ctx.save();
          ctx.strokeStyle = validPos ? '#34D399' : '#FB7185';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(
            b.x,
            b.y,
            BILLIARDS_BALL_RADIUS + 5.5 + pulse * 2,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
          ctx.restore();
        }

        if (
          isMyTurnRef.current &&
          !activeShot &&
          b.number !== 0 &&
          ((g.mode === 'nine-ball' && legalTargetSetRef.current.has(b.number)) ||
            (g.mode === 'eight-ball' &&
              legalTargetSetRef.current.size === 1 &&
              legalTargetSetRef.current.has(8) &&
              b.number === 8))
        ) {
          const pulse = 0.45 + 0.35 * Math.sin(nowPerf * 0.006);
          ctx.save();
          ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(b.x, b.y, BILLIARDS_BALL_RADIUS + 4.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        drawSingleBall(ctx, b, BILLIARDS_BALL_RADIUS, 1, isPortrait);
      }

      // 7) 3D Cue Stick Rendering (Pullback + Strike Follow-through + Fade Out)
      if (showAimGuide && cueBall) {
        const effectivePull = isCancelPullRef.current ? 0 : pullPowerRef.current;
        const pullOffset = 18 + effectivePull * 105;
        drawCueStick(
          ctx,
          cueBall.x,
          cueBall.y,
          aimAngleRef.current,
          pullOffset,
          1,
          effectivePull,
        );
      } else if (sim.strikeAnim && nowPerf - sim.strikeAnim.startedAtPerf < 260) {
        const elapsed = nowPerf - sim.strikeAnim.startedAtPerf;
        const startOff = 18 + sim.strikeAnim.power * 96;
        let currentOff = 10;
        let stickAlpha = 1;

        if (elapsed < 75) {
          // Rapid forward strike into cue ball
          const k = elapsed / 75;
          const easeOut = 1 - Math.pow(1 - k, 2);
          currentOff = startOff * (1 - easeOut) + 6 * easeOut;
        } else {
          // Smooth follow-through & gentle fade-out
          const k = Math.min(1, (elapsed - 75) / 185);
          currentOff = 6 + k * 8;
          stickAlpha = Math.max(0, 1 - k);
        }

        drawCueStick(
          ctx,
          sim.strikeAnim.cueX,
          sim.strikeAnim.cueY,
          sim.strikeAnim.angle,
          currentOff,
          stickAlpha,
          0,
        );
      }

      ctx.restore();
      ctx.restore();

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [currentPlayerId, isHost]);

  // ============================================================================
  // Press-and-Drag / Cue-Lever Aiming (NO Hover Mouse Chasing!) + Aim Lock
  // ============================================================================
  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isMyTurn || game.activeShot) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const { tx, ty } = clientToTableXY(e.clientX, e.clientY, rect, isPortraitMobile);

    const cue = game.balls.find((b) => b.number === 0);
    const cx = localCueDrag ? localCueDrag.x : cue?.x ?? 250;
    const cy = localCueDrag ? localCueDrag.y : cue?.y ?? 250;
    const nearCue = Math.hypot(tx - cx, ty - cy) <= 40;

    // 1) Ball-in-Hand Cue Ball Drag
    if (game.ballInHand && !isAimLocked && (ballInHandTool === 'move' || nearCue)) {
      e.currentTarget.setPointerCapture(e.pointerId);
      const spot = isValidCueBallPlacement(game.balls, tx, ty)
        ? { x: tx, y: ty }
        : findValidCueBallSpot(game.balls, tx, ty);
      setLocalCueDrag(spot);
      return;
    }

    // 2) Aim is locked while pulling the power bar!
    if (isAimLocked) return;

    e.currentTarget.setPointerCapture(e.pointerId);

    // Check if pointer grabbed near the Cue Stick behind the cue ball (lever rotation mode)
    const backX = cx - Math.cos(aimAngle) * 265;
    const backY = cy - Math.sin(aimAngle) * 265;
    const cueStartX = cx - Math.cos(aimAngle) * 16;
    const cueStartY = cy - Math.sin(aimAngle) * 16;
    const distToStick = distancePointToSegment(
      tx,
      ty,
      cueStartX,
      cueStartY,
      backX,
      backY,
    );

    const ptrAngle = Math.atan2(ty - cy, tx - cx);

    if (distToStick <= 34) {
      aimDragSessionRef.current = {
        active: true,
        mode: 'lever',
        lastPointerAngle: ptrAngle,
        moved: false,
      };
    } else {
      // Tap/click on table aims directly toward pointer if cleanly away from ball, then drags smoothly
      if (Math.hypot(tx - cx, ty - cy) >= 22) {
        setAimAngle(ptrAngle);
      }
      aimDragSessionRef.current = {
        active: true,
        mode: 'table',
        lastPointerAngle: ptrAngle,
        moved: false,
      };
    }
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isMyTurn || game.activeShot) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (localCueDrag) {
      const rect = canvas.getBoundingClientRect();
      const { tx, ty } = clientToTableXY(e.clientX, e.clientY, rect, isPortraitMobile);
      const clampedX = Math.max(
        BILLIARDS_BALL_RADIUS + 3,
        Math.min(BILLIARDS_TABLE_W - BILLIARDS_BALL_RADIUS - 3, tx),
      );
      const clampedY = Math.max(
        BILLIARDS_BALL_RADIUS + 3,
        Math.min(BILLIARDS_TABLE_H - BILLIARDS_BALL_RADIUS - 3, ty),
      );
      setLocalCueDrag({ x: clampedX, y: clampedY });
      return;
    }

    // Strict rule: NEVER chase hover! Only rotate while pointer button / finger is pressed!
    if (!aimDragSessionRef.current.active || isAimLocked) return;

    const rect = canvas.getBoundingClientRect();
    const { tx, ty } = clientToTableXY(e.clientX, e.clientY, rect, isPortraitMobile);
    const cue = game.balls.find((b) => b.number === 0);
    const cx = cue?.x ?? 250;
    const cy = cue?.y ?? 250;
    if (Math.hypot(tx - cx, ty - cy) < 12) return;

    const newPtrAngle = Math.atan2(ty - cy, tx - cx);
    const delta = normalizeAngleDiff(
      newPtrAngle - aimDragSessionRef.current.lastPointerAngle,
    );
    aimDragSessionRef.current.lastPointerAngle = newPtrAngle;
    aimDragSessionRef.current.moved = true;

    setAimAngle((prev) => prev + delta);
  };

  const handleCanvasPointerUp = async (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (localCueDrag) {
      const finalSpot = isValidCueBallPlacement(
        game.balls,
        localCueDrag.x,
        localCueDrag.y,
      )
        ? localCueDrag
        : findValidCueBallSpot(game.balls, localCueDrag.x, localCueDrag.y);
      setLocalCueDrag(null);
      setBallInHandTool('aim');
      await onPlaceCueBall(finalSpot.x, finalSpot.y);
      return;
    }
    aimDragSessionRef.current.active = false;
  };

  // ============================================================================
  // Vertical Left-Side Power Bar (Drag Down to Charge, Drag Top/Outside to Cancel)
  // ============================================================================
  const evaluateVerticalPull = useCallback(
    (clientX: number, clientY: number): { power: number; canceled: boolean } => {
      const el = sliderTrackRef.current;
      if (!el) return { power: 0, canceled: true };
      const rect = el.getBoundingClientRect();
      const topPadding = 16;
      const usableH = Math.max(40, rect.height - topPadding * 2);
      const ratio = (clientY - (rect.top + topPadding)) / usableH;
      const power = Math.max(0, Math.min(1, ratio));

      const trackCenterX = rect.left + rect.width / 2;
      const horizontalEscape = Math.abs(clientX - trackCenterX) > rect.width * 0.5 + 70;
      const canceled = power < 0.06 || horizontalEscape;

      return { power, canceled };
    },
    [],
  );

  const fireShotWithPower = async (powerVal: number, canceled: boolean) => {
    if (!isMyTurn || isSubmittingShot || game.activeShot) return;
    if (canceled || powerVal < 0.06) {
      setPullPower(0);
      setIsCancelPull(false);
      return;
    }
    const cue = game.balls.find((b) => b.number === 0);
    const cx = localCueDrag ? localCueDrag.x : cue?.x ?? 250;
    const cy = localCueDrag ? localCueDrag.y : cue?.y ?? 250;
    setIsSubmittingShot(true);
    try {
      await onTakeShot({
        angle: aimAngle,
        power: powerVal,
        cueStartX: cx,
        cueStartY: cy,
      });
    } finally {
      setPullPower(0);
      setIsCancelPull(false);
      setIsSubmittingShot(false);
    }
  };

  const handleSliderPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isMyTurn || isSubmittingShot || game.activeShot) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingSlider(true);
    const { power, canceled } = evaluateVerticalPull(e.clientX, e.clientY);
    setPullPower(power);
    setIsCancelPull(canceled);
  };

  const handleSliderPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDraggingSlider) return;
    const { power, canceled } = evaluateVerticalPull(e.clientX, e.clientY);
    setPullPower(power);
    setIsCancelPull(canceled);
  };

  const handleSliderPointerUp = async (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDraggingSlider) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDraggingSlider(false);
    const { power, canceled } = evaluateVerticalPull(e.clientX, e.clientY);
    await fireShotWithPower(power, canceled);
  };

  const turnPlayer = playersMap[game.turnPlayerId];
  const remainingTimeMs =
    game.mode === 'speed-pool' && game.endsAt
      ? Math.max(0, game.endsAt - nowMs)
      : null;

  const solidsRemaining = useMemo(
    () => game.balls.filter((b) => b.number >= 1 && b.number <= 7 && !b.pocketed),
    [game.balls],
  );
  const stripesRemaining = useMemo(
    () => game.balls.filter((b) => b.number >= 9 && b.number <= 15 && !b.pocketed),
    [game.balls],
  );
  const lowestNineBall =
    game.mode === 'nine-ball' ? getLowestObjectBallNumber(game.balls, 9) : null;

  const sortedFinishPlayers = useMemo(() => {
    return [...orderedPlayers].sort((a, b) => {
      if (a.id === game.winnerId) return -1;
      if (b.id === game.winnerId) return 1;
      return (game.playerScores[b.id] ?? 0) - (game.playerScores[a.id] ?? 0);
    });
  }, [orderedPlayers, game.winnerId, game.playerScores]);

  const powerPct = isCancelPull ? 0 : Math.round(pullPower * 100);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-6xl mx-auto px-2 sm:px-5 py-3 sm:py-4 space-y-3"
    >
      {/* Top Match HUD + Players Strip Combined Compactly */}
      <section className="rounded-2xl bg-[#15171E] border border-white/[0.08] p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-display font-bold text-base text-white">
            بلياردو
          </span>
          <span className="text-slate-500" aria-hidden="true">
            ·
          </span>
          <span className="text-xs sm:text-sm font-semibold text-amber-300">
            {modeMeta.label}
          </span>
          {game.mode === 'nine-ball' && lowestNineBall !== null && (
            <>
              <span className="text-slate-500" aria-hidden="true">
                ·
              </span>
              <span className="text-xs font-bold text-emerald-300 tabular-nums">
                الهدف الحالي: كرة #{lowestNineBall}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {game.mode === 'speed-pool' && remainingTimeMs !== null && (
            <div
              className={`px-3 py-1 rounded-xl border font-mono text-sm font-bold tabular-nums inline-flex items-center gap-1.5 ${
                remainingTimeMs <= 15000
                  ? 'bg-rose-950/50 border-rose-500/50 text-rose-200'
                  : 'bg-[#0F1117] border-white/10 text-amber-300'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>{formatClockMmSs(remainingTimeMs)}</span>
            </div>
          )}

          {game.phase === 'playing' && turnPlayer && (
            <div
              className={`px-3 py-1 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center gap-2 ${
                isMyTurn
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  : 'bg-[#0F1117] border-white/10 text-slate-200'
              }`}
            >
              <span>{getAvatarById(turnPlayer.avatarId).emoji}</span>
              <span>
                {isMyTurn
                  ? game.activeShot
                    ? 'ضربتك جارية...'
                    : 'دورك الآن!'
                  : `دور: ${turnPlayer.name}`}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Players Score & Group Strip */}
      <section
        aria-label="اللاعبون والمجموعات"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2"
      >
        {orderedPlayers.map((p) => {
          const isTurn =
            game.phase === 'playing' && game.turnPlayerId === p.id;
          const group = game.playerGroups?.[p.id];
          const score = game.playerScores?.[p.id] ?? 0;
          const potted = game.playerPottedCount?.[p.id] ?? 0;
          const shots = game.playerShots?.[p.id] ?? 0;
          const streak = game.playerStreaks?.[p.id] ?? 0;
          const avatar = getAvatarById(p.avatarId);

          const groupBalls =
            group === 'solids'
              ? solidsRemaining
              : group === 'stripes'
                ? stripesRemaining
                : [];

          return (
            <div
              key={p.id}
              className={`rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                isTurn
                  ? 'bg-[#1B2220] border-emerald-400/55'
                  : 'bg-[#15171E] border-white/[0.07]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`w-8 h-8 rounded-xl ${avatar.bgClass} flex items-center justify-center text-sm shrink-0`}
                  aria-hidden="true"
                >
                  {avatar.emoji}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-xs sm:text-sm font-bold text-white truncate">
                      {p.name}
                    </span>
                    {p.id === currentPlayerId && (
                      <span className="text-[10px] text-slate-400 shrink-0">
                        (أنت)
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-400 flex items-center gap-1 tabular-nums truncate">
                    {game.mode === 'eight-ball' ? (
                      group ? (
                        <span
                          className={
                            group === 'solids'
                              ? 'text-amber-300 font-semibold'
                              : 'text-sky-300 font-semibold'
                          }
                        >
                          {group === 'solids' ? 'كاملة' : 'مخططة'}
                          {groupBalls.length === 0 ? ' · باقي ٨' : ` · ${groupBalls.length}`}
                        </span>
                      ) : (
                        <span>المجموعة مفتوحة</span>
                      )
                    ) : game.mode === 'speed-pool' ? (
                      <span>
                        {potted} كرة · {shots} ضربة
                        {streak >= 2 ? ` · ${streak}x` : ''}
                      </span>
                    ) : (
                      <span>
                        {potted} كرة · {shots} ضربة
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="text-left shrink-0">
                <span className="font-mono text-sm sm:text-base font-extrabold text-amber-300 tabular-nums">
                  {score}
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {/* Last Shot Feedback / Foul Alert Banner */}
      {game.phase === 'playing' && (game.ballInHand || game.lastShotSummary) && (
        <div
          role="status"
          className={`rounded-2xl border px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm ${
            game.ballInHand && isMyTurn
              ? 'bg-emerald-950/40 border-emerald-400/50 text-emerald-100'
              : game.lastShotSummary?.foul
                ? 'bg-rose-950/35 border-rose-500/45 text-rose-100'
                : 'bg-[#15171E] border-white/[0.08] text-slate-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {game.ballInHand && isMyTurn ? (
              <>
                <Hand className="w-4 h-4 text-emerald-300 shrink-0" />
                <span className="font-bold">
                  الكرة الحرة: اسحب الكرة البيضاء للمكان المناسب ثم صوّب واسحب شريط القوة على اليسار.
                </span>
              </>
            ) : game.lastShotSummary?.foul ? (
              <>
                <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
                <span>
                  <strong className="font-bold">
                    {game.lastShotSummary.shooterName}:
                  </strong>{' '}
                  {game.lastShotSummary.foulReason}
                </span>
              </>
            ) : game.lastShotSummary ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  <strong className="font-bold">
                    {game.lastShotSummary.shooterName}
                  </strong>{' '}
                  {game.lastShotSummary.pocketedNumbers.length > 0
                    ? `أسقط الكرة رقم ${game.lastShotSummary.pocketedNumbers.join('، ')}`
                    : 'نفّذ ضربة بدون إسقاط'}
                  {game.lastShotSummary.assignedGroup
                    ? ` — حصل على ${
                        game.lastShotSummary.assignedGroup === 'solids'
                          ? 'الكاملة (١–٧)'
                          : 'المخططة (٩–١٥)'
                      }`
                    : ''}
                </span>
              </>
            ) : null}
          </div>

          {game.ballInHand && isMyTurn && !game.activeShot && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setBallInHandTool('move')}
                className={`min-h-[32px] px-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                  ballInHandTool === 'move'
                    ? 'bg-emerald-500 text-[#0B0C10] border-emerald-400'
                    : 'bg-[#0F1117] text-slate-200 border-white/10 hover:border-white/25'
                }`}
              >
                <Hand className="w-3.5 h-3.5" />
                <span>تحريك</span>
              </button>
              <button
                type="button"
                onClick={() => setBallInHandTool('aim')}
                className={`min-h-[32px] px-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                  ballInHandTool === 'aim'
                    ? 'bg-amber-400 text-[#0B0C10] border-amber-300'
                    : 'bg-[#0F1117] text-slate-200 border-white/10 hover:border-white/25'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>تصويب</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Arena: Vertical Power Bar ALWAYS on Physical LEFT + Large Table */}
      <section className="rounded-3xl bg-[#0F1117] border border-white/[0.08] p-2 sm:p-4 space-y-2.5 shadow-2xl">
        <div
          dir="ltr"
          className="flex flex-row items-stretch justify-center gap-2 sm:gap-4"
        >
          {/* Left Vertical Power Bar Column */}
          {game.phase === 'playing' && (
            <div className="w-14 sm:w-[76px] shrink-0 flex flex-col items-center gap-1.5 select-none">
              {/* Top Power Readout Badge */}
              <div
                dir="rtl"
                className={`w-full py-1 px-1 rounded-xl border text-center text-[11px] font-extrabold tabular-nums transition-colors ${
                  isCancelPull
                    ? 'bg-rose-950/60 border-rose-500/60 text-rose-200'
                    : isDraggingSlider
                      ? 'bg-amber-500/15 border-amber-400/60 text-amber-200'
                      : 'bg-[#15171E] border-white/10 text-slate-300'
                }`}
              >
                {isCancelPull ? 'إلغاء' : `${powerPct}%`}
              </div>

              {/* Vertical Pull-Down Track */}
              <div
                ref={sliderTrackRef}
                role="slider"
                aria-label="شريط قوة الضربة العمودي"
                aria-orientation="vertical"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={powerPct}
                tabIndex={isMyTurn ? 0 : -1}
                onPointerDown={handleSliderPointerDown}
                onPointerMove={handleSliderPointerMove}
                onPointerUp={(e) => void handleSliderPointerUp(e)}
                onPointerCancel={() => {
                  setIsDraggingSlider(false);
                  setPullPower(0);
                  setIsCancelPull(false);
                }}
                className={`relative flex-1 w-full min-h-[260px] rounded-2xl border overflow-hidden touch-none flex flex-col items-center transition-colors ${
                  !isMyTurn || game.activeShot
                    ? 'bg-[#090B10]/60 border-white/[0.06] opacity-45 cursor-not-allowed'
                    : isCancelPull
                      ? 'bg-[#170C10] border-rose-500/60 cursor-grabbing'
                      : 'bg-[#090B10] border-white/15 cursor-grab active:cursor-grabbing'
                }`}
              >
                {/* Top Cancel Zone Marker */}
                <div
                  dir="rtl"
                  className="w-full py-1 text-center text-[9px] sm:text-[10px] font-bold text-slate-500 border-b border-white/[0.06] pointer-events-none z-10"
                >
                  {isCancelPull ? 'أفلت للإلغاء' : 'اسحب للأسفل'}
                </div>

                {/* Vertical Color Gradient Fill (Green -> Yellow -> Orange -> Red) */}
                <div
                  className="absolute inset-x-0 top-0 pointer-events-none transition-[height] duration-75"
                  style={{
                    height: `${Math.round(pullPower * 100)}%`,
                    background:
                      'linear-gradient(180deg, #10B981 0%, #EAB308 48%, #F97316 74%, #DC2626 100%)',
                    opacity: isCancelPull ? 0.16 : 0.42,
                  }}
                />

                {/* Ruler Ticks */}
                <div className="absolute inset-x-2 top-[25%] h-px bg-white/10 pointer-events-none" />
                <div className="absolute inset-x-2 top-[50%] h-px bg-white/15 pointer-events-none" />
                <div className="absolute inset-x-2 top-[75%] h-px bg-white/10 pointer-events-none" />

                {/* Miniature Vertical Pool Cue Stick inside the track */}
                <div
                  className="relative z-10 w-3.5 sm:w-4 flex-1 flex flex-col items-center pointer-events-none transition-transform duration-75"
                  style={{
                    transform: `translateY(${Math.round(pullPower * 42)}%)`,
                  }}
                >
                  {/* Blue chalk tip */}
                  <div className="w-2.5 sm:w-3 h-2 rounded-t-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.65)]" />
                  {/* Ivory ferrule */}
                  <div className="w-2.5 sm:w-3 h-2 bg-slate-100" />
                  {/* Maple shaft */}
                  <div className="w-2 sm:w-2.5 flex-1 max-h-[34%] bg-gradient-to-b from-[#FDE68A] to-[#D97706]" />
                  {/* Walnut butt & grip */}
                  <div className="w-3 sm:w-3.5 flex-1 bg-gradient-to-b from-[#78350F] via-[#451A03] to-[#18181B] rounded-b-lg border-x border-amber-200/15" />
                </div>

                {/* Bottom Max Label */}
                <div
                  dir="rtl"
                  className="w-full py-1 text-center text-[9px] font-bold text-slate-500 border-t border-white/[0.06] pointer-events-none z-10"
                >
                  {isCancelPull ? (
                    <span className="text-rose-300 inline-flex items-center gap-0.5">
                      <Ban className="w-3 h-3" />
                      ملغاة
                    </span>
                  ) : (
                    'أقصى قوة'
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Table Canvas Area */}
          <div
            className={`flex-1 min-w-0 flex items-center justify-center ${
              isPortraitMobile ? 'max-w-[336px]' : 'max-w-[920px]'
            }`}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={(e) => void handleCanvasPointerUp(e)}
              onPointerCancel={() => {
                aimDragSessionRef.current.active = false;
                setLocalCueDrag(null);
              }}
              style={{
                aspectRatio: isPortraitMobile
                  ? `${PORTRAIT_W} / ${PORTRAIT_H}`
                  : `${LANDSCAPE_W} / ${LANDSCAPE_H}`,
              }}
              className={`w-full h-auto rounded-2xl select-none touch-none shadow-2xl ${
                isMyTurn && !game.activeShot && !isAimLocked
                  ? 'cursor-grab active:cursor-grabbing'
                  : 'cursor-default'
              }`}
            />
          </div>
        </div>

        {/* Compact Bottom Aim & Status Strip */}
        {game.phase === 'playing' && (
          <div className="rounded-2xl bg-[#15171E] border border-white/[0.08] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            {isMyTurn ? (
              <>
                <div className="flex items-center gap-2 text-xs text-slate-200 min-w-0">
                  {isAimLocked ? (
                    <>
                      <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span className="font-bold text-amber-200">
                        {isCancelPull
                          ? 'اسحب للأسفل للشحن أو أفلت الآن للإلغاء'
                          : `الزاوية مقفولة (${powerPct}%) — أفلت شريط اليسار للتسديد`}
                      </span>
                    </>
                  ) : (
                    <>
                      <Target className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="truncate">
                        اسحب على الطاولة أو العصا للتصويب، ثم اسحب الشريط على اليسار للضرب
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0" dir="ltr">
                  <button
                    type="button"
                    disabled={isAimLocked}
                    onClick={() => setAimAngle((a) => a - 0.035)}
                    className="min-h-[32px] min-w-[36px] px-2 rounded-lg bg-[#0F1117] border border-white/10 hover:border-white/30 disabled:opacity-40 text-[11px] font-bold text-slate-200 cursor-pointer disabled:cursor-not-allowed"
                    aria-label="تدوير لليسار"
                  >
                    -2°
                  </button>
                  <button
                    type="button"
                    disabled={isAimLocked}
                    onClick={() => setAimAngle((a) => a - 0.007)}
                    className="min-h-[32px] min-w-[34px] px-2 rounded-lg bg-[#0F1117] border border-white/10 hover:border-white/30 disabled:opacity-40 text-[11px] font-bold text-slate-300 cursor-pointer disabled:cursor-not-allowed"
                    aria-label="تعديل دقيق لليسار"
                  >
                    -.4°
                  </button>
                  <button
                    type="button"
                    disabled={isAimLocked}
                    onClick={() => setAimAngle((a) => a + 0.007)}
                    className="min-h-[32px] min-w-[34px] px-2 rounded-lg bg-[#0F1117] border border-white/10 hover:border-white/30 disabled:opacity-40 text-[11px] font-bold text-slate-300 cursor-pointer disabled:cursor-not-allowed"
                    aria-label="تعديل دقيق لليمين"
                  >
                    +.4°
                  </button>
                  <button
                    type="button"
                    disabled={isAimLocked}
                    onClick={() => setAimAngle((a) => a + 0.035)}
                    className="min-h-[32px] min-w-[36px] px-2 rounded-lg bg-[#0F1117] border border-white/10 hover:border-white/30 disabled:opacity-40 text-[11px] font-bold text-slate-200 cursor-pointer disabled:cursor-not-allowed"
                    aria-label="تدوير لليمين"
                  >
                    +2°
                  </button>
                </div>
              </>
            ) : (
              <div className="w-full py-0.5 flex items-center justify-center text-xs text-slate-300">
                <span>
                  {game.activeShot
                    ? 'جاري تنفيذ الضربة واستقرار الكرات على الطاولة...'
                    : `بانتظار ضربة ${turnPlayer?.name ?? 'اللاعب'}...`}
                </span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Finished Match Results Podium */}
      {game.phase === 'finished' && (
        <section className="rounded-3xl bg-[#15171E] border border-amber-400/35 p-5 sm:p-7 space-y-5 shadow-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white">
                  {game.winnerId && playersMap[game.winnerId]
                    ? `الفائز: ${playersMap[game.winnerId].name}`
                    : 'انتهت المباراة'}
                </h2>
                {game.winReason && (
                  <p className="text-xs sm:text-sm text-amber-200/90 mt-0.5">
                    {game.winReason}
                  </p>
                )}
              </div>
            </div>

            {isHost ? (
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void onRestartGame()}
                  className="min-h-[44px] px-5 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>العب مرة أخرى</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onReturnToLobby()}
                  className="min-h-[44px] px-4 rounded-2xl bg-[#0F1117] hover:bg-white/[0.08] border border-white/12 text-slate-200 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Undo2 className="w-4 h-4" />
                  <span>رجوع للوبي</span>
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                بانتظار صاحب الغرفة لبدء مباراة جديدة أو العودة للوبي
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-white/[0.07]">
            {sortedFinishPlayers.map((p, idx) => {
              const avatar = getAvatarById(p.avatarId);
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl border p-3 flex items-center justify-between gap-2.5 ${
                    p.id === game.winnerId
                      ? 'bg-amber-400/10 border-amber-400/45'
                      : 'bg-[#0F1117] border-white/[0.07]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-xs font-bold text-slate-400 tabular-nums">
                      #{idx + 1}
                    </span>
                    <div
                      className={`w-9 h-9 rounded-xl ${avatar.bgClass} flex items-center justify-center text-base shrink-0`}
                    >
                      {avatar.emoji}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {p.name}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {game.playerPottedCount[p.id] ?? 0} كرة ·{' '}
                        {game.playerShots[p.id] ?? 0} ضربة
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-base font-extrabold text-amber-300 tabular-nums">
                    {game.playerScores[p.id] ?? 0}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </motion.div>
  );
}

// ============================================================================
// Pro 8-Ball-Pool Canvas Drawing Helpers (Table Trim, Balls, Spin & Cue)
// ============================================================================

function drawCornerAndSidePlates(ctx: CanvasRenderingContext2D) {
  ctx.save();
  const metalGrad = ctx.createLinearGradient(0, -RAIL_MARGIN, 0, RAIL_MARGIN);
  metalGrad.addColorStop(0, '#D4AF37');
  metalGrad.addColorStop(0.5, '#9A7234');
  metalGrad.addColorStop(1, '#5C4018');

  ctx.fillStyle = metalGrad;
  // Side pocket outer caps
  ctx.beginPath();
  ctx.roundRect(BILLIARDS_TABLE_W / 2 - 34, -RAIL_MARGIN + 2, 68, 22, 8);
  ctx.roundRect(
    BILLIARDS_TABLE_W / 2 - 34,
    BILLIARDS_TABLE_H + RAIL_MARGIN - 24,
    68,
    22,
    8,
  );
  ctx.fill();

  // Four corner metallic brackets
  const corners = [
    { x: -RAIL_MARGIN + 2, y: -RAIL_MARGIN + 2, w: 46, h: 46 },
    { x: BILLIARDS_TABLE_W + RAIL_MARGIN - 48, y: -RAIL_MARGIN + 2, w: 46, h: 46 },
    { x: -RAIL_MARGIN + 2, y: BILLIARDS_TABLE_H + RAIL_MARGIN - 48, w: 46, h: 46 },
    {
      x: BILLIARDS_TABLE_W + RAIL_MARGIN - 48,
      y: BILLIARDS_TABLE_H + RAIL_MARGIN - 48,
      w: 46,
      h: 46,
    },
  ];
  for (const c of corners) {
    ctx.beginPath();
    ctx.roundRect(c.x, c.y, c.w, c.h, 18);
    ctx.fill();
  }
  ctx.restore();
}

function drawRailDiamonds(ctx: CanvasRenderingContext2D) {
  ctx.save();
  const drawDiamond = (cx: number, cy: number) => {
    ctx.fillStyle = '#F5E6C4';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 4.2);
    ctx.lineTo(cx + 3.2, cy);
    ctx.lineTo(cx, cy + 4.2);
    ctx.lineTo(cx - 3.2, cy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
  };

  for (let i = 1; i <= 7; i++) {
    if (i === 4) continue;
    const dx = (BILLIARDS_TABLE_W / 8) * i;
    drawDiamond(dx, -28);
    drawDiamond(dx, BILLIARDS_TABLE_H + 28);
  }
  for (let i = 1; i <= 3; i++) {
    const dy = (BILLIARDS_TABLE_H / 4) * i;
    drawDiamond(-28, dy);
    drawDiamond(BILLIARDS_TABLE_W + 28, dy);
  }
  ctx.restore();
}

function drawCushionRails(ctx: CanvasRenderingContext2D) {
  ctx.save();
  // Subtle inner rail drop shadow onto felt
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.lineWidth = 8;
  ctx.strokeRect(0, 0, BILLIARDS_TABLE_W, BILLIARDS_TABLE_H);

  // Crisp inner cushion highlights
  ctx.fillStyle = '#095232';
  // Top-left, top-right, bottom-left, bottom-right, left, right cushion noses
  ctx.fillRect(36, -9, BILLIARDS_TABLE_W / 2 - 60, 9);
  ctx.fillRect(BILLIARDS_TABLE_W / 2 + 24, -9, BILLIARDS_TABLE_W / 2 - 60, 9);
  ctx.fillRect(36, BILLIARDS_TABLE_H, BILLIARDS_TABLE_W / 2 - 60, 9);
  ctx.fillRect(
    BILLIARDS_TABLE_W / 2 + 24,
    BILLIARDS_TABLE_H,
    BILLIARDS_TABLE_W / 2 - 60,
    9,
  );
  ctx.fillRect(-9, 36, 9, BILLIARDS_TABLE_H - 72);
  ctx.fillRect(BILLIARDS_TABLE_W, 36, 9, BILLIARDS_TABLE_H - 72);
  ctx.restore();
}

function drawSingleBall(
  ctx: CanvasRenderingContext2D,
  ball: DrawableBall,
  radius: number,
  alpha: number,
  isPortrait: boolean,
) {
  const { number: ballNumber, x, y } = ball;
  ctx.save();
  ctx.globalAlpha = alpha;

  // 1) Soft directional felt shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(x + 2.5, y + 3.6, radius * 0.96, radius * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();

  const palette = BALL_COLORS[ballNumber] ?? BALL_COLORS[1];
  const isStripe = ballNumber >= 9 && ballNumber <= 15;

  // Roll visual projection along movement axis
  const phase = ball.rollPhase ?? 0;
  const dirX = ball.rollDirX ?? 1;
  const dirY = ball.rollDirY ?? 0;
  const rollSin = Math.sin(phase);
  const rollCos = Math.cos(phase);

  // 2) Base Sphere
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = isStripe ? '#FAF7EE' : palette.base;
  ctx.fill();

  // Clip interior patterns + shading inside exact circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();

  if (isStripe) {
    // Rotate & subtly shift stripe band by rolling orientation
    ctx.save();
    ctx.translate(x, y);
    const bandAngle = Math.atan2(dirY, dirX);
    ctx.rotate(bandAngle);
    const bandShift = rollSin * radius * 0.28;
    ctx.fillStyle = palette.base;
    ctx.fillRect(-radius - 2, -radius * 0.54 + bandShift, radius * 2 + 4, radius * 1.08);
    ctx.restore();
  }

  // Cue ball rolling pro-cup red dot
  if (ballNumber === 0) {
    const spotX = x + (dirX * rollSin * 0.52 + 0.28) * radius;
    const spotY = y + (dirY * rollSin * 0.52 - 0.18) * radius;
    ctx.fillStyle = 'rgba(220, 38, 38, 0.68)';
    ctx.beginPath();
    ctx.arc(spotX, spotY, Math.max(1.6, radius * 0.16), 0, Math.PI * 2);
    ctx.fill();
  }

  // Rich 3D Spherical Shading (Overhead lamp + ambient edge occlusion)
  const shadeGrad = ctx.createRadialGradient(
    x - radius * 0.34,
    y - radius * 0.34,
    radius * 0.08,
    x,
    y,
    radius * 1.04,
  );
  shadeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.48)');
  shadeGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.08)');
  shadeGrad.addColorStop(0.68, 'rgba(0, 0, 0, 0.04)');
  shadeGrad.addColorStop(1, 'rgba(0, 0, 0, 0.52)');
  ctx.fillStyle = shadeGrad;
  ctx.fillRect(x - radius - 1, y - radius - 1, radius * 2 + 2, radius * 2 + 2);

  // Tiny glossy overhead window reflection
  ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.beginPath();
  ctx.ellipse(
    x - radius * 0.36,
    y - radius * 0.36,
    radius * 0.22,
    radius * 0.12,
    -Math.PI / 4,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  ctx.restore();

  // Crisp subtle edge stroke
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();

  // 3) Crisp Number Medallion with mild roll perspective drift
  if (ballNumber !== 0) {
    const badgeShift = phase !== 0 ? rollSin * radius * 0.18 : 0;
    const badgeX = x + dirX * badgeShift;
    const badgeY = y + dirY * badgeShift;
    const badgeScaleX = phase !== 0 ? Math.max(0.76, Math.abs(rollCos) * 0.25 + 0.75) : 1;
    const badgeR = radius * 0.46;

    ctx.save();
    ctx.translate(badgeX, badgeY);
    if (isPortrait) {
      ctx.rotate(-Math.PI / 2);
    }
    ctx.scale(badgeScaleX, 1);

    ctx.fillStyle = '#FAF7EE';
    ctx.beginPath();
    ctx.arc(0, 0, badgeR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.font = `bold ${Math.max(8, Math.round(radius * 0.72))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(ballNumber), 0, 0.6);
    ctx.restore();
  }

  ctx.restore();
}

function drawCueStick(
  ctx: CanvasRenderingContext2D,
  cueX: number,
  cueY: number,
  angle: number,
  offsetFromBall: number,
  alpha: number,
  pullRatio: number,
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cueX, cueY);
  ctx.rotate(angle + Math.PI);

  const stickLength = 268;
  const startX = offsetFromBall;
  const endX = offsetFromBall + stickLength;

  // Felt shadow under cue stick
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.lineWidth = 7.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, 4);
  ctx.lineTo(endX, 4);
  ctx.stroke();

  // Subtle charge glow around tip when pulling back
  if (pullRatio > 0.06) {
    ctx.strokeStyle =
      pullRatio > 0.75
        ? 'rgba(239, 68, 68, 0.42)'
        : pullRatio > 0.4
          ? 'rgba(245, 158, 11, 0.36)'
          : 'rgba(16, 185, 129, 0.35)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    ctx.lineTo(startX + 18, 0);
    ctx.stroke();
  }

  // Cue wooden taper (chalk tip -> ivory ferrule -> maple shaft -> inlaid butt)
  const cueGrad = ctx.createLinearGradient(startX, 0, endX, 0);
  cueGrad.addColorStop(0, '#38BDF8');
  cueGrad.addColorStop(0.025, '#F8FAFC');
  cueGrad.addColorStop(0.06, '#F5E1A4');
  cueGrad.addColorStop(0.52, '#D99B52');
  cueGrad.addColorStop(0.56, '#7C2D12');
  cueGrad.addColorStop(0.95, '#292524');
  cueGrad.addColorStop(1, '#111827');

  ctx.strokeStyle = cueGrad;
  ctx.lineWidth = 5.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, 0);
  ctx.lineTo(endX, 0);
  ctx.stroke();

  // Slightly thicker leather butt handle
  ctx.strokeStyle = '#3F1D0B';
  ctx.lineWidth = 7.6;
  ctx.beginPath();
  ctx.moveTo(startX + stickLength * 0.58, 0);
  ctx.lineTo(endX - 8, 0);
  ctx.stroke();

  // Specular highlight along top ridge of the shaft
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(startX + 8, -1.5);
  ctx.lineTo(endX - 10, -1.5);
  ctx.stroke();

  ctx.restore();
}
