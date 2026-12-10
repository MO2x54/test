import { useMemo, useState, type DragEvent } from 'react';
import {
  ArrowDownToLine,
  Bot,
  CheckCircle2,
  Crown,
  Eye,
  Hand,
  RotateCcw,
  Skull,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import {
  findShayebPairsInHand,
  getActiveShayebTurnPlayerId,
  getEffectiveShayebTurnStage,
  getShayebDonorPlayerId,
  sortShayebHand,
} from '../../lib/shayebEngine';
import { sound } from '../../lib/sound';
import type {
  Player,
  RoomState,
  ShayebCard,
  ShayebGameState,
  ShayebSuit,
} from '../../types/game';
import { WinnerPodium, type PodiumEntry } from '../WinnerPodium';

interface ShayebGameProps {
  room: RoomState;
  game: ShayebGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onDrawCard: (cardIndex: number) => Promise<void> | void;
  onDropPair: (cardIds: [string, string]) => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => void;
}

const SUIT_META: Record<
  ShayebSuit,
  { symbol: string; colorClass: string; label: string }
> = {
  spades: { symbol: '♠', colorClass: 'text-slate-900', label: 'بستوني' },
  hearts: { symbol: '♥', colorClass: 'text-rose-600', label: 'كبة' },
  diamonds: { symbol: '♦', colorClass: 'text-rose-600', label: 'ديناري' },
  clubs: { symbol: '♣', colorClass: 'text-slate-900', label: 'سباتي' },
};

function MiniFaceDownFan({
  count,
  highlightTone,
}: {
  count: number;
  highlightTone: 'turn' | 'donor' | 'default';
}) {
  if (count <= 0) return null;
  const visibleCards = Math.min(count, 8);
  const mid = (visibleCards - 1) / 2;

  return (
    <div
      className="flex items-center justify-center h-9 pt-1"
      aria-hidden="true"
    >
      <div className="flex items-center justify-center">
        {Array.from({ length: visibleCards }).map((_, idx) => {
          const offset = idx - mid;
          const rotateDeg = offset * 4.5;
          const liftPx = Math.abs(offset) * 0.9;
          return (
            <motion.span
              key={idx}
              initial={{ opacity: 0, scale: 0.7, y: -6 }}
              animate={{
                opacity: 1,
                scale: 1,
                y: liftPx,
                rotate: rotateDeg,
              }}
              transition={{ duration: 0.22, delay: idx * 0.015 }}
              style={{
                marginInlineStart: idx === 0 ? 0 : -11,
              }}
              className={`relative w-5 h-7 rounded-[5px] border shadow-sm flex items-center justify-center overflow-hidden ${
                highlightTone === 'donor'
                  ? 'bg-gradient-to-br from-[#2B1522] via-[#17213A] to-[#0B0E16] border-amber-300/75'
                  : highlightTone === 'turn'
                    ? 'bg-gradient-to-br from-[#2D1820] via-[#1B1E32] to-[#0C0F18] border-amber-400/65'
                    : 'bg-gradient-to-br from-[#231520] via-[#141A2B] to-[#0B0D14] border-white/25'
              }`}
            >
              <span
                className={`absolute inset-[2px] rounded-[3px] border ${
                  highlightTone === 'donor'
                    ? 'border-amber-300/45'
                    : 'border-amber-400/25'
                }`}
              />
              <svg
                viewBox="0 0 16 24"
                className="w-3 h-4 opacity-75"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M8 3.5L12.5 12L8 20.5L3.5 12L8 3.5Z"
                  stroke={highlightTone === 'donor' ? '#FCD34D' : '#F59E0B'}
                  strokeWidth="1.1"
                  strokeOpacity="0.65"
                />
                <circle
                  cx="8"
                  cy="12"
                  r="1.7"
                  fill="#C81E2B"
                  fillOpacity="0.85"
                />
              </svg>
            </motion.span>
          );
        })}
        {count > visibleCards && (
          <span className="mr-1.5 text-[10px] font-mono font-bold text-slate-300 tabular-nums">
            +{count - visibleCards}
          </span>
        )}
      </div>
    </div>
  );
}

function ShayebCardBackContent({ active }: { active: boolean }) {
  return (
    <span className="relative w-full h-full flex items-center justify-center overflow-hidden rounded-[10px]">
      {/* Subtle geometric lattice & playing-card ornamental filigree */}
      <svg
        viewBox="0 0 64 92"
        className="absolute inset-0 w-full h-full pointer-events-none"
        fill="none"
        aria-hidden="true"
      >
        {/* Inner double playing-card border */}
        <rect
          x="4"
          y="4"
          width="56"
          height="84"
          rx="6"
          stroke={active ? '#FCD34D' : '#D4AF37'}
          strokeOpacity={active ? '0.58' : '0.32'}
          strokeWidth="1.2"
        />
        <rect
          x="7"
          y="7"
          width="50"
          height="78"
          rx="4"
          stroke="#E12D39"
          strokeOpacity={active ? '0.42' : '0.24'}
          strokeWidth="0.9"
          strokeDasharray="2 1.8"
        />

        {/* Symmetrical center diamond lattice */}
        <path
          d="M32 13L51 46L32 79L13 46L32 13Z"
          stroke={active ? '#FBBF24' : '#94A3B8'}
          strokeOpacity={active ? '0.34' : '0.18'}
          strokeWidth="1"
        />
        <path
          d="M32 21L45 46L32 71L19 46L32 21Z"
          fill="#C81E2B"
          fillOpacity={active ? '0.18' : '0.1'}
          stroke="#F59E0B"
          strokeOpacity={active ? '0.35' : '0.2'}
          strokeWidth="0.85"
        />

        {/* Top & bottom ornamental arches */}
        <path
          d="M22 15Q32 22 42 15"
          stroke="#FCD34D"
          strokeOpacity={active ? '0.42' : '0.22'}
          strokeWidth="0.9"
        />
        <path
          d="M22 77Q32 70 42 77"
          stroke="#FCD34D"
          strokeOpacity={active ? '0.42' : '0.22'}
          strokeWidth="0.9"
        />

        {/* 4 corner miniature diamond pips */}
        <path d="M12 12L14 14.5L12 17L10 14.5Z" fill="#F59E0B" fillOpacity={active ? '0.75' : '0.4'} />
        <path d="M52 12L54 14.5L52 17L50 14.5Z" fill="#F59E0B" fillOpacity={active ? '0.75' : '0.4'} />
        <path d="M12 75L14 77.5L12 80L10 77.5Z" fill="#F59E0B" fillOpacity={active ? '0.75' : '0.4'} />
        <path d="M52 75L54 77.5L52 80L50 77.5Z" fill="#F59E0B" fillOpacity={active ? '0.75' : '0.4'} />
      </svg>

      {/* Angled Arabic brand ribbon ("لمّتنا") */}
      <span
        className={`relative z-10 w-[132%] py-1 -rotate-[22deg] flex items-center justify-center border-y shadow-sm ${
          active
            ? 'bg-[#0B0D14]/90 border-amber-400/55 shadow-amber-500/15'
            : 'bg-[#0B0D14]/82 border-amber-400/30'
        }`}
      >
        <span
          className={`font-display font-extrabold text-[11px] sm:text-xs leading-none tracking-tight select-none ${
            active
              ? 'text-amber-200 drop-shadow-[0_1px_4px_rgba(251,191,36,0.4)]'
              : 'text-amber-200/80'
          }`}
        >
          لمّتنا
        </span>
      </span>
    </span>
  );
}

function MiniDiscardedCard({
  card,
  tiltDeg,
}: {
  card: ShayebCard;
  tiltDeg: number;
}) {
  const suit = SUIT_META[card.suit];
  return (
    <motion.div
      dir="ltr"
      initial={{ opacity: 0, y: -26, scale: 0.78, rotate: tiltDeg * 2 }}
      animate={{ opacity: 1, y: 0, scale: 1, rotate: tiltDeg }}
      exit={{ opacity: 0, scale: 0.8 }}
      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
      className="w-11 h-15 sm:w-12 sm:h-17 rounded-xl bg-gradient-to-br from-white to-slate-100 border border-slate-300 shadow-lg p-1.5 flex flex-col justify-between select-none"
    >
      <div
        className={`flex items-center justify-between text-[10px] font-mono font-extrabold leading-none ${suit.colorClass}`}
      >
        <span>{card.rank}</span>
        <span>{suit.symbol}</span>
      </div>
      <span
        className={`text-lg sm:text-xl leading-none text-center ${suit.colorClass}`}
      >
        {suit.symbol}
      </span>
      <div
        className={`flex items-center justify-between text-[10px] font-mono font-extrabold leading-none rotate-180 ${suit.colorClass}`}
      >
        <span>{card.rank}</span>
        <span>{suit.symbol}</span>
      </div>
    </motion.div>
  );
}

function PlayingCardFace({
  card,
  index,
  isSelected,
  isPairable,
  isNewlyDrawn,
  draggable,
  onClick,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
}: {
  card: ShayebCard;
  index: number;
  isSelected: boolean;
  isPairable: boolean;
  isNewlyDrawn: boolean;
  draggable: boolean;
  onClick: () => void;
  onDragStart: (e: DragEvent<HTMLButtonElement>) => void;
  onDragEnd: () => void;
  onDragOver: (e: DragEvent<HTMLButtonElement>) => void;
  onDrop: (e: DragEvent<HTMLButtonElement>) => void;
}) {
  const suit = SUIT_META[card.suit];
  const isShayeb = Boolean(card.isShayeb || card.rank === 'K');

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -26, scale: 0.86 }}
      animate={{ opacity: 1, y: isSelected ? -10 : 0, scale: 1 }}
      exit={{ opacity: 0, y: -34, scale: 0.78 }}
      transition={{
        layout: { type: 'spring', stiffness: 380, damping: 30 },
        opacity: { duration: 0.18 },
        y: { type: 'spring', stiffness: 420, damping: 28, delay: Math.min(index * 0.02, 0.18) },
        scale: { duration: 0.18 },
      }}
      className="shrink-0"
    >
      <button
        type="button"
        dir="ltr"
        draggable={draggable}
        onClick={onClick}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragOver={onDragOver}
        onDrop={onDrop}
        aria-pressed={isSelected}
        aria-label={`ورقة ${card.rank} ${suit.label}${isPairable ? ' — قابلة لتكوين زوج' : ''}`}
        className={`relative w-16 h-24 sm:w-20 sm:h-28 rounded-2xl border-2 p-2 flex flex-col justify-between shadow-lg select-none transition-transform duration-150 cursor-pointer ${
          isShayeb
            ? 'bg-gradient-to-br from-amber-100 via-white to-amber-200 border-amber-500 ring-2 ring-amber-400/50'
            : isSelected
              ? 'bg-gradient-to-br from-amber-50 via-white to-amber-100 border-amber-400 ring-4 ring-amber-400/55'
              : isPairable
                ? 'bg-gradient-to-br from-emerald-50 via-white to-slate-100 border-emerald-400 ring-2 ring-emerald-400/35 [@media(hover:hover)]:hover:-translate-y-1.5'
                : 'bg-gradient-to-br from-white to-slate-100 border-slate-300 [@media(hover:hover)]:hover:-translate-y-1'
        }`}
      >
        {isNewlyDrawn && !isSelected && (
          <span
            dir="rtl"
            className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-[#C81E2B] text-white text-[9px] font-display font-extrabold whitespace-nowrap shadow"
          >
            مسحوبة
          </span>
        )}
        {isPairable && !isNewlyDrawn && !isSelected && (
          <span
            dir="rtl"
            className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-emerald-400 text-[#0B0C10] text-[9px] font-display font-extrabold whitespace-nowrap shadow"
          >
            زوج
          </span>
        )}

        <div
          className={`flex items-center justify-between text-xs sm:text-sm font-mono font-extrabold leading-none ${suit.colorClass}`}
        >
          <span>{card.rank}</span>
          <span>{suit.symbol}</span>
        </div>

        <div className="flex flex-col items-center justify-center">
          <span className={`text-2xl sm:text-3xl leading-none ${suit.colorClass}`}>
            {suit.symbol}
          </span>
          {isShayeb && (
            <span className="mt-1 px-1.5 py-0.5 rounded bg-amber-500 text-[#0B0C10] text-[9px] font-display font-extrabold">
              الشايب
            </span>
          )}
        </div>

        <div
          className={`flex items-center justify-between text-xs sm:text-sm font-mono font-extrabold leading-none rotate-180 ${suit.colorClass}`}
        >
          <span>{card.rank}</span>
          <span>{suit.symbol}</span>
        </div>
      </button>
    </motion.div>
  );
}

