import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Ban,
  Clock,
  Crosshair,
  Hand,
  Lock,
  RotateCcw,
  Star,
  Target,
  Trophy,
  Undo2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import {
  BILLIARDS_MODES,
  getBilliardsTeamLabel,
  getEightBallTargetNumbers,
  getLowestObjectBallNumber,
} from '../../lib/billiardsEngine';
import {
  BILLIARDS_BALL_RADIUS,
  BILLIARDS_FIXED_DT,
  BILLIARDS_HEAD_STRING_X,
  BILLIARDS_MAX_FRAME_DT,
  BILLIARDS_MAX_STEPS_PER_FRAME,
  BILLIARDS_POCKETS,
  BILLIARDS_TABLE_H,
  BILLIARDS_TABLE_W,
  clampBallCoordX,
  clampBallCoordY,
  createBallInitialQuat,
  createInitialBallsForMode,
  findValidCueBallSpot,
  isInsidePocketMouth,
  isValidCueBallPlacement,
  raycastBilliardsAim,
  rotateBallQuat,
  safeFinite,
  sanitizeBallQuat,
  shotPowerToSpeed,
  stepBilliardsPhysicsTick,
  type BallQuaternion,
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
  onSyncAim?: (
    aim: {
      angle: number;
      pullPower: number;
      cueX?: number;
      cueY?: number;
    } | null,
  ) => Promise<void> | void;
  onTakeShot: (payload: {
    angle: number;
    power: number;
    cueStartX: number;
    cueStartY: number;
    spinX?: number;
    spinY?: number;
  }) => Promise<void> | void;
  onCommitShot: (shotId: string) => Promise<void> | void;
  onPassTurnTimeout: () => Promise<void> | void;
  onFinishSpeedTimer: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => Promise<void> | void;
}

const DESKTOP_RAIL_MARGIN = 46;
const PORTRAIT_RAIL_MARGIN = 34;
const LANDSCAPE_W = BILLIARDS_TABLE_W + DESKTOP_RAIL_MARGIN * 2;
const LANDSCAPE_H = BILLIARDS_TABLE_H + DESKTOP_RAIL_MARGIN * 2;
const PORTRAIT_W = BILLIARDS_TABLE_H + PORTRAIT_RAIL_MARGIN * 2;
const PORTRAIT_H = BILLIARDS_TABLE_W + PORTRAIT_RAIL_MARGIN * 2;

const BALL_COLORS: Record<number, { base: string; rim: string }> = {
  0: { base: '#F8FAFC', rim: '#CBD5E1' },
  1: { base: '#FACC15', rim: '#CA8A04' },
  2: { base: '#1D4ED8', rim: '#1E3A8A' },
  3: { base: '#DC2626', rim: '#991B1B' },
  4: { base: '#7C3AED', rim: '#4C1D95' },
  5: { base: '#EA580C', rim: '#9A3412' },
  6: { base: '#16A34A', rim: '#14532D' },
  7: { base: '#881337', rim: '#4C0519' },
  8: { base: '#111827', rim: '#030712' },
  9: { base: '#FACC15', rim: '#CA8A04' },
  10: { base: '#1D4ED8', rim: '#1E3A8A' },
  11: { base: '#DC2626', rim: '#991B1B' },
  12: { base: '#7C3AED', rim: '#4C1D95' },
  13: { base: '#EA580C', rim: '#9A3412' },
  14: { base: '#16A34A', rim: '#14532D' },
  15: { base: '#881337', rim: '#4C0519' },
};

