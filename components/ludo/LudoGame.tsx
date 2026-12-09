import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Dices,
  Flame,
  Home,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Swords,
  Trophy,
  WifiOff,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import {
  getLudoPieceCoords,
  LUDO_BASE_SLOTS,
  LUDO_BOARD_SIZE,
  LUDO_COLOR_ORDER,
  LUDO_COLOR_THEMES,
  LUDO_HOME_PROGRESS,
  LUDO_HOME_STRETCHES,
  LUDO_MAIN_TRACK,
  LUDO_STAR_TRACK_INDICES,
  LUDO_START_TRACK_INDEX,
} from '../../data/ludoBoard';
import {
  getActiveLudoTurnPlayerId,
  getMovableLudoPieceIndices,
} from '../../lib/ludoEngine';
import { sound } from '../../lib/sound';
import type {
  LudoColor,
  LudoGameState,
  LudoMoveEvent,
  Player,
  RoomState,
} from '../../types/game';
import { WinnerPodium, type PodiumEntry } from '../WinnerPodium';

interface LudoGameProps {
  room: RoomState;
  game: LudoGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onRollDice: () => Promise<void> | void;
  onMovePiece: (pieceIndex: number) => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => void;
}

const DIE_PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DiceFace({ value, isRolling }: { value: number; isRolling: boolean }) {
  const pips = DIE_PIPS[value] ?? DIE_PIPS[1];
  return (
    <motion.div
      animate={
        isRolling
          ? {
              rotate: [0, -18, 22, -14, 10, 0],
              scale: [1, 1.12, 0.96, 1.08, 1],
            }
          : { rotate: 0, scale: 1 }
      }
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="w-16 h-16 rounded-2xl bg-gradient-to-br from-white to-slate-200 border-2 border-amber-300/80 shadow-lg shadow-amber-500/20 p-2.5 grid grid-cols-3 grid-rows-3 gap-1 place-items-center"
      dir="ltr"
    >
      {Array.from({ length: 9 }).map((_, idx) => {
        const active = pips.includes(idx);
        return (
          <span
            key={idx}
            className={`w-2.5 h-2.5 rounded-full transition-transform ${
              active
                ? value === 6
                  ? 'bg-red-600 scale-105'
                  : 'bg-[#0B0C10] scale-100'
                : 'bg-transparent scale-0'
            }`}
          />
        );
      })}
    </motion.div>
  );
}

function getClusterOffsets(
  indexInGroup: number,
  groupSize: number,
  isHome = false,
): { dx: number; dy: number; scale: number } {
  if (groupSize <= 1) return { dx: 0, dy: 0, scale: isHome ? 0.72 : 1 };
  const spread = isHome ? 1.15 : 1;
  if (groupSize === 2) {
    const offsets = [
      { dx: -1.42 * spread, dy: -1.05 * spread },
      { dx: 1.42 * spread, dy: 1.05 * spread },
    ];
    return { ...(offsets[indexInGroup] ?? offsets[0]), scale: isHome ? 0.64 : 0.72 };
  }
  if (groupSize === 3) {
    const offsets = [
      { dx: 0, dy: -1.35 * spread },
      { dx: -1.45 * spread, dy: 1.15 * spread },
      { dx: 1.45 * spread, dy: 1.15 * spread },
    ];
    return { ...(offsets[indexInGroup] ?? offsets[0]), scale: isHome ? 0.56 : 0.62 };
  }
  if (groupSize === 4) {
    const offsets = [
      { dx: -1.45 * spread, dy: -1.45 * spread },
      { dx: 1.45 * spread, dy: -1.45 * spread },
      { dx: -1.45 * spread, dy: 1.45 * spread },
      { dx: 1.45 * spread, dy: 1.45 * spread },
    ];
    return { ...(offsets[indexInGroup] ?? offsets[0]), scale: isHome ? 0.52 : 0.56 };
  }
  if (groupSize <= 6) {
    const offsets = [
      { dx: -1.75 * spread, dy: -1.15 * spread },
      { dx: 0, dy: -1.15 * spread },
      { dx: 1.75 * spread, dy: -1.15 * spread },
      { dx: -1.75 * spread, dy: 1.15 * spread },
      { dx: 0, dy: 1.15 * spread },
      { dx: 1.75 * spread, dy: 1.15 * spread },
    ];
    return { ...(offsets[indexInGroup] ?? offsets[0]), scale: 0.44 };
  }
  const cols = Math.ceil(Math.sqrt(groupSize));
  const rows = Math.ceil(groupSize / cols);
  const col = indexInGroup % cols;
  const row = Math.floor(indexInGroup / cols);
  const step = 1.35 * spread;
  return {
    dx: (col - (cols - 1) / 2) * step,
    dy: (row - (rows - 1) / 2) * step,
    scale: 0.38,
  };
}

