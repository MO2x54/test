import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  ArrowLeftRight,
  Bot,
  Building2,
  Check,
  Coins,
  Crown,
  Dices,
  Droplets,
  Flag,
  Gift,
  HelpCircle,
  Home,
  Landmark,
  Lock,
  Plane,
  Receipt,
  ScrollText,
  ShieldAlert,
  Sparkles,
  Train,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import {
  BANK_BOARD_SIZE,
  BANK_GRID_SIZE,
  BANK_GROUP_THEMES,
  BANK_JAIL_BAIL,
  BANK_PLAYER_TOKEN_COLORS,
  BANK_STATION_RENTS,
  BANK_TILES,
  getBankTile,
  isBuyableTile,
  type BankTileDefinition,
} from '../../data/bankBoard';
import {
  canBuildOnTile,
  canFreezeTile,
  canSellBuildingOnTile,
  computeBankNetWorth,
  computeTileRent,
  getActiveBankTurnPlayerId,
  getBuildBlockedReason,
  getBuildingSellValue,
  getMortgageValue,
  getUnmortgageCost,
  hasBuildingsInColorGroup,
  ownsFullColorGroup,
} from '../../lib/bankEngine';
import { getBotDifficultyLabel, isAutomatedPlayer } from '../../lib/botEngine';
import { sound } from '../../lib/sound';
import type { BankGameState, Player, RoomState } from '../../types/game';
import { WinnerPodium, type PodiumEntry } from '../WinnerPodium';
import { BankTradeModal } from './BankTradeModal';

interface BankAlHazGameProps {
  room: RoomState;
  game: BankGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onRollDice: () => Promise<void> | void;
  onPayJailBail: () => Promise<void> | void;
  onBuyProperty: () => Promise<void> | void;
  onBuildProperty: (tileIndex: number) => Promise<void> | void;
  onSellBuilding: (tileIndex: number) => Promise<void> | void;
  onToggleMortgage: (tileIndex: number) => Promise<void> | void;
  onProposeTrade: (offer: {
    toPlayerId: string;
    offerCash: number;
    requestCash: number;
    offerPropertyIndices: number[];
    requestPropertyIndices: number[];
  }) => Promise<void> | void;
  onRespondTrade: (accept: boolean) => Promise<void> | void;
  onCancelTrade: () => Promise<void> | void;
  onEndTurn: () => Promise<void> | void;
  onDeclareBankruptcy: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => void;
}

const DIE_PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

function DieFace({
  value,
  rolling,
  size = 'md',
}: {
  value: number;
  rolling: boolean;
  size?: 'sm' | 'md';
}) {
  const safeVal = Math.max(1, Math.min(6, value || 1));
  const pips = DIE_PIPS[safeVal];
  const dims = size === 'sm' ? 'w-10 h-10 rounded-xl' : 'w-12 h-12 sm:w-14 sm:h-14 rounded-2xl';
  return (
    <motion.div
      animate={
        rolling
          ? { rotate: [0, -18, 22, -14, 10, 0], scale: [1, 1.12, 0.94, 1.08, 1] }
          : { rotate: 0, scale: 1 }
      }
      transition={{ duration: 0.45, ease: 'easeInOut' }}
      className={`${dims} bg-gradient-to-br from-[#FFFDF7] to-[#E6DCC3] border-2 border-amber-400/70 shadow-lg shadow-black/40 relative shrink-0`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={9.5}
            fill={safeVal === 1 || safeVal === 6 ? '#B45309' : '#0F172A'}
          />
        ))}
      </svg>
    </motion.div>
  );
}

/**
 * Places player avatars in a neat horizontal row along the bottom edge of each tile
 * so they NEVER overlap the tile icon, city name, or price—even with 6 players on one tile.
 */
function getEdgeTokenPositionPercent(
  tileIndex: number,
  slotIndex: number,
  totalOnTile: number,
): { xPercent: number; yPercent: number } {
  const tile = getBankTile(tileIndex);
  const centerX = ((tile.col + 0.5) / BANK_GRID_SIZE) * 100;
  const bottomY = ((tile.row + 0.87) / BANK_GRID_SIZE) * 100;
  if (totalOnTile <= 1) {
    return { xPercent: centerX, yPercent: bottomY };
  }
  const stepX =
    totalOnTile === 2
      ? 2.2
      : totalOnTile === 3
        ? 1.75
        : totalOnTile === 4
          ? 1.45
          : 1.2;
  const dx = (slotIndex - (totalOnTile - 1) / 2) * stepX;
  return {
    xPercent: centerX + dx,
    yPercent: bottomY,
  };
}

function TileIcon({ tile }: { tile: BankTileDefinition }) {
  switch (tile.kind) {
    case 'start':
      return (
        <div className="flex items-center gap-0.5 text-emerald-300">
          <Flag className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
        </div>
      );
    case 'jail':
      return (
        <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-md border border-slate-400/50 bg-slate-900/80 flex items-center justify-around px-0.5">
          <span className="w-[1.5px] h-full bg-slate-300/70" />
          <span className="w-[1.5px] h-full bg-slate-300/70" />
          <span className="w-[1.5px] h-full bg-slate-300/70" />
        </div>
      );
    case 'parking':
      return <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />;
    case 'goto-jail':
      return <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-400" />;
    case 'chance':
      return (
        <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-md bg-amber-400/20 border border-amber-400/55 flex items-center justify-center text-[11px] sm:text-xs font-display font-extrabold text-amber-300 leading-none">
          ؟
        </span>
      );
    case 'chest':
      return <Gift className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-300" />;
    case 'tax':
      return <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-300" />;
    case 'station':
      if (tile.name.includes('مطار')) {
        return <Plane className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-200" />;
      }
      if (tile.name.includes('ميناء')) {
        return <Anchor className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-200" />;
      }
      return <Train className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-200" />;
    case 'utility':
      return tile.name.includes('كهرباء') ? (
        <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-yellow-300" />
      ) : (
        <Droplets className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-300" />
      );
    default:
      return null;
  }
}

