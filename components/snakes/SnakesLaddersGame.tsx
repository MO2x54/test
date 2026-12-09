import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bot,
  Crown,
  Dices,
  Flame,
  Sparkles,
  TrendingDown,
  Trophy,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import {
  BOARD_LADDERS,
  BOARD_SNAKES,
  getSquareCoords,
  LADDER_MAP,
  SNAKE_MAP,
  VISUAL_BOARD_SQUARES,
} from '../../data/snakesLaddersBoard';
import { getBotDifficultyLabel } from '../../lib/botEngine';
import { getActiveSnakesTurnPlayerId } from '../../lib/snakesLaddersEngine';
import { sound } from '../../lib/sound';
import type { Player, RoomState } from '../../types/game';
import { WinnerPodium, type PodiumEntry } from '../WinnerPodium';

interface SnakesLaddersGameProps {
  room: RoomState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onRollDice: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => Promise<void> | void;
}

/** Pip positions (row, col in 0..2) for a tactile 3D-styled die face */
const DICE_PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [
    [0, 2],
    [2, 0],
  ],
  3: [
    [0, 2],
    [1, 1],
    [2, 0],
  ],
  4: [
    [0, 0],
    [0, 2],
    [2, 0],
    [2, 2],
  ],
  5: [
    [0, 0],
    [0, 2],
    [1, 1],
    [2, 0],
    [2, 2],
  ],
  6: [
    [0, 0],
    [0, 2],
    [1, 0],
    [1, 2],
    [2, 0],
    [2, 2],
  ],
};