function formatMoveMessage(
  move: LudoMoveEvent | null,
  playersMap: Record<string, Player>,
): { text: string; tone: 'good' | 'warn' | 'neutral' | 'capture' } {
  if (!move) {
    return {
      text: 'ارمِ النرد وابدأ السباق! تحتاج إلى الرقم ٦ لإخراج أول قطعة من القاعدة.',
      tone: 'neutral',
    };
  }
  const actorName = playersMap[move.playerId]?.name ?? 'لاعب';
  if (move.effect === 'triple-six') {
    return {
      text: `${actorName} رمى ٦ ثلاث مرات متتالية! احترقت الرمية وانتقل الدور.`,
      tone: 'warn',
    };
  }
  if (move.effect === 'no-moves') {
    return {
      text: `${actorName} رمى ${move.diceValue} ولا توجد قطعة متاحة للتحرك.`,
      tone: 'neutral',
    };
  }
  if (move.effect === 'win') {
    return {
      text: `فاز ${actorName} وأوصل قطعه الأربع إلى البيت أولاً!`,
      tone: 'good',
    };
  }
  if (move.effect === 'capture') {
    const victimNames = (move.capturedTargets ?? [])
      .map((t) => playersMap[t.playerId]?.name)
      .filter(Boolean)
      .join(' و');
    return {
      text: `${actorName} أكل قطعة ${victimNames || 'الخصم'} وأعادها للقاعدة! (+رمية إضافية)`,
      tone: 'capture',
    };
  }
  if (move.effect === 'home') {
    return {
      text: `${actorName} أوصل قطعة إلى البيت! (+رمية إضافية)`,
      tone: 'good',
    };
  }
  if (move.effect === 'deploy') {
    return {
      text: `${actorName} أخرج قطعة جديدة برقم ٦ وحصل على رمية إضافية!`,
      tone: 'good',
    };
  }
  if (move.extraTurn) {
    return {
      text: `${actorName} تحرك ${move.diceValue} خطوات وحصل على رمية إضافية!`,
      tone: 'good',
    };
  }
  return {
    text: `${actorName} تحرك ${move.diceValue} خطوات.`,
    tone: 'neutral',
  };
}

function getProgressLabel(progress: number): string {
  if (progress < 0) return 'في القاعدة';
  if (progress === LUDO_HOME_PROGRESS) return 'وصلت للبيت';
  if (progress >= 51) return `ممر البيت (${progress - 50}/6)`;
  return `على المسار (${progress}/50)`;
}