export function BankAlHazGame({
  room,
  game,
  players,
  currentPlayerId,
  isHost,
  onRollDice,
  onPayJailBail,
  onBuyProperty,
  onBuildProperty,
  onSellBuilding,
  onToggleMortgage,
  onProposeTrade,
  onRespondTrade,
  onCancelTrade,
  onEndTurn,
  onDeclareBankruptcy,
  onRestartGame,
  onReturnToLobby,
}: BankAlHazGameProps) {
  const [visualPositions, setVisualPositions] = useState<Record<string, number>>(
    () => ({ ...game.positions }),
  );
  const [isRollingAnim, setIsRollingAnim] = useState(false);
  const [displayDice, setDisplayDice] = useState<[number, number]>(
    () => game.lastMove?.dice ?? [3, 4],
  );
  const [inspectedTileIndex, setInspectedTileIndex] = useState<number | null>(null);
  const [isActionBusy, setIsActionBusy] = useState(false);
  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [tradeTargetId, setTradeTargetId] = useState<string | null>(null);
  const [confirmBankruptcy, setConfirmBankruptcy] = useState(false);
  const lastAnimatedMoveIdRef = useRef<string | null>(game.lastMove?.id ?? null);
  const deedPanelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!confirmBankruptcy) return;
    const timer = window.setTimeout(() => setConfirmBankruptcy(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmBankruptcy]);

  const openTileDeed = (tileIndex: number) => {
    sound.click();
    setInspectedTileIndex(tileIndex);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.requestAnimationFrame(() => {
        deedPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  };

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const playerColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    game.turnOrder.forEach((pid, idx) => {
      map[pid] = BANK_PLAYER_TOKEN_COLORS[idx % BANK_PLAYER_TOKEN_COLORS.length];
    });
    return map;
  }, [game.turnOrder]);

  // Animate dice roll + step-by-step pawn hopping whenever a new move lands
  useEffect(() => {
    const move = game.lastMove;
    if (!move || move.id === lastAnimatedMoveIdRef.current) {
      setVisualPositions((prev) => {
        const synced = { ...prev };
        for (const [pid, pos] of Object.entries(game.positions)) {
          if (synced[pid] === undefined) synced[pid] = pos;
        }
        return synced;
      });
      return;
    }

    lastAnimatedMoveIdRef.current = move.id;
    setIsRollingAnim(true);
    setDisplayDice(move.dice);

    const timers: number[] = [];

    timers.push(
      window.setTimeout(() => {
        setIsRollingAnim(false);
        if (move.tone === 'good' || move.cardDrawn) {
          sound.reveal();
        }
      }, 460),
    );

    const startTile = move.fromTile;
    const endTile = move.toTile;
    const steps: number[] = [];

    if (!move.sentToJail && startTile !== endTile) {
      const diceSteps = move.dice[0] + move.dice[1];
      const forwardDist = (endTile - startTile + BANK_BOARD_SIZE) % BANK_BOARD_SIZE;
      if (forwardDist > 0 && forwardDist <= diceSteps && forwardDist <= 12) {
        for (let s = 1; s <= forwardDist; s++) {
          steps.push((startTile + s) % BANK_BOARD_SIZE);
        }
      } else {
        steps.push(endTile);
      }
    } else {
      steps.push(endTile);
    }

    steps.forEach((tileIdx, stepNum) => {
      timers.push(
        window.setTimeout(() => {
          setVisualPositions((prev) => ({
            ...prev,
            [move.playerId]: tileIdx,
          }));
        }, 420 + stepNum * 115),
      );
    });

    timers.push(
      window.setTimeout(() => {
        setVisualPositions({ ...game.positions });
      }, 480 + steps.length * 115 + 120),
    );

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [game.lastMove, game.positions]);

  const activePlayerId = getActiveBankTurnPlayerId(room, game);
  const activePlayer = activePlayerId ? playerMap[activePlayerId] : null;
  const isMyTurn = game.phase === 'playing' && activePlayerId === currentPlayerId;
  const activeIsBot = isAutomatedPlayer(activePlayer);

  const myCash = game.cash[currentPlayerId] ?? 0;
  const myPos = game.positions[currentPlayerId] ?? 0;
  const myJailTurns = game.jailTurns[currentPlayerId] ?? 0;
  const myCurrentTile = getBankTile(myPos);
  const myCurrentTileProp = game.properties[String(myPos)];
  const amIBankrupt = Boolean(game.bankruptIds[currentPlayerId]);

  const canBuyCurrentTile =
    isMyTurn &&
    game.turnStage === 'action' &&
    isBuyableTile(myCurrentTile) &&
    Boolean(myCurrentTile.price) &&
    !myCurrentTileProp &&
    myCash >= (myCurrentTile.price ?? 0);

  const canPayBail =
    isMyTurn &&
    game.turnStage === 'roll' &&
    myJailTurns > 0 &&
    myCash >= BANK_JAIL_BAIL;

  const isInDebt = isMyTurn && myCash < 0;

  const activeOpponentsCount = useMemo(
    () =>
      game.turnOrder.filter(
        (pid) =>
          pid !== currentPlayerId &&
          !game.bankruptIds[pid] &&
          Boolean(playerMap[pid]),
      ).length,
    [game.turnOrder, game.bankruptIds, playerMap, currentPlayerId],
  );

  const canOpenTrade =
    game.phase === 'playing' &&
    !amIBankrupt &&
    !game.pendingTrade &&
    activeOpponentsCount > 0;

  // Group players standing on each visual tile for clean bottom-edge row placement
  const tileOccupants = useMemo(() => {
    const map: Record<number, string[]> = {};
    for (const pid of game.turnOrder) {
      if (game.bankruptIds[pid] || !playerMap[pid]) continue;
      const pos = visualPositions[pid] ?? game.positions[pid] ?? 0;
      if (!map[pos]) map[pos] = [];
      map[pos].push(pid);
    }
    return map;
  }, [game.turnOrder, game.bankruptIds, game.positions, playerMap, visualPositions]);

  const myOwnedTileIndices = useMemo(() => {
    return Object.entries(game.properties ?? {})
      .filter(([, prop]) => prop.ownerId === currentPlayerId)
      .map(([idxStr]) => Number(idxStr))
      .sort((a, b) => a - b);
  }, [game.properties, currentPlayerId]);

  const rankedPlayers = useMemo(() => {
    return game.turnOrder
      .map((pid) => playerMap[pid])
      .filter((p): p is Player => Boolean(p))
      .sort((a, b) => {
        const aBankrupt = Boolean(game.bankruptIds[a.id]);
        const bBankrupt = Boolean(game.bankruptIds[b.id]);
        if (aBankrupt !== bBankrupt) return aBankrupt ? 1 : -1;
        return computeBankNetWorth(game, b.id) - computeBankNetWorth(game, a.id);
      });
  }, [game, playerMap]);

  const inspectedTile =
    inspectedTileIndex !== null ? getBankTile(inspectedTileIndex) : null;
  const inspectedProp = inspectedTile
    ? game.properties[String(inspectedTile.index)]
    : undefined;
  const inspectedOwner = inspectedProp ? playerMap[inspectedProp.ownerId] : null;
  const inspectedOwnerColor = inspectedProp
    ? playerColorMap[inspectedProp.ownerId] ?? '#F59E0B'
    : null;
  const inspectedGroupTheme =
    inspectedTile && inspectedTile.colorGroup
      ? BANK_GROUP_THEMES[inspectedTile.colorGroup]
      : null;
  const inspectedBuildBlocked =
    inspectedTile && inspectedProp && inspectedProp.ownerId === currentPlayerId
      ? getBuildBlockedReason(game, currentPlayerId, inspectedTile.index)
      : null;
  const inspectedHasGroupBuildings = inspectedTile
    ? hasBuildingsInColorGroup(game, inspectedTile)
    : false;

  const runSafeAction = async (fn: () => Promise<void> | void) => {
    if (isActionBusy) return;
    setIsActionBusy(true);
    try {
      await fn();
    } finally {
      window.setTimeout(() => setIsActionBusy(false), 260);
    }
  };

  const openTradeWith = (targetPid?: string | null) => {
    sound.click();
    setTradeTargetId(targetPid ?? null);
    setTradeModalOpen(true);
  };

  // ---------------- VICTORY VIEW ----------------
  if (game.phase === 'finished') {
    const winner = game.winnerId ? playerMap[game.winnerId] : rankedPlayers[0];
    const podiumEntries: PodiumEntry[] = rankedPlayers.map((p) => {
      const bankrupt = Boolean(game.bankruptIds[p.id]);
      const worth = computeBankNetWorth(game, p.id);
      const ownedCount = Object.values(game.properties ?? {}).filter(
        (pr) => pr.ownerId === p.id,
      ).length;
      return {
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        isBot: p.isBot,
        score: bankrupt ? -100000 : worth,
        scoreText: bankrupt ? 'إفلاس' : worth.toLocaleString('ar-EG'),
        subtitle: bankrupt
          ? 'خارج المنافسة'
          : `نقداً ${(game.cash[p.id] ?? 0).toLocaleString('ar-EG')} · ${ownedCount} عقار`,
      };
    });

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <WinnerPodium
          title={winner ? `الفائز: ${winner.name}` : 'انتهت جولة بنك الحظ!'}
          subtitle={
            winner
              ? `إجمالي الثروة: ${computeBankNetWorth(game, winner.id).toLocaleString('ar-EG')} عملة`
              : undefined
          }
          entries={podiumEntries}
          currentPlayerId={currentPlayerId}
          isHost={isHost}
          playAgainLabel="جولة جديدة"
          lobbyLabel="العودة للّوبي"
          onPlayAgain={() => void runSafeAction(onRestartGame)}
          onReturnToLobby={onReturnToLobby}
        />
      </div>
    );
  }

  const pendingTrade = game.pendingTrade ?? null;
  const tradeFromPlayer = pendingTrade ? playerMap[pendingTrade.fromPlayerId] : null;
  const tradeToPlayer = pendingTrade ? playerMap[pendingTrade.toPlayerId] : null;

  // ---------------- ACTIVE GAME BOARD VIEW ----------------
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1460px] mx-auto px-2.5 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-4"
    >
      {/* Top Compact Status Header */}
      <header className="rounded-3xl bg-[#15171E] border border-white/[0.08] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0">
            <Landmark className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display font-extrabold text-lg sm:text-xl text-white">
                بنك الحظ
              </h1>
              <span className="text-xs text-slate-400 tabular-nums">
                · غرفة {room.code}
                {game.maxTurns > 0
                  ? ` · الدور ${Math.min(game.turnCount + 1, game.maxTurns)} / ${game.maxTurns}`
                  : ` · الدور ${game.turnCount + 1}`}
              </span>
            </div>
            <p className="text-xs text-slate-300 truncate">
              {activePlayer ? (
                <>
                  الدور الآن:{' '}
                  <span className="font-bold text-amber-300">{activePlayer.name}</span>
                  {activeIsBot ? ' (بوت يلعب تلقائياً)' : isMyTurn ? ' (دورك الآن!)' : ''}
                </>
              ) : (
                'جاري التحميل...'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 flex-wrap">
          <div className="text-left sm:text-right tabular-nums">
            <p className="text-[11px] text-slate-400">رصيدك الحالي</p>
            <p
              className={`font-mono font-extrabold text-base sm:text-lg ${
                myCash < 0 ? 'text-rose-400' : 'text-amber-300'
              }`}
            >
              {myCash.toLocaleString('ar-EG')}
            </p>
          </div>

          {!amIBankrupt && activeOpponentsCount > 0 && (
            <button
              type="button"
              disabled={!canOpenTrade}
              onClick={() => openTradeWith(null)}
              className="min-h-[42px] px-3.5 rounded-2xl bg-amber-400/15 border border-amber-400/40 hover:bg-amber-400/25 disabled:opacity-45 text-amber-200 text-xs font-display font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>عقد صفقة</span>
            </button>
          )}
        </div>
      </header>

      {/* Active Trade Banner (Live Synced Across All Players) */}
      <AnimatePresence>
        {pendingTrade && tradeFromPlayer && tradeToPlayer && (
          <motion.section
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            aria-label="عرض صفقة جارية"
            className="rounded-3xl bg-[#15171E] border border-amber-400/45 p-4 sm:p-5 shadow-lg shadow-black/30 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
                  <ArrowLeftRight className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-sm sm:text-base text-white">
                    {pendingTrade.toPlayerId === currentPlayerId
                      ? `عرض صفقة لك من ${tradeFromPlayer.name}`
                      : pendingTrade.fromPlayerId === currentPlayerId
                        ? `عرض صفقة مرسل إلى ${tradeToPlayer.name}`
                        : `صفقة قيد التفاوض: ${tradeFromPlayer.name} ↔ ${tradeToPlayer.name}`}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {pendingTrade.toPlayerId === currentPlayerId
                      ? 'راجع تفاصيل التبادل ثم قرر القبول أو الرفض'
                      : isAutomatedPlayer(tradeToPlayer)
                        ? `بانتظار تقييم ${tradeToPlayer.name} للصفقة...`
                        : `بانتظار رد ${tradeToPlayer.name}...`}
                  </p>
                </div>
              </div>

              {pendingTrade.toPlayerId === currentPlayerId && (
                <div className="flex items-center gap-2 shrink-0">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    disabled={isActionBusy}
                    onClick={() => void runSafeAction(() => onRespondTrade(true))}
                    className="min-h-[42px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#061310] font-display font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>قبول الصفقة</span>
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    disabled={isActionBusy}
                    onClick={() => void runSafeAction(() => onRespondTrade(false))}
                    className="min-h-[42px] px-4 rounded-xl bg-rose-500/20 border border-rose-400/50 hover:bg-rose-500/30 text-rose-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    <span>رفض الصفقة</span>
                  </motion.button>
                </div>
              )}

              {pendingTrade.fromPlayerId === currentPlayerId && (
                <button
                  type="button"
                  disabled={isActionBusy}
                  onClick={() => void runSafeAction(onCancelTrade)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/12 text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  سحب العرض
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl bg-[#0F1117] border border-white/[0.07] p-3 space-y-1.5">
                <p className="font-bold text-emerald-300">
                  يقدم {tradeFromPlayer.name}:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {pendingTrade.offerCash > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 font-mono font-bold tabular-nums">
                      +{pendingTrade.offerCash} نقداً
                    </span>
                  )}
                  {pendingTrade.offerPropertyIndices.map((idx) => {
                    const t = getBankTile(idx);
                    const prop = game.properties[String(idx)];
                    const hex = t.colorGroup ? BANK_GROUP_THEMES[t.colorGroup].hex : '#94A3B8';
                    return (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-lg bg-[#15171E] border border-white/10 text-slate-100 inline-flex items-center gap-1.5"
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: hex }}
                        />
                        <span>
                          {t.name}
                          {prop?.mortgaged ? ' (مجمّد)' : ''}
                        </span>
                      </span>
                    );
                  })}
                  {pendingTrade.offerCash === 0 &&
                    pendingTrade.offerPropertyIndices.length === 0 && (
                      <span className="text-slate-500">لا شيء</span>
                    )}
                </div>
              </div>

              <div className="rounded-2xl bg-[#0F1117] border border-white/[0.07] p-3 space-y-1.5">
                <p className="font-bold text-amber-300">
                  مقابل من {tradeToPlayer.name}:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {pendingTrade.requestCash > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-amber-400/15 border border-amber-400/30 text-amber-200 font-mono font-bold tabular-nums">
                      +{pendingTrade.requestCash} نقداً
                    </span>
                  )}
                  {pendingTrade.requestPropertyIndices.map((idx) => {
                    const t = getBankTile(idx);
                    const prop = game.properties[String(idx)];
                    const hex = t.colorGroup ? BANK_GROUP_THEMES[t.colorGroup].hex : '#94A3B8';
                    return (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-lg bg-[#15171E] border border-white/10 text-slate-100 inline-flex items-center gap-1.5"
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: hex }}
                        />
                        <span>
                          {t.name}
                          {prop?.mortgaged ? ' (مجمّد)' : ''}
                        </span>
                      </span>
                    );
                  })}
                  {pendingTrade.requestCash === 0 &&
                    pendingTrade.requestPropertyIndices.length === 0 && (
                      <span className="text-slate-500">لا شيء</span>
                    )}
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Main 2-Column Stage: Left Square Board + Right Controls/Deed/Players/Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Square 11x11 Board */}
        <section
          aria-label="لوحة بنك الحظ"
          className="lg:col-span-8 rounded-3xl bg-gradient-to-br from-[#0A1328] via-[#070E1E] to-[#0C1732] border-2 border-amber-400/35 p-2 sm:p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.72)]"
        >
          <div className="flex items-center justify-between gap-2 px-1 pb-2 text-[11px] text-slate-400 xl:hidden">
            <span>اسحب اللوحة أفقياً لاستعراض كامل المدن</span>
            <span className="text-amber-300/90 font-semibold">اضغط أي خانة للتفاصيل</span>
          </div>
          <div className="overflow-x-auto scroll-smooth overscroll-x-contain pb-1.5">
            <div
              dir="ltr"
              style={{
                gridTemplateColumns: 'repeat(11, minmax(0, 1fr))',
                gridTemplateRows: 'repeat(11, minmax(0, 1fr))',
              }}
              className="relative aspect-[11/11.5] w-full min-w-[780px] xl:min-w-0 max-w-[920px] mx-auto grid gap-[3px] sm:gap-1 select-none rounded-2xl bg-amber-500/10 p-[3px] sm:p-1.5 border border-amber-400/25"
            >
              {/* 40 Perimeter Tiles */}
              {BANK_TILES.map((tile) => {
                const prop = game.properties[String(tile.index)];
                const ownerPlayer = prop ? playerMap[prop.ownerId] : null;
                const ownerColor = prop ? playerColorMap[prop.ownerId] : null;
                const groupTheme = tile.colorGroup
                  ? BANK_GROUP_THEMES[tile.colorGroup]
                  : null;
                const isSelected = inspectedTile?.index === tile.index;
                const isActivePlayerHere =
                  activePlayerId !== null &&
                  (visualPositions[activePlayerId] ?? game.positions[activePlayerId]) ===
                    tile.index;

                const tileSurfaceClass =
                  tile.kind === 'start'
                    ? 'bg-gradient-to-br from-emerald-950/90 via-[#102438] to-[#0D1A2E] border-emerald-400/45'
                    : tile.kind === 'parking'
                      ? 'bg-gradient-to-br from-amber-950/75 via-[#18223A] to-[#0D162B] border-amber-400/45'
                      : tile.kind === 'goto-jail'
                        ? 'bg-gradient-to-br from-rose-950/75 via-[#192038] to-[#0D162B] border-rose-400/45'
                        : tile.kind === 'jail'
                          ? 'bg-gradient-to-br from-slate-800/90 via-[#152038] to-[#0D1528] border-amber-400/35'
                          : tile.kind === 'chance'
                            ? 'bg-gradient-to-b from-amber-500/14 via-[#111C33] to-[#0C1528] border-amber-400/25 hover:border-amber-400/50'
                            : tile.kind === 'chest'
                              ? 'bg-gradient-to-b from-sky-500/14 via-[#111C33] to-[#0C1528] border-sky-400/25 hover:border-sky-400/50'
                              : tile.kind === 'tax'
                                ? 'bg-gradient-to-b from-rose-500/14 via-[#111C33] to-[#0C1528] border-rose-400/25 hover:border-rose-400/50'
                                : 'bg-gradient-to-b from-[#131F3A] to-[#0D162B] border-amber-300/15 hover:border-amber-400/45';

                return (
                  <button
                    key={tile.index}
                    type="button"
                    dir="rtl"
                    onClick={() => openTileDeed(tile.index)}
                    style={{
                      gridRow: tile.row + 1,
                      gridColumn: tile.col + 1,
                      boxShadow: ownerColor
                        ? `inset 0 0 0 2.5px ${ownerColor}`
                        : undefined,
                    }}
                    className={`relative rounded-lg sm:rounded-xl overflow-hidden flex flex-col justify-start text-center border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-red-400 ${tileSurfaceClass} ${
                      isSelected ? 'ring-2 ring-amber-400 z-10' : ''
                    } ${isActivePlayerHere ? 'brightness-115' : ''} ${
                      prop?.mortgaged ? 'opacity-65' : ''
                    }`}
                  >
                    {/* Color Group Top Header Bar + Crisp Emerald Houses / Red Hotel */}
                    {groupTheme && (
                      <div
                        className={`w-full h-2 sm:h-2.5 lg:h-3 ${groupTheme.barClass} border-b border-black/30 flex items-center justify-center gap-0.5 px-0.5 shrink-0`}
                      >
                        {prop && prop.level > 0 && prop.level < 4 && (
                          Array.from({ length: prop.level }).map((_, i) => (
                            <span
                              key={i}
                              className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-[2px] bg-emerald-400 border border-white shadow-xs flex items-center justify-center"
                            >
                              <span className="w-1 h-1 bg-white/80 rounded-[1px]" />
                            </span>
                          ))
                        )}
                        {prop && prop.level >= 4 && (
                          <span className="px-1 h-2 sm:h-2.5 rounded-[2px] bg-rose-600 border border-amber-200 shadow-xs flex items-center justify-center text-[6px] sm:text-[7px] font-extrabold text-white leading-none">
                            فندق
                          </span>
                        )}
                      </div>
                    )}

                    {/* Subtle Player-Colored Ownership Strip & Badge on Purchased Properties */}
                    {ownerColor && ownerPlayer && (
                      <div
                        className="w-full px-1 py-[1px] flex items-center justify-center gap-0.5 text-[7.5px] sm:text-[8.5px] font-display font-extrabold text-[#070D19] shrink-0 shadow-xs"
                        style={{ backgroundColor: ownerColor }}
                        title={`ملك ${ownerPlayer.name}`}
                      >
                        <span aria-hidden="true" className="leading-none">
                          {getAvatarById(ownerPlayer.avatarId).emoji}
                        </span>
                        <span className="truncate leading-none">
                          {ownerPlayer.name.split(' ')[0]}
                        </span>
                      </div>
                    )}

                    {/* Tile Content — bottom edge strip reserved exclusively for player pawns */}
                    <div
                      className={`flex-1 w-full flex flex-col items-center justify-between px-0.5 sm:px-1 pb-[15px] sm:pb-[18px] min-h-0 ${
                        groupTheme ? 'pt-0.5 sm:pt-1' : 'pt-1 sm:pt-1.5'
                      }`}
                    >
                      {!groupTheme && (
                        <div className="shrink-0">
                          <TileIcon tile={tile} />
                        </div>
                      )}

                      <div className="w-full min-w-0 my-auto flex items-center justify-center">
                        <span className="block w-full text-center text-[10px] sm:text-[10.5px] xl:text-[11.5px] font-display font-extrabold text-white leading-[1.18] whitespace-normal [word-break:normal] [overflow-wrap:normal] px-0.5">
                          {tile.shortName}
                        </span>
                      </div>

                      {tile.kind === 'start' && (
                        <span className="text-[9.5px] sm:text-[10.5px] font-mono font-extrabold text-emerald-300 tabular-nums leading-none shrink-0">
                          +٢٠٠
                        </span>
                      )}
                      {tile.kind === 'parking' && game.parkingPot > 0 && (
                        <span className="text-[9.5px] sm:text-[10.5px] font-mono font-extrabold text-amber-300 tabular-nums leading-none shrink-0">
                          +{game.parkingPot}
                        </span>
                      )}
                      {tile.price && (
                        <span
                          className={`text-[9.5px] sm:text-[11px] font-mono font-extrabold tabular-nums leading-none px-1 rounded shrink-0 ${
                            prop?.mortgaged
                              ? 'text-rose-300 bg-rose-500/15'
                              : 'text-amber-300'
                          }`}
                        >
                          {prop?.mortgaged ? 'مجمّد' : tile.price}
                        </span>
                      )}
                      {tile.taxAmount && (
                        <span className="text-[9.5px] sm:text-[10.5px] font-mono font-extrabold text-rose-300 tabular-nums leading-none shrink-0">
                          -{tile.taxAmount}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}

              {/* Center 9x9 Tabletop Arena */}
              <div
                dir="rtl"
                style={{ gridRow: '2 / 11', gridColumn: '2 / 11' }}
                className="rounded-xl sm:rounded-2xl bg-[radial-gradient(circle_at_center,#142548_0%,#0B152C_62%,#081022_100%)] border border-amber-400/35 ring-1 ring-inset ring-amber-300/10 p-3 sm:p-6 flex flex-col items-center justify-between gap-2.5 sm:gap-4 overflow-hidden relative"
              >
              {/* Subtle Royal Geometric Filigree Crest inspired by classic Bank Al-Haz */}
              <svg
                aria-hidden="true"
                viewBox="0 0 200 200"
                className="pointer-events-none absolute inset-0 m-auto w-[78%] h-[78%] text-amber-300 opacity-[0.07]"
              >
                <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeWidth="1.2" />
                <circle cx="100" cy="100" r="68" fill="none" stroke="currentColor" strokeWidth="0.9" strokeDasharray="4 4" />
                <polygon points="100,14 125,75 186,100 125,125 100,186 75,125 14,100 75,75" fill="none" stroke="currentColor" strokeWidth="1.1" />
                <polygon points="100,26 118,82 174,100 118,118 100,174 82,118 26,100 82,82" fill="none" stroke="currentColor" strokeWidth="0.8" />
              </svg>

              {/* Top Center Brand Emblem + Parking Pot */}
              <div className="w-full flex items-center justify-between gap-2 z-10">
                <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold text-amber-300 bg-amber-400/10 border border-amber-400/25 rounded-full px-2.5 py-0.5">
                  <Coins className="w-3.5 h-3.5 shrink-0" />
                  <span className="tabular-nums">صندوق الاستراحة: {game.parkingPot}</span>
                </div>

                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#091224]/80 border border-amber-400/30 text-[11px] font-display font-extrabold text-amber-300 tracking-wide">
                  <Landmark className="w-3 h-3" />
                  <span>بنك الحظ</span>
                </span>

                {game.lastMove?.isDoubles ? (
                  <span className="text-[10px] sm:text-xs font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 rounded-full px-2 py-0.5">
                    دبل متطابق!
                    {game.consecutiveDoubles > 0 && ` (${game.consecutiveDoubles}/3)`}
                  </span>
                ) : (
                  <span className="hidden sm:block text-[10px] text-slate-400 tabular-nums">
                    الدور {game.turnCount + 1}
                  </span>
                )}
              </div>

              {/* Dual Animated Dice + Active Event Banner */}
              <div className="flex flex-col items-center gap-2 sm:gap-3 w-full z-10">
                <div className="flex items-center justify-center gap-3 sm:gap-4" dir="ltr">
                  <DieFace value={displayDice[0]} rolling={isRollingAnim} />
                  <DieFace value={displayDice[1]} rolling={isRollingAnim} />
                </div>

                <AnimatePresence mode="wait">
                  {game.lastMove?.cardDrawn ? (
                    <motion.div
                      key={`${game.lastMove.id}_card`}
                      initial={{ opacity: 0, scale: 0.92, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className={`w-full max-w-sm rounded-2xl p-2.5 sm:p-3.5 border text-center space-y-1 ${
                        game.lastMove.cardDrawn.deck === 'chance'
                          ? 'bg-amber-400/12 border-amber-400/45'
                          : 'bg-sky-400/12 border-sky-400/45'
                      }`}
                    >
                      <p className="text-[10px] sm:text-xs font-bold text-amber-300">
                        {game.lastMove.cardDrawn.deck === 'chance'
                          ? 'كارت الحظ'
                          : 'صندوق المفاجآت'}{' '}
                        · {game.lastMove.cardDrawn.title}
                      </p>
                      <p className="text-[11px] sm:text-xs text-slate-100 leading-relaxed">
                        {game.lastMove.cardDrawn.description}
                      </p>
                    </motion.div>
                  ) : game.lastMove ? (
                    <motion.div
                      key={game.lastMove.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className={`w-full max-w-sm rounded-2xl px-3 py-2 sm:py-2.5 border text-center text-[11px] sm:text-xs leading-relaxed ${
                        game.lastMove.tone === 'good'
                          ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-100'
                          : game.lastMove.tone === 'bad'
                            ? 'bg-rose-500/10 border-rose-400/35 text-rose-100'
                            : 'bg-white/[0.04] border-white/10 text-slate-200'
                      }`}
                    >
                      {game.lastMove.summary}
                    </motion.div>
                  ) : (
                    <p className="text-xs sm:text-sm text-slate-300 text-center">
                      ارمِ الزهر لبدء رحلة الصفقات وبناء إمبراطوريتك!
                    </p>
                  )}
                </AnimatePresence>
              </div>

              {/* Action Controls Dock inside Board Center */}
              <div className="w-full flex flex-col items-center gap-2 z-10">
                {isMyTurn ? (
                  <>
                    {isInDebt ? (
                      <div className="flex flex-col items-center gap-2 w-full">
                        {confirmBankruptcy ? (
                          <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-rose-500/15 border border-rose-400/50 p-2">
                            <span className="text-xs font-bold text-rose-200 px-1">
                              تأكيد إعلان الإفلاس؟
                            </span>
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              disabled={isActionBusy}
                              onClick={() => {
                                setConfirmBankruptcy(false);
                                void runSafeAction(onDeclareBankruptcy);
                              }}
                              className="min-h-[36px] px-3.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ShieldAlert className="w-3.5 h-3.5" />
                              <span>نعم، إعلان الإفلاس</span>
                            </motion.button>
                            <button
                              type="button"
                              onClick={() => setConfirmBankruptcy(false)}
                              className="min-h-[36px] px-3 rounded-xl bg-[#0F1117] border border-white/15 text-slate-200 hover:text-white text-xs font-semibold cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            disabled={isActionBusy}
                            onClick={() => {
                              sound.click();
                              setConfirmBankruptcy(true);
                            }}
                            className="min-h-[44px] px-5 rounded-2xl bg-rose-500/20 border border-rose-400/60 hover:bg-rose-500/30 text-rose-200 font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <ShieldAlert className="w-4 h-4" />
                            <span>إعلان الإفلاس</span>
                          </motion.button>
                        )}
                        <p className="text-[11px] text-rose-300 text-center leading-relaxed">
                          رصيدك سالب ({myCash}) — قم ببيع مبانيك أو تجميد عقاراتك للبنك أو اعقد صفقة، أو أعلن الإفلاس.
                        </p>
                      </div>
                    ) : (
                      <>
                        {game.turnStage === 'roll' && (
                          <div className="flex flex-col items-center gap-1.5 w-full">
                            <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.96 }}
                                disabled={isActionBusy || isRollingAnim}
                                onClick={() => void runSafeAction(onRollDice)}
                                className="min-h-[44px] sm:min-h-[48px] px-5 sm:px-7 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:opacity-50 text-white font-display font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-[#C81E2B]/25 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Dices className="w-4 h-4 sm:w-5 sm:h-5" />
                                <span>
                                  {myJailTurns > 0 ? 'ارمِ للخروج من السجن' : 'ارمِ الزهر'}
                                </span>
                              </motion.button>

                              {canPayBail && (
                                <motion.button
                                  type="button"
                                  whileTap={{ scale: 0.96 }}
                                  disabled={isActionBusy}
                                  onClick={() => void runSafeAction(onPayJailBail)}
                                  className="min-h-[44px] sm:min-h-[48px] px-4 rounded-2xl bg-[#1B171D] border border-amber-400/40 hover:bg-amber-400/15 text-amber-200 font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Lock className="w-3.5 h-3.5" />
                                  <span>دفع كفالة ({BANK_JAIL_BAIL})</span>
                                </motion.button>
                              )}
                            </div>

                            {myJailTurns > 0 && (
                              <p className="text-[11px] text-amber-200/90 text-center tabular-nums">
                                في السجن · محاولات الدبل المتبقية: {myJailTurns} من ٣
                              </p>
                            )}
                          </div>
                        )}

                        {game.turnStage === 'action' && (
                          <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                            {canBuyCurrentTile && (
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.96 }}
                                disabled={isActionBusy}
                                onClick={() => void runSafeAction(onBuyProperty)}
                                className="min-h-[44px] px-4 sm:px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#061310] font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-md shadow-emerald-500/20 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Home className="w-4 h-4" />
                                <span>
                                  شراء {myCurrentTile.shortName} ({myCurrentTile.price})
                                </span>
                              </motion.button>
                            )}

                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              disabled={isActionBusy}
                              onClick={() => void runSafeAction(onEndTurn)}
                              className="min-h-[44px] px-5 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:opacity-50 text-white font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>
                                {game.hasPendingExtraRoll
                                  ? 'ارمِ مجدداً (دبل متطابق!)'
                                  : 'إنهاء الدور'}
                              </span>
                            </motion.button>
                          </div>
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <p className="text-xs sm:text-sm text-slate-300 text-center font-medium">
                    {activePlayer
                      ? activeIsBot
                        ? `${activePlayer.name} يحسب خطوته القادمة...`
                        : `بانتظار دور ${activePlayer.name}...`
                      : 'بانتظار اللاعب التالي...'}
                  </p>
                )}
              </div>
            </div>

            {/* Animated Player Pawns Overlay — Positioned neatly along bottom edge of each tile */}
            <div className="pointer-events-none absolute inset-0 z-20">
              {game.turnOrder.map((pid) => {
                const player = playerMap[pid];
                if (!player || game.bankruptIds[pid]) return null;
                const pos = visualPositions[pid] ?? game.positions[pid] ?? 0;
                const occupants = tileOccupants[pos] ?? [pid];
                const slot = Math.max(0, occupants.indexOf(pid));
                const tokenPos = getEdgeTokenPositionPercent(pos, slot, occupants.length);
                const avatar = getAvatarById(player.avatarId);
                const color = playerColorMap[pid] ?? '#F59E0B';
                const isTurnNow = pid === activePlayerId;
                const compactSize =
                  occupants.length >= 4
                    ? 'w-3.5 h-3.5 sm:w-[17px] sm:h-[17px] text-[8px] sm:text-[10px]'
                    : 'w-4 h-4 sm:w-[20px] sm:h-[20px] text-[9px] sm:text-[11px]';

                return (
                  <motion.div
                    key={pid}
                    animate={{
                      left: `${tokenPos.xPercent}%`,
                      top: `${tokenPos.yPercent}%`,
                      scale: isTurnNow ? 1.15 : 1,
                    }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    style={{
                      borderColor: color,
                      boxShadow: isTurnNow
                        ? `0 0 0 2px ${color}66, 0 2px 8px rgba(0,0,0,0.75)`
                        : '0 1px 5px rgba(0,0,0,0.75)',
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0B0C10] border-[1.5px] flex items-center justify-center leading-none ${compactSize}`}
                  >
                    <span aria-hidden="true">{avatar.emoji}</span>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
        </section>

        {/* Right Side Column: Title Deed ("سند ملكية"), Players Panel, My Properties, Live Log */}
        <aside className="lg:col-span-4 space-y-4">
          {/* Title Deed Inspector Card */}
          <section
            ref={deedPanelRef}
            aria-label="سند ملكية العقار"
            className="rounded-3xl bg-[#15171E] border border-white/[0.1] overflow-hidden shadow-xl"
          >
            {!inspectedTile ? (
              <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-base sm:text-lg text-white">
                    سند الملكية
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 mt-0.5 leading-relaxed">
                    اضغط على أي مدينة أو خانة في اللوحة لعرض سند الملكية والإيجارات.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openTileDeed(myCurrentTile.index)}
                  className="shrink-0 min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/35 hover:bg-amber-400/25 text-amber-200 font-bold text-xs cursor-pointer"
                >
                  خانتك ({myCurrentTile.shortName})
                </button>
              </div>
            ) : (
              <>
                {/* Colored Title Deed Header Banner */}
                <div
                  className={`relative px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/15 ${
                    inspectedGroupTheme
                      ? inspectedGroupTheme.barClass
                      : inspectedTile.kind === 'station'
                        ? 'bg-gradient-to-l from-slate-700 to-slate-800'
                        : inspectedTile.kind === 'utility'
                          ? 'bg-gradient-to-l from-cyan-700 to-sky-800'
                          : 'bg-gradient-to-l from-amber-600/80 to-amber-700/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] sm:text-xs font-bold text-white/90 uppercase tracking-wide">
                        {inspectedGroupTheme
                          ? `سند ملكية · مجموعة ${inspectedGroupTheme.label}`
                          : inspectedTile.kind === 'station'
                            ? 'سند ملكية · محطة نقل'
                            : inspectedTile.kind === 'utility'
                              ? 'سند ملكية · مرفق عام'
                              : 'بطاقة خانة'}
                      </p>
                      <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white leading-tight mt-0.5 drop-shadow-sm">
                        {inspectedTile.name}
                      </h2>
                      {inspectedTile.landmark && (
                        <p className="text-xs sm:text-sm text-white/90 font-medium mt-0.5">
                          المَعلم: {inspectedTile.landmark}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        sound.click();
                        setInspectedTileIndex(null);
                      }}
                      aria-label="إغلاق سند الملكية"
                      className="w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 border border-white/25 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Title Deed Body */}
                <div className="p-4 sm:p-5 space-y-3.5">
                  {isBuyableTile(inspectedTile) ? (
                    <div className="space-y-3 text-sm text-slate-200 tabular-nums">
                      {/* Price & Ownership Status Row */}
                      <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#0F1117] border border-white/[0.08] px-3.5 py-2.5">
                        <span className="text-xs sm:text-sm text-slate-400 font-semibold">
                          الحالة
                        </span>
                        {inspectedOwner && inspectedOwnerColor ? (
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3 h-3 rounded-full shrink-0 border border-white/40"
                              style={{ backgroundColor: inspectedOwnerColor }}
                            />
                            <span className="font-bold text-sm sm:text-base text-white truncate">
                              ملك {inspectedOwner.name}
                              {inspectedProp?.mortgaged ? ' (مجمّد)' : ''}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-bold text-xs sm:text-sm">
                            <span>متاحة للبيع</span>
                            {inspectedTile.price && (
                              <span className="font-mono font-extrabold">
                                · {inspectedTile.price.toLocaleString('ar-EG')}
                              </span>
                            )}
                          </span>
                        )}
                      </div>

                      {/* City Rent Schedule Table */}
                      {inspectedTile.kind === 'city' && inspectedTile.rents && (
                        <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] overflow-hidden divide-y divide-white/[0.06]">
                          {(() => {
                            const fullSetRent = Math.round(inspectedTile.rents[0] * 1.5);
                            const ownerHasFullSet =
                              inspectedProp &&
                              !inspectedProp.mortgaged &&
                              ownsFullColorGroup(game, inspectedProp.ownerId, inspectedTile);

                            const rows = [
                              {
                                label: 'الإيجار الأساسي',
                                value: inspectedTile.rents[0],
                                active:
                                  Boolean(inspectedProp) &&
                                  !inspectedProp?.mortgaged &&
                                  inspectedProp?.level === 0 &&
                                  !ownerHasFullSet,
                              },
                              {
                                label: 'المجموعة كاملة',
                                value: fullSetRent,
                                active:
                                  Boolean(inspectedProp) &&
                                  !inspectedProp?.mortgaged &&
                                  inspectedProp?.level === 0 &&
                                  Boolean(ownerHasFullSet),
                              },
                              {
                                label: '١ بيت',
                                value: inspectedTile.rents[1],
                                active:
                                  Boolean(inspectedProp) &&
                                  !inspectedProp?.mortgaged &&
                                  inspectedProp?.level === 1,
                              },
                              {
                                label: '٢ بيت',
                                value: inspectedTile.rents[2],
                                active:
                                  Boolean(inspectedProp) &&
                                  !inspectedProp?.mortgaged &&
                                  inspectedProp?.level === 2,
                              },
                              {
                                label: '٣ بيوت',
                                value: inspectedTile.rents[3],
                                active:
                                  Boolean(inspectedProp) &&
                                  !inspectedProp?.mortgaged &&
                                  inspectedProp?.level === 3,
                              },
                              {
                                label: 'فندق',
                                value: inspectedTile.rents[4],
                                active:
                                  Boolean(inspectedProp) &&
                                  !inspectedProp?.mortgaged &&
                                  inspectedProp?.level === 4,
                              },
                            ];

                            return rows.map((row) => (
                              <div
                                key={row.label}
                                className={`flex items-center justify-between px-3.5 py-2 transition-colors ${
                                  row.active
                                    ? 'bg-amber-400/15 text-amber-200 font-bold'
                                    : 'text-slate-200'
                                }`}
                              >
                                <span className="text-xs sm:text-sm">{row.label}</span>
                                <span className="font-mono font-extrabold text-sm sm:text-base text-white">
                                  {row.value.toLocaleString('ar-EG')}
                                </span>
                              </div>
                            ));
                          })()}

                          {inspectedTile.houseCost && (
                            <div className="flex items-center justify-between px-3.5 py-2.5 bg-white/[0.03] text-amber-300">
                              <span className="text-xs sm:text-sm font-bold">
                                تكلفة البيت / الفندق
                              </span>
                              <span className="font-mono font-extrabold text-sm sm:text-base">
                                {inspectedTile.houseCost.toLocaleString('ar-EG')}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Station Rent Schedule Table */}
                      {inspectedTile.kind === 'station' && (
                        <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] overflow-hidden divide-y divide-white/[0.06]">
                          {[
                            { label: 'محطة واحدة', value: BANK_STATION_RENTS[0] },
                            { label: 'محطتان', value: BANK_STATION_RENTS[1] },
                            { label: '٣ محطات', value: BANK_STATION_RENTS[2] },
                            { label: '٤ محطات', value: BANK_STATION_RENTS[3] },
                          ].map((row) => (
                            <div
                              key={row.label}
                              className="flex items-center justify-between px-3.5 py-2 text-slate-200"
                            >
                              <span className="text-xs sm:text-sm">{row.label}</span>
                              <span className="font-mono font-extrabold text-sm sm:text-base text-white">
                                {row.value.toLocaleString('ar-EG')}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Utility Rent Schedule Table */}
                      {inspectedTile.kind === 'utility' && (
                        <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] overflow-hidden divide-y divide-white/[0.06]">
                          <div className="flex items-center justify-between px-3.5 py-2.5 text-slate-200">
                            <span className="text-xs sm:text-sm">عند امتلاك مرفق واحد</span>
                            <span className="font-bold text-sm sm:text-base text-amber-300">
                              مجموع الزهر × ٦
                            </span>
                          </div>
                          <div className="flex items-center justify-between px-3.5 py-2.5 text-slate-200">
                            <span className="text-xs sm:text-sm">عند امتلاك المرفقين</span>
                            <span className="font-bold text-sm sm:text-base text-amber-300">
                              مجموع الزهر × ١٤
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Build / Sell Building / Freeze / Redeem buttons if I own this tile & it's my turn */}
                      {inspectedProp && inspectedProp.ownerId === currentPlayerId && isMyTurn && (
                        <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                          <div className="flex flex-wrap items-center gap-2">
                            {inspectedTile.kind === 'city' && inspectedTile.houseCost && (
                              <button
                                type="button"
                                disabled={
                                  isActionBusy ||
                                  !canBuildOnTile(game, currentPlayerId, inspectedTile.index)
                                }
                                onClick={() =>
                                  void runSafeAction(() =>
                                    onBuildProperty(inspectedTile.index),
                                  )
                                }
                                className="min-h-[40px] px-3.5 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:bg-slate-800 disabled:text-slate-400 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                              >
                                <Building2 className="w-4 h-4" />
                                <span>
                                  {inspectedBuildBlocked === 'max'
                                    ? 'فندق مكتمل'
                                    : inspectedBuildBlocked === 'monopoly'
                                      ? 'اجمع كل المجموعة للبناء'
                                      : inspectedBuildBlocked === 'frozen'
                                        ? 'استرد المجموعة أولاً'
                                        : inspectedBuildBlocked === 'uneven'
                                          ? 'ابنِ بقية المجموعة أولاً'
                                          : `بناء ${inspectedProp.level >= 3 ? 'فندق' : 'بيت'} (-${inspectedTile.houseCost})`}
                                </span>
                              </button>
                            )}

                            {inspectedTile.kind === 'city' &&
                              inspectedProp.level > 0 &&
                              inspectedTile.houseCost && (
                                <button
                                  type="button"
                                  disabled={
                                    isActionBusy ||
                                    !canSellBuildingOnTile(game, currentPlayerId, inspectedTile.index)
                                  }
                                  onClick={() =>
                                    void runSafeAction(() =>
                                      onSellBuilding(inspectedTile.index),
                                    )
                                  }
                                  className="min-h-[40px] px-3.5 rounded-xl bg-rose-500/15 border border-rose-400/35 hover:bg-rose-500/25 disabled:opacity-40 text-rose-200 font-semibold text-xs sm:text-sm whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                                >
                                  {canSellBuildingOnTile(game, currentPlayerId, inspectedTile.index)
                                    ? `بيع مبنى (+${getBuildingSellValue(inspectedTile)})`
                                    : 'بع الأعلى بالمجموعة أولاً'}
                                </button>
                              )}

                            <button
                              type="button"
                              disabled={
                                isActionBusy ||
                                (inspectedProp.mortgaged
                                  ? myCash < getUnmortgageCost(inspectedTile)
                                  : !canFreezeTile(game, currentPlayerId, inspectedTile.index))
                              }
                              onClick={() =>
                                void runSafeAction(() =>
                                  onToggleMortgage(inspectedTile.index),
                                )
                              }
                              className="min-h-[40px] px-3.5 rounded-xl bg-[#0F1117] border border-white/15 hover:border-amber-400/50 disabled:opacity-45 text-slate-200 font-semibold text-xs sm:text-sm whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                            >
                              {inspectedProp.mortgaged
                                ? `استرداد العقار (-${getUnmortgageCost(inspectedTile)})`
                                : inspectedHasGroupBuildings
                                  ? 'بع مباني المجموعة أولاً'
                                  : `تجميد العقار (+${getMortgageValue(inspectedTile)})`}
                            </button>
                          </div>

                          <p className="text-xs text-slate-400 leading-relaxed">
                            {inspectedProp.mortgaged
                              ? `العقار مسلّم للبنك مؤقتاً بدون إيجار. استرده مقابل ${getUnmortgageCost(inspectedTile)} لإعادة تفعيل الإيجار.`
                              : `تجميد العقار يعني تسليمه للبنك مؤقتاً مقابل +${getMortgageValue(inspectedTile)} (نصف السعر) مع إيقاف تحصيل الإيجار عنه حتى استرداده.`}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-200 leading-relaxed">
                      {inspectedTile.kind === 'start' &&
                        'كل مرور بنقطة البداية يمنحك +٢٠٠، والهبوط المباشر عليها يمنحك +١٠٠ إضافية.'}
                      {inspectedTile.kind === 'parking' &&
                        `استراحة مجانية تجمع كل الضرائب والغرامات — الرصيد الحالي: ${game.parkingPot}.`}
                      {inspectedTile.kind === 'tax' &&
                        `ضريبة بقيمة ${inspectedTile.taxAmount} تُضاف مباشرة إلى صندوق الاستراحة المجانية.`}
                      {inspectedTile.kind === 'jail' &&
                        `زيارة عادية للسجن، أو إقامة المسجونين حتى دفع كفالة ${BANK_JAIL_BAIL} أو رمي دبل خلال ٣ أدوار.`}
                      {inspectedTile.kind === 'goto-jail' &&
                        'ينقلك فوراً إلى السجن بدون مكافأة البداية.'}
                      {inspectedTile.kind === 'chance' &&
                        'اسحب كارت حظ مفاجئ: أرباح، رحلات، أو غرامات غير متوقعة!'}
                      {inspectedTile.kind === 'chest' &&
                        'صندوق مفاجآت يمنحك هدايا أو تحديات مالية من البنك واللاعبين.'}
                    </p>
                  )}
                </div>
              </>
            )}
          </section>

          {/* Players Financial Panel */}
          <section
            aria-label="أرصدة اللاعبين وممتلكاتهم"
            className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-white">اللاعبون والأرصدة</h2>
              <span className="text-xs text-slate-400 tabular-nums">
                {rankedPlayers.filter((p) => !game.bankruptIds[p.id]).length} نشطين
              </span>
            </div>

            <div className="space-y-2">
              {rankedPlayers.map((player) => {
                const avatar = getAvatarById(player.avatarId);
                const color = playerColorMap[player.id] ?? '#F59E0B';
                const cash = game.cash[player.id] ?? 0;
                const bankrupt = Boolean(game.bankruptIds[player.id]);
                const inJail = (game.jailTurns[player.id] ?? 0) > 0;
                const isTurn = player.id === activePlayerId;
                const ownedTiles = Object.entries(game.properties ?? {})
                  .filter(([, pr]) => pr.ownerId === player.id)
                  .map(([idx]) => getBankTile(Number(idx)));

                return (
                  <div
                    key={player.id}
                    className={`rounded-2xl p-3 border transition-colors ${
                      isTurn
                        ? 'bg-amber-400/10 border-amber-400/50'
                        : 'bg-[#0F1117] border-white/[0.06]'
                    } ${bankrupt ? 'opacity-50' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        <span
                          className={`w-8 h-8 rounded-xl ${avatar.bgClass} flex items-center justify-center text-base shrink-0`}
                        >
                          {avatar.emoji}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="font-bold text-sm text-white truncate">
                              {player.name}
                            </span>
                            {player.id === room.hostId && (
                              <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                            )}
                            {player.isBot && (
                              <Bot className="w-3 h-3 text-amber-300 shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400">
                            {bankrupt
                              ? 'مفلس'
                              : inJail
                                ? `في السجن (${game.jailTurns[player.id]} متبقي)`
                                : player.isBot
                                  ? `بوت · ${getBotDifficultyLabel(player.botDifficulty)}`
                                  : isTurn
                                    ? 'يلعب الآن'
                                    : getBankTile(game.positions[player.id] ?? 0).shortName}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {player.id !== currentPlayerId && !bankrupt && canOpenTrade && (
                          <button
                            type="button"
                            onClick={() => openTradeWith(player.id)}
                            title={`عرض صفقة على ${player.name}`}
                            className="px-2 py-1 rounded-lg bg-amber-400/12 border border-amber-400/30 hover:bg-amber-400/25 text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ArrowLeftRight className="w-3 h-3" />
                            <span>صفقة</span>
                          </button>
                        )}
                        <div className="text-left tabular-nums">
                          <p
                            className={`font-mono font-extrabold text-sm ${
                              bankrupt || cash < 0 ? 'text-rose-400' : 'text-amber-300'
                            }`}
                          >
                            {bankrupt ? 'إفلاس' : cash.toLocaleString('ar-EG')}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {ownedTiles.length} عقار
                          </p>
                        </div>
                      </div>
                    </div>

                    {ownedTiles.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap mt-2 pt-2 border-t border-white/[0.06]">
                        {ownedTiles.map((t) => {
                          const prop = game.properties[String(t.index)];
                          const hex = t.colorGroup
                            ? BANK_GROUP_THEMES[t.colorGroup].hex
                            : '#94A3B8';
                          return (
                            <button
                              key={t.index}
                              type="button"
                              onClick={() => openTileDeed(t.index)}
                              className={`text-[10px] px-1.5 py-0.5 rounded-md bg-[#15171E] border border-white/10 hover:border-amber-400/50 text-slate-200 inline-flex items-center gap-1 cursor-pointer ${
                                prop?.mortgaged ? 'line-through opacity-55' : ''
                              }`}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: hex }}
                              />
                              <span>{t.shortName}</span>
                              {prop && prop.level > 0 && (
                                <span className="text-amber-300 font-mono">
                                  {prop.level >= 4 ? '★' : prop.level}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* My Properties Quick Manager (with clear Freeze / Redeem & Even Build / Sell terms) */}
          {myOwnedTileIndices.length > 0 && (
            <section
              aria-label="إدارة عقاراتك"
              className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-bold text-sm text-white flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-amber-400" />
                  <span>إدارة عقاراتك</span>
                </h2>
                <span className="text-[11px] text-slate-400">
                  {isMyTurn ? 'بناء وتجميد واسترداد' : 'تُفعّل في دورك'}
                </span>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                التجميد يسلّم العقار للبنك مؤقتاً مقابل نصف السعر ويوقف الإيجار حتى استرداده.
              </p>

              <div className="space-y-1.5 max-h-56 overflow-y-auto pl-1">
                {myOwnedTileIndices.map((idx) => {
                  const tile = getBankTile(idx);
                  const prop = game.properties[String(idx)];
                  if (!prop) return null;
                  const canBuild = isMyTurn && canBuildOnTile(game, currentPlayerId, idx);
                  const canSellBld =
                    isMyTurn && canSellBuildingOnTile(game, currentPlayerId, idx);
                  const canFreeze = isMyTurn && canFreezeTile(game, currentPlayerId, idx);
                  const freezeBlockedByBuildings =
                    !prop.mortgaged && hasBuildingsInColorGroup(game, tile);
                  const rentNow = computeTileRent(game, idx, 7);

                  return (
                    <div
                      key={idx}
                      className="flex flex-col gap-1.5 px-3 py-2.5 rounded-xl bg-[#0F1117] border border-white/[0.06] text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openTileDeed(idx)}
                          className="text-right min-w-0 cursor-pointer"
                        >
                          <p className="font-bold text-white truncate">
                            {tile.name}{' '}
                            {prop.level > 0 && (
                              <span className="text-amber-300 font-mono">
                                ({prop.level >= 4 ? 'فندق' : `${prop.level} بيت`})
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-400 tabular-nums">
                            {prop.mortgaged
                              ? `مجمّد لدى البنك (بدون إيجار) · استرداد: ${getUnmortgageCost(tile)}`
                              : `الإيجار: ${rentNow}`}
                          </p>
                        </button>
                      </div>

                      {isMyTurn && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {canBuild && tile.houseCost && (
                            <button
                              type="button"
                              disabled={isActionBusy}
                              onClick={() =>
                                void runSafeAction(() => onBuildProperty(idx))
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[#C81E2B] hover:bg-[#DC2626] text-white font-bold text-[11px] whitespace-nowrap cursor-pointer"
                            >
                              +بناء (-{tile.houseCost})
                            </button>
                          )}

                          {canSellBld && tile.houseCost && (
                            <button
                              type="button"
                              disabled={isActionBusy}
                              onClick={() =>
                                void runSafeAction(() => onSellBuilding(idx))
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-400/35 hover:bg-rose-500/25 text-rose-200 font-semibold text-[11px] whitespace-nowrap cursor-pointer"
                            >
                              بيع مبنى (+{getBuildingSellValue(tile)})
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={
                              isActionBusy ||
                              (prop.mortgaged
                                ? myCash < getUnmortgageCost(tile)
                                : !canFreeze)
                            }
                            onClick={() =>
                              void runSafeAction(() => onToggleMortgage(idx))
                            }
                            title={
                              prop.mortgaged
                                ? `استرداد العقار مقابل ${getUnmortgageCost(tile)}`
                                : freezeBlockedByBuildings
                                  ? 'يجب بيع مباني المجموعة اللونية أولاً قبل التجميد'
                                  : `تسليم للبنك مؤقتاً مقابل +${getMortgageValue(tile)} وإيقاف الإيجار`
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/12 disabled:opacity-40 text-slate-200 font-semibold text-[11px] whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                          >
                            {prop.mortgaged
                              ? `استرداد العقار (-${getUnmortgageCost(tile)})`
                              : freezeBlockedByBuildings
                                ? 'بع المباني أولاً'
                                : `تجميد العقار (+${getMortgageValue(tile)})`}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Live Events Log */}
          <section
            aria-label="سجل أحداث اللعبة"
            className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-2.5"
          >
            <h2 className="font-display font-bold text-sm text-white flex items-center gap-1.5">
              <ScrollText className="w-4 h-4 text-amber-400" />
              <span>سجل الأحداث المباشر</span>
            </h2>
            <ul className="space-y-1.5 max-h-44 overflow-y-auto pl-1 text-xs">
              {(game.eventsLog ?? []).slice(0, 10).map((entry) => (
                <li
                  key={entry.id}
                  className={`px-3 py-2 rounded-xl border leading-relaxed ${
                    entry.tone === 'good'
                      ? 'bg-emerald-500/8 border-emerald-400/20 text-emerald-100'
                      : entry.tone === 'bad'
                        ? 'bg-rose-500/8 border-rose-400/20 text-rose-100'
                        : entry.tone === 'card'
                          ? 'bg-amber-400/10 border-amber-400/25 text-amber-100'
                          : 'bg-[#0F1117] border-white/[0.05] text-slate-300'
                  }`}
                >
                  {entry.text}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      {/* Trade Proposal Modal */}
      <BankTradeModal
        isOpen={tradeModalOpen}
        game={game}
        players={players}
        currentPlayerId={currentPlayerId}
        initialTargetPlayerId={tradeTargetId}
        onClose={() => setTradeModalOpen(false)}
        onSubmitTrade={onProposeTrade}
      />
    </motion.div>
  );
}