function DiceFace({ value, rolling }: { value: number; rolling: boolean }) {
  const pips = DICE_PIPS[value] ?? DICE_PIPS[1];
  return (
    <motion.div
      animate={
        rolling
          ? {
              rotate: [0, -18, 16, -12, 10, 0],
              scale: [1, 1.12, 0.94, 1.08, 1],
            }
          : { rotate: 0, scale: 1 }
      }
      transition={{ duration: 0.36, ease: 'easeInOut' }}
      className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl bg-gradient-to-br from-[#FFFDF7] to-[#E9DFC8] border-2 border-amber-300/80 shadow-[0_10px_24px_rgba(245,158,11,0.22),inset_0_-3px_0_rgba(180,140,80,0.35)] p-2.5 grid grid-cols-3 grid-rows-3 place-items-center select-none shrink-0"
      aria-label={`رقم الزهر ${value}`}
    >
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => {
          const active = pips.some(([pr, pc]) => pr === r && pc === c);
          return (
            <span
              key={`${r}-${c}`}
              className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full transition-opacity ${
                active
                  ? value === 6
                    ? 'bg-amber-600 shadow-inner'
                    : 'bg-[#12192B]'
                  : 'opacity-0'
              }`}
            />
          );
        }),
      )}
    </motion.div>
  );
}

/**
 * Computes crisp SVG geometry for a wooden golden ladder between two squares.
 */
function buildLadderSvg(from: number, to: number) {
  const start = getSquareCoords(from);
  const end = getSquareCoords(to);
  const dx = end.cx - start.cx;
  const dy = end.cy - start.cy;
  const dist = Math.hypot(dx, dy) || 1;
  // Perpendicular unit vector for ladder rails
  const halfWidth = 14;
  const nx = (-dy / dist) * halfWidth;
  const ny = (dx / dist) * halfWidth;

  const rail1 = {
    x1: start.cx + nx,
    y1: start.cy + ny,
    x2: end.cx + nx,
    y2: end.cy + ny,
  };
  const rail2 = {
    x1: start.cx - nx,
    y1: start.cy - ny,
    x2: end.cx - nx,
    y2: end.cy - ny,
  };

  const rungCount = Math.max(3, Math.floor(dist / 34));
  const rungs: { x1: number; y1: number; x2: number; y2: number }[] = [];
  for (let i = 1; i < rungCount; i++) {
    const t = i / rungCount;
    const rx = start.cx + dx * t;
    const ry = start.cy + dy * t;
    rungs.push({
      x1: rx + nx,
      y1: ry + ny,
      x2: rx - nx,
      y2: ry - ny,
    });
  }

  return { rail1, rail2, rungs };
}

/**
 * Computes an organic sinusoidal S-curve SVG path for a snake from head (from) to tail (to).
 */
function buildSnakeSvg(from: number, to: number, index: number) {
  const head = getSquareCoords(from);
  const tail = getSquareCoords(to);
  const dx = tail.cx - head.cx;
  const dy = tail.cy - head.cy;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const dir = index % 2 === 0 ? 1 : -1;
  const amp = Math.min(48, Math.max(24, dist * 0.16)) * dir;

  const c1x = head.cx + dx * 0.28 + nx * amp;
  const c1y = head.cy + dy * 0.28 + ny * amp;
  const midx = head.cx + dx * 0.5;
  const midy = head.cy + dy * 0.5;
  const c2x = head.cx + dx * 0.72 - nx * amp;
  const c2y = head.cy + dy * 0.72 - ny * amp;

  const path = `M ${head.cx} ${head.cy} Q ${c1x} ${c1y} ${midx} ${midy} Q ${c2x} ${c2y} ${tail.cx} ${tail.cy}`;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

  return { head, tail, path, angleDeg };
}

/** Sub-cell token offset when multiple players share the same square */
function getTokenOffset(indexInGroup: number, groupSize: number): { dx: number; dy: number } {
  if (groupSize <= 1) return { dx: 0, dy: 0 };
  if (groupSize === 2) {
    return indexInGroup === 0 ? { dx: -1.9, dy: 0 } : { dx: 1.9, dy: 0 };
  }
  const angle = (indexInGroup / groupSize) * Math.PI * 2 - Math.PI / 4;
  return {
    dx: Math.cos(angle) * 2.1,
    dy: Math.sin(angle) * 2.1,
  };
}

export function SnakesLaddersGame({
  room,
  players,
  currentPlayerId,
  isHost,
  onRollDice,
  onRestartGame,
  onReturnToLobby,
}: SnakesLaddersGameProps) {
  const game = room.snakesGame;

  const [displayPositions, setDisplayPositions] = useState<Record<string, number>>(
    () => game?.positions ?? {},
  );
  const [displayedDice, setDisplayedDice] = useState<number>(
    () => game?.lastMove?.diceValue ?? 6,
  );
  const [isDiceRolling, setIsDiceRolling] = useState(false);
  const [isAnimatingMove, setIsAnimatingMove] = useState(false);
  const [activeJumpHighlight, setActiveJumpHighlight] = useState<{
    type: 'ladder' | 'snake';
    from: number;
    to: number;
  } | null>(null);
  const [eventBanner, setEventBanner] = useState<{
    text: string;
    tone: 'neutral' | 'ladder' | 'snake' | 'bounce' | 'win';
  } | null>(null);
  const [movingTokenAnim, setMovingTokenAnim] = useState<{
    playerId: string;
    kind: 'hopping' | 'ladder' | 'snake';
    stepKey: number;
  } | null>(null);
  const [isSubmittingRoll, setIsSubmittingRoll] = useState(false);

  const seenMoveIdRef = useRef<string | null>(game?.lastMove?.id ?? null);
  const timersRef = useRef<number[]>([]);
  const intervalsRef = useRef<number[]>([]);
  const isAnimatingRef = useRef(false);
  const playersMapRef = useRef(room.players);
  const latestPositionsRef = useRef<Record<string, number>>(game?.positions ?? {});
  const speedRef = useRef(game?.speed ?? 'normal');

  playersMapRef.current = room.players;
  latestPositionsRef.current = game?.positions ?? {};
  speedRef.current = game?.speed ?? 'normal';

  const clearAnimTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    for (const id of intervalsRef.current) {
      window.clearInterval(id);
    }
    timersRef.current = [];
    intervalsRef.current = [];
  };

  // Sync idle board positions without interrupting active hop/glide animations
  useEffect(() => {
    if (!game) return;
    const moveId = game.lastMove?.id ?? null;
    if (seenMoveIdRef.current === moveId && !isAnimatingRef.current) {
      setDisplayPositions({ ...game.positions });
    }
  }, [game?.positions, game?.lastMove?.id]);

  // Trigger move animation strictly on new lastMove.id (or reset when lastMove clears)
  useEffect(() => {
    if (!game) return;
    const move = game.lastMove;

    if (!move) {
      clearAnimTimers();
      seenMoveIdRef.current = null;
      isAnimatingRef.current = false;
      setDisplayPositions({ ...latestPositionsRef.current });
      setIsDiceRolling(false);
      setIsAnimatingMove(false);
      setMovingTokenAnim(null);
      setActiveJumpHighlight(null);
      setEventBanner(null);
      return;
    }

    if (seenMoveIdRef.current === move.id) {
      return;
    }

    // A brand-new roll arrived! Animate dice tumble -> step-by-step hops -> ladder/snake jump
    seenMoveIdRef.current = move.id;
    clearAnimTimers();

    const isFast = speedRef.current === 'fast';
    const rollDuration = isFast ? 280 : 440;
    const hopDelay = isFast ? 115 : 185;
    const jumpPause = isFast ? 200 : 320;
    const jumpGlideMs = isFast ? 460 : 680;

    const movingPlayerName = playersMapRef.current[move.playerId]?.name ?? 'لاعب';

    // Keep everyone else synced while placing moving player at fromSquare before hopping
    isAnimatingRef.current = true;
    setDisplayPositions({
      ...latestPositionsRef.current,
      [move.playerId]: move.fromSquare,
    });
    setIsDiceRolling(true);
    setIsAnimatingMove(true);
    setMovingTokenAnim(null);
    setActiveJumpHighlight(null);
    sound.click();

    // Tumble dice frames visually
    const tumbleInterval = window.setInterval(() => {
      setDisplayedDice(Math.floor(Math.random() * 6) + 1);
    }, 65);
    intervalsRef.current.push(tumbleInterval);

    const tRollDone = window.setTimeout(() => {
      window.clearInterval(tumbleInterval);
      setDisplayedDice(move.diceValue);
      setIsDiceRolling(false);
      sound.vote();

      // Bounce (exact 100 rule)
      if (move.effect === 'bounce') {
        const needed = 100 - move.fromSquare;
        setEventBanner({
          text: `${movingPlayerName} رمى ${move.diceValue} — يحتاج ${needed} بالضبط للوصول إلى 100!`,
          tone: 'bounce',
        });
        const tDone = window.setTimeout(() => {
          setDisplayPositions({ ...latestPositionsRef.current });
          setMovingTokenAnim(null);
          isAnimatingRef.current = false;
          setIsAnimatingMove(false);
        }, isFast ? 420 : 650);
        timersRef.current.push(tDone);
        return;
      }

      // Build hop path from fromSquare -> landedSquare
      const steps: number[] = [];
      for (let sq = move.fromSquare + 1; sq <= move.landedSquare; sq++) {
        steps.push(sq);
      }

      steps.forEach((sq, idx) => {
        const tHop = window.setTimeout(() => {
          setMovingTokenAnim({
            playerId: move.playerId,
            kind: 'hopping',
            stepKey: idx + 1,
          });
          setDisplayPositions((prev) => ({ ...prev, [move.playerId]: sq }));
          sound.click();
        }, idx * hopDelay);
        timersRef.current.push(tHop);
      });

      const afterHopsMs = steps.length * hopDelay + 80;

      if (move.effect === 'ladder' || move.effect === 'snake') {
        const jumpKind = move.effect;
        const tJump = window.setTimeout(() => {
          setMovingTokenAnim({
            playerId: move.playerId,
            kind: jumpKind,
            stepKey: steps.length + 1,
          });
          setActiveJumpHighlight({
            type: jumpKind,
            from: move.landedSquare,
            to: move.finalSquare,
          });
          setDisplayPositions((prev) => ({
            ...prev,
            [move.playerId]: move.finalSquare,
          }));

          if (jumpKind === 'ladder') {
            sound.reveal();
            setEventBanner({
              text: `${movingPlayerName} صعد سلماً ذهبياً! من ${move.landedSquare} إلى ${move.finalSquare}${
                move.extraTurn ? ' + رمية إضافية!' : ''
              }`,
              tone: 'ladder',
            });
          } else {
            sound.wrong();
            setEventBanner({
              text: `لدغ ثعبان ${movingPlayerName}! نزل من ${move.landedSquare} إلى ${move.finalSquare}`,
              tone: 'snake',
            });
          }

          const tClear = window.setTimeout(() => {
            setActiveJumpHighlight(null);
            setMovingTokenAnim(null);
            setDisplayPositions({ ...latestPositionsRef.current });
            isAnimatingRef.current = false;
            setIsAnimatingMove(false);
          }, jumpGlideMs);
          timersRef.current.push(tClear);
        }, afterHopsMs + jumpPause);
        timersRef.current.push(tJump);
      } else if (move.effect === 'win') {
        const tWin = window.setTimeout(() => {
          setEventBanner({
            text: `وصل ${movingPlayerName} إلى القمة 100 وفاز بالجولة!`,
            tone: 'win',
          });
          setMovingTokenAnim(null);
          setDisplayPositions({ ...latestPositionsRef.current });
          isAnimatingRef.current = false;
          setIsAnimatingMove(false);
        }, afterHopsMs + 140);
        timersRef.current.push(tWin);
      } else {
        const tEnd = window.setTimeout(() => {
          setEventBanner({
            text: `${movingPlayerName} رمى ${move.diceValue} وتقدم إلى المربع ${move.finalSquare}${
              move.extraTurn ? ' — رمى 6 وحصل على دور إضافي!' : ''
            }`,
            tone: 'neutral',
          });
          setMovingTokenAnim(null);
          setDisplayPositions({ ...latestPositionsRef.current });
          isAnimatingRef.current = false;
          setIsAnimatingMove(false);
        }, afterHopsMs + 80);
        timersRef.current.push(tEnd);
      }
    }, rollDuration);

    timersRef.current.push(tRollDone);
  }, [game?.lastMove?.id, Boolean(game?.lastMove)]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => clearAnimTimers();
  }, []);

  const ladderGeoms = useMemo(
    () => BOARD_LADDERS.map((l) => ({ ...l, geom: buildLadderSvg(l.from, l.to) })),
    [],
  );

  const snakeGeoms = useMemo(
    () => BOARD_SNAKES.map((s, i) => ({ ...s, geom: buildSnakeSvg(s.from, s.to, i) })),
    [],
  );

  if (!game) return null;

  const activeTurnPlayerId = getActiveSnakesTurnPlayerId(room.players, game);
  const activePlayer = activeTurnPlayerId ? room.players[activeTurnPlayerId] : null;
  const isMyTurn = game.phase === 'playing' && activeTurnPlayerId === currentPlayerId;
  const canRollNow = isMyTurn && !isAnimatingMove && !isSubmittingRoll;

  const handleRollClick = async () => {
    if (!canRollNow) return;
    setIsSubmittingRoll(true);
    try {
      await onRollDice();
    } finally {
      setIsSubmittingRoll(false);
    }
  };

  // Group players by their visual displayed square for non-overlapping token placement
  const playersBySquare = new Map<number, Player[]>();
  const offBoardPlayers: Player[] = [];
  for (const p of players) {
    const sq = displayPositions[p.id] ?? game.positions[p.id] ?? 0;
    if (sq <= 0) {
      offBoardPlayers.push(p);
    } else {
      const list = playersBySquare.get(sq) ?? [];
      list.push(p);
      playersBySquare.set(sq, list);
    }
  }

  // Standings sorted by board square descending
  const standings = [...players].sort((a, b) => {
    if (game.winnerId === a.id) return -1;
    if (game.winnerId === b.id) return 1;
    return (game.positions[b.id] ?? 0) - (game.positions[a.id] ?? 0);
  });

  const winnerPlayer = game.winnerId ? room.players[game.winnerId] : standings[0];
  const podiumEntries: PodiumEntry[] = standings.map((p) => {
    const sq = game.positions[p.id] ?? 0;
    const rolls = game.rollCounts[p.id] ?? 0;
    const isWin = game.winnerId === p.id;
    return {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      isBot: p.isBot,
      score: isWin ? 1000 + sq : sq,
      scoreText: isWin ? 'القمة 100' : `مربع ${sq}`,
      subtitle: `${rolls} رمية`,
    };
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5"
    >
      {/* Top Stage Header */}
      <header className="rounded-3xl bg-[#15171E] border border-white/[0.08] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="font-display font-extrabold text-lg sm:text-xl text-white">
            السلم والثعبان
          </h1>
          <span className="text-xs sm:text-sm text-slate-400 tabular-nums">
            غرفة{' '}
            <span dir="ltr" className="font-mono font-bold text-amber-300">
              {room.code}
            </span>
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="text-xs sm:text-sm text-slate-300">
            {game.exactFinish ? 'الوصول لـ 100 برقم مطابق' : 'أي رقم يصل لـ 100 يفوز'}
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="text-xs sm:text-sm text-amber-300 font-semibold">
            {game.speed === 'fast' ? 'سرعة سريعة' : 'سرعة عادية'}
          </span>
        </div>
      </header>

      {game.phase === 'finished' && (
        <WinnerPodium
          title={`الفائز: ${winnerPlayer?.name ?? 'البطل'}!`}
          subtitle={`وصل إلى المربع 100 في ${game.rollCounts[winnerPlayer?.id ?? ''] ?? 0} رمية`}
          entries={podiumEntries}
          currentPlayerId={currentPlayerId}
          isHost={isHost}
          playAgainLabel="جولة جديدة"
          lobbyLabel="العودة للّوبي"
          onPlayAgain={() => void onRestartGame()}
          onReturnToLobby={() => void onReturnToLobby()}
        />
      )}

      {/* Main 2-Column Stage: 10x10 Board + Controls/Standings Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* LEFT/PRIMARY: 10x10 Interactive Graphical Board */}
        <div className="lg:col-span-8 space-y-3">
          {/* Live Move Event Banner */}
          <AnimatePresence mode="wait">
            {eventBanner && (
              <motion.div
                key={eventBanner.text}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className={`rounded-2xl px-4 py-3 border text-sm font-semibold flex items-center gap-2.5 ${
                  eventBanner.tone === 'ladder'
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                    : eventBanner.tone === 'snake'
                      ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                      : eventBanner.tone === 'win'
                        ? 'bg-amber-400/20 border-amber-400 text-amber-100'
                        : eventBanner.tone === 'bounce'
                          ? 'bg-amber-400/10 border-amber-400/35 text-amber-200'
                          : 'bg-[#15171E] border-white/10 text-slate-200'
                }`}
              >
                {eventBanner.tone === 'ladder' ? (
                  <ArrowUpRight className="w-4 h-4 text-emerald-300 shrink-0" />
                ) : eventBanner.tone === 'snake' ? (
                  <TrendingDown className="w-4 h-4 text-rose-300 shrink-0" />
                ) : eventBanner.tone === 'win' ? (
                  <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
                ) : (
                  <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                )}
                <span>{eventBanner.text}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 10x10 Square Tabletop Board */}
          <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-2.5 sm:p-4 shadow-xl shadow-black/25">
            <div
              dir="ltr"
              className="relative aspect-square w-full rounded-2xl overflow-hidden bg-[#0B0C10] border border-amber-400/20 select-none"
            >
              {/* 10x10 Numbered Tile Grid */}
              <div className="grid grid-cols-10 grid-rows-10 w-full h-full">
                {VISUAL_BOARD_SQUARES.map((square) => {
                  const coords = getSquareCoords(square);
                  const isEvenChecker = (coords.row + coords.col) % 2 === 0;
                  const isLadderStart = Boolean(LADDER_MAP[square]);
                  const isSnakeHead = Boolean(SNAKE_MAP[square]);
                  const isFinish = square === 100;
                  const isStart = square === 1;

                  return (
                    <div
                      key={square}
                      className={`relative border border-white/[0.05] p-0.5 sm:p-1 flex flex-col justify-between transition-colors ${
                        isFinish
                          ? 'bg-gradient-to-br from-amber-400/35 via-amber-500/20 to-[#1B171D]'
                          : isStart
                            ? 'bg-gradient-to-tr from-emerald-500/25 to-[#162138]'
                            : isEvenChecker
                              ? 'bg-[#141D31]'
                              : 'bg-[#1C1F2A]'
                      }`}
                    >
                      <div className="flex items-start justify-between leading-none">
                        <span
                          className={`font-mono font-bold tabular-nums text-[9px] sm:text-[11px] md:text-xs ${
                            isFinish
                              ? 'text-amber-200 font-extrabold'
                              : isStart
                                ? 'text-emerald-300'
                                : isLadderStart
                                  ? 'text-amber-300/95'
                                  : isSnakeHead
                                    ? 'text-rose-300/95'
                                    : 'text-slate-400/80'
                          }`}
                        >
                          {square}
                        </span>
                        {isFinish && (
                          <Crown className="w-3 h-3 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
                        )}
                      </div>

                      {isLadderStart && (
                        <span className="text-[7px] sm:text-[9px] font-mono font-bold text-amber-300/80 leading-none self-end">
                          ↑{LADDER_MAP[square]}
                        </span>
                      )}
                      {isSnakeHead && (
                        <span className="text-[7px] sm:text-[9px] font-mono font-bold text-rose-300/85 leading-none self-end">
                          ↓{SNAKE_MAP[square]}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* SVG Vector Overlay: Golden Ladders & Stylized Snakes */}
              <svg
                viewBox="0 0 1000 1000"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="ladderWood" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FCD34D" />
                    <stop offset="55%" stopColor="#F59E0B" />
                    <stop offset="100%" stopColor="#B45309" />
                  </linearGradient>
                  <filter id="softBoardShadow" x="-15%" y="-15%" width="130%" height="130%">
                    <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000" floodOpacity="0.45" />
                  </filter>
                </defs>

                {/* Golden Ladders */}
                {ladderGeoms.map(({ from, to, geom }) => {
                  const isHighlighted =
                    activeJumpHighlight?.type === 'ladder' &&
                    activeJumpHighlight.from === from;
                  return (
                    <g
                      key={`ladder-${from}-${to}`}
                      filter="url(#softBoardShadow)"
                      opacity={isHighlighted ? 1 : 0.88}
                    >
                      {geom.rungs.map((r, i) => (
                        <line
                          key={i}
                          x1={r.x1}
                          y1={r.y1}
                          x2={r.x2}
                          y2={r.y2}
                          stroke={isHighlighted ? '#FEF08A' : '#FBBF24'}
                          strokeWidth={isHighlighted ? 7 : 5}
                          strokeLinecap="round"
                        />
                      ))}
                      <line
                        x1={geom.rail1.x1}
                        y1={geom.rail1.y1}
                        x2={geom.rail1.x2}
                        y2={geom.rail1.y2}
                        stroke="url(#ladderWood)"
                        strokeWidth={isHighlighted ? 9 : 7}
                        strokeLinecap="round"
                      />
                      <line
                        x1={geom.rail2.x1}
                        y1={geom.rail2.y1}
                        x2={geom.rail2.x2}
                        y2={geom.rail2.y2}
                        stroke="url(#ladderWood)"
                        strokeWidth={isHighlighted ? 9 : 7}
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}

                {/* Stylized Snakes */}
                {snakeGeoms.map(({ from, to, color, accent, geom }) => {
                  const isHighlighted =
                    activeJumpHighlight?.type === 'snake' &&
                    activeJumpHighlight.from === from;
                  const bodyColor = color ?? '#F43F5E';
                  const stripeColor = accent ?? '#FDA4AF';
                  return (
                    <g
                      key={`snake-${from}-${to}`}
                      filter="url(#softBoardShadow)"
                      opacity={isHighlighted ? 1 : 0.9}
                    >
                      {/* Outer body */}
                      <path
                        d={geom.path}
                        fill="none"
                        stroke={bodyColor}
                        strokeWidth={isHighlighted ? 18 : 14}
                        strokeLinecap="round"
                      />
                      {/* Patterned dashed scales */}
                      <path
                        d={geom.path}
                        fill="none"
                        stroke={stripeColor}
                        strokeWidth={5}
                        strokeDasharray="10 14"
                        strokeLinecap="round"
                        opacity="0.75"
                      />
                      {/* Tail taper */}
                      <circle cx={geom.tail.cx} cy={geom.tail.cy} r={5} fill={bodyColor} />
                      {/* Expressive Snake Head + Eyes + Tongue */}
                      <g
                        transform={`translate(${geom.head.cx}, ${geom.head.cy}) rotate(${geom.angleDeg})`}
                      >
                        <path
                          d="M -16 0 L -24 -4 M -16 0 L -24 4"
                          stroke="#FB7185"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                        <ellipse cx="0" cy="0" rx="15" ry="11" fill={bodyColor} />
                        <circle cx="-4" cy="-4.5" r="3" fill="#FFFBEB" />
                        <circle cx="-4" cy="4.5" r="3" fill="#FFFBEB" />
                        <circle cx="-5" cy="-4.5" r="1.4" fill="#0F172A" />
                        <circle cx="-5" cy="4.5" r="1.4" fill="#0F172A" />
                      </g>
                    </g>
                  );
                })}
              </svg>

              {/* Animated Player & Bot Tokens Overlay (flat stable key order so tokens never remount mid-hop) */}
              <div className="absolute inset-0 pointer-events-none">
                {players.map((player) => {
                  const sq = displayPositions[player.id] ?? game.positions[player.id] ?? 0;
                  if (sq <= 0) return null;

                  const group = playersBySquare.get(sq) ?? [player];
                  const idx = Math.max(
                    0,
                    group.findIndex((p) => p.id === player.id),
                  );
                  const coords = getSquareCoords(sq);
                  const avatar = getAvatarById(player.avatarId);
                  const offset = getTokenOffset(idx, group.length);
                  const isTurn = player.id === activeTurnPlayerId && game.phase === 'playing';
                  const isSelf = player.id === currentPlayerId;
                  const activeAnim =
                    movingTokenAnim?.playerId === player.id ? movingTokenAnim : null;
                  const isFast = game.speed === 'fast';
                  const moveTransition =
                    activeAnim?.kind === 'ladder' || activeAnim?.kind === 'snake'
                      ? { duration: isFast ? 0.42 : 0.62, ease: 'easeInOut' as const }
                      : activeAnim?.kind === 'hopping'
                        ? { duration: isFast ? 0.1 : 0.16, ease: 'easeOut' as const }
                        : { duration: 0.22, ease: 'easeOut' as const };

                  return (
                    <motion.div
                      key={player.id}
                      initial={{
                        left: `${coords.xPct + offset.dx}%`,
                        top: `${coords.yPct + offset.dy}%`,
                        x: '-50%',
                        y: '-50%',
                        scale: 0.55,
                        opacity: 0,
                      }}
                      animate={{
                        left: `${coords.xPct + offset.dx}%`,
                        top: `${coords.yPct + offset.dy}%`,
                        x: '-50%',
                        y: '-50%',
                        scale: isTurn ? 1.14 : 1,
                        opacity: 1,
                      }}
                      transition={moveTransition}
                      style={{
                        zIndex: activeAnim ? 40 : isTurn ? 30 : isSelf ? 20 : 10,
                      }}
                      title={`${player.name} — مربع ${sq}`}
                      className="absolute"
                    >
                      <motion.div
                        key={activeAnim ? `${activeAnim.kind}-${activeAnim.stepKey}` : 'idle'}
                        initial={false}
                        animate={
                          activeAnim?.kind === 'hopping'
                            ? { y: [0, -7, 0] }
                            : activeAnim?.kind === 'ladder'
                              ? { scale: [1, 1.18, 1] }
                              : activeAnim?.kind === 'snake'
                                ? { rotate: [0, -14, 14, -8, 0] }
                                : { y: 0, scale: 1, rotate: 0 }
                        }
                        transition={{
                          duration:
                            activeAnim?.kind === 'hopping'
                              ? isFast
                                ? 0.11
                                : 0.16
                              : isFast
                                ? 0.36
                                : 0.52,
                          ease: 'easeInOut',
                        }}
                        className={`relative w-6 h-6 sm:w-8 sm:h-8 md:w-9 md:h-9 rounded-full ${avatar.bgClass} flex items-center justify-center text-xs sm:text-base shadow-lg border-2 ${
                          isTurn
                            ? 'border-amber-300 ring-2 ring-amber-400/60'
                            : isSelf
                              ? 'border-white'
                              : 'border-[#0B0C10]'
                        }`}
                      >
                        <span aria-hidden="true">{avatar.emoji}</span>
                        {player.isBot && (
                          <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#0B0C10] border border-amber-400/70 flex items-center justify-center text-amber-300">
                            <Bot className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </motion.div>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Off-board Starting Area (Square 0) */}
            {offBoardPlayers.length > 0 && (
              <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-3 flex-wrap">
                <span className="text-xs text-slate-400 font-medium">
                  خط البداية (بانتظار أول رمية):
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  {offBoardPlayers.map((p) => {
                    const avatar = getAvatarById(p.avatarId);
                    return (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 bg-[#0F1117] border border-white/[0.08] rounded-xl px-2.5 py-1"
                      >
                        <span aria-hidden="true">{avatar.emoji}</span>
                        <span>{p.name}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT SIDEBAR: Dice Arena, Turn Control & Live Standings */}
        <aside className="lg:col-span-4 space-y-5">
          {game.phase !== 'finished' && (
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 space-y-5">
              {/* Active Turn Indicator */}
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-semibold text-slate-400">الدور الحالي</p>
                  <div className="flex items-center gap-2">
                    {activePlayer && (
                      <span className="text-xl" aria-hidden="true">
                        {getAvatarById(activePlayer.avatarId).emoji}
                      </span>
                    )}
                    <h2 className="font-display font-extrabold text-xl text-white truncate">
                      {activePlayer?.name ?? '—'}
                    </h2>
                    {activePlayer?.isBot && (
                      <Bot className="w-4 h-4 text-amber-300 shrink-0" />
                    )}
                  </div>
                </div>
                {game.consecutiveSixes > 0 && (
                  <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1 shrink-0">
                    <Flame className="w-4 h-4" />
                    دور إضافي
                  </span>
                )}
              </div>

              {/* Tactile Dice Display + Roll Action */}
              <div className="rounded-2xl bg-[#0F1117] border border-white/[0.07] p-4 flex items-center justify-between gap-4">
                <DiceFace value={displayedDice} rolling={isDiceRolling} />

                <div className="flex-1 min-w-0 space-y-1 text-right">
                  <p className="text-xs text-slate-400">
                    {isDiceRolling
                      ? 'جاري رمي الزهر...'
                      : game.lastMove
                        ? `آخر رمية: ${game.lastMove.diceValue}`
                        : 'اضغط لبدء أول رمية'}
                  </p>
                  <p className="font-display font-bold text-sm text-white">
                    {isMyTurn
                      ? 'دورك الآن! ارمِ الزهر'
                      : activePlayer?.isBot
                        ? `${activePlayer.name} يستعد لرمي الزهر...`
                        : `بانتظار ${activePlayer?.name ?? 'اللاعب'}...`}
                  </p>
                </div>
              </div>

              <motion.button
                type="button"
                whileTap={canRollNow ? { scale: 0.96 } : undefined}
                disabled={!canRollNow}
                onClick={() => void handleRollClick()}
                className={`w-full min-h-[54px] px-6 rounded-2xl font-display font-extrabold text-base inline-flex items-center justify-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                  canRollNow
                    ? 'bg-[#C81E2B] hover:bg-[#DC2626] text-white shadow-lg shadow-[#C81E2B]/25 cursor-pointer'
                    : 'bg-[#0F1117] border border-white/10 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Dices className="w-5 h-5" />
                <span>
                  {isSubmittingRoll || isDiceRolling
                    ? 'جاري الرمي...'
                    : isMyTurn
                      ? 'ارمِ الزهر (Roll Dice)'
                      : `دور ${activePlayer?.name ?? 'اللاعب'}`}
                </span>
              </motion.button>
            </section>
          )}

          {/* Live Race Standings */}
          <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-white">ترتيب المتسابقين</h3>
              <span className="text-xs text-slate-400 tabular-nums">
                {game.turnCount} رمية
              </span>
            </div>

            <ul className="divide-y divide-white/[0.06]">
              {standings.map((player, index) => {
                const avatar = getAvatarById(player.avatarId);
                const pos = displayPositions[player.id] ?? game.positions[player.id] ?? 0;
                const isTurn =
                  player.id === activeTurnPlayerId && game.phase === 'playing';
                const isWinner = game.winnerId === player.id;
                const ladders = game.laddersClimbed[player.id] ?? 0;
                const snakes = game.snakesBitten[player.id] ?? 0;

                return (
                  <li
                    key={player.id}
                    className={`py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 ${
                      isTurn ? 'text-white' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg font-mono text-xs font-extrabold flex items-center justify-center tabular-nums shrink-0 ${
                          isWinner || index === 0
                            ? 'bg-[#C81E2B] text-white'
                            : 'bg-[#0F1117] text-slate-300'
                        }`}
                      >
                        {index + 1}
                      </span>
                      <div
                        className={`w-9 h-9 rounded-xl ${avatar.bgClass} border ${
                          isTurn ? 'border-amber-400' : 'border-white/10'
                        } flex items-center justify-center text-base shrink-0`}
                        aria-hidden="true"
                      >
                        {avatar.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-white truncate">
                            {player.name}
                          </span>
                          {isTurn && (
                            <span className="text-[11px] font-bold text-amber-300 shrink-0">
                              · دوره
                            </span>
                          )}
                          {isWinner && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-400 tabular-nums">
                          {player.isBot && (
                            <span className="text-amber-300/90">
                              بوت {getBotDifficultyLabel(player.botDifficulty)}
                            </span>
                          )}
                          {ladders > 0 && <span className="text-emerald-300">↑{ladders}</span>}
                          {snakes > 0 && <span className="text-rose-300">↓{snakes}</span>}
                          {!player.isBot && ladders === 0 && snakes === 0 && (
                            <span>{player.id === currentPlayerId ? 'أنت' : 'متسابق'}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-left shrink-0 tabular-nums">
                      <span className="font-mono font-extrabold text-base text-amber-300">
                        {pos}
                      </span>
                      <span className="text-[11px] text-slate-500"> / 100</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Compact Board Legend */}
          <div className="rounded-2xl bg-[#15171E] border border-white/[0.08] px-4 py-3 flex items-center justify-between gap-3 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <ArrowUpRight className="w-4 h-4 text-amber-300" />
              <span>٧ سلالم ذهبية</span>
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-rose-400" />
              <span>٧ ثعابين</span>
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-amber-300 font-semibold">٦ = رمية إضافية</span>
          </div>
        </aside>
      </div>
    </motion.div>
  );
}