export function LudoGame({
  room,
  game,
  players,
  currentPlayerId,
  isHost,
  onRollDice,
  onMovePiece,
  onRestartGame,
  onReturnToLobby,
}: LudoGameProps) {
  const playersMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const activeTurnPlayerId = getActiveLudoTurnPlayerId(room.players ?? {}, game);
  const isMyTurn = activeTurnPlayerId === currentPlayerId && game.phase === 'playing';
  const activePlayer = activeTurnPlayerId ? playersMap[activeTurnPlayerId] : undefined;
  const activeColor = activeTurnPlayerId ? game.playerColors[activeTurnPlayerId] : 'red';
  const activeTheme = LUDO_COLOR_THEMES[activeColor ?? 'red'];

  const [isRollBusy, setIsRollBusy] = useState(false);
  const [rollingVisual, setRollingVisual] = useState(false);
  const [moveBusy, setMoveBusy] = useState(false);

  // Step-by-step hop animation state
  const [animStep, setAnimStep] = useState<{
    playerId: string;
    pieceIndex: number;
    progress: number;
  } | null>(null);
  const [captureFlashCoord, setCaptureFlashCoord] = useState<{
    xPercent: number;
    yPercent: number;
  } | null>(null);
  const lastProcessedMoveIdRef = useRef<string | null>(game.lastMove?.id ?? null);

  useEffect(() => {
    const move = game.lastMove;
    if (!move || move.id === lastProcessedMoveIdRef.current) return;
    lastProcessedMoveIdRef.current = move.id;

    setRollingVisual(true);
    const rollTimer = window.setTimeout(() => setRollingVisual(false), 380);

    if (move.pieceIndex < 0 || move.toProgress === move.fromProgress) {
      if (move.effect === 'triple-six') {
        sound.wrong();
      } else if (move.effect === 'no-moves') {
        sound.click();
      }
      return () => window.clearTimeout(rollTimer);
    }

    let cancelled = false;
    const timeouts: number[] = [];

    if (move.fromProgress === -1) {
      // Deploy from base directly to start square
      setAnimStep({ playerId: move.playerId, pieceIndex: move.pieceIndex, progress: -1 });
      const t1 = window.setTimeout(() => {
        if (cancelled) return;
        setAnimStep({ playerId: move.playerId, pieceIndex: move.pieceIndex, progress: move.toProgress });
        sound.reveal();
      }, 90);
      const t2 = window.setTimeout(() => {
        if (cancelled) return;
        setAnimStep(null);
      }, 360);
      timeouts.push(t1, t2);
    } else {
      const steps: number[] = [];
      for (let p = move.fromProgress + 1; p <= move.toProgress; p++) {
        steps.push(p);
      }

      setAnimStep({
        playerId: move.playerId,
        pieceIndex: move.pieceIndex,
        progress: move.fromProgress,
      });

      const stepMs = 135;
      steps.forEach((stepProgress, idx) => {
        const t = window.setTimeout(() => {
          if (cancelled) return;
          setAnimStep({
            playerId: move.playerId,
            pieceIndex: move.pieceIndex,
            progress: stepProgress,
          });
          sound.click();

          if (idx === steps.length - 1) {
            if (move.effect === 'capture') {
              sound.reveal();
              const coords = getLudoPieceCoords(move.color, move.pieceIndex, move.toProgress);
              setCaptureFlashCoord({ xPercent: coords.xPercent, yPercent: coords.yPercent });
              const flashT = window.setTimeout(() => {
                if (!cancelled) setCaptureFlashCoord(null);
              }, 750);
              timeouts.push(flashT);
            } else if (move.effect === 'home') {
              sound.correct();
            }
          }
        }, (idx + 1) * stepMs);
        timeouts.push(t);
      });

      const doneT = window.setTimeout(() => {
        if (!cancelled) setAnimStep(null);
      }, (steps.length + 1) * stepMs + 80);
      timeouts.push(doneT);
    }

    return () => {
      cancelled = true;
      window.clearTimeout(rollTimer);
      timeouts.forEach((id) => window.clearTimeout(id));
    };
  }, [game.lastMove]);

  const myPieces = game.pieces[currentPlayerId] ?? [-1, -1, -1, -1];
  const movablePieceIndices = useMemo(() => {
    if (!isMyTurn || game.turnStage !== 'choose-piece' || game.lastDiceValue === null) {
      return [];
    }
    return getMovableLudoPieceIndices(myPieces, game.lastDiceValue);
  }, [isMyTurn, game.turnStage, game.lastDiceValue, myPieces]);

  const handleRollClick = async () => {
    if (!isMyTurn || game.turnStage !== 'roll' || isRollBusy || animStep !== null) return;
    setIsRollBusy(true);
    setRollingVisual(true);
    sound.vote();
    try {
      await onRollDice();
    } finally {
      window.setTimeout(() => {
        setIsRollBusy(false);
        setRollingVisual(false);
      }, 360);
    }
  };

  const handleMovePieceClick = async (pieceIndex: number) => {
    if (
      !isMyTurn ||
      game.turnStage !== 'choose-piece' ||
      moveBusy ||
      animStep !== null ||
      !movablePieceIndices.includes(pieceIndex)
    ) {
      return;
    }
    setMoveBusy(true);
    sound.click();
    try {
      await onMovePiece(pieceIndex);
    } finally {
      window.setTimeout(() => setMoveBusy(false), 260);
    }
  };

  // Map color -> assigned playerId
  const colorOwnerMap = useMemo(() => {
    const map: Partial<Record<LudoColor, string>> = {};
    for (const id of game.turnOrder) {
      const c = game.playerColors[id];
      if (c) map[c] = id;
    }
    return map;
  }, [game.turnOrder, game.playerColors]);

  // Precompute start tile index -> LudoColor lookup
  const startIndexToColor = useMemo(() => {
    const map = new Map<number, LudoColor>();
    for (const c of LUDO_COLOR_ORDER) {
      map.set(LUDO_START_TRACK_INDEX[c], c);
    }
    return map;
  }, []);

  // Build renderable piece list with smart clustering on shared squares
  const renderedPieces = useMemo(() => {
    interface PieceRenderItem {
      key: string;
      playerId: string;
      color: LudoColor;
      pieceIndex: number;
      progress: number;
      xPercent: number;
      yPercent: number;
      cellKey: string;
      isMovable: boolean;
      isAnimating: boolean;
    }

    const items: PieceRenderItem[] = [];

    for (const pid of game.turnOrder) {
      const color = game.playerColors[pid];
      if (!color) continue;
      const arr = game.pieces[pid] ?? [-1, -1, -1, -1];
      for (let pieceIndex = 0; pieceIndex < 4; pieceIndex++) {
        const isAnimating =
          animStep?.playerId === pid && animStep?.pieceIndex === pieceIndex;
        const effectiveProgress = isAnimating ? animStep.progress : arr[pieceIndex];
        const coords = getLudoPieceCoords(color, pieceIndex, effectiveProgress);
        const isMovable =
          pid === currentPlayerId &&
          isMyTurn &&
          game.turnStage === 'choose-piece' &&
          animStep === null &&
          movablePieceIndices.includes(pieceIndex);

        items.push({
          key: `${pid}-${pieceIndex}`,
          playerId: pid,
          color,
          pieceIndex,
          progress: effectiveProgress,
          xPercent: coords.xPercent,
          yPercent: coords.yPercent,
          cellKey: coords.cellKey,
          isMovable,
          isAnimating,
        });
      }
    }

    // Group by cellKey and sort deterministically to offset co-located pieces cleanly
    const byCell = new Map<string, PieceRenderItem[]>();
    for (const item of items) {
      const list = byCell.get(item.cellKey);
      if (list) list.push(item);
      else byCell.set(item.cellKey, [item]);
    }
    for (const list of byCell.values()) {
      list.sort((a, b) => {
        if (a.color !== b.color) {
          return LUDO_COLOR_ORDER.indexOf(a.color) - LUDO_COLOR_ORDER.indexOf(b.color);
        }
        return a.pieceIndex - b.pieceIndex;
      });
    }

    return items.map((item) => {
      const group = byCell.get(item.cellKey) ?? [item];
      const idxInGroup = group.indexOf(item);
      const isHome = item.progress === LUDO_HOME_PROGRESS;
      const offset =
        item.progress < 0
          ? { dx: 0, dy: 0, scale: 1 }
          : getClusterOffsets(idxInGroup, group.length, isHome);

      return {
        ...item,
        renderX: item.xPercent + offset.dx,
        renderY: item.yPercent + offset.dy,
        scale: offset.scale,
      };
    });
  }, [
    game.turnOrder,
    game.playerColors,
    game.pieces,
    animStep,
    currentPlayerId,
    isMyTurn,
    game.turnStage,
    movablePieceIndices,
  ]);

  const moveBanner = formatMoveMessage(game.lastMove, playersMap);
  const winnerPlayer = game.winnerId ? playersMap[game.winnerId] : undefined;
  const winnerColor = game.winnerId ? game.playerColors[game.winnerId] ?? 'red' : 'red';
  const winnerTheme = LUDO_COLOR_THEMES[winnerColor];

  const podiumEntries: PodiumEntry[] = useMemo(() => {
    return game.turnOrder.map((pid) => {
      const p = playersMap[pid];
      const color = game.playerColors[pid] ?? 'red';
      const theme = LUDO_COLOR_THEMES[color];
      const piecesArr = game.pieces[pid] ?? [-1, -1, -1, -1];
      const homeCount = piecesArr.filter((val) => val === LUDO_HOME_PROGRESS).length;
      const totalProgress = piecesArr.reduce(
        (sum, val) => sum + (val > 0 ? val : 0),
        0,
      );
      const captures = game.capturesCount[pid] ?? 0;
      const isWinner = pid === game.winnerId;

      return {
        id: pid,
        name: p?.name ?? 'لاعب',
        avatarId: p?.avatarId,
        isBot: p?.isBot,
        score: (isWinner ? 10000 : 0) + homeCount * 100 + totalProgress,
        scoreText: isWinner ? '4 / 4 بالبيت' : `${homeCount} / 4 بالبيت`,
        subtitle: `فريق ${theme.label} · ${captures} أكل`,
      };
    });
  }, [game.turnOrder, game.playerColors, game.pieces, game.capturesCount, game.winnerId, playersMap]);

  const displayDiceValue = game.lastDiceValue ?? game.lastMove?.diceValue ?? 6;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22 }}
      className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-7 space-y-5"
    >
      {/* Top Bar */}
      <header className="rounded-3xl bg-[#15171E] border border-white/[0.08] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
            <Dices className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-extrabold text-lg sm:text-xl text-white">
                لودو
              </h1>
              <span className="text-xs font-mono text-amber-300/90 tabular-nums">
                غرفة {room.code}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              الدور رقم <span className="font-mono tabular-nums text-slate-200">{game.turnCount + 1}</span>
              {' · '}
              أوصل قطعك الأربع للبيت أولاً
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {isHost && game.phase === 'finished' && (
            <button
              type="button"
              onClick={onRestartGame}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة الجولة</span>
            </button>
          )}
        </div>
      </header>

      {game.phase === 'finished' && winnerPlayer && (
        <WinnerPodium
          title={`بطل الجولة: ${winnerPlayer.name}!`}
          subtitle={`فريق ${winnerTheme.label} · ${game.rollCounts[winnerPlayer.id] ?? 0} رمية و${game.capturesCount[winnerPlayer.id] ?? 0} أكل`}
          entries={podiumEntries}
          currentPlayerId={currentPlayerId}
          isHost={isHost}
          playAgainLabel="جولة جديدة"
          lobbyLabel="العودة للّوبي"
          onPlayAgain={onRestartGame}
          onReturnToLobby={onReturnToLobby}
        />
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Right Column: Graphical 15x15 Ludo Board */}
        <section className="lg:col-span-7 xl:col-span-8 flex flex-col items-center">
          <div
            dir="ltr"
            className="relative aspect-square w-full max-w-[660px] rounded-3xl overflow-hidden border-2 border-white/15 bg-[#090A0E] shadow-2xl select-none"
          >
            {/* 4 Corner 6x6 Bases */}
            {LUDO_COLOR_ORDER.map((color) => {
              const theme = LUDO_COLOR_THEMES[color];
              const ownerId = colorOwnerMap[color];
              const owner = ownerId ? playersMap[ownerId] : undefined;
              const isColorTurn =
                game.phase === 'playing' && ownerId && ownerId === activeTurnPlayerId;
              const ownerDisconnected = Boolean(ownerId && !room.players?.[ownerId]);

              const posClass =
                color === 'red'
                  ? 'top-0 left-0'
                  : color === 'green'
                    ? 'top-0 right-0'
                    : color === 'yellow'
                      ? 'bottom-0 right-0'
                      : 'bottom-0 left-0';

              return (
                <div
                  key={color}
                  style={{ width: '40%', height: '40%' }}
                  className={`absolute ${posClass} p-1.5 sm:p-2 border border-white/10 transition-all ${
                    owner ? 'opacity-100' : 'opacity-45'
                  }`}
                >
                  <div
                    className={`w-full h-full rounded-2xl border-2 relative overflow-hidden transition-all ${
                      isColorTurn
                        ? 'shadow-[inset_0_0_28px_rgba(255,255,255,0.16)]'
                        : ''
                    }`}
                    style={{
                      backgroundColor: `${theme.hex}1F`,
                      borderColor: isColorTurn ? theme.lightHex : `${theme.hex}66`,
                    }}
                  >
                    {/* Top strip inside 6x6 base reserved for Player Avatar & Name */}
                    <div
                      dir="rtl"
                      className="h-[22%] px-2 flex items-center justify-between gap-1.5 bg-[#0B0C10]/75 border-b border-white/[0.08]"
                    >
                      {owner ? (
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`w-5 h-5 sm:w-6 sm:h-6 rounded-lg ${getAvatarById(owner.avatarId).bgClass} flex items-center justify-center text-xs shrink-0`}
                            aria-hidden="true"
                          >
                            {getAvatarById(owner.avatarId).emoji}
                          </span>
                          <span className="text-[10px] sm:text-xs font-bold text-white truncate">
                            {owner.name}
                          </span>
                          {owner.isBot && (
                            <Bot className="w-3 h-3 text-cyan-300 shrink-0" />
                          )}
                          {ownerDisconnected && (
                            <WifiOff className="w-3 h-3 text-rose-400 shrink-0" />
                          )}
                        </div>
                      ) : (
                        <span className="text-[10px] sm:text-xs text-slate-400 font-medium">
                          {theme.label} · شاغر
                        </span>
                      )}

                      {isColorTurn && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0 ring-2 ring-white/40"
                          style={{ backgroundColor: theme.lightHex }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Base Socket Rings (aligned to LUDO_BASE_SLOTS) */}
            {LUDO_COLOR_ORDER.map((color) => {
              const theme = LUDO_COLOR_THEMES[color];
              const hasOwner = Boolean(colorOwnerMap[color]);
              return LUDO_BASE_SLOTS[color].map(([row, col], slotIdx) => {
                const xPct = ((col + 0.5) / LUDO_BOARD_SIZE) * 100;
                const yPct = ((row + 0.5) / LUDO_BOARD_SIZE) * 100;
                return (
                  <div
                    key={`socket-${color}-${slotIdx}`}
                    style={{
                      left: `${xPct}%`,
                      top: `${yPct}%`,
                      width: '7.4%',
                      height: '7.4%',
                      transform: 'translate(-50%, -50%)',
                      borderColor: `${theme.hex}99`,
                      backgroundColor: '#0D1321',
                    }}
                    className={`absolute rounded-full border-2 shadow-inner ${
                      hasOwner ? 'opacity-100' : 'opacity-40'
                    }`}
                  />
                );
              });
            })}

            {/* 52 Main Track Squares */}
            {LUDO_MAIN_TRACK.map(([row, col], trackIdx) => {
              const startColor = startIndexToColor.get(trackIdx);
              const isStar = LUDO_STAR_TRACK_INDICES.has(trackIdx);
              const startTheme = startColor ? LUDO_COLOR_THEMES[startColor] : null;

              return (
                <div
                  key={`track-${trackIdx}`}
                  style={{
                    left: `${(col / LUDO_BOARD_SIZE) * 100}%`,
                    top: `${(row / LUDO_BOARD_SIZE) * 100}%`,
                    width: `${(1 / LUDO_BOARD_SIZE) * 100}%`,
                    height: `${(1 / LUDO_BOARD_SIZE) * 100}%`,
                    backgroundColor: startTheme
                      ? `${startTheme.hex}44`
                      : isStar
                        ? 'rgba(251, 191, 36, 0.14)'
                        : '#121B2E',
                    borderColor: startTheme
                      ? `${startTheme.hex}BB`
                      : isStar
                        ? 'rgba(251, 191, 36, 0.4)'
                        : 'rgba(255,255,255,0.08)',
                  }}
                  className="absolute border flex items-center justify-center"
                >
                  {startTheme && (
                    <ShieldCheck
                      className="w-3 h-3 sm:w-4 sm:h-4 opacity-85"
                      style={{ color: startTheme.lightHex }}
                    />
                  )}
                  {isStar && (
                    <Star className="w-3 h-3 sm:w-4 sm:h-4 text-amber-300/80 fill-amber-300/20" />
                  )}
                </div>
              );
            })}

            {/* 20 Colored Home Stretch Squares */}
            {LUDO_COLOR_ORDER.map((color) => {
              const theme = LUDO_COLOR_THEMES[color];
              return LUDO_HOME_STRETCHES[color].map(([row, col], sIdx) => (
                <div
                  key={`stretch-${color}-${sIdx}`}
                  style={{
                    left: `${(col / LUDO_BOARD_SIZE) * 100}%`,
                    top: `${(row / LUDO_BOARD_SIZE) * 100}%`,
                    width: `${(1 / LUDO_BOARD_SIZE) * 100}%`,
                    height: `${(1 / LUDO_BOARD_SIZE) * 100}%`,
                    backgroundColor: `${theme.hex}38`,
                    borderColor: `${theme.hex}77`,
                  }}
                  className="absolute border flex items-center justify-center"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full opacity-55"
                    style={{ backgroundColor: theme.lightHex }}
                  />
                </div>
              ));
            })}

            {/* Center 3x3 Home Finish Triangles */}
            <div
              style={{ left: '40%', top: '40%', width: '20%', height: '20%' }}
              className="absolute border border-white/20 overflow-hidden bg-[#0B0C10]"
            >
              <svg viewBox="0 0 100 100" className="w-full h-full block">
                <polygon
                  points="0,0 50,50 0,100"
                  fill={LUDO_COLOR_THEMES.red.hex}
                  fillOpacity="0.72"
                  stroke="#0D1321"
                  strokeWidth="1.5"
                />
                <polygon
                  points="0,0 100,0 50,50"
                  fill={LUDO_COLOR_THEMES.green.hex}
                  fillOpacity="0.72"
                  stroke="#0D1321"
                  strokeWidth="1.5"
                />
                <polygon
                  points="100,0 100,100 50,50"
                  fill={LUDO_COLOR_THEMES.yellow.hex}
                  fillOpacity="0.75"
                  stroke="#0D1321"
                  strokeWidth="1.5"
                />
                <polygon
                  points="0,100 100,100 50,50"
                  fill={LUDO_COLOR_THEMES.blue.hex}
                  fillOpacity="0.72"
                  stroke="#0D1321"
                  strokeWidth="1.5"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-[#0B0C10]/90 border border-amber-300/60 flex items-center justify-center shadow-lg">
                  <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
                </div>
              </div>
            </div>

            {/* Capture Sparkle Effect */}
            <AnimatePresence>
              {captureFlashCoord && (
                <motion.div
                  initial={{ x: '-50%', y: '-50%', scale: 0.4, opacity: 1 }}
                  animate={{ x: '-50%', y: '-50%', scale: 2.1, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.65 }}
                  style={{
                    left: `${captureFlashCoord.xPercent}%`,
                    top: `${captureFlashCoord.yPercent}%`,
                  }}
                  className="absolute w-10 h-10 rounded-full border-4 border-rose-400 bg-rose-500/30 pointer-events-none z-30"
                />
              )}
            </AnimatePresence>

            {/* Animated Game Pieces */}
            {renderedPieces.map((piece) => {
              const theme = LUDO_COLOR_THEMES[piece.color];
              const isFinished = piece.progress === LUDO_HOME_PROGRESS;

              return (
                <motion.button
                  key={piece.key}
                  type="button"
                  disabled={!piece.isMovable}
                  onClick={() => handleMovePieceClick(piece.pieceIndex)}
                  aria-label={`قطعة ${theme.label} رقم ${piece.pieceIndex + 1}`}
                  initial={false}
                  animate={{
                    left: `${piece.renderX}%`,
                    top: `${piece.renderY}%`,
                    x: '-50%',
                    y: '-50%',
                    scale: piece.isMovable
                      ? [piece.scale * 1.04, piece.scale * 1.15, piece.scale * 1.04]
                      : piece.isAnimating
                        ? piece.scale * 1.18
                        : piece.scale,
                  }}
                  transition={
                    piece.isMovable
                      ? {
                          left: { type: 'spring', stiffness: 320, damping: 26 },
                          top: { type: 'spring', stiffness: 320, damping: 26 },
                          scale: { repeat: Infinity, duration: 1.05, ease: 'easeInOut' },
                        }
                      : {
                          type: 'spring',
                          stiffness: 360,
                          damping: 24,
                        }
                  }
                  style={{
                    width: '4.5%',
                    height: '4.5%',
                    background: `radial-gradient(circle at 32% 30%, ${theme.lightHex}, ${theme.hex} 62%, ${theme.darkHex})`,
                    zIndex: piece.isAnimating ? 40 : piece.isMovable ? 35 : isFinished ? 15 : 20,
                  }}
                  className={`absolute rounded-full border-[1.5px] sm:border-2 flex items-center justify-center shadow-[0_2px_7px_rgba(0,0,0,0.72)] transition-shadow ${
                    piece.isMovable
                      ? 'border-white ring-3 sm:ring-4 ring-white/55 cursor-pointer hover:brightness-110'
                      : 'border-white/90 cursor-default'
                  }`}
                >
                  <span className="w-[56%] h-[56%] rounded-full bg-white/35 border border-white/65 flex items-center justify-center text-[8px] sm:text-[9px] font-mono font-extrabold text-[#0B0C10] leading-none">
                    {piece.pieceIndex + 1}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Control Panel & Turn Sidebar */}
        <aside className="lg:col-span-5 xl:col-span-4 space-y-4">
          {game.phase !== 'finished' && (
            /* Active Turn & Dice Control Card */
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 space-y-4">
              {/* Current Turn Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {activePlayer && (
                    <span
                      className={`w-10 h-10 rounded-xl ${getAvatarById(activePlayer.avatarId).bgClass} flex items-center justify-center text-lg shrink-0 ring-2`}
                      style={{ ['--tw-ring-color' as string]: activeTheme.hex }}
                    >
                      {getAvatarById(activePlayer.avatarId).emoji}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400">
                      {isMyTurn ? 'دورك الآن!' : 'الدور الحالي'}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <span className="font-display font-bold text-base text-white truncate">
                        {activePlayer?.name ?? '...'}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: activeTheme.hex }}
                      />
                    </div>
                  </div>
                </div>

                {game.consecutiveSixes > 0 && (
                  <div className="px-2.5 py-1 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-300 text-xs font-bold inline-flex items-center gap-1 tabular-nums">
                    <Flame className="w-3.5 h-3.5" />
                    <span>٦ × {game.consecutiveSixes}</span>
                  </div>
                )}
              </div>

              {/* Dice Display + Roll Action */}
              <div className="rounded-2xl bg-[#0B0C10]/85 border border-white/[0.07] p-4 flex items-center justify-between gap-4">
                <DiceFace value={displayDiceValue} isRolling={rollingVisual} />

                <div className="flex-1 space-y-2">
                  {isMyTurn && game.turnStage === 'roll' ? (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      disabled={isRollBusy || animStep !== null}
                      onClick={handleRollClick}
                      className="w-full min-h-[52px] px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-[#0B0C10] font-display font-extrabold text-base inline-flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-colors cursor-pointer"
                    >
                      <Dices className="w-5 h-5" />
                      <span>ارمِ النرد</span>
                    </motion.button>
                  ) : isMyTurn && game.turnStage === 'choose-piece' ? (
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-amber-300">
                        ظهرت لك النتيجة {game.lastDiceValue}!
                      </p>
                      <p className="text-xs text-slate-300">
                        اختر قطعة متاحة على اللوحة أو من القائمة أدناه لتحريكها.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-slate-300">
                        {activePlayer?.isBot
                          ? `يقوم ${activePlayer.name} باللعب الآن...`
                          : `بانتظار حركة ${activePlayer?.name ?? 'اللاعب'}...`}
                      </p>
                      {game.lastDiceValue !== null && (
                        <p className="text-xs text-slate-400">
                          آخر رمية:{' '}
                          <span className="font-mono font-bold text-amber-300 tabular-nums">
                            {game.lastDiceValue}
                          </span>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Quick Piece Picker when player needs to choose between 2+ movable pieces */}
              {isMyTurn && game.turnStage === 'choose-piece' && movablePieceIndices.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>اختر القطعة للتحريك:</span>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {movablePieceIndices.map((idx) => {
                      const progress = myPieces[idx];
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={moveBusy || animStep !== null}
                          onClick={() => handleMovePieceClick(idx)}
                          className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-right flex items-center justify-between gap-2 transition-colors cursor-pointer"
                        >
                          <span className="text-xs font-bold text-white">
                            قطعة {idx + 1}
                          </span>
                          <span className="text-[11px] text-amber-200">
                            {getProgressLabel(progress)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Last Move Event Banner */}
              <div
                className={`rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                  moveBanner.tone === 'capture'
                    ? 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                    : moveBanner.tone === 'good'
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                      : moveBanner.tone === 'warn'
                        ? 'bg-amber-400/15 border-amber-400/35 text-amber-200'
                        : 'bg-white/[0.04] border-white/[0.08] text-slate-300'
                }`}
              >
                {moveBanner.text}
              </div>
            </section>
          )}

          {/* Players Progress List */}
          <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-3">
            <h2 className="font-display font-bold text-sm text-white flex items-center justify-between">
              <span>تقدم اللاعبين</span>
              <span className="text-[11px] font-normal text-slate-400">
                النجوم والدوائر الملونة مربعات آمنة
              </span>
            </h2>

            <div className="space-y-2.5">
              {game.turnOrder.map((pid) => {
                const player = playersMap[pid];
                const color = game.playerColors[pid] ?? 'red';
                const theme = LUDO_COLOR_THEMES[color];
                const piecesArr = game.pieces[pid] ?? [-1, -1, -1, -1];
                const homeCount = piecesArr.filter((p) => p === LUDO_HOME_PROGRESS).length;
                const captures = game.capturesCount[pid] ?? 0;
                const isTurn = game.phase === 'playing' && pid === activeTurnPlayerId;
                const isDisconnected = !room.players?.[pid];

                return (
                  <div
                    key={pid}
                    className={`rounded-2xl p-3 border transition-all flex items-center justify-between gap-3 ${
                      isTurn
                        ? 'bg-[#0F1117] border-amber-400/50 shadow-md'
                        : 'bg-[#0F1117]/60 border-white/[0.06]'
                    } ${isDisconnected ? 'opacity-55' : ''}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-8 rounded-full shrink-0"
                        style={{ backgroundColor: theme.hex }}
                      />
                      {player && (
                        <span
                          className={`w-9 h-9 rounded-xl ${getAvatarById(player.avatarId).bgClass} flex items-center justify-center text-base shrink-0`}
                        >
                          {getAvatarById(player.avatarId).emoji}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-white truncate">
                            {player?.name ?? 'لاعب غادر'}
                          </span>
                          {player?.isBot && (
                            <Bot className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                          )}
                          {isDisconnected && (
                            <WifiOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                          )}
                        </div>
                        <div className="flex items-center gap-2.5 text-[11px] text-slate-400">
                          <span style={{ color: theme.lightHex }}>{theme.label}</span>
                          <span className="inline-flex items-center gap-0.5 tabular-nums">
                            <Swords className="w-3 h-3 text-rose-300" />
                            {captures}
                          </span>
                          <span className="inline-flex items-center gap-0.5 tabular-nums">
                            <Home className="w-3 h-3 text-emerald-300" />
                            {homeCount}/4
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 4 Mini Piece Status Dots */}
                    <div className="flex items-center gap-1 shrink-0" dir="ltr">
                      {piecesArr.map((prog, idx) => {
                        const isHome = prog === LUDO_HOME_PROGRESS;
                        const isOut = prog >= 0 && !isHome;
                        return (
                          <span
                            key={idx}
                            title={getProgressLabel(prog)}
                            className={`w-3.5 h-3.5 rounded-full border transition-all flex items-center justify-center ${
                              isHome
                                ? 'border-amber-300 bg-amber-400'
                                : isOut
                                  ? 'border-white/80'
                                  : 'border-white/20 bg-transparent'
                            }`}
                            style={
                              isOut
                                ? { backgroundColor: theme.hex }
                                : undefined
                            }
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>
      </div>
    </motion.div>
  );
}