export function ShayebGame({
  room,
  game,
  players,
  currentPlayerId,
  isHost,
  onDrawCard,
  onDropPair,
  onRestartGame,
  onReturnToLobby,
}: ShayebGameProps) {
  const [isBusy, setIsBusy] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [isDropZoneActive, setIsDropZoneActive] = useState(false);
  const [pairHint, setPairHint] = useState<string | null>(null);

  const playersMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const activeDrawerId = getActiveShayebTurnPlayerId(room.players ?? {}, game);
  const donorId = activeDrawerId
    ? getShayebDonorPlayerId(game, activeDrawerId, room.players ?? {})
    : null;
  const turnStage = getEffectiveShayebTurnStage(game, activeDrawerId);
  const isParticipant = game.turnOrder.includes(currentPlayerId);
  const isMyTurn = game.phase === 'playing' && activeDrawerId === currentPlayerId;
  const canDrawFromDonor = isMyTurn && turnStage === 'draw';
  const isWaitingMyPairDrop = isMyTurn && turnStage === 'discard-pair';

  const activeDrawer = activeDrawerId ? playersMap[activeDrawerId] : undefined;
  const donorPlayer = donorId ? playersMap[donorId] : undefined;
  const donorCardCount = donorId ? (game.hands[donorId]?.length ?? 0) : 0;

  // Sort ONLY visually for the local player so pairs sit side-by-side while hidden hands stay shuffled
  const myHand = useMemo(
    () => sortShayebHand(game.hands[currentPlayerId] ?? []),
    [game.hands, currentPlayerId],
  );
  const loserPlayer = game.loserId ? playersMap[game.loserId] : undefined;

  // Seat opponents around the table in relative turn order starting after the current player
  const seatedOpponents = useMemo(() => {
    const myIdx = game.turnOrder.indexOf(currentPlayerId);
    if (myIdx < 0) return game.turnOrder;
    const ordered: string[] = [];
    for (let offset = 1; offset < game.turnOrder.length; offset++) {
      ordered.push(game.turnOrder[(myIdx + offset) % game.turnOrder.length]);
    }
    return ordered;
  }, [game.turnOrder, currentPlayerId]);

  const availablePairs = useMemo(() => findShayebPairsInHand(myHand), [myHand]);
  const pairableRanks = useMemo(() => {
    const set = new Set<string>();
    for (const [c] of availablePairs) {
      set.add(c.rank);
    }
    return set;
  }, [availablePairs]);

  const validSelectedCardId = useMemo(
    () => (selectedCardId && myHand.some((c) => c.id === selectedCardId) ? selectedCardId : null),
    [selectedCardId, myHand],
  );

  const podiumEntries: PodiumEntry[] = useMemo(() => {
    const entries: PodiumEntry[] = game.winnersOrder.map((wid, idx) => {
      const wp = playersMap[wid];
      return {
        id: wid,
        name: wp?.name ?? 'لاعب',
        avatarId: wp?.avatarId,
        isBot: wp?.isBot,
        score: (game.turnOrder.length - idx) * 100,
        scoreText: `ناجٍ #${idx + 1}`,
        subtitle: 'تخلص من أوراقه بأمان',
      };
    });
    if (game.loserId && !game.winnersOrder.includes(game.loserId)) {
      const lp = playersMap[game.loserId];
      entries.push({
        id: game.loserId,
        name: lp?.name ?? 'لاعب',
        avatarId: lp?.avatarId,
        isBot: lp?.isBot,
        score: 0,
        scoreText: 'معه الشايب',
        subtitle: 'خاسر الجولة',
      });
    }
    return entries;
  }, [game.winnersOrder, game.loserId, game.turnOrder.length, playersMap]);

  const handlePickCard = async (idx: number) => {
    if (!canDrawFromDonor || isBusy) return;
    setIsBusy(true);
    setSelectedCardId(null);
    setPairHint(null);
    try {
      await onDrawCard(idx);
      sound.click();
    } finally {
      window.setTimeout(() => setIsBusy(false), 240);
    }
  };

  const handleDropPairAction = async (cardIds: [string, string]) => {
    if (game.phase !== 'playing' || isBusy) return;
    setIsBusy(true);
    setSelectedCardId(null);
    setDraggedCardId(null);
    setIsDropZoneActive(false);
    setPairHint(null);
    try {
      await onDropPair(cardIds);
      sound.correct();
    } finally {
      window.setTimeout(() => setIsBusy(false), 200);
    }
  };

  const handleHandCardClick = async (card: ShayebCard) => {
    if (game.phase !== 'playing' || isBusy) return;
    if (card.isShayeb || card.rank === 'K') {
      setSelectedCardId(null);
      setPairHint('ورقة الشايب مفردة ولا تتطابق مع أي ورقة أخرى.');
      sound.wrong();
      return;
    }

    if (!validSelectedCardId) {
      setSelectedCardId(card.id);
      setPairHint(
        pairableRanks.has(card.rank)
          ? `اختر الورقة الثانية برقم ${card.rank} لإنزال الزوج`
          : 'لا توجد ورقة ثانية مطابقة لهذه الورقة في يدك الآن',
      );
      sound.click();
      return;
    }

    if (validSelectedCardId === card.id) {
      setSelectedCardId(null);
      setPairHint(null);
      return;
    }

    const firstCard = myHand.find((c) => c.id === validSelectedCardId);
    if (firstCard && firstCard.rank === card.rank && !firstCard.isShayeb) {
      await handleDropPairAction([firstCard.id, card.id]);
      return;
    }

    setSelectedCardId(card.id);
    setPairHint('اختر ورقتين بنفس الرقم لتكوين زوج وإنزاله');
    sound.click();
  };

  const handleDropOntoCard = async (targetCard: ShayebCard) => {
    if (!draggedCardId || draggedCardId === targetCard.id || isBusy) return;
    const dragged = myHand.find((c) => c.id === draggedCardId);
    setDraggedCardId(null);
    if (
      !dragged ||
      dragged.isShayeb ||
      targetCard.isShayeb ||
      dragged.rank === 'K' ||
      dragged.rank !== targetCard.rank
    ) {
      setPairHint('يجب سحب ورقة فوق ورقة تطابقها في الرقم فقط');
      sound.wrong();
      return;
    }
    await handleDropPairAction([dragged.id, targetCard.id]);
  };

  const handleDropOntoZone = async () => {
    setIsDropZoneActive(false);
    if (!draggedCardId || isBusy) return;
    const dragged = myHand.find((c) => c.id === draggedCardId);
    setDraggedCardId(null);
    if (!dragged || dragged.isShayeb || dragged.rank === 'K') {
      setPairHint('لا يمكن إنزال الشايب أو ورقة مفردة');
      sound.wrong();
      return;
    }
    const partner = myHand.find(
      (c) => c.id !== dragged.id && !c.isShayeb && c.rank === dragged.rank,
    );
    if (!partner) {
      setPairHint(`لا يوجد معك ورقة أخرى برقم ${dragged.rank}`);
      sound.wrong();
      return;
    }
    await handleDropPairAction([dragged.id, partner.id]);
  };

  const myPlayer = playersMap[currentPlayerId];
  const myAvatar = getAvatarById(myPlayer?.avatarId ?? 'fox');
  const mySafe = isParticipant && myHand.length === 0;
  const lastPairKey = game.lastDiscardedPair
    ? `${game.lastDiscardedPair[0].id}-${game.lastDiscardedPair[1].id}`
    : 'none';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="max-w-5xl mx-auto px-3.5 sm:px-6 py-4 sm:py-7 space-y-4 sm:space-y-5"
    >
      {/* Compact Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-[#15171E] border border-white/[0.08] px-4 py-3 sm:px-5 sm:py-3.5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
            <Crown className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display font-extrabold text-lg sm:text-xl text-white leading-tight">
              الشايب
            </h1>
            <p className="text-xs text-slate-400 tabular-nums">
              الدور {game.turnCount + 1} · المستبعد: {game.discardedCount} ورقة · اللاعبون:{' '}
              {game.turnOrder.length}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isHost && game.phase === 'finished' && (
            <button
              type="button"
              onClick={onRestartGame}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] text-white text-xs font-display font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>توزيع جديد</span>
            </button>
          )}
        </div>
      </header>

      {game.phase === 'finished' ? (
        <WinnerPodium
          title={`بقي الشايب مع: ${loserPlayer?.name ?? '—'}`}
          subtitle="تم منح نقاط الترتيب للناجين في رصيد الغرفة!"
          entries={podiumEntries}
          currentPlayerId={currentPlayerId}
          isHost={isHost}
          playAgainLabel="جولة جديدة"
          lobbyLabel="العودة للّوبي"
          onPlayAgain={onRestartGame}
          onReturnToLobby={onReturnToLobby}
        />
      ) : (
        <div className="space-y-4">
          {/* Card Table Arena */}
          <section className="rounded-3xl bg-gradient-to-b from-[#152238] via-[#101B2E] to-[#0D1525] border border-white/[0.09] p-3.5 sm:p-5 space-y-4 shadow-xl">
            {/* Adjacent Seated Players Around the Table with Visible Mini Card Fans */}
            <div className="flex flex-wrap items-stretch justify-center gap-2 sm:gap-2.5">
              {seatedOpponents.map((pid) => {
                const p = playersMap[pid];
                const avatar = getAvatarById(p?.avatarId ?? 'fox');
                const count = game.hands[pid]?.length ?? 0;
                const isTurn = pid === activeDrawerId;
                const isDonor = pid === donorId && turnStage === 'draw';
                const isSafe = count === 0;

                return (
                  <motion.div
                    layout
                    key={pid}
                    className={`min-w-[126px] sm:min-w-[148px] flex-1 max-w-[196px] rounded-2xl px-2.5 py-2.5 border transition-colors flex flex-col justify-between gap-1.5 ${
                      isTurn
                        ? 'bg-amber-400/12 border-amber-400/80 shadow-md shadow-amber-500/10'
                        : isDonor
                          ? 'bg-sky-500/12 border-sky-400/60 shadow-md shadow-sky-500/10'
                          : isSafe
                            ? 'bg-emerald-500/10 border-emerald-400/35'
                            : 'bg-[#15171E]/90 border-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-xl ${avatar.bgClass} border border-white/10 flex items-center justify-center text-base shrink-0 select-none`}
                      >
                        {avatar.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold text-white truncate">
                            {p?.name ?? 'لاعب'}
                          </span>
                          {p?.isBot && (
                            <Bot className="w-3 h-3 text-cyan-300 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 tabular-nums leading-tight">
                          {isSafe
                            ? 'خرج بأمان'
                            : `${count} ${count === 1 ? 'ورقة' : count === 2 ? 'ورقتان' : count <= 10 ? 'أوراق' : 'ورقة'}`}
                        </p>
                      </div>
                    </div>

                    {/* Visual Card Fan in Front of Player */}
                    {isSafe ? (
                      <div className="h-9 flex items-center justify-center">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>ناجٍ!</span>
                        </span>
                      </div>
                    ) : (
                      <MiniFaceDownFan
                        count={count}
                        highlightTone={
                          isDonor ? 'donor' : isTurn ? 'turn' : 'default'
                        }
                      />
                    )}

                    {/* Compact Role Cue */}
                    {isTurn ? (
                      <span className="block text-center text-[10px] font-bold text-amber-200 bg-amber-400/15 rounded-lg py-0.5">
                        {turnStage === 'discard-pair' ? 'ينزل زوجاً...' : 'دور السحب'}
                      </span>
                    ) : isDonor ? (
                      <span className="block text-center text-[10px] font-bold text-sky-200 bg-sky-500/15 rounded-lg py-0.5">
                        {canDrawFromDonor ? 'اسحب منه الآن' : 'يُسحب منه'}
                      </span>
                    ) : null}
                  </motion.div>
                );
              })}
            </div>

            {/* Center Table Felt: Turn Banner + Interactive Donor Fan + Animated Discard Pile */}
            <div className="rounded-2xl bg-[#0B1220]/75 border border-white/[0.07] p-3.5 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Hand className="w-4.5 h-4.5 text-amber-400 shrink-0" />
                  <h2 className="font-display font-bold text-sm sm:text-base text-white">
                    {isWaitingMyPairDrop
                      ? 'لديك زوج متشابه! أنزله من أوراقك بالأسفل قبل انتقال الدور'
                      : canDrawFromDonor
                        ? `دورك! اختر ورقة واحدة من أوراق ${donorPlayer?.name ?? 'اللاعب'}`
                        : turnStage === 'discard-pair'
                          ? `${activeDrawer?.name ?? '...'} ينزل الزوج المتشابه من يده...`
                          : `بانتظار ${activeDrawer?.name ?? '...'} ليسحب ورقة من ${donorPlayer?.name ?? '...'}`}
                  </h2>
                </div>

                {game.lastMove && (
                  <span className="text-[11px] sm:text-xs text-slate-400">
                    {game.lastMove.drawerId === game.lastMove.donorId &&
                    game.lastMove.matchedPair
                      ? `${playersMap[game.lastMove.drawerId]?.name ?? 'لاعب'} أنزل زوجاً متطابقاً`
                      : `${playersMap[game.lastMove.drawerId]?.name ?? 'لاعب'} سحب ورقة من ${playersMap[game.lastMove.donorId]?.name ?? 'لاعب'}`}
                  </span>
                )}
              </div>

              <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
                {/* Interactive Donor Face-Down Fan */}
                <div className="flex-1 w-full flex flex-col items-center justify-center gap-2">
                  {donorPlayer && donorCardCount > 0 && (
                    <span className="text-[11px] font-semibold text-slate-400">
                      أوراق {donorPlayer.name} ({donorCardCount})
                    </span>
                  )}
                  {donorCardCount > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 py-1.5">
                      <AnimatePresence mode="popLayout">
                        {Array.from({ length: donorCardCount }).map((_, idx) => {
                          const mid = (donorCardCount - 1) / 2;
                          const fanAngle = Math.max(-10, Math.min(10, (idx - mid) * 2.2));
                          return (
                            <motion.button
                              key={`donor-card-${donorId ?? 'none'}-${idx}`}
                              layout
                              initial={{ opacity: 0, y: -16, scale: 0.85 }}
                              animate={{ opacity: 1, y: 0, scale: 1, rotate: fanAngle }}
                              exit={{ opacity: 0, y: 24, scale: 0.78 }}
                              whileHover={
                                canDrawFromDonor && !isBusy
                                  ? { y: -10, scale: 1.06, rotate: 0 }
                                  : undefined
                              }
                              whileTap={
                                canDrawFromDonor && !isBusy ? { scale: 0.94 } : undefined
                              }
                              transition={{ type: 'spring', stiffness: 400, damping: 26 }}
                              type="button"
                              disabled={!canDrawFromDonor || isBusy}
                              onClick={() => handlePickCard(idx)}
                              aria-label={`سحب الورقة رقم ${idx + 1} من ${donorPlayer?.name ?? 'اللاعب'}`}
                              className={`relative w-14 h-20 sm:w-16 sm:h-24 rounded-xl border-2 p-0 flex items-center justify-center shadow-lg select-none overflow-hidden transition-colors ${
                                canDrawFromDonor
                                  ? 'bg-gradient-to-br from-[#2C131E] via-[#151A2C] to-[#0B0D14] border-amber-400/80 hover:border-amber-300 shadow-amber-500/15 cursor-pointer'
                                  : 'bg-gradient-to-br from-[#1F131B] via-[#121623] to-[#0B0D14] border-white/20 opacity-80 cursor-default'
                              }`}
                            >
                              <ShayebCardBackContent active={canDrawFromDonor} />
                            </motion.button>
                          );
                        })}
                      </AnimatePresence>
                    </div>
                  )}
                </div>

                {/* Animated Center Discard Pile */}
                {game.lastDiscardedPair && (
                  <div className="shrink-0 flex flex-col items-center gap-2 pt-3 lg:pt-0 lg:pr-5 border-t lg:border-t-0 lg:border-r border-white/[0.07] w-full lg:w-auto">
                    <span className="text-[11px] font-semibold text-slate-400">
                      آخر زوج نزل على الطاولة
                    </span>
                    <div className="flex items-center justify-center gap-1.5 min-h-[72px]">
                      <AnimatePresence mode="wait">
                        <div key={lastPairKey} className="flex items-center -space-x-2" dir="ltr">
                          <MiniDiscardedCard
                            card={game.lastDiscardedPair[0]}
                            tiltDeg={-7}
                          />
                          <MiniDiscardedCard
                            card={game.lastDiscardedPair[1]}
                            tiltDeg={7}
                          />
                        </div>
                      </AnimatePresence>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Bottom Seat: Current Player's Hand & Pair Drop Zone */}
          <section
            className={`rounded-3xl bg-[#15171E] border p-4 sm:p-5 space-y-3.5 transition-colors ${
              isMyTurn
                ? 'border-amber-400/60 shadow-lg shadow-amber-500/10'
                : 'border-white/[0.08]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl ${myAvatar.bgClass} border border-white/10 flex items-center justify-center text-lg shrink-0 select-none`}
                >
                  {myAvatar.emoji}
                </span>
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-sm sm:text-base text-white flex items-center gap-2">
                    <span className="truncate">{myPlayer?.name ?? 'أنت'}</span>
                    <span className="text-xs font-mono text-slate-400 tabular-nums">
                      ({myHand.length} {myHand.length === 1 ? 'ورقة' : 'أوراق'})
                    </span>
                  </h3>
                  {availablePairs.length > 0 && (
                    <p className="text-xs text-emerald-300 font-medium">
                      معك{' '}
                      {availablePairs.length === 1
                        ? 'زوج متشابه'
                        : `${availablePairs.length} أزواج متشابهة`}{' '}
                      — اضغط الورقتين المتطابقتين أو اسحبهما للإنزال
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {isMyTurn && (
                  <span className="text-xs font-bold text-amber-300">
                    {isWaitingMyPairDrop ? 'أنزل الزوج لإتمام دورك' : 'دورك الآن'}
                  </span>
                )}
                {myHand.some((c) => c.isShayeb || c.rank === 'K') && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-300 bg-rose-500/15 border border-rose-400/35 rounded-xl px-2.5 py-1">
                    <Skull className="w-3.5 h-3.5 shrink-0" />
                    <span>الشايب في يدك الآن!</span>
                  </span>
                )}
              </div>
            </div>

            {/* Interactive Pair Drop Zone */}
            <AnimatePresence>
              {availablePairs.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDropZoneActive(true);
                  }}
                  onDragLeave={() => setIsDropZoneActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleDropOntoZone();
                  }}
                  className={`rounded-2xl border-2 border-dashed p-3 sm:p-3.5 transition-colors space-y-2.5 ${
                    isDropZoneActive
                      ? 'bg-emerald-500/20 border-emerald-300'
                      : isWaitingMyPairDrop
                        ? 'bg-emerald-500/10 border-emerald-400/60'
                        : 'bg-[#0F1117]/80 border-emerald-400/35'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-200">
                      <ArrowDownToLine className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        اسحب الورقة إلى هنا أو فوق توأمها لإنزال الزوج المتشابه
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {availablePairs.map(([c1, c2]) => (
                        <button
                          key={`${c1.id}-${c2.id}`}
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDropPairAction([c1.id, c2.id])}
                          className="min-h-[38px] px-3.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-[#0B0C10] text-xs font-display font-extrabold inline-flex items-center gap-1.5 shadow transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span dir="ltr">
                            {c1.rank}
                            {SUIT_META[c1.suit].symbol} + {c2.rank}
                            {SUIT_META[c2.suit].symbol}
                          </span>
                          <span>إنزال الزوج</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {pairHint && (
              <p className="text-xs text-amber-300 font-semibold text-center">
                {pairHint}
              </p>
            )}

            {!isParticipant ? (
              <div className="py-6 flex flex-col items-center justify-center gap-1.5 text-center text-slate-300">
                <Eye className="w-5 h-5 text-sky-400" />
                <p className="font-display font-bold text-sm text-white">
                  أنت تشاهد هذه الجولة حالياً
                </p>
                <p className="text-xs text-slate-400">
                  ستنضم تلقائياً مع بداية الجولة القادمة
                </p>
              </div>
            ) : mySafe ? (
              <div className="py-6 flex items-center justify-center gap-2 text-emerald-300 font-display font-bold text-base">
                <CheckCircle2 className="w-5 h-5" />
                <span>تخلصت من جميع أوراقك وأنت في أمان!</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 pt-2">
                <AnimatePresence mode="popLayout">
                  {myHand.map((card, index) => {
                    const isPairable = pairableRanks.has(card.rank);
                    const isNewlyDrawn = game.lastDrawnCardId === card.id;
                    return (
                      <PlayingCardFace
                        key={card.id}
                        card={card}
                        index={index}
                        isSelected={validSelectedCardId === card.id}
                        isPairable={isPairable}
                        isNewlyDrawn={isNewlyDrawn}
                        draggable={!isBusy && !card.isShayeb && card.rank !== 'K'}
                        onClick={() => {
                          void handleHandCardClick(card);
                        }}
                        onDragStart={(e) => {
                          setDraggedCardId(card.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', card.id);
                        }}
                        onDragEnd={() => {
                          setDraggedCardId(null);
                          setIsDropZoneActive(false);
                        }}
                        onDragOver={(e) => {
                          if (draggedCardId && draggedCardId !== card.id) {
                            e.preventDefault();
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          void handleDropOntoCard(card);
                        }}
                      />
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </section>
        </div>
      )}
    </motion.div>
  );
}