function normalizeAngleDiff(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function computeDefaultAimAngle(
  balls: BilliardsBallState[],
  game: BilliardsGameState,
  playerId: string,
): number {
  const safe = Array.isArray(balls) ? balls : [];
  const cue = safe.find((b) => b.number === 0);
  if (!cue || cue.pocketed) return 0;
  let target: BilliardsBallState | undefined;
  if (game.mode === 'nine-ball') {
    const lowNum = getLowestObjectBallNumber(safe, 9);
    target = safe.find((b) => b.number === lowNum && !b.pocketed);
  } else if (game.mode === 'eight-ball') {
    const legalNums = getEightBallTargetNumbers(game, playerId);
    target = safe.find((b) => legalNums.includes(b.number) && !b.pocketed);
  } else {
    target = safe.find((b) => b.number !== 0 && !b.pocketed);
  }
  return target ? Math.atan2(target.y - cue.y, target.x - cue.x) : 0;
}

function clientToTableXY(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  isPortrait: boolean,
): { tx: number; ty: number } {
  const railMargin = isPortrait ? PORTRAIT_RAIL_MARGIN : DESKTOP_RAIL_MARGIN;
  const logicalW = isPortrait ? PORTRAIT_W : LANDSCAPE_W;
  const logicalH = isPortrait ? PORTRAIT_H : LANDSCAPE_H;
  const cx = ((clientX - rect.left) / Math.max(1, rect.width)) * logicalW;
  const cy = ((clientY - rect.top) / Math.max(1, rect.height)) * logicalH;

  if (!isPortrait) {
    return {
      tx: cx - railMargin,
      ty: cy - railMargin,
    };
  }
  return {
    tx: cy - railMargin,
    ty: BILLIARDS_TABLE_H - (cx - railMargin),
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

function describeSpinLabel(spinX: number, spinY: number): string {
  const mag = Math.hypot(spinX, spinY);
  if (mag < 0.14) return 'وسط الكرة';
  const parts: string[] = [];
  if (spinY > 0.22) parts.push('أمامي');
  else if (spinY < -0.22) parts.push('خلفي');
  if (spinX > 0.22) parts.push('يمين');
  else if (spinX < -0.22) parts.push('يسار');
  return parts.length > 0 ? parts.join(' · ') : 'انحراف خفيف';
}

interface DroppingBallAnim {
  number: number;
  startX: number;
  startY: number;
  pocketX: number;
  pocketY: number;
  startTime: number;
  quat: BallQuaternion;
}

interface DrawableBall extends BilliardsBallState {
  quat: BallQuaternion;
}

export function BilliardsGame({
  room,
  game,
  players,
  currentPlayerId,
  isHost,
  onPlaceCueBall,
  onSyncAim,
  onTakeShot,
  onCommitShot,
  onPassTurnTimeout,
  onFinishSpeedTimer,
  onRestartGame,
  onReturnToLobby,
}: BilliardsGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sliderTrackRef = useRef<HTMLDivElement | null>(null);
  const spinPadRef = useRef<HTMLDivElement | null>(null);
  const feltPatternRef = useRef<CanvasPattern | null>(null);
  const ballQuatsRef = useRef<Record<number, BallQuaternion>>({});
  const lastValidBallsRef = useRef<BilliardsBallState[]>(
    Array.isArray(game.balls) && game.balls.length > 0
      ? game.balls
      : createInitialBallsForMode(game.mode),
  );
  if (Array.isArray(game.balls) && game.balls.length > 0) {
    lastValidBallsRef.current = game.balls;
  }

  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  const [aimAngle, setAimAngle] = useState<number>(0);
  const [pullPower, setPullPower] = useState<number>(0);
  const [isDraggingSlider, setIsDraggingSlider] = useState<boolean>(false);
  const [isCancelPull, setIsCancelPull] = useState<boolean>(false);
  const [spinX, setSpinX] = useState<number>(0);
  const [spinY, setSpinY] = useState<number>(0);
  const [isDraggingSpin, setIsDraggingSpin] = useState<boolean>(false);
  const [ballInHandTool, setBallInHandTool] = useState<'move' | 'aim'>('move');
  const [localCueDrag, setLocalCueDrag] = useState<{ x: number; y: number } | null>(
    null,
  );
  const [isSubmittingShot, setIsSubmittingShot] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => getServerNow());

  // Pointer-aim session refs (supports tap/drag rotation & cue-lever rotation without jumping)
  const aimDragSessionRef = useRef<{
    active: boolean;
    mode: 'table' | 'lever';
    lastPointerAngle: number;
    lastX: number;
    lastY: number;
    totalMove: number;
    suppressTapSnap: boolean;
    moved: boolean;
  }>({
    active: false,
    mode: 'table',
    lastPointerAngle: 0,
    lastX: 0,
    lastY: 0,
    totalMove: 0,
    suppressTapSnap: false,
    moved: false,
  });

  // Refs synced for 60fps Canvas loop
  const gameRef = useRef(game);
  gameRef.current = game;
  const aimAngleRef = useRef(aimAngle);
  aimAngleRef.current = aimAngle;
  const pullPowerRef = useRef(pullPower);
  pullPowerRef.current = pullPower;
  const spinRef = useRef({ x: spinX, y: spinY });
  spinRef.current = { x: spinX, y: spinY };
  const isCancelPullRef = useRef(isCancelPull);
  isCancelPullRef.current = isCancelPull;
  const isDraggingSliderRef = useRef(isDraggingSlider);
  isDraggingSliderRef.current = isDraggingSlider;
  const localCueDragRef = useRef(localCueDrag);
  localCueDragRef.current = localCueDrag;
  const isPortraitRef = useRef(isPortraitMobile);
  isPortraitRef.current = isPortraitMobile;
  const isMyTurnRef = useRef(false);

  const onSyncAimRef = useRef(onSyncAim);
  onSyncAimRef.current = onSyncAim;
  const onCommitShotRef = useRef(onCommitShot);
  onCommitShotRef.current = onCommitShot;
  const onPassTurnTimeoutRef = useRef(onPassTurnTimeout);
  onPassTurnTimeoutRef.current = onPassTurnTimeout;

  // Smooth remote opponent aim state
  const remoteAimRef = useRef<{
    turnKey: string;
    angle: number;
    pullPower: number;
    cueX: number | null;
    cueY: number | null;
    lastPerf: number;
  }>({
    turnKey: '',
    angle: 0,
    pullPower: 0,
    cueX: null,
    cueY: null,
    lastPerf: 0,
  });

  const simRef = useRef<{
    activeShotId: string | null;
    balls: PhysicsBall[];
    ticksProcessed: number;
    lastFramePerfMs: number | null;
    accumulatorSec: number;
    physicsSettledAtPerf: number | null;
    commitSent: boolean;
    dropping: DroppingBallAnim[];
    windupMs: number;
    shotStartPerf: number;
    cueImpactTriggered: boolean;
    preShotAngle: number;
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
    lastFramePerfMs: null,
    accumulatorSec: 0,
    physicsSettledAtPerf: null,
    commitSent: false,
    dropping: [],
    windupMs: 0,
    shotStartPerf: 0,
    cueImpactTriggered: false,
    preShotAngle: 0,
    strikeAnim: null,
    lastSoundAtPerf: 0,
  });

  const safePlayers = useMemo(() => (Array.isArray(players) ? players : []), [players]);
  const safePlayerOrder = useMemo(
    () => (Array.isArray(game?.playerOrder) ? game.playerOrder : []),
    [game?.playerOrder],
  );
  const safeBalls = useMemo(
    () => (Array.isArray(game?.balls) ? game.balls : []),
    [game?.balls],
  );
  const safePocketedOrder = useMemo(
    () => (Array.isArray(game?.pocketedOrder) ? game.pocketedOrder : []),
    [game?.pocketedOrder],
  );
  const safePlayerGroups = game?.playerGroups ?? {};
  const safePlayerScores = game?.playerScores ?? {};
  const safePlayerShots = game?.playerShots ?? {};
  const safePlayerPottedCount = game?.playerPottedCount ?? {};
  const safePlayerStreaks = game?.playerStreaks ?? {};

  const playersMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of safePlayers) {
      if (p?.id) map[p.id] = p;
    }
    return map;
  }, [safePlayers]);

  const orderedPlayers = useMemo(() => {
    const arr: Player[] = [];
    for (const id of safePlayerOrder) {
      if (playersMap[id]) arr.push(playersMap[id]);
    }
    return arr;
  }, [safePlayerOrder, playersMap]);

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

  // Initialize deterministic starting ball quaternions on new match
  useEffect(() => {
    const next: Record<number, BallQuaternion> = {};
    for (let n = 0; n <= 15; n++) {
      next[n] = createBallInitialQuat(n);
    }
    ballQuatsRef.current = next;
  }, [game.startedAt]);

  // Detect responsive orientation (< 640px vertical table)
  useEffect(() => {
    const onResize = () => {
      setIsPortraitMobile(window.innerWidth < 640);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Reset ball-in-hand tool, spin & pull state cleanly on turn/shot change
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
    setSpinX(0);
    setSpinY(0);
  }, [game.ballInHand, isMyTurn, game.turnPlayerId, game.shotCount]);

  // Unified high-precision clock for both Avatar Turn Ring Timer & Speed Pool Clock
  const speedTimeoutTriggeredRef = useRef(false);
  useEffect(() => {
    speedTimeoutTriggeredRef.current = false;
  }, [game.startedAt, game.mode]);

  const turnTimeoutTriggeredKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (game.phase !== 'playing') return;
    const hasSpeedTimer = game.mode === 'speed-pool' && Boolean(game.endsAt);
    const hasTurnTimer =
      !game.activeShot &&
      game.turnDurationSec > 0 &&
      safePlayerOrder.length > 1 &&
      typeof game.turnEndsAt === 'number';

    if (!hasSpeedTimer && !hasTurnTimer) return;

    setNowMs(getServerNow());
    const interval = window.setInterval(() => {
      const current = getServerNow();
      setNowMs(current);

      if (
        hasSpeedTimer &&
        game.endsAt &&
        current >= game.endsAt &&
        !speedTimeoutTriggeredRef.current &&
        (isHost || game.turnPlayerId === currentPlayerId)
      ) {
        speedTimeoutTriggeredRef.current = true;
        void onFinishSpeedTimer();
        return;
      }

      if (
        hasTurnTimer &&
        typeof game.turnEndsAt === 'number' &&
        current >= game.turnEndsAt &&
        (isHost || game.turnPlayerId === currentPlayerId)
      ) {
        const key = `${game.shotCount}:${game.turnPlayerId}:${game.turnEndsAt}`;
        if (turnTimeoutTriggeredKeyRef.current !== key) {
          turnTimeoutTriggeredKeyRef.current = key;
          void onPassTurnTimeoutRef.current();
        }
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [
    game.phase,
    game.mode,
    game.endsAt,
    game.activeShot,
    game.turnDurationSec,
    game.turnEndsAt,
    game.turnPlayerId,
    game.shotCount,
    safePlayerOrder.length,
    isHost,
    currentPlayerId,
    onFinishSpeedTimer,
  ]);

  // Last 5-second countdown tick sound (respects global mute inside SoundManager)
  const lastTickSecondKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (game.phase !== 'playing' || game.activeShot) return;

    if (
      game.turnDurationSec > 0 &&
      safePlayerOrder.length > 1 &&
      typeof game.turnEndsAt === 'number'
    ) {
      const remMs = Math.max(0, game.turnEndsAt - nowMs);
      const sec = Math.ceil(remMs / 1000);
      if (sec >= 1 && sec <= 5) {
        const key = `turn:${game.shotCount}:${game.turnPlayerId}:${sec}`;
        if (lastTickSecondKeyRef.current !== key) {
          lastTickSecondKeyRef.current = key;
          sound.billiardTimerTick(sec);
        }
      }
      return;
    }

    if (game.mode === 'speed-pool' && typeof game.endsAt === 'number') {
      const remMs = Math.max(0, game.endsAt - nowMs);
      const sec = Math.ceil(remMs / 1000);
      if (sec >= 1 && sec <= 5) {
        const key = `speed:${game.startedAt}:${sec}`;
        if (lastTickSecondKeyRef.current !== key) {
          lastTickSecondKeyRef.current = key;
          sound.billiardTimerTick(sec);
        }
      }
    }
  }, [
    game.phase,
    game.activeShot,
    game.turnDurationSec,
    game.turnEndsAt,
    game.turnPlayerId,
    game.shotCount,
    game.mode,
    game.endsAt,
    game.startedAt,
    safePlayerOrder.length,
    nowMs,
  ]);

  // Smart default initial aim angle pointing toward lowest / legal target ball on turn start
  useEffect(() => {
    if (!isMyTurn) return;
    setAimAngle(computeDefaultAimAngle(safeBalls, game, currentPlayerId));
  }, [game.shotCount, game.turnPlayerId, isMyTurn]); // eslint-disable-line react-hooks/exhaustive-deps

  // Throttled live aim & pullback sync to Firebase so opponents smoothly see cue movement
  const lastAimSyncRef = useRef<{
    turnKey: string;
    angle: number;
    pullPower: number;
    cueX?: number;
    cueY?: number;
    sentAt: number;
  }>({
    turnKey: '',
    angle: 0,
    pullPower: 0,
    sentAt: 0,
  });

  useEffect(() => {
    if (!onSyncAimRef.current) return;
    if (
      !isMyTurn ||
      game.phase !== 'playing' ||
      game.activeShot ||
      safePlayerOrder.length <= 1
    ) {
      return;
    }

    const turnKey = `${game.shotCount}:${game.turnPlayerId}`;
    const effPull = isCancelPull ? 0 : Math.round(pullPower * 100) / 100;
    const cueX = localCueDrag ? Math.round(localCueDrag.x * 10) / 10 : undefined;
    const cueY = localCueDrag ? Math.round(localCueDrag.y * 10) / 10 : undefined;

    const prev = lastAimSyncRef.current;
    const turnChanged = prev.turnKey !== turnKey;
    const angleDelta = Math.abs(normalizeAngleDiff(aimAngle - prev.angle));
    const pullDelta = Math.abs(effPull - prev.pullPower);
    const cueMoved =
      cueX !== prev.cueX ||
      cueY !== prev.cueY;

    if (!turnChanged && angleDelta < 0.025 && pullDelta < 0.04 && !cueMoved) {
      return;
    }

    const emitAim = () => {
      const now = Date.now();
      lastAimSyncRef.current = {
        turnKey,
        angle: aimAngle,
        pullPower: effPull,
        cueX,
        cueY,
        sentAt: now,
      };
      void onSyncAimRef.current?.({
        angle: aimAngle,
        pullPower: effPull,
        cueX,
        cueY,
      });
    };

    const elapsed = Date.now() - prev.sentAt;
    const throttleMs = 165;
    if (turnChanged || elapsed >= throttleMs) {
      emitAim();
      return;
    }

    const timer = window.setTimeout(emitAim, throttleMs - elapsed);
    return () => window.clearTimeout(timer);
  }, [
    isMyTurn,
    game.phase,
    game.activeShot,
    game.shotCount,
    game.turnPlayerId,
    safePlayerOrder.length,
    aimAngle,
    pullPower,
    isCancelPull,
    localCueDrag,
  ]);

  // Watchdog fallback for activeShot commit if tab throttled or shooter dropped
  useEffect(() => {
    if (!game.activeShot || game.phase !== 'playing') return;
    const shot = game.activeShot;
    const waitMs = Math.max(
      350,
      shot.firedAt + (shot.windupMs ?? 0) + shot.simDurationMs + 950 - getServerNow(),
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
      const low = getLowestObjectBallNumber(safeBalls, 9);
      return new Set(low !== null ? [low] : []);
    }
    return new Set(
      safeBalls.filter((b) => b.number !== 0 && !b.pocketed).map((b) => b.number),
    );
  }, [game.mode, safeBalls, game.turnPlayerId, safePlayerGroups]);
  const legalTargetSetRef = useRef(legalTargetSet);
  legalTargetSetRef.current = legalTargetSet;

  // ============================================================================
  // 60FPS Sub-Stepped Canvas Physics & 8-Ball-Pool Rendering Loop
  // ============================================================================
  useEffect(() => {
    let rafId = 0;
    let disposed = false;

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
      try {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const g = gameRef.current;
        const sourceBalls =
          Array.isArray(g.balls) && g.balls.length > 0
            ? g.balls
            : lastValidBallsRef.current;

        const isPortrait = isPortraitRef.current;
        const railMargin = isPortrait ? PORTRAIT_RAIL_MARGIN : DESKTOP_RAIL_MARGIN;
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

        // Smoothly track remote opponent's live aim & pullback before shot fires
        const turnKey = `${g.shotCount}:${g.turnPlayerId}`;
        const remote = remoteAimRef.current;
        const remoteDt =
          remote.lastPerf > 0
            ? Math.min(0.05, Math.max(0.001, (nowPerf - remote.lastPerf) / 1000))
            : 0.016;
        remote.lastPerf = nowPerf;

        if (!isMyTurnRef.current && !activeShot && g.phase === 'playing') {
          const live =
            g.liveAim && g.liveAim.playerId === g.turnPlayerId ? g.liveAim : null;
          if (remote.turnKey !== turnKey) {
            remote.turnKey = turnKey;
            remote.angle = live
              ? live.angle
              : computeDefaultAimAngle(sourceBalls, g, g.turnPlayerId);
            remote.pullPower = live ? live.pullPower : 0;
            remote.cueX = typeof live?.cueX === 'number' ? live.cueX : null;
            remote.cueY = typeof live?.cueY === 'number' ? live.cueY : null;
          } else if (live) {
            const k = 1 - Math.exp(-15 * remoteDt);
            remote.angle += normalizeAngleDiff(live.angle - remote.angle) * k;
            remote.pullPower += (live.pullPower - remote.pullPower) * k;
            if (typeof live.cueX === 'number' && typeof live.cueY === 'number') {
              remote.cueX =
                remote.cueX === null
                  ? live.cueX
                  : remote.cueX + (live.cueX - remote.cueX) * k;
              remote.cueY =
                remote.cueY === null
                  ? live.cueY
                  : remote.cueY + (live.cueY - remote.cueY) * k;
            } else {
              remote.cueX = null;
              remote.cueY = null;
            }
          }
        }

        if (activeShot) {
          const safePower = Math.max(0.05, Math.min(1, safeFinite(activeShot.power, 0.5)));
          const safeAngle = safeFinite(activeShot.angle, 0);
          const cueX = clampBallCoordX(safeFinite(activeShot.cueStartX, BILLIARDS_HEAD_STRING_X));
          const cueY = clampBallCoordY(safeFinite(activeShot.cueStartY, BILLIARDS_TABLE_H / 2));

          if (sim.activeShotId !== activeShot.id || sim.balls.length === 0) {
            const speed = shotPowerToSpeed(safePower);
            const rawSpinX = safeFinite(activeShot.spinX, 0);
            const rawSpinY = safeFinite(activeShot.spinY, 0);
            const spinMag = Math.hypot(rawSpinX, rawSpinY);
            const spinScale = spinMag > 1 ? 1 / spinMag : 1;
            const sx = rawSpinX * spinScale;
            const sy = rawSpinY * spinScale;
            const ux = Math.cos(safeAngle);
            const uy = Math.sin(safeAngle);

            const windupMs = safeFinite(activeShot.windupMs, 0);
            const initialLagMs = Math.max(
              0,
              getServerNow() - safeFinite(activeShot.firedAt, getServerNow()),
            );

            sim.activeShotId = activeShot.id;
            sim.windupMs = windupMs;
            sim.shotStartPerf = nowPerf - initialLagMs;
            sim.preShotAngle =
              remote.turnKey === turnKey ? remote.angle : safeAngle - 0.32;
            sim.cueImpactTriggered = initialLagMs >= windupMs;

            sim.balls = sourceBalls.map((b) => {
              const savedQuat = sanitizeBallQuat(
                ballQuatsRef.current[b.number],
                b.number,
              );
              if (b.number === 0) {
                return {
                  number: 0,
                  x: cueX,
                  y: cueY,
                  vx: ux * speed,
                  vy: uy * speed,
                  svx: ux * (sy * speed * 0.56),
                  svy: uy * (sy * speed * 0.56),
                  spinZ: sx * Math.min(4.5, speed / 220),
                  pocketed: false,
                  quat: savedQuat,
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
                quat: savedQuat,
              };
            });
            sim.ticksProcessed = 0;
            sim.lastFramePerfMs = nowPerf;
            sim.accumulatorSec = 0;
            sim.physicsSettledAtPerf = null;
            sim.commitSent = false;
            sim.dropping = [];
            sim.strikeAnim = sim.cueImpactTriggered
              ? {
                  angle: safeAngle,
                  cueX,
                  cueY,
                  power: safePower,
                  startedAtPerf: nowPerf - Math.max(0, initialLagMs - windupMs),
                }
              : null;
            if (sim.cueImpactTriggered && initialLagMs - windupMs < 140) {
              sound.billiardCueHit(safePower);
            }

            // If this client joined/refreshed mid-shot past windup, catch up cleanly once
            const physicsLagMs = Math.max(0, initialLagMs - windupMs);
            if (physicsLagMs > 180) {
              const catchupTarget = Math.min(
                120 * 16,
                Math.floor(physicsLagMs / (BILLIARDS_FIXED_DT * 1000)),
              );
              let stillMovingCatchup = true;
              while (sim.ticksProcessed < catchupTarget && stillMovingCatchup) {
                sim.ticksProcessed++;
                stillMovingCatchup = stepBilliardsPhysicsTick(
                  sim.balls,
                  sim.ticksProcessed * BILLIARDS_FIXED_DT * 1000,
                  {
                    firstHitNumber: null,
                    cushionHitCount: 0,
                    pocketedEvents: [],
                  },
                );
              }
              for (let i = 0; i < sim.balls.length; i++) {
                const sb = sim.balls[i];
                if (sb.quat) {
                  ballQuatsRef.current[sb.number] = sanitizeBallQuat(sb.quat, sb.number);
                }
              }
              if (!stillMovingCatchup || sim.ticksProcessed >= 120 * 16) {
                sim.physicsSettledAtPerf = nowPerf;
              }
            }
          }

          const elapsedShotMs = Math.max(0, nowPerf - sim.shotStartPerf);

          if (elapsedShotMs >= sim.windupMs) {
            if (!sim.cueImpactTriggered) {
              sim.cueImpactTriggered = true;
              sim.lastFramePerfMs = nowPerf;
              sim.accumulatorSec = 0;
              sim.strikeAnim = {
                angle: safeAngle,
                cueX,
                cueY,
                power: safePower,
                startedAtPerf: nowPerf,
              };
              sound.billiardCueHit(safePower);
            }

            if (sim.physicsSettledAtPerf === null) {
              // Clamp frame deltaTime (max 50ms) so tab switches / FPS drops never cause jumps or glitches
              const rawDtSec =
                sim.lastFramePerfMs === null
                  ? BILLIARDS_FIXED_DT
                  : (nowPerf - sim.lastFramePerfMs) / 1000;
              sim.lastFramePerfMs = nowPerf;
              const clampedDtSec = Math.min(
                BILLIARDS_MAX_FRAME_DT,
                Math.max(0, safeFinite(rawDtSec, BILLIARDS_FIXED_DT)),
              );
              sim.accumulatorSec = Math.min(
                BILLIARDS_MAX_FRAME_DT * 1.5,
                sim.accumulatorSec + clampedDtSec,
              );

              let stepsThisFrame = 0;
              let stillMoving = true;

              while (
                sim.accumulatorSec >= BILLIARDS_FIXED_DT &&
                stepsThisFrame < BILLIARDS_MAX_STEPS_PER_FRAME &&
                stillMoving
              ) {
                sim.accumulatorSec -= BILLIARDS_FIXED_DT;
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
                        startX: ballObj && Number.isFinite(ballObj.x) ? ballObj.x : evt.pocketX,
                        startY: ballObj && Number.isFinite(ballObj.y) ? ballObj.y : evt.pocketY,
                        pocketX: evt.pocketX,
                        pocketY: evt.pocketY,
                        startTime: nowPerf,
                        quat: sanitizeBallQuat(
                          ballObj?.quat ?? ballQuatsRef.current[evt.number],
                          evt.number,
                        ),
                      });
                    },
                  },
                );

                // Persist latest resting 3D ball orientation
                for (let i = 0; i < sim.balls.length; i++) {
                  const sb = sim.balls[i];
                  if (sb.quat) {
                    ballQuatsRef.current[sb.number] = sanitizeBallQuat(sb.quat, sb.number);
                  }
                }

                if (!stillMoving || sim.ticksProcessed >= 120 * 16) {
                  sim.accumulatorSec = 0;
                  sim.physicsSettledAtPerf = nowPerf;
                  break;
                }
              }
            }

            // Wait until EVERY ball has stopped AND pocket drop animations finish cleanly
            const hasDroppingAnim = sim.dropping.some(
              (d) => Math.max(0, nowPerf - d.startTime) < 340,
            );
            if (
              sim.physicsSettledAtPerf !== null &&
              !hasDroppingAnim &&
              !sim.commitSent &&
              nowPerf - sim.physicsSettledAtPerf >= 85
            ) {
              if (activeShot.shooterId === currentPlayerId || isHost) {
                sim.commitSent = true;
                void onCommitShotRef.current(activeShot.id);
              }
            }
          }
        } else if (sim.activeShotId !== null) {
          sim.activeShotId = null;
          sim.balls = [];
          sim.ticksProcessed = 0;
          sim.lastFramePerfMs = null;
          sim.accumulatorSec = 0;
          sim.physicsSettledAtPerf = null;
          sim.commitSent = false;
          sim.windupMs = 0;
          sim.shotStartPerf = 0;
          sim.cueImpactTriggered = false;
          sim.strikeAnim = null;
        }

        const isPreImpactWindup = Boolean(
          activeShot && Math.max(0, nowPerf - sim.shotStartPerf) < sim.windupMs,
        );
        const subTickSec =
          activeShot && !isPreImpactWindup && sim.physicsSettledAtPerf === null
            ? sim.accumulatorSec
            : 0;
        const activeSimList =
          activeShot && sim.balls.length > 0 ? sim.balls : sourceBalls;
        const drawableBalls: DrawableBall[] = activeShot
          ? activeSimList.map((b) => {
              const quat = sanitizeBallQuat(
                (b as PhysicsBall).quat ?? ballQuatsRef.current[b.number],
                b.number,
              );
              const pb = b as PhysicsBall;
              const vx = safeFinite(pb.vx, 0);
              const vy = safeFinite(pb.vy, 0);
              const bx = clampBallCoordX(b.x);
              const by = clampBallCoordY(b.y);
              if (
                isPreImpactWindup ||
                b.pocketed ||
                subTickSec <= 0 ||
                (vx === 0 && vy === 0)
              ) {
                return { ...b, x: bx, y: by, quat };
              }
              let drawX = bx + vx * subTickSec;
              let drawY = by + vy * subTickSec;
              if (!isInsidePocketMouth(drawX, drawY)) {
                drawX = Math.max(
                  BILLIARDS_BALL_RADIUS,
                  Math.min(BILLIARDS_TABLE_W - BILLIARDS_BALL_RADIUS, drawX),
                );
                drawY = Math.max(
                  BILLIARDS_BALL_RADIUS,
                  Math.min(BILLIARDS_TABLE_H - BILLIARDS_BALL_RADIUS, drawY),
                );
              }
              return {
                ...b,
                x: safeFinite(drawX, bx),
                y: safeFinite(drawY, by),
                quat,
              };
            })
          : sourceBalls.map((b) => {
              const quat = sanitizeBallQuat(
                ballQuatsRef.current[b.number],
                b.number,
              );
              if (b.number === 0 && localCueDragRef.current) {
                return {
                  ...b,
                  x: clampBallCoordX(localCueDragRef.current.x),
                  y: clampBallCoordY(localCueDragRef.current.y),
                  pocketed: false,
                  quat,
                };
              }
              if (
                b.number === 0 &&
                !isMyTurnRef.current &&
                g.ballInHand &&
                remoteAimRef.current.cueX !== null &&
                remoteAimRef.current.cueY !== null
              ) {
                return {
                  ...b,
                  x: clampBallCoordX(remoteAimRef.current.cueX),
                  y: clampBallCoordY(remoteAimRef.current.cueY),
                  pocketed: false,
                  quat,
                };
              }
              return {
                ...b,
                x: clampBallCoordX(b.x),
                y: clampBallCoordY(b.y),
                quat,
              };
            });

        sim.dropping = sim.dropping.filter(
          (d) => Math.max(0, nowPerf - d.startTime) < 340,
        );

        // ---------------- DRAWING ----------------
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, logicalW, logicalH);

        ctx.save();
        if (isPortrait) {
          ctx.translate(railMargin + BILLIARDS_TABLE_H, railMargin);
          ctx.rotate(Math.PI / 2);
        } else {
          ctx.translate(railMargin, railMargin);
        }

      // 1) Outer Mahogany Tournament Rails + Metallic Corner Brackets
      const outerGrad = ctx.createLinearGradient(
        -railMargin,
        -railMargin,
        BILLIARDS_TABLE_W + railMargin,
        BILLIARDS_TABLE_H + railMargin,
      );
      outerGrad.addColorStop(0, '#6B3419');
      outerGrad.addColorStop(0.45, '#4A1F0D');
      outerGrad.addColorStop(1, '#2B1107');
      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      ctx.roundRect(
        -railMargin,
        -railMargin,
        BILLIARDS_TABLE_W + railMargin * 2,
        BILLIARDS_TABLE_H + railMargin * 2,
        isPortrait ? 22 : 28,
      );
      ctx.fill();

      // Subtle wood grain sheen
      ctx.strokeStyle = 'rgba(255, 215, 165, 0.22)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Brushed metallic corner & side pocket brackets
      drawCornerAndSidePlates(ctx, railMargin);

      // Inner wooden edge shadow
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.56)';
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

      // Cushion nose band (deep tournament blue-teal rail matching cloth)
      ctx.fillStyle = '#0A4B67';
      ctx.beginPath();
      ctx.roundRect(
        -11,
        -11,
        BILLIARDS_TABLE_W + 22,
        BILLIARDS_TABLE_H + 22,
        11,
      );
      ctx.fill();

      // Inlaid Pearl Diamond / Dot Sights along the wood rails
      drawRailDiamonds(ctx, railMargin);

      // 2) 8-Ball-Pool Turquoise/Blue Felt Surface with Overhead Lamp Glow & Weave Texture
      const feltGrad = ctx.createRadialGradient(
        BILLIARDS_TABLE_W * 0.5,
        BILLIARDS_TABLE_H * 0.48,
        55,
        BILLIARDS_TABLE_W * 0.5,
        BILLIARDS_TABLE_H * 0.5,
        BILLIARDS_TABLE_W * 0.72,
      );
      feltGrad.addColorStop(0, '#228AB0');
      feltGrad.addColorStop(0.55, '#156789');
      feltGrad.addColorStop(1, '#0B3F56');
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
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(250, 4);
      ctx.lineTo(250, BILLIARDS_TABLE_H - 4);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(250, BILLIARDS_TABLE_H / 2, 74, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.beginPath();
      ctx.arc(735, 250, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 3) 6 Deep Recessed 3D Pockets
      for (const pocket of BILLIARDS_POCKETS) {
        const rimGrad = ctx.createRadialGradient(
          pocket.x,
          pocket.y,
          pocket.radius * 0.6,
          pocket.x,
          pocket.y,
          pocket.radius + 7,
        );
        rimGrad.addColorStop(0, '#291206');
        rimGrad.addColorStop(0.58, '#4E220E');
        rimGrad.addColorStop(1, '#1E0D05');
        ctx.fillStyle = rimGrad;
        ctx.beginPath();
        ctx.arc(pocket.x, pocket.y, pocket.radius + 6, 0, Math.PI * 2);
        ctx.fill();

        const pitGrad = ctx.createRadialGradient(
          pocket.x,
          pocket.y,
          pocket.radius * 0.2,
          pocket.x,
          pocket.y,
          pocket.radius,
        );
        pitGrad.addColorStop(0, '#010204');
        pitGrad.addColorStop(0.75, '#06080D');
        pitGrad.addColorStop(1, '#151923');
        ctx.fillStyle = pitGrad;
        ctx.beginPath();
        ctx.arc(pocket.x, pocket.y, pocket.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // 4) Dropping Ball Magnetic Pull, Continued Spin, Shrink & Smooth Fade Animations
      for (const drop of sim.dropping) {
        const progress = Math.max(0, Math.min(1, (nowPerf - drop.startTime) / 340));
        const posEase = 1 - Math.pow(1 - progress, 2.2);
        const bx = drop.startX + (drop.pocketX - drop.startX) * posEase;
        const by = drop.startY + (drop.pocketY - drop.startY) * posEase;
        const scale = Math.max(0.16, 1 - Math.pow(progress, 1.25) * 0.84);
        const alpha =
          progress < 0.28 ? 1 : Math.max(0, 1 - (progress - 0.28) / 0.72);
        const dropQuat = rotateBallQuat(
          drop.quat,
          (drop.pocketX - drop.startX) * progress * 0.55,
          (drop.pocketY - drop.startY) * progress * 0.55,
          BILLIARDS_BALL_RADIUS,
        );
        drawSingleBall(
          ctx,
          { number: drop.number, x: bx, y: by, pocketed: false, quat: dropQuat },
          BILLIARDS_BALL_RADIUS * scale,
          alpha,
        );
      }

      const cueBall = drawableBalls.find((b) => b.number === 0);
      const showAimGuide =
        isMyTurnRef.current &&
        !activeShot &&
        cueBall &&
        !cueBall.pocketed &&
        !(g.ballInHand && localCueDragRef.current);

      // 5) Active Table Balls (3D Quaternion Shaded + Authentic Rolling Stripes & Numbers)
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

        drawSingleBall(ctx, b, BILLIARDS_BALL_RADIUS, 1);

        // Live spin preview indicator on cue ball when English is applied
        if (
          b.number === 0 &&
          showAimGuide &&
          (Math.abs(spinRef.current.x) > 0.08 ||
            Math.abs(spinRef.current.y) > 0.08)
        ) {
          ctx.save();
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.arc(
            b.x + spinRef.current.x * BILLIARDS_BALL_RADIUS * 0.55,
            b.y - spinRef.current.y * BILLIARDS_BALL_RADIUS * 0.55,
            2.3,
            0,
            Math.PI * 2,
          );
          ctx.fill();
          ctx.restore();
        }
      }

      // 6) Pro 8-Ball-Pool Aim Guide + Ghost Ring + Target & Deflection Lines (drawn ABOVE all balls & shadows)
      // Also shown cleanly (slightly softer) for remote opponents and during bot pre-impact windup!
      let cueVisualState: {
        active: boolean;
        angle: number;
        pullPower: number;
        alpha: number;
        showAim: boolean;
        aimAlpha: number;
      } | null = null;

      if (showAimGuide && cueBall) {
        cueVisualState = {
          active: true,
          angle: aimAngleRef.current,
          pullPower: isCancelPullRef.current ? 0 : pullPowerRef.current,
          alpha: 1,
          showAim: true,
          aimAlpha: 1,
        };
      } else if (
        !isMyTurnRef.current &&
        !activeShot &&
        g.phase === 'playing' &&
        cueBall &&
        !cueBall.pocketed
      ) {
        cueVisualState = {
          active: true,
          angle: remote.angle,
          pullPower: remote.pullPower,
          alpha: 0.94,
          showAim: true,
          aimAlpha: 0.62,
        };
      } else if (activeShot && isPreImpactWindup && cueBall && !cueBall.pocketed) {
        const elapsedWindup = Math.max(0, nowPerf - sim.shotStartPerf);
        const safePower = Math.max(0.05, Math.min(1, safeFinite(activeShot.power, 0.5)));
        const safeAngle = safeFinite(activeShot.angle, 0);
        if (sim.windupMs > 200) {
          // Bot / remote pre-shot: aim turn -> smooth pullback -> snap forward strike
          const u = Math.max(0, Math.min(1, elapsedWindup / sim.windupMs));
          if (u < 0.42) {
            const p = u / 0.42;
            const ease = 1 - Math.pow(1 - p, 3);
            const animAngle =
              sim.preShotAngle +
              normalizeAngleDiff(safeAngle - sim.preShotAngle) * ease;
            cueVisualState = {
              active: true,
              angle: animAngle,
              pullPower: 0,
              alpha: 0.96,
              showAim: true,
              aimAlpha: 0.25 + 0.55 * ease,
            };
          } else if (u < 0.86) {
            const p = (u - 0.42) / 0.44;
            const ease =
              p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
            cueVisualState = {
              active: true,
              angle: safeAngle,
              pullPower: safePower * ease,
              alpha: 1,
              showAim: true,
              aimAlpha: 0.78,
            };
          } else {
            const p = (u - 0.86) / 0.14;
            const ease = 1 - Math.pow(1 - p, 2);
            cueVisualState = {
              active: true,
              angle: safeAngle,
              pullPower: safePower * (1 - ease),
              alpha: 1,
              showAim: p < 0.5,
              aimAlpha: 0.78 * (1 - p),
            };
          }
        } else {
          // Human snappy forward strike
          const p = Math.max(0, Math.min(1, elapsedWindup / Math.max(1, sim.windupMs)));
          const ease = 1 - Math.pow(1 - p, 2);
          cueVisualState = {
            active: true,
            angle: safeAngle,
            pullPower: safePower * (1 - ease),
            alpha: 1,
            showAim: false,
            aimAlpha: 0,
          };
        }
      }

      if (cueVisualState && cueVisualState.showAim && cueBall) {
        const ray = raycastBilliardsAim(
          drawableBalls,
          cueBall.x,
          cueBall.y,
          cueVisualState.angle,
        );
        const hitIsLegal = ray.hitBall
          ? legalTargetSetRef.current.has(ray.hitBall.number)
          : true;

        const mainColor = !ray.hitBall
          ? 'rgba(255, 255, 255, 0.88)'
          : hitIsLegal
            ? 'rgba(255, 255, 255, 0.98)'
            : 'rgba(251, 113, 133, 0.96)';

        const rayDist = Math.hypot(ray.endX - cueBall.x, ray.endY - cueBall.y);
        const leadOffset = Math.min(BILLIARDS_BALL_RADIUS * 0.92, rayDist);
        const rayStartX =
          cueBall.x + Math.cos(cueVisualState.angle) * leadOffset;
        const rayStartY =
          cueBall.y + Math.sin(cueVisualState.angle) * leadOffset;
        const lineScale = isPortrait ? 1.32 : 1;

        ctx.save();
        ctx.globalAlpha *= cueVisualState.aimAlpha;
        // Crisp 8-Ball-Pool outlined white trajectory line
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.lineWidth = 4 * lineScale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rayStartX, rayStartY);
        ctx.lineTo(ray.endX, ray.endY);
        ctx.stroke();

        ctx.strokeStyle = mainColor;
        ctx.lineWidth = 2.1 * lineScale;
        ctx.beginPath();
        ctx.moveTo(rayStartX, rayStartY);
        ctx.lineTo(ray.endX, ray.endY);
        ctx.stroke();

        // Ghost cue ball impact circle
        ctx.fillStyle = !ray.hitBall
          ? 'rgba(255,255,255,0.1)'
          : hitIsLegal
            ? 'rgba(255,255,255,0.16)'
            : 'rgba(244,63,94,0.18)';
        ctx.beginPath();
        ctx.arc(ray.endX, ray.endY, BILLIARDS_BALL_RADIUS, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 3.2 * lineScale;
        ctx.stroke();
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = 1.9 * lineScale;
        ctx.stroke();

        if (ray.hitBall && !hitIsLegal) {
          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 2.2 * lineScale;
          ctx.beginPath();
          ctx.moveTo(ray.endX - 4.5, ray.endY - 4.5);
          ctx.lineTo(ray.endX + 4.5, ray.endY + 4.5);
          ctx.moveTo(ray.endX + 4.5, ray.endY - 4.5);
          ctx.lineTo(ray.endX - 4.5, ray.endY + 4.5);
          ctx.stroke();
        } else {
          ctx.fillStyle = mainColor;
          ctx.beginPath();
          ctx.arc(ray.endX, ray.endY, 2.3 * lineScale, 0, Math.PI * 2);
          ctx.fill();
        }

        // Target object ball vector + Cue ball tangent deflection line
        if (
          ray.hitBall &&
          typeof ray.targetDirX === 'number' &&
          typeof ray.targetDirY === 'number'
        ) {
          ctx.strokeStyle = 'rgba(0,0,0,0.42)';
          ctx.lineWidth = 4.4 * lineScale;
          ctx.beginPath();
          ctx.moveTo(ray.hitBall.x, ray.hitBall.y);
          ctx.lineTo(
            ray.hitBall.x + ray.targetDirX * 112,
            ray.hitBall.y + ray.targetDirY * 112,
          );
          ctx.stroke();

          ctx.strokeStyle = hitIsLegal
            ? 'rgba(255, 255, 255, 0.98)'
            : 'rgba(251, 113, 133, 0.92)';
          ctx.lineWidth = 2.6 * lineScale;
          ctx.beginPath();
          ctx.moveTo(ray.hitBall.x, ray.hitBall.y);
          ctx.lineTo(
            ray.hitBall.x + ray.targetDirX * 112,
            ray.hitBall.y + ray.targetDirY * 112,
          );
          ctx.stroke();

          if (
            typeof ray.cueDeflectX === 'number' &&
            typeof ray.cueDeflectY === 'number'
          ) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
            ctx.lineWidth = 1.7 * lineScale;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(ray.endX, ray.endY);
            ctx.lineTo(
              ray.endX + ray.cueDeflectX * 58,
              ray.endY + ray.cueDeflectY * 58,
            );
            ctx.stroke();
          }
        } else if (
          typeof ray.wallBounceX === 'number' &&
          typeof ray.wallBounceY === 'number'
        ) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
          ctx.lineWidth = 1.6 * lineScale;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(ray.endX, ray.endY);
          ctx.lineTo(ray.wallBounceX, ray.wallBounceY);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 7) Ornate 3D Cue Stick Rendering (Local Aim + Remote Opponent Aim + Strike Follow-through)
      if (cueVisualState && cueVisualState.active && cueBall) {
        const pullOffset = 18 + cueVisualState.pullPower * 108;
        drawCueStick(
          ctx,
          cueBall.x,
          cueBall.y,
          cueVisualState.angle,
          pullOffset,
          cueVisualState.alpha,
          cueVisualState.pullPower,
        );
      } else if (sim.strikeAnim && nowPerf - sim.strikeAnim.startedAtPerf < 190) {
        const k = Math.min(1, Math.max(0, (nowPerf - sim.strikeAnim.startedAtPerf) / 190));
        const currentOff = 6 + k * 8;
        const stickAlpha = Math.max(0, 1 - k);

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
      } finally {
        if (!disposed) {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
    };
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

    // 2) Aim is completely locked while pulling the power bar!
    if (isAimLocked) return;

    e.currentTarget.setPointerCapture(e.pointerId);

    const backX = cx - Math.cos(aimAngle) * 285;
    const backY = cy - Math.sin(aimAngle) * 285;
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

    const ray = raycastBilliardsAim(safeBalls, cx, cy, aimAngle);
    const distToAimRay = distancePointToSegment(
      tx,
      ty,
      cx,
      cy,
      ray.endX,
      ray.endY,
    );
    const distToTargetRay =
      ray.hitBall &&
      typeof ray.targetDirX === 'number' &&
      typeof ray.targetDirY === 'number'
        ? distancePointToSegment(
            tx,
            ty,
            ray.hitBall.x,
            ray.hitBall.y,
            ray.hitBall.x + ray.targetDirX * 130,
            ray.hitBall.y + ray.targetDirY * 130,
          )
        : Infinity;
    const distToCue = Math.hypot(tx - cx, ty - cy);

    // Prevent any sudden angle jump when touching on or near the white aim line, target ray, cue ball, or cue stick!
    const isNearCueOrLine =
      distToAimRay <= 50 ||
      distToTargetRay <= 46 ||
      distToStick <= 44 ||
      distToCue <= 56;

    const ptrAngle = Math.atan2(ty - cy, tx - cx);

    aimDragSessionRef.current = {
      active: true,
      mode: isNearCueOrLine ? 'lever' : 'table',
      lastPointerAngle: ptrAngle,
      lastX: tx,
      lastY: ty,
      totalMove: 0,
      suppressTapSnap: isNearCueOrLine,
      moved: false,
    };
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

    // Strictly NO hover chasing — only rotate smoothly during active drag!
    const session = aimDragSessionRef.current;
    if (!session.active || isAimLocked) return;

    const rect = canvas.getBoundingClientRect();
    const { tx, ty } = clientToTableXY(e.clientX, e.clientY, rect, isPortraitMobile);
    session.totalMove += Math.hypot(tx - session.lastX, ty - session.lastY);
    session.lastX = tx;
    session.lastY = ty;

    const cue = safeBalls.find((b) => b.number === 0);
    const cx = cue?.x ?? 250;
    const cy = cue?.y ?? 250;
    const distFromCue = Math.hypot(tx - cx, ty - cy);
    if (distFromCue < 16) return;

    const newPtrAngle = Math.atan2(ty - cy, tx - cx);
    let delta = normalizeAngleDiff(newPtrAngle - session.lastPointerAngle);
    if (distFromCue < 32) {
      delta = Math.max(-0.28, Math.min(0.28, delta));
    }
    session.lastPointerAngle = newPtrAngle;
    if (session.totalMove > 4) {
      session.moved = true;
    }

    setAimAngle((prev) => prev + delta);
  };

  const handleCanvasPointerUp = async (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (localCueDrag) {
      const finalSpot = isValidCueBallPlacement(
        safeBalls,
        localCueDrag.x,
        localCueDrag.y,
      )
        ? localCueDrag
        : findValidCueBallSpot(safeBalls, localCueDrag.x, localCueDrag.y);
      setLocalCueDrag(null);
      setBallInHandTool('aim');
      await onPlaceCueBall(finalSpot.x, finalSpot.y);
      return;
    }

    const session = aimDragSessionRef.current;
    if (
      session.active &&
      !isAimLocked &&
      !session.suppressTapSnap &&
      session.totalMove < 9
    ) {
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const { tx, ty } = clientToTableXY(e.clientX, e.clientY, rect, isPortraitMobile);
        const cue = safeBalls.find((b) => b.number === 0);
        const cx = cue?.x ?? 250;
        const cy = cue?.y ?? 250;
        if (Math.hypot(tx - cx, ty - cy) >= 24) {
          setAimAngle(Math.atan2(ty - cy, tx - cx));
        }
      }
    }
    aimDragSessionRef.current.active = false;
  };

  // ============================================================================
  // Cue-Ball Spin / English Control Pad
  // ============================================================================
  const updateSpinFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const pad = spinPadRef.current;
      if (!pad) return;
      const rect = pad.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = Math.max(12, rect.width / 2 - 7);
      let nx = (clientX - cx) / maxR;
      let ny = -(clientY - cy) / maxR;
      const len = Math.hypot(nx, ny);
      if (len > 0.88) {
        nx = (nx / len) * 0.88;
        ny = (ny / len) * 0.88;
      }
      setSpinX(Math.round(nx * 100) / 100);
      setSpinY(Math.round(ny * 100) / 100);
    },
    [],
  );

  const handleSpinPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isMyTurn || game.activeShot || isAimLocked) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingSpin(true);
    updateSpinFromPointer(e.clientX, e.clientY);
  };

  const handleSpinPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDraggingSpin || isAimLocked) return;
    updateSpinFromPointer(e.clientX, e.clientY);
  };

  const handleSpinPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDraggingSpin(false);
  };

  // ============================================================================
  // Vertical Left-Side Power Bar (Drag Down to Charge, Drag Top/Outside to Cancel)
  // ============================================================================
  const evaluateVerticalPull = useCallback(
    (clientX: number, clientY: number): { power: number; canceled: boolean } => {
      const el = sliderTrackRef.current;
      if (!el) return { power: 0, canceled: true };
      const rect = el.getBoundingClientRect();
      const topPadding = 14;
      const bottomPadding = 14;
      const usableH = Math.max(40, rect.height - topPadding - bottomPadding);
      const ratio = (clientY - (rect.top + topPadding)) / usableH;
      const power = Math.max(0, Math.min(1, ratio));

      const trackCenterX = rect.left + rect.width / 2;
      const horizontalEscape = Math.abs(clientX - trackCenterX) > rect.width * 0.5 + 95;
      const canceled = power < 0.05 || horizontalEscape;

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
        spinX,
        spinY,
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
  const remainingSpeedTimeMs =
    game.mode === 'speed-pool' && game.endsAt
      ? Math.max(0, game.endsAt - nowMs)
      : null;

  const turnTotalMs =
    game.turnDurationSec > 0 ? game.turnDurationSec * 1000 : 0;
  const turnRemainingMs =
    game.phase === 'playing' &&
    !game.activeShot &&
    turnTotalMs > 0 &&
    safePlayerOrder.length > 1 &&
    typeof game.turnEndsAt === 'number'
      ? Math.max(0, game.turnEndsAt - nowMs)
      : null;

  const lowestNineBall =
    game.mode === 'nine-ball' ? getLowestObjectBallNumber(safeBalls, 9) : null;

  const pocketedBallSet = useMemo(() => {
    const s = new Set<number>();
    for (const b of safeBalls) {
      if (b.number !== 0 && b.pocketed) s.add(b.number);
    }
    return s;
  }, [safeBalls]);

  const trayBalls = useMemo(() => {
    if (safePocketedOrder.length > 0) {
      return safePocketedOrder.filter((n) => pocketedBallSet.has(n));
    }
    return safeBalls
      .filter((b) => b.number !== 0 && b.pocketed)
      .map((b) => b.number);
  }, [safePocketedOrder, safeBalls, pocketedBallSet]);

  const sortedFinishPlayers = useMemo(() => {
    return [...orderedPlayers].sort((a, b) => {
      if (a.id === game.winnerId) return -1;
      if (b.id === game.winnerId) return 1;
      return (safePlayerScores[b.id] ?? 0) - (safePlayerScores[a.id] ?? 0);
    });
  }, [orderedPlayers, game.winnerId, safePlayerScores]);

  const powerPct = isCancelPull ? 0 : Math.round(pullPower * 100);
  const spinApplied = Math.abs(spinX) > 0.08 || Math.abs(spinY) > 0.08;

  // Layout players for 8-Ball-Pool style symmetric top HUD
  const isTeamMatch = game.playFormat === 'teams';
  const isTwoPlayerMatch = !isTeamMatch && orderedPlayers.length === 2;
  const isSoloMatch = orderedPlayers.length === 1;
  const teamAPlayers = isTeamMatch
    ? orderedPlayers.filter((p) => game.playerTeams?.[p.id] === 'A')
    : [];
  const teamBPlayers = isTeamMatch
    ? orderedPlayers.filter((p) => game.playerTeams?.[p.id] === 'B')
    : [];
  const showTeamHud =
    isTeamMatch && teamAPlayers.length > 0 && teamBPlayers.length > 0;

  const renderPlayerCard = (
    p: Player,
    alignEnd = false,
    compactMobile = false,
  ) => {
    const isTurn = game.phase === 'playing' && game.turnPlayerId === p.id;
    const group = safePlayerGroups[p.id];
    const matchScore = safePlayerScores[p.id] ?? 0;
    const roomTotalScore = room?.scores?.[p.id] ?? 0;
    const potted = safePlayerPottedCount[p.id] ?? 0;
    const streak = safePlayerStreaks[p.id] ?? 0;

    const groupNumbers =
      group === 'solids'
        ? [1, 2, 3, 4, 5, 6, 7]
        : group === 'stripes'
          ? [9, 10, 11, 12, 13, 14, 15]
          : [];
    const remainingGroupCount = groupNumbers.filter(
      (n) => !pocketedBallSet.has(n),
    ).length;

    return (
      <div
        key={p.id}
        className={`flex items-center ${
          compactMobile ? 'gap-1.5 rounded-xl px-1.5 py-1' : 'gap-2.5 sm:gap-3 rounded-2xl px-2.5 py-2 sm:px-3.5 sm:py-2.5'
        } border transition-colors min-w-0 ${
          alignEnd ? 'flex-row-reverse text-left' : 'text-right'
        } ${
          isTurn
            ? 'bg-[#172126] border-emerald-400/45 shadow-[0_0_16px_rgba(16,185,129,0.12)]'
            : 'bg-[#15171E] border-white/[0.08]'
        }`}
      >
        <AvatarWithTimerRing
          player={p}
          isTurn={isTurn}
          isShotAnimating={Boolean(game.activeShot)}
          turnDurationSec={game.turnDurationSec}
          turnRemainingMs={isTurn ? turnRemainingMs : null}
          turnTotalMs={turnTotalMs}
          isMultiPlayer={safePlayerOrder.length > 1}
          compact={compactMobile}
        />

        <div className={`min-w-0 flex-1 ${compactMobile ? 'space-y-0.5' : 'space-y-1'}`}>
          <div
            className={`flex items-center justify-between gap-1.5 ${
              alignEnd ? 'flex-row-reverse' : ''
            }`}
          >
            <div className="flex items-center gap-1 min-w-0">
              <span
                className={`${
                  compactMobile ? 'text-[11px]' : 'text-xs sm:text-sm'
                } font-extrabold text-white truncate`}
              >
                {p.name}
              </span>
              {p.id === currentPlayerId && !compactMobile && (
                <span className="text-[10px] text-slate-400 shrink-0">(أنت)</span>
              )}
            </div>

            <div className="flex items-center gap-0.5 shrink-0 text-[10px] sm:text-[11px] font-mono font-extrabold text-amber-300 tabular-nums">
              <Star className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-400 fill-amber-400 shrink-0" />
              <span>{game.mode === 'speed-pool' ? matchScore : roomTotalScore}</span>
            </div>
          </div>

          {/* Solids / Stripes Visual Ball Slots (8-Ball) or Mode Progress */}
          {game.mode === 'eight-ball' ? (
            <div
              className={`flex items-center ${compactMobile ? 'gap-0.5' : 'gap-1'} ${
                alignEnd ? 'justify-end' : 'justify-start'
              }`}
              dir="ltr"
            >
              {group ? (
                remainingGroupCount === 0 && !pocketedBallSet.has(8) ? (
                  <div className="flex items-center gap-1" dir="rtl">
                    <MiniBallBadge ballNumber={8} size={compactMobile ? 14 : 18} />
                    <span className="text-[9px] sm:text-[10px] font-bold text-amber-300">
                      الكرة ٨
                    </span>
                  </div>
                ) : (
                  groupNumbers.map((num) => (
                    <MiniBallBadge
                      key={num}
                      ballNumber={num}
                      dimmed={pocketedBallSet.has(num)}
                      size={compactMobile ? 13 : 17}
                    />
                  ))
                )
              ) : (
                <div className={`flex items-center ${compactMobile ? 'gap-0.5' : 'gap-1'}`}>
                  {Array.from({ length: 7 }).map((_, i) => (
                    <span
                      key={i}
                      className={`${
                        compactMobile ? 'w-[11px] h-[11px]' : 'w-[15px] h-[15px]'
                      } rounded-full bg-[#0B0C10] border border-white/10 inline-block`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              )}
            </div>
          ) : game.mode === 'nine-ball' ? (
            <div className="text-[10px] sm:text-[11px] text-slate-400 tabular-nums flex items-center gap-1">
              <span>{potted} كرة</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300 font-semibold">
                {matchScore} ن
              </span>
            </div>
          ) : (
            <div className="text-[10px] sm:text-[11px] text-slate-400 tabular-nums flex items-center gap-1">
              <span>{potted} كرة</span>
              {streak >= 2 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-300 font-bold">{streak}x</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderTeamCard = (
    teamId: 'A' | 'B',
    members: Player[],
    alignEnd = false,
    compactMobile = false,
  ) => {
    const isTeamTurn =
      game.phase === 'playing' &&
      members.some((m) => m.id === game.turnPlayerId);
    const teamGroup = members
      .map((m) => safePlayerGroups[m.id])
      .find(Boolean);
    const teamMatchScore = members.reduce(
      (sum, m) => sum + (safePlayerScores[m.id] ?? 0),
      0,
    );
    const teamPotted = members.reduce(
      (sum, m) => sum + (safePlayerPottedCount[m.id] ?? 0),
      0,
    );
    const groupNumbers =
      teamGroup === 'solids'
        ? [1, 2, 3, 4, 5, 6, 7]
        : teamGroup === 'stripes'
          ? [9, 10, 11, 12, 13, 14, 15]
          : [];
    const remainingGroupCount = groupNumbers.filter(
      (n) => !pocketedBallSet.has(n),
    ).length;

    const accentBorder = isTeamTurn
      ? 'border-emerald-400/50 bg-[#172126] shadow-[0_0_16px_rgba(16,185,129,0.12)]'
      : teamId === 'A'
        ? 'border-rose-500/25 bg-[#15171E]'
        : 'border-sky-500/25 bg-[#15171E]';

    return (
      <div
        className={`rounded-xl sm:rounded-2xl border ${
          compactMobile ? 'p-1.5 space-y-1' : 'p-2 sm:p-2.5 space-y-2'
        } min-w-0 transition-colors ${accentBorder}`}
      >
        <div
          className={`flex items-center justify-between gap-1.5 ${
            alignEnd ? 'flex-row-reverse' : ''
          }`}
        >
          <div className="flex items-center gap-1 min-w-0">
            <span
              className={`px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px] font-extrabold ${
                teamId === 'A'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/35'
                  : 'bg-sky-500/20 text-sky-300 border border-sky-500/35'
              }`}
            >
              {getBilliardsTeamLabel(teamId)}
            </span>
            {isTeamTurn && !compactMobile && (
              <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[9px] font-bold">
                دوره
              </span>
            )}
            {game.mode !== 'eight-ball' && (
              <span className="text-[10px] sm:text-[11px] text-slate-400 tabular-nums truncate">
                {teamPotted} كرة · {teamMatchScore} ن
              </span>
            )}
          </div>

          {game.mode === 'eight-ball' && (
            <div className={`flex items-center ${compactMobile ? 'gap-0.5' : 'gap-1'}`} dir="ltr">
              {teamGroup ? (
                remainingGroupCount === 0 && !pocketedBallSet.has(8) ? (
                  <div className="flex items-center gap-1" dir="rtl">
                    <MiniBallBadge ballNumber={8} size={compactMobile ? 13 : 17} />
                    <span className="text-[9px] sm:text-[10px] font-bold text-amber-300">
                      الكرة ٨
                    </span>
                  </div>
                ) : (
                  groupNumbers.map((num) => (
                    <MiniBallBadge
                      key={num}
                      ballNumber={num}
                      dimmed={pocketedBallSet.has(num)}
                      size={compactMobile ? 12 : 16}
                    />
                  ))
                )
              ) : (
                Array.from({ length: 7 }).map((_, i) => (
                  <span
                    key={i}
                    className={`${
                      compactMobile ? 'w-[10px] h-[10px]' : 'w-[14px] h-[14px]'
                    } rounded-full bg-[#0B0C10] border border-white/10 inline-block`}
                    aria-hidden="true"
                  />
                ))
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1">
          {members.map((m) => {
            const isMemberTurn =
              game.phase === 'playing' && game.turnPlayerId === m.id;
            return (
              <div
                key={m.id}
                className={`flex items-center ${
                  compactMobile ? 'gap-1 rounded-lg px-1 py-1' : 'gap-2 rounded-xl px-2 py-1.5'
                } border min-w-0 ${
                  isMemberTurn
                    ? 'bg-emerald-500/12 border-emerald-400/50'
                    : 'bg-[#0F1117]/80 border-white/[0.06]'
                }`}
              >
                <AvatarWithTimerRing
                  player={m}
                  isTurn={isMemberTurn}
                  isShotAnimating={Boolean(game.activeShot)}
                  turnDurationSec={game.turnDurationSec}
                  turnRemainingMs={isMemberTurn ? turnRemainingMs : null}
                  turnTotalMs={turnTotalMs}
                  isMultiPlayer={safePlayerOrder.length > 1}
                  compact={compactMobile}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] sm:text-xs font-bold text-white truncate">
                    {m.name}
                  </p>
                  <p className="text-[9px] sm:text-[10px] text-slate-400 tabular-nums truncate">
                    {m.id === currentPlayerId && !compactMobile ? 'أنت · ' : ''}
                    {room?.scores?.[m.id] ?? 0} ن
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-6xl mx-auto px-1 sm:px-5 py-1 sm:py-3.5 space-y-1.5 sm:space-y-2.5 overscroll-contain"
    >
      {/* 1) Top 8-Ball-Pool Style Match HUD: Ultra-Compact Side-by-Side on Mobile, Symmetric on Desktop */}
      <section
        aria-label="لوحة اللاعبين والنقاط"
        className="rounded-xl sm:rounded-2xl bg-[#111319] border border-white/[0.08] p-1.5 sm:p-3 shadow-xl"
      >
        {showTeamHud ? (
          <>
            {/* Mobile Compact 2v2 Teams */}
            <div className="lg:hidden space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-1.5 text-[10px] font-bold">
                <div className="flex items-center gap-1.5 text-slate-300">
                  <span>تيم ٢ ضد ٢</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>{modeMeta.label}</span>
                  {game.mode === 'nine-ball' && lowestNineBall !== null && (
                    <>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-emerald-300 tabular-nums">#{lowestNineBall}</span>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2 text-amber-300 tabular-nums">
                  {game.mode === 'speed-pool' && remainingSpeedTimeMs !== null && (
                    <span
                      className={`font-mono inline-flex items-center gap-0.5 ${
                        remainingSpeedTimeMs <= 15000 ? 'text-rose-300' : 'text-amber-300'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      {formatClockMmSs(remainingSpeedTimeMs)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Trophy className="w-3 h-3 text-amber-400" />
                    +{game.matchPointsReward} / لاعب
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {renderTeamCard('A', teamAPlayers, false, true)}
                {renderTeamCard('B', teamBPlayers, true, true)}
              </div>
            </div>

            {/* Desktop 2v2 Teams */}
            <div className="hidden lg:grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              {renderTeamCard('A', teamAPlayers, false)}

              <div className="flex flex-col items-center justify-center gap-1 px-3.5 py-2 rounded-2xl bg-[#0B0C10] border border-amber-400/25 shrink-0">
                <div className="flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="font-mono text-lg font-extrabold text-amber-300 tabular-nums leading-none">
                    +{game.matchPointsReward}
                  </span>
                  <span className="text-[11px] font-bold text-amber-200/85">
                    نقطة / لاعب
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-semibold">
                  <span>تيم ٢ ضد ٢</span>
                  <span aria-hidden="true">·</span>
                  <span>{modeMeta.label}</span>
                  {game.mode === 'nine-ball' && lowestNineBall !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-300 font-bold tabular-nums">
                        هدف #{lowestNineBall}
                      </span>
                    </>
                  )}
                  {game.mode === 'speed-pool' && remainingSpeedTimeMs !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono font-bold tabular-nums inline-flex items-center gap-1 ${
                          remainingSpeedTimeMs <= 15000
                            ? 'text-rose-300'
                            : 'text-amber-300'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        {formatClockMmSs(remainingSpeedTimeMs)}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {renderTeamCard('B', teamBPlayers, true)}
            </div>
          </>
        ) : isTwoPlayerMatch ? (
          <>
            {/* Mobile Compact Side-by-Side 1v1 */}
            <div className="md:hidden space-y-1">
              <div className="flex items-center justify-between gap-2 px-1 text-[10px] font-bold">
                <div className="flex items-center gap-1.5 text-slate-300">
                  <span>{modeMeta.label}</span>
                  {game.mode === 'nine-ball' && lowestNineBall !== null && (
                    <>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-emerald-300 tabular-nums">
                        هدف #{lowestNineBall}
                      </span>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2 text-amber-300 tabular-nums">
                  {game.mode === 'speed-pool' && remainingSpeedTimeMs !== null && (
                    <span
                      className={`font-mono inline-flex items-center gap-0.5 ${
                        remainingSpeedTimeMs <= 15000 ? 'text-rose-300' : 'text-amber-300'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      {formatClockMmSs(remainingSpeedTimeMs)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Trophy className="w-3 h-3 text-amber-400" />
                    +{game.matchPointsReward} نقطة
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {renderPlayerCard(orderedPlayers[0], false, true)}
                {renderPlayerCard(orderedPlayers[1], true, true)}
              </div>
            </div>

            {/* Desktop Symmetric 1v1 */}
            <div className="hidden md:grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              {renderPlayerCard(orderedPlayers[0], false)}

              <div className="flex flex-col items-center justify-center gap-1 px-3.5 py-2 rounded-2xl bg-[#0B0C10] border border-amber-400/25 shrink-0">
                <div className="flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="font-mono text-lg font-extrabold text-amber-300 tabular-nums leading-none">
                    +{game.matchPointsReward}
                  </span>
                  <span className="text-[11px] font-bold text-amber-200/85">
                    نقطة
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-semibold">
                  <span>{modeMeta.label}</span>
                  {game.mode === 'nine-ball' && lowestNineBall !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-300 font-bold tabular-nums">
                        هدف #{lowestNineBall}
                      </span>
                    </>
                  )}
                  {game.mode === 'speed-pool' && remainingSpeedTimeMs !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono font-bold tabular-nums inline-flex items-center gap-1 ${
                          remainingSpeedTimeMs <= 15000
                            ? 'text-rose-300'
                            : 'text-amber-300'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        {formatClockMmSs(remainingSpeedTimeMs)}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {renderPlayerCard(orderedPlayers[1], true)}
            </div>
          </>
        ) : (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-white">
                <span>بلياردو</span>
                <span className="text-slate-500" aria-hidden="true">
                  ·
                </span>
                <span className="text-amber-300">{modeMeta.label}</span>
                {game.mode === 'nine-ball' && lowestNineBall !== null && (
                  <>
                    <span className="text-slate-500" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-emerald-300 tabular-nums">
                      هدف #{lowestNineBall}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="px-2.5 py-0.5 sm:py-1 rounded-xl bg-[#0B0C10] border border-amber-400/25 inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-amber-300 tabular-nums">
                  <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400" />
                  <span>+{game.matchPointsReward} نقطة</span>
                </div>

                {game.mode === 'speed-pool' && remainingSpeedTimeMs !== null && (
                  <div
                    className={`px-2.5 py-0.5 sm:py-1 rounded-xl border font-mono text-xs sm:text-sm font-bold tabular-nums inline-flex items-center gap-1 ${
                      remainingSpeedTimeMs <= 15000
                        ? 'bg-rose-950/50 border-rose-500/50 text-rose-200'
                        : 'bg-[#0B0C10] border-white/10 text-amber-300'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{formatClockMmSs(remainingSpeedTimeMs)}</span>
                  </div>
                )}
              </div>
            </div>

            <div
              className={`grid gap-1.5 sm:gap-2 ${
                isSoloMatch
                  ? 'grid-cols-1 max-w-md mx-auto'
                  : 'grid-cols-2 lg:grid-cols-4'
              }`}
            >
              {orderedPlayers.map((p) => renderPlayerCard(p, false, isPortraitMobile))}
            </div>
          </div>
        )}
      </section>

      {/* 3) Main Arena: [Left Vertical Power Bar] — [Maximized Table Canvas] — [Right Spin & Ball Tray] */}
      <section className="rounded-2xl sm:rounded-3xl bg-[#0F1117] border border-white/[0.08] p-1 sm:p-4 space-y-1.5 sm:space-y-2.5 shadow-2xl touch-manipulation">
        <div
          dir="ltr"
          className="flex flex-row items-stretch justify-center gap-1.5 sm:gap-3.5"
        >
          {/* Left Vertical Power Bar Column (ALWAYS physical LEFT) */}
          {game.phase === 'playing' && (
            <div className="w-10 sm:w-[72px] shrink-0 flex flex-col items-center gap-1 sm:gap-1.5 select-none touch-none">
              <div
                dir="rtl"
                className={`w-full py-0.5 sm:py-1 px-0.5 rounded-lg sm:rounded-xl border text-center text-[10px] sm:text-[11px] font-extrabold tabular-nums transition-colors ${
                  isCancelPull
                    ? 'bg-rose-950/60 border-rose-500/60 text-rose-200'
                    : isDraggingSlider
                      ? 'bg-gradient-to-r from-emerald-500/20 via-amber-500/20 to-rose-500/20 border-amber-400/70 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                      : 'bg-[#15171E] border-white/10 text-slate-300'
                }`}
              >
                {isCancelPull ? 'إلغاء' : `${powerPct}%`}
              </div>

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
                className={`relative flex-1 w-full min-h-[210px] sm:min-h-[250px] rounded-xl sm:rounded-2xl border overflow-hidden touch-none flex flex-col items-center transition-colors shadow-inner ${
                  !isMyTurn || game.activeShot
                    ? 'bg-[#090B10]/70 border-white/[0.06] opacity-45 cursor-not-allowed'
                    : isCancelPull
                      ? 'bg-[#170C10] border-rose-500/60 cursor-grabbing'
                      : 'bg-[#0A0C12] border-white/20 hover:border-amber-400/40 cursor-grab active:cursor-grabbing'
                }`}
              >
                <div
                  dir="rtl"
                  className="w-full py-0.5 sm:py-1 text-center text-[8px] sm:text-[10px] font-bold text-slate-300 bg-[#090B10]/75 border-b border-white/[0.08] pointer-events-none z-20 leading-tight"
                >
                  {isCancelPull ? 'إلغاء' : 'اسحب'}
                </div>

                {/* Subtle full-spectrum ambient track guide */}
                <div
                  className="absolute inset-x-1 sm:inset-x-1.5 top-6 sm:top-7 bottom-5 sm:bottom-6 rounded-lg sm:rounded-xl pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(180deg, #22C55E 0%, #EAB308 42%, #F97316 72%, #EF4444 100%)',
                    opacity: 0.14,
                  }}
                />

                {/* Vibrant Active Vertical Color Gradient Fill */}
                <div
                  className="absolute inset-x-1 top-5 sm:top-6 pointer-events-none rounded-b-xl transition-[height] duration-75"
                  style={{
                    height: `calc(${Math.round(pullPower * 100)}% * 0.86)`,
                    background:
                      'linear-gradient(180deg, #22C55E 0%, #FACC15 44%, #F97316 74%, #EF4444 100%)',
                    opacity: isCancelPull ? 0.2 : pullPower > 0.04 ? 0.92 : 0,
                    boxShadow:
                      !isCancelPull && pullPower > 0.05
                        ? '0 0 18px rgba(245, 158, 11, 0.45)'
                        : 'none',
                  }}
                />

                {/* Active level line + crisp percentage badge */}
                {!isCancelPull && pullPower > 0.05 && (
                  <div
                    className="absolute inset-x-0 z-30 flex items-center justify-center pointer-events-none"
                    style={{
                      top: `calc(22px + ${Math.round(pullPower * 100)}% * 0.82)`,
                    }}
                  >
                    <div className="w-full h-[2px] bg-white/80 shadow-[0_0_8px_rgba(255,255,255,0.9)]" />
                    <span className="absolute px-1 sm:px-1.5 py-[1px] rounded-md bg-[#0B0C10]/90 border border-white/40 text-[9px] sm:text-[10px] font-mono font-extrabold text-white tabular-nums shadow">
                      {powerPct}%
                    </span>
                  </div>
                )}

                <div className="absolute inset-x-1.5 sm:inset-x-2 top-[28%] h-px bg-white/15 pointer-events-none z-10" />
                <div className="absolute inset-x-1.5 sm:inset-x-2 top-[52%] h-px bg-white/20 pointer-events-none z-10" />
                <div className="absolute inset-x-1.5 sm:inset-x-2 top-[76%] h-px bg-white/15 pointer-events-none z-10" />

                {/* Miniature Vertical Ornate Pool Cue Stick inside the track */}
                <div
                  className="relative z-20 w-3 sm:w-4 flex-1 flex flex-col items-center pointer-events-none transition-transform duration-75 py-1"
                  style={{
                    transform: `translateY(${Math.round(pullPower * 44)}%)`,
                  }}
                >
                  <div className="w-2 sm:w-3 h-1.5 sm:h-2 rounded-t-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.85)]" />
                  <div className="w-2 sm:w-3 h-1.5 sm:h-2 bg-slate-100" />
                  <div className="w-1.5 sm:w-2.5 flex-1 max-h-[34%] bg-gradient-to-b from-[#FEF08A] to-[#D97706] shadow-sm" />
                  <div className="w-2.5 sm:w-3.5 flex-1 bg-gradient-to-b from-[#78350F] via-[#451A03] to-[#18181B] rounded-b-lg border-x border-amber-200/25 shadow-md" />
                </div>

                <div
                  dir="rtl"
                  className="w-full py-0.5 sm:py-1 text-center text-[8px] sm:text-[9px] font-bold text-slate-300 bg-[#090B10]/75 border-t border-white/[0.08] pointer-events-none z-20"
                >
                  {isCancelPull ? (
                    <span className="text-rose-300 inline-flex items-center gap-0.5">
                      <Ban className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      ملغاة
                    </span>
                  ) : (
                    'أقصى'
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Center Pool Table Canvas (Maximized Area on Mobile) */}
          <div className="flex-1 min-w-0 flex items-center justify-center">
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
                width: '100%',
                maxWidth: isPortraitMobile
                  ? 'min(100%, calc((100svh - 210px) * 0.575))'
                  : '880px',
              }}
              className={`h-auto rounded-xl sm:rounded-2xl select-none touch-none shadow-2xl ${
                isMyTurn && !game.activeShot && !isAimLocked
                  ? 'cursor-grab active:cursor-grabbing'
                  : 'cursor-default'
              }`}
            />
          </div>

          {/* Right Side Tools: Cue Ball Spin (English) Control + Vertical Pocketed Balls Tray */}
          {game.phase === 'playing' && (
            <div
              dir="rtl"
              className="w-11 sm:w-[86px] shrink-0 flex flex-col items-center gap-1.5 sm:gap-2 select-none touch-none"
            >
              {/* Cue Ball Spin / English Pad */}
              <div className="w-full rounded-xl sm:rounded-2xl bg-[#15171E] border border-white/[0.08] p-1 sm:p-2 flex flex-col items-center gap-1 sm:gap-1.5">
                <div
                  ref={spinPadRef}
                  role="application"
                  aria-label="أداة تحديد نقطة ضرب الكرة البيضاء"
                  onPointerDown={handleSpinPointerDown}
                  onPointerMove={handleSpinPointerMove}
                  onPointerUp={handleSpinPointerUp}
                  onPointerCancel={() => setIsDraggingSpin(false)}
                  className={`relative w-9 h-9 sm:w-14 sm:h-14 rounded-full touch-none border border-white/25 shadow-inner transition-opacity ${
                    !isMyTurn || game.activeShot || isAimLocked
                      ? 'opacity-45 cursor-not-allowed'
                      : 'cursor-crosshair'
                  }`}
                  style={{
                    background:
                      'radial-gradient(circle at 34% 30%, #FFFFFF 0%, #E2E8F0 55%, #94A3B8 100%)',
                  }}
                >
                  {/* Subtle crosshairs */}
                  <div className="absolute inset-x-1.5 sm:inset-x-2 top-1/2 h-px bg-slate-500/25 pointer-events-none" />
                  <div className="absolute inset-y-1.5 sm:inset-y-2 left-1/2 w-px bg-slate-500/25 pointer-events-none" />
                  {/* Red English Target Dot */}
                  <div
                    className="absolute w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-red-600 border border-white shadow-md pointer-events-none -translate-x-1/2 -translate-y-1/2"
                    style={{
                      left: `${50 + spinX * 36}%`,
                      top: `${50 - spinY * 36}%`,
                    }}
                  />
                </div>

                <span className="text-[8.5px] sm:text-[10px] font-bold text-slate-300 text-center leading-tight">
                  {describeSpinLabel(spinX, spinY)}
                </span>

                {spinApplied && isMyTurn && !isAimLocked && (
                  <button
                    type="button"
                    onClick={() => {
                      setSpinX(0);
                      setSpinY(0);
                    }}
                    className="w-full py-0.5 rounded-md sm:rounded-lg bg-[#0B0C10] hover:bg-white/10 border border-white/10 text-[8.5px] sm:text-[9px] font-bold text-slate-300 cursor-pointer transition-colors"
                  >
                    تصفير
                  </button>
                )}
              </div>

              {/* Vertical Ball Return Tray (8-Ball-Pool Pocketed Balls Channel) */}
              <div
                aria-label="مجرى الكرات المسقطة"
                className="flex-1 w-full min-h-[140px] sm:min-h-[170px] rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#171A23] via-[#101219] to-[#0B0C10] border border-white/[0.1] p-1 sm:p-1.5 flex flex-col items-center justify-between shadow-inner"
              >
                <span className="text-[8.5px] sm:text-[10px] font-bold text-slate-400 border-b border-white/[0.06] w-full text-center pb-0.5 sm:pb-1">
                  {isPortraitMobile ? `(${trayBalls.length})` : `المسقطة (${trayBalls.length})`}
                </span>

                <div className="flex-1 w-full flex flex-col-reverse items-center justify-start gap-1 py-1 sm:py-1.5 overflow-y-auto">
                  {trayBalls.length === 0 ? (
                    <span className="my-auto text-[9px] sm:text-[10px] text-slate-600 text-center px-0.5">
                      —
                    </span>
                  ) : (
                    trayBalls.map((ballNum) => (
                      <MiniBallBadge
                        key={ballNum}
                        ballNumber={ballNum}
                        size={isPortraitMobile ? 20 : 24}
                      />
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Aim & Precision Fine-Tune Strip */}
        {game.phase === 'playing' && (
          <div className="rounded-xl sm:rounded-2xl bg-[#15171E] border border-white/[0.08] px-2 sm:px-3 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
            {isMyTurn ? (
              <>
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-200 min-w-0 flex-1">
                  {isAimLocked ? (
                    <>
                      <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span className="font-bold text-amber-200 truncate">
                        {isCancelPull
                          ? 'اسحب للأسفل للشحن أو أفلت للإلغاء'
                          : `الزاوية مقفولة (${powerPct}%) — أفلت للضرب`}
                      </span>
                    </>
                  ) : (
                    <>
                      <Target className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span className="truncate">
                        {isPortraitMobile
                          ? 'اسحب للتصويب · شريط اليسار للضرب'
                          : 'اسحب على الطاولة أو العصا للتصويب، ثم اسحب الشريط على اليسار للضرب'}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  {game.ballInHand && !game.activeShot && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setBallInHandTool('move')}
                        className={`min-h-[28px] sm:min-h-[32px] px-2 rounded-lg border text-[10px] sm:text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                          ballInHandTool === 'move'
                            ? 'bg-emerald-500 text-[#0B0C10] border-emerald-400'
                            : 'bg-[#0F1117] text-slate-200 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <Hand className="w-3 h-3" />
                        <span>تحريك</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBallInHandTool('aim')}
                        className={`min-h-[28px] sm:min-h-[32px] px-2 rounded-lg border text-[10px] sm:text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                          ballInHandTool === 'aim'
                            ? 'bg-amber-400 text-[#0B0C10] border-amber-300'
                            : 'bg-[#0F1117] text-slate-200 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <Crosshair className="w-3 h-3" />
                        <span>تصويب</span>
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-1 shrink-0" dir="ltr">
                  <button
                    type="button"
                    disabled={isAimLocked}
                    onClick={() => setAimAngle((a) => a - 0.035)}
                    className="min-h-[30px] sm:min-h-[32px] min-w-[32px] sm:min-w-[36px] px-1.5 sm:px-2 rounded-lg bg-[#0F1117] border border-white/10 hover:border-white/30 disabled:opacity-40 text-[10px] sm:text-[11px] font-bold text-slate-200 cursor-pointer disabled:cursor-not-allowed"
                    aria-label="تدوير لليسار"
                  >
                    -2°
                  </button>
                  <button
                    type="button"
                    disabled={isAimLocked}
                    onClick={() => setAimAngle((a) => a - 0.007)}
                    className="min-h-[30px] sm:min-h-[32px] min-w-[30px] sm:min-w-[34px] px-1.5 sm:px-2 rounded-lg bg-[#0F1117] border border-white/10 hover:border-white/30 disabled:opacity-40 text-[10px] sm:text-[11px] font-bold text-slate-300 cursor-pointer disabled:cursor-not-allowed"
                    aria-label="تعديل دقيق لليسار"
                  >
                    -.4°
                  </button>
                  <button
                    type="button"
                    disabled={isAimLocked}
                    onClick={() => setAimAngle((a) => a + 0.007)}
                    className="min-h-[30px] sm:min-h-[32px] min-w-[30px] sm:min-w-[34px] px-1.5 sm:px-2 rounded-lg bg-[#0F1117] border border-white/10 hover:border-white/30 disabled:opacity-40 text-[10px] sm:text-[11px] font-bold text-slate-300 cursor-pointer disabled:cursor-not-allowed"
                    aria-label="تعديل دقيق لليمين"
                  >
                    +.4°
                  </button>
                  <button
                    type="button"
                    disabled={isAimLocked}
                    onClick={() => setAimAngle((a) => a + 0.035)}
                    className="min-h-[30px] sm:min-h-[32px] min-w-[32px] sm:min-w-[36px] px-1.5 sm:px-2 rounded-lg bg-[#0F1117] border border-white/10 hover:border-white/30 disabled:opacity-40 text-[10px] sm:text-[11px] font-bold text-slate-200 cursor-pointer disabled:cursor-not-allowed"
                    aria-label="تدوير لليمين"
                  >
                    +2°
                  </button>
                </div>
                </div>
              </>
            ) : (
              <div className="w-full py-0.5 flex items-center justify-center text-[11px] sm:text-xs text-slate-300">
                <span>
                  {game.activeShot
                    ? 'جاري تنفيذ الضربة واستقرار الكرات...'
                    : `بانتظار ضربة ${turnPlayer?.name ?? 'اللاعب'}...`}
                </span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4) Finished Match Results Podium */}
      {game.phase === 'finished' && (
        <section className="rounded-3xl bg-[#15171E] border border-amber-400/35 p-5 sm:p-7 space-y-5 shadow-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white">
                  {game.winnerTeam
                    ? `الفائز: ${getBilliardsTeamLabel(game.winnerTeam)} (+${game.matchPointsReward} نقطة لكل عضو)`
                    : game.winnerId && playersMap[game.winnerId]
                      ? `الفائز: ${playersMap[game.winnerId].name} (+${game.matchPointsReward} نقطة)`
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
              const totalRoomPts = room?.scores?.[p.id] ?? 0;
              const pTeam = isTeamMatch ? game.playerTeams?.[p.id] : undefined;
              const isWinnerCard = game.winnerTeam
                ? pTeam === game.winnerTeam
                : p.id === game.winnerId;
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl border p-3 flex items-center justify-between gap-2.5 ${
                    isWinnerCard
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
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="text-sm font-bold text-white truncate">
                          {p.name}
                        </p>
                        {pTeam && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold shrink-0 ${
                              pTeam === 'A'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-sky-500/20 text-sky-300'
                            }`}
                          >
                            {pTeam === 'A' ? 'أ' : 'ب'}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {safePlayerPottedCount[p.id] ?? 0} كرة ·{' '}
                        {safePlayerShots[p.id] ?? 0} ضربة
                      </p>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <span className="font-mono text-base font-extrabold text-amber-300 tabular-nums block leading-none">
                      {safePlayerScores[p.id] ?? 0}
                    </span>
                    <span className="text-[10px] text-slate-400 tabular-nums">
                      الغرفة: {totalRoomPts}
                    </span>
                  </div>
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
// Avatar Countdown Ring & Mini Pool Ball Indicator Subcomponents
// ============================================================================

function AvatarWithTimerRing({
  player,
  isTurn,
  isShotAnimating,
  turnDurationSec,
  turnRemainingMs,
  turnTotalMs,
  isMultiPlayer,
  compact = false,
}: {
  player: Player;
  isTurn: boolean;
  isShotAnimating: boolean;
  turnDurationSec: number;
  turnRemainingMs: number | null;
  turnTotalMs: number;
  isMultiPlayer: boolean;
  compact?: boolean;
}) {
  const avatar = getAvatarById(player.avatarId);
  const size = compact ? 38 : 50;
  const stroke = compact ? 3 : 3.5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  let ratio = 1;
  let ringColor = '#22C55E';
  let remainingSec: number | null = null;

  if (
    isTurn &&
    !isShotAnimating &&
    turnDurationSec > 0 &&
    isMultiPlayer &&
    turnRemainingMs !== null &&
    turnTotalMs > 0
  ) {
    ratio = Math.max(0, Math.min(1, turnRemainingMs / turnTotalMs));
    remainingSec = Math.max(0, Math.ceil(turnRemainingMs / 1000));
    if (ratio <= 0.25 || remainingSec <= 5) {
      ringColor = '#EF4444';
    } else if (ratio <= 0.5) {
      ringColor = '#FACC15';
    } else {
      ringColor = '#22C55E';
    }
  }

  const dashOffset = circumference * (1 - ratio);

  return (
    <div
      className="relative shrink-0 flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0 -rotate-90 pointer-events-none"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isTurn ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.06)'}
          strokeWidth={stroke}
        />
        {isTurn && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transition: 'stroke-dashoffset 100ms linear, stroke 200ms ease',
            }}
          />
        )}
      </svg>

      <div
        className={`${
          compact ? 'w-[29px] h-[29px] text-sm' : 'w-[38px] h-[38px] text-lg'
        } rounded-full ${avatar.bgClass} flex items-center justify-center overflow-hidden shadow-md`}
        aria-hidden="true"
      >
        {avatar.emoji}
      </div>

      {isTurn && remainingSec !== null && !isShotAnimating && (
        <span
          className={`absolute -bottom-1 left-1/2 -translate-x-1/2 ${
            compact ? 'px-1 text-[8px]' : 'px-1.5 py-[1px] text-[9px]'
          } rounded-full font-mono font-extrabold tabular-nums border shadow ${
            remainingSec <= 5
              ? 'bg-rose-600 border-rose-300 text-white'
              : ratio <= 0.5
                ? 'bg-amber-500 border-amber-200 text-[#0B0C10]'
                : 'bg-emerald-600 border-emerald-300 text-white'
          }`}
        >
          {remainingSec}
        </span>
      )}
    </div>
  );
}

function MiniBallBadge({
  ballNumber,
  dimmed = false,
  size = 18,
}: {
  ballNumber: number;
  dimmed?: boolean;
  size?: number;
}) {
  const palette = BALL_COLORS[ballNumber] ?? BALL_COLORS[1];
  const isStripe = ballNumber >= 9 && ballNumber <= 15;

  return (
    <span
      title={`كرة ${ballNumber}`}
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 select-none overflow-hidden transition-opacity ${
        dimmed ? 'opacity-22 grayscale' : 'opacity-100'
      }`}
      style={{
        width: size,
        height: size,
        backgroundColor: isStripe ? '#FAF7EE' : palette.base,
        boxShadow:
          'inset -2px -2px 4px rgba(0,0,0,0.45), inset 2px 2px 3px rgba(255,255,255,0.35), 0 1px 3px rgba(0,0,0,0.55)',
      }}
    >
      {isStripe && (
        <span
          className="absolute inset-x-0 h-[68%]"
          style={{ backgroundColor: palette.base }}
          aria-hidden="true"
        />
      )}
      <span
        className="relative z-10 rounded-full bg-[#FAF7EE] text-[#0F172A] font-bold flex items-center justify-center leading-none border border-slate-900/15"
        style={{
          width: Math.max(8, Math.round(size * 0.45)),
          height: Math.max(8, Math.round(size * 0.45)),
          fontSize: Math.max(6.5, Math.round(size * 0.34)),
        }}
      >
        {ballNumber}
      </span>
    </span>
  );
}

// ============================================================================
// Pro 8-Ball-Pool Canvas Drawing Helpers (3D Quaternion Balls, Felt & Cue)
// ============================================================================

function quatRotateVec(
  q: BallQuaternion,
  vx: number,
  vy: number,
  vz: number,
): [number, number, number] {
  const [w, x, y, z] = q;
  // t = 2 * cross(q.xyz, v)
  const tx = 2 * (y * vz - z * vy);
  const ty = 2 * (z * vx - x * vz);
  const tz = 2 * (x * vy - y * vx);
  return [
    vx + w * tx + (y * tz - z * ty),
    vy + w * ty + (z * tx - x * tz),
    vz + w * tz + (x * ty - y * tx),
  ];
}

function drawSphericalCap(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  axis: [number, number, number],
  cosCap = 0.78,
  fillStyle = '#FAF7EE',
) {
  const [ax, ay, az] = axis;
  if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(az)) {
    return;
  }
  const sinCap = Math.sqrt(Math.max(0, 1 - cosCap * cosCap));

  // Build orthonormal basis (e1, e2) perpendicular to axis
  let ex: number;
  let ey: number;
  let ez: number;
  if (Math.abs(az) < 0.9) {
    const len = Math.hypot(-ay, ax) || 1;
    ex = -ay / len;
    ey = ax / len;
    ez = 0;
  } else {
    const len = Math.hypot(az, -ay) || 1;
    ex = 0;
    ey = az / len;
    ez = -ay / len;
  }
  const fx = ay * ez - az * ey;
  const fy = az * ex - ax * ez;
  const fz = ax * ey - ay * ex;

  // Express pz(t) = az * cosCap + u * cos(t) + v * sin(t)
  const u = sinCap * ez;
  const v = sinCap * fz;
  const amp = Math.hypot(u, v);
  const baseZ = az * cosCap;
  const maxPz = baseZ + amp;
  const minPz = baseZ - amp;

  // Entire cap is behind the sphere -> draw nothing so it never leaks forward!
  if (maxPz <= 0.005) return;

  ctx.fillStyle = fillStyle;
  ctx.beginPath();

  if (minPz >= -0.002 || amp < 1e-6) {
    // Entire cap sits cleanly on the visible front hemisphere
    const steps = 40;
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const ct = Math.cos(t);
      const st = Math.sin(t);
      const px = ax * cosCap + sinCap * (ct * ex + st * fx);
      const py = ay * cosCap + sinCap * (ct * ey + st * fy);
      const sx = cx + px * radius;
      const sy = cy + py * radius;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    return;
  }

  // Cap intersects the silhouette horizon (pz = 0): trace ONLY the front arc [tStart..tEnd],
  // then close along the sphere silhouette rim on the pole side of (ax, ay)!
  const tPeak = Math.atan2(v, u);
  const ratio = Math.max(-1, Math.min(1, -baseZ / amp));
  const halfSpan = Math.acos(ratio);
  const tStart = tPeak - halfSpan;
  const tEnd = tPeak + halfSpan;

  const arcSteps = 28;
  let startPx = 0;
  let startPy = 0;
  let endPx = 0;
  let endPy = 0;

  for (let i = 0; i <= arcSteps; i++) {
    const t = tStart + ((tEnd - tStart) * i) / arcSteps;
    const ct = Math.cos(t);
    const st = Math.sin(t);
    const px = ax * cosCap + sinCap * (ct * ex + st * fx);
    const py = ay * cosCap + sinCap * (ct * ey + st * fy);
    const sx = cx + px * radius;
    const sy = cy + py * radius;
    if (i === 0) {
      startPx = px;
      startPy = py;
      ctx.moveTo(sx, sy);
    } else {
      ctx.lineTo(sx, sy);
    }
    if (i === arcSteps) {
      endPx = px;
      endPy = py;
    }
  }

  const endAngle = Math.atan2(endPy, endPx);
  const startAngle = Math.atan2(startPy, startPx);
  const cwSpan =
    ((startAngle - endAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  const ccwSpan = Math.PI * 2 - cwSpan;
  const cwMidAngle = endAngle + cwSpan * 0.5;
  const ccwMidAngle = endAngle - ccwSpan * 0.5;
  const cwDot = Math.cos(cwMidAngle) * ax + Math.sin(cwMidAngle) * ay;
  const ccwDot = Math.cos(ccwMidAngle) * ax + Math.sin(ccwMidAngle) * ay;
  const anticlockwise = ccwDot > cwDot;

  ctx.arc(cx, cy, radius * 1.03, endAngle, startAngle, anticlockwise);
  ctx.closePath();
  ctx.fill();
}

function drawTangentMedallion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  pole: [number, number, number],
  uVec: [number, number, number],
  vVec: [number, number, number],
  ballNumber: number,
) {
  const [px, py, pz] = pole;
  if (!Number.isFinite(pz) || pz <= 0.04) return;

  const [ux, uy] = uVec;
  const [vx, vy] = vVec;
  const edgeAlpha = pz < 0.22 ? Math.max(0, (pz - 0.04) / 0.18) : 1;

  ctx.save();
  ctx.globalAlpha *= edgeAlpha;
  // Project tangent patch at `pole` on sphere surface with natural perspective foreshortening
  ctx.transform(
    ux,
    uy,
    vx,
    vy,
    cx + px * radius * 0.92,
    cy + py * radius * 0.92,
  );

  const badgeR = radius * 0.39;
  ctx.fillStyle = '#FAF7EE';
  ctx.beginPath();
  ctx.arc(0, 0, badgeR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 0.65;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = `800 ${Math.max(7.5, Math.round(radius * 0.64))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(ballNumber), 0, 0.5);
  ctx.restore();
}

function drawCueBallSpot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  pole: [number, number, number],
  uVec: [number, number, number],
  vVec: [number, number, number],
) {
  const [px, py, pz] = pole;
  if (pz <= 0.1) return;
  const [ux, uy] = uVec;
  const [vx, vy] = vVec;

  ctx.save();
  ctx.transform(
    ux,
    uy,
    vx,
    vy,
    cx + px * radius * 0.93,
    cy + py * radius * 0.93,
  );
  ctx.fillStyle = 'rgba(220, 38, 38, 0.8)';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.7, radius * 0.16), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCornerAndSidePlates(
  ctx: CanvasRenderingContext2D,
  railMargin: number,
) {
  ctx.save();
  const metalGrad = ctx.createLinearGradient(0, -railMargin, 0, railMargin);
  metalGrad.addColorStop(0, '#94A3B8');
  metalGrad.addColorStop(0.45, '#475569');
  metalGrad.addColorStop(1, '#1E293B');

  const sideH = Math.min(22, Math.max(14, railMargin - 13));
  const cornerSize = Math.min(46, railMargin + 4);

  ctx.fillStyle = metalGrad;
  // Side pocket metallic caps
  ctx.beginPath();
  ctx.roundRect(BILLIARDS_TABLE_W / 2 - 34, -railMargin + 2, 68, sideH, 8);
  ctx.roundRect(
    BILLIARDS_TABLE_W / 2 - 34,
    BILLIARDS_TABLE_H + railMargin - sideH - 2,
    68,
    sideH,
    8,
  );
  ctx.fill();

  // Four corner metallic brackets
  const corners = [
    { x: -railMargin + 2, y: -railMargin + 2, w: cornerSize, h: cornerSize },
    {
      x: BILLIARDS_TABLE_W + railMargin - cornerSize - 2,
      y: -railMargin + 2,
      w: cornerSize,
      h: cornerSize,
    },
    {
      x: -railMargin + 2,
      y: BILLIARDS_TABLE_H + railMargin - cornerSize - 2,
      w: cornerSize,
      h: cornerSize,
    },
    {
      x: BILLIARDS_TABLE_W + railMargin - cornerSize - 2,
      y: BILLIARDS_TABLE_H + railMargin - cornerSize - 2,
      w: cornerSize,
      h: cornerSize,
    },
  ];
  for (const c of corners) {
    ctx.beginPath();
    ctx.roundRect(c.x, c.y, c.w, c.h, 16);
    ctx.fill();
  }
  ctx.restore();
}

function drawRailDiamonds(ctx: CanvasRenderingContext2D, railMargin: number) {
  ctx.save();
  const offset = Math.round(railMargin * 0.61);
  const drawSight = (cx: number, cy: number) => {
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(cx, cy, 3.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  };

  for (let i = 1; i <= 7; i++) {
    if (i === 4) continue;
    const dx = (BILLIARDS_TABLE_W / 8) * i;
    drawSight(dx, -offset);
    drawSight(dx, BILLIARDS_TABLE_H + offset);
  }
  for (let i = 1; i <= 3; i++) {
    const dy = (BILLIARDS_TABLE_H / 4) * i;
    drawSight(-offset, dy);
    drawSight(BILLIARDS_TABLE_W + offset, dy);
  }
  ctx.restore();
}

function drawCushionRails(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 8;
  ctx.strokeRect(0, 0, BILLIARDS_TABLE_W, BILLIARDS_TABLE_H);

  ctx.fillStyle = '#14779E';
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
) {
  const { number: ballNumber, x, y } = ball;
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(radius) ||
    radius <= 0.5 ||
    !Number.isFinite(alpha) ||
    alpha <= 0.01
  ) {
    return;
  }
  const quat = sanitizeBallQuat(ball.quat, ballNumber);

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // 1) Soft radial felt drop shadow beneath the ball
  const shadowGrad = ctx.createRadialGradient(
    x + 2.6,
    y + 3.8,
    radius * 0.25,
    x + 2.6,
    y + 3.8,
    radius * 1.18,
  );
  shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  shadowGrad.addColorStop(0.68, 'rgba(0, 0, 0, 0.28)');
  shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(x + 2.6, y + 3.8, radius * 1.12, radius * 0.98, 0, 0, Math.PI * 2);
  ctx.fill();

  const palette = BALL_COLORS[ballNumber] ?? BALL_COLORS[1];
  const isStripe = ballNumber >= 9 && ballNumber <= 15;

  // Compute 3D orthonormal orientation from quaternion
  const uVec = quatRotateVec(quat, 1, 0, 0);
  const vVec = quatRotateVec(quat, 0, 1, 0);
  const nVec = quatRotateVec(quat, 0, 0, 1);

  // 2) Base Sphere with subtle volumetric gradient
  const baseGrad = ctx.createRadialGradient(
    x - radius * 0.3,
    y - radius * 0.3,
    radius * 0.1,
    x,
    y,
    radius * 1.02,
  );
  if (ballNumber === 0) {
    baseGrad.addColorStop(0, '#FFFFFF');
    baseGrad.addColorStop(0.65, '#F1F5F9');
    baseGrad.addColorStop(1, '#CBD5E1');
  } else {
    baseGrad.addColorStop(0, palette.base);
    baseGrad.addColorStop(0.74, palette.base);
    baseGrad.addColorStop(1, palette.rim);
  }
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = baseGrad;
  ctx.fill();

  // Clip interior 3D patterns, numbers & specular lighting inside sphere boundary
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();

  if (isStripe) {
    // True 3D rotating small white polar caps leaving a bold, wide saturated equatorial band
    drawSphericalCap(ctx, x, y, radius, vVec, 0.78, '#FAF7EE');
    drawSphericalCap(
      ctx,
      x,
      y,
      radius,
      [-vVec[0], -vVec[1], -vVec[2]],
      0.78,
      '#FAF7EE',
    );
  }

  if (ballNumber === 0) {
    // Pro-cup red spin spots rotating across 3D sphere
    drawCueBallSpot(ctx, x, y, radius, nVec, uVec, vVec);
    drawCueBallSpot(
      ctx,
      x,
      y,
      radius,
      [-nVec[0], -nVec[1], -nVec[2]],
      [-uVec[0], -uVec[1], -uVec[2]],
      vVec,
    );
    drawCueBallSpot(ctx, x, y, radius, uVec, nVec, vVec);
    drawCueBallSpot(
      ctx,
      x,
      y,
      radius,
      [-uVec[0], -uVec[1], -uVec[2]],
      [-nVec[0], -nVec[1], -nVec[2]],
      vVec,
    );
  } else {
    // Authentic rotating 3D number medallions on opposite poles (+n and -n)
    drawTangentMedallion(ctx, x, y, radius, nVec, uVec, vVec, ballNumber);
    drawTangentMedallion(
      ctx,
      x,
      y,
      radius,
      [-nVec[0], -nVec[1], -nVec[2]],
      [-uVec[0], -uVec[1], -uVec[2]],
      vVec,
      ballNumber,
    );
  }

  // 3) Fixed Overhead Lamp 3D Spherical Shading, Felt Rim Bounce & Glossy Highlight
  const shadeGrad = ctx.createRadialGradient(
    x - radius * 0.34,
    y - radius * 0.34,
    radius * 0.08,
    x,
    y,
    radius * 1.05,
  );
  shadeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
  shadeGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.05)');
  shadeGrad.addColorStop(0.66, 'rgba(0, 0, 0, 0.08)');
  shadeGrad.addColorStop(1, 'rgba(0, 0, 0, 0.58)');
  ctx.fillStyle = shadeGrad;
  ctx.fillRect(x - radius - 1, y - radius - 1, radius * 2 + 2, radius * 2 + 2);

  // Subtle turquoise felt bounce-light on lower-right rim
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.16)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(x, y, radius - 0.8, 0.15, Math.PI * 0.58);
  ctx.stroke();

  // Glossy window reflection on top-left
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.ellipse(
    x - radius * 0.35,
    y - radius * 0.35,
    radius * 0.24,
    radius * 0.13,
    -Math.PI / 4,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(x - radius * 0.39, y - radius * 0.39, radius * 0.075, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Crisp subtle edge stroke
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();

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
  if (
    !Number.isFinite(cueX) ||
    !Number.isFinite(cueY) ||
    !Number.isFinite(angle) ||
    !Number.isFinite(offsetFromBall) ||
    !Number.isFinite(alpha) ||
    alpha <= 0.01
  ) {
    return;
  }
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(cueX, cueY);
  ctx.rotate(angle + Math.PI);

  const stickLength = 290;
  const startX = offsetFromBall;
  const endX = offsetFromBall + stickLength;

  // Felt shadow under cue stick
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, 4.5);
  ctx.lineTo(endX, 4.5);
  ctx.stroke();

  // Subtle charge glow around tip when pulling back
  if (pullRatio > 0.06) {
    ctx.strokeStyle =
      pullRatio > 0.75
        ? 'rgba(239, 68, 68, 0.46)'
        : pullRatio > 0.4
          ? 'rgba(245, 158, 11, 0.4)'
          : 'rgba(16, 185, 129, 0.38)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    ctx.lineTo(startX + 18, 0);
    ctx.stroke();
  }

  // Cue tapered shaft (blue chalk -> white ferrule -> maple wood -> ornate butt)
  const cueGrad = ctx.createLinearGradient(startX, 0, endX, 0);
  cueGrad.addColorStop(0, '#38BDF8');
  cueGrad.addColorStop(0.024, '#F8FAFC');
  cueGrad.addColorStop(0.06, '#F7E7BD');
  cueGrad.addColorStop(0.48, '#D9B375');
  cueGrad.addColorStop(0.52, '#1E293B');
  cueGrad.addColorStop(0.56, '#D4AF37');
  cueGrad.addColorStop(0.6, '#3B2314');
  cueGrad.addColorStop(0.95, '#1F2937');
  cueGrad.addColorStop(1, '#E2E8F0');

  ctx.strokeStyle = cueGrad;
  ctx.lineWidth = 5.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, 0);
  ctx.lineTo(endX, 0);
  ctx.stroke();

  // Ornate butt sleeve & gold-trimmed wrap
  ctx.strokeStyle = '#332014';
  ctx.lineWidth = 7.6;
  ctx.beginPath();
  ctx.moveTo(startX + stickLength * 0.56, 0);
  ctx.lineTo(endX - 10, 0);
  ctx.stroke();

  // Gold/Ivory decorative collar rings & filigree diamonds
  ctx.fillStyle = '#EAB308';
  for (const frac of [0.53, 0.57, 0.78, 0.94]) {
    ctx.fillRect(startX + stickLength * frac, -3.8, 2.2, 7.6);
  }
  ctx.fillStyle = '#F8FAFC';
  for (const frac of [0.63, 0.68, 0.73, 0.84, 0.89]) {
    const cx = startX + stickLength * frac;
    ctx.beginPath();
    ctx.moveTo(cx - 3.2, 0);
    ctx.lineTo(cx, -2.1);
    ctx.lineTo(cx + 3.2, 0);
    ctx.lineTo(cx, 2.1);
    ctx.closePath();
    ctx.fill();
  }

  // Faceted crystal/silver butt cap
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.arc(endX - 2, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Specular highlight along top ridge of shaft
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(startX + 8, -1.5);
  ctx.lineTo(endX - 10, -1.5);
  ctx.stroke();

  ctx.restore();
}
