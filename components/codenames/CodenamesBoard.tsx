import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Minus,
  ScrollText,
  Send,
  Shield,
  SkipForward,
  Skull,
  Star,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import {
  CODENAMES_UNLIMITED_CLUE_COUNT,
  formatClueCount,
  getTeamLabel,
  isTeamSpymaster,
  normalizeCodenamesSettings,
} from '../../lib/codenamesEngine';
import { sound } from '../../lib/sound';
import type {
  CodenamesCard,
  CodenamesGameState,
  CodenamesRole,
  CodenamesTeam,
  Player,
} from '../../types/game';

interface CodenamesBoardProps {
  game: CodenamesGameState;
  players: Record<string, Player>;
  hostId: string;
  currentPlayerId: string;
  isHost: boolean;
  error: string | null;
  colorblindMode: boolean;
  onAssignPlayer: (
    targetPlayerId: string,
    team: CodenamesTeam | null,
    role: CodenamesRole | 'spectator',
  ) => void;
  onSubmitClue: (word: string, count: number) => void;
  onGuessCard: (cardIndex: number) => void;
  onEndTurn: (timedOut?: boolean) => void;
}

const CLUE_COUNT_CHOICES: number[] = [
  1,
  2,
  3,
  4,
  5,
  6,
  7,
  8,
  9,
  0,
  CODENAMES_UNLIMITED_CLUE_COUNT,
];

function formatTimerClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getCardSymbol(color: CodenamesCard['color']) {
  switch (color) {
    case 'blue':
      return <Circle className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-current" />;
    case 'red':
      return <Star className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-current" />;
    case 'neutral':
      return <Minus className="w-2.5 h-2.5 sm:w-3 sm:h-3" />;
    case 'assassin':
      return <Skull className="w-2.5 h-2.5 sm:w-3 sm:h-3" />;
  }
}

function getCardSurfaceClasses(
  card: CodenamesCard,
  showSpymasterKey: boolean,
  canGuess: boolean,
): {
  outer: string;
  wordBar: string;
  badgeCls: string;
} {
  if (card.revealed) {
    const dimForSpymaster = showSpymasterKey ? 'opacity-55' : 'opacity-95';
    switch (card.color) {
      case 'blue':
        return {
          outer: `bg-gradient-to-b from-sky-500 to-sky-700 border-sky-300/80 ${dimForSpymaster}`,
          wordBar: 'bg-sky-950/70 text-sky-50',
          badgeCls: 'bg-sky-950/65 text-sky-200 border-sky-300/40',
        };
      case 'red':
        return {
          outer: `bg-gradient-to-b from-rose-500 to-rose-700 border-rose-300/80 ${dimForSpymaster}`,
          wordBar: 'bg-rose-950/70 text-rose-50',
          badgeCls: 'bg-rose-950/65 text-rose-200 border-rose-300/40',
        };
      case 'neutral':
        return {
          outer: `bg-gradient-to-b from-[#B9A48A] to-[#8C775E] border-[#D8C5AE]/70 ${dimForSpymaster}`,
          wordBar: 'bg-[#4E3D2B]/80 text-stone-100',
          badgeCls: 'bg-[#3B2E20]/70 text-stone-100 border-white/20',
        };
      case 'assassin':
        return {
          outer: 'bg-gradient-to-b from-zinc-800 to-zinc-950 border-zinc-400',
          wordBar: 'bg-black/85 text-white',
          badgeCls: 'bg-black/80 text-rose-300 border-rose-400/50',
        };
    }
  }

  // Unrevealed card — Spymaster Key View
  if (showSpymasterKey) {
    switch (card.color) {
      case 'blue':
        return {
          outer:
            'bg-gradient-to-b from-[#16A7E8] to-[#0284C7] border-[#7DD3FC] shadow-md shadow-sky-950/35',
          wordBar: 'bg-[#075985] text-white',
          badgeCls: 'bg-[#075985]/80 text-sky-100 border-sky-200/40',
        };
      case 'red':
        return {
          outer:
            'bg-gradient-to-b from-[#F05245] to-[#DC2626] border-[#FCA5A5] shadow-md shadow-rose-950/35',
          wordBar: 'bg-[#88131B] text-white',
          badgeCls: 'bg-[#88131B]/80 text-rose-100 border-rose-200/40',
        };
      case 'neutral':
        return {
          outer:
            'bg-gradient-to-b from-[#F5D8B3] to-[#E5BE8F] border-[#C9A06E] shadow-sm',
          wordBar: 'bg-[#6F553B] text-white',
          badgeCls: 'bg-[#5A442E]/75 text-amber-50 border-white/20',
        };
      case 'assassin':
        return {
          outer:
            'bg-gradient-to-b from-[#4B4B52] to-[#27272A] border-[#A1A1AA] shadow-md shadow-black/50',
          wordBar: 'bg-[#121215] text-white',
          badgeCls: 'bg-black/75 text-zinc-100 border-zinc-400/40',
        };
    }
  }

  // Unrevealed card — Operative / Spectator Parchment View
  return {
    outer: `bg-gradient-to-b from-[#F6D9B5] to-[#E6C093] border-[#CFA777] shadow-sm ${
      canGuess
        ? 'hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-lg hover:shadow-amber-950/40 active:scale-[0.98] cursor-pointer'
        : 'cursor-default'
    }`,
    wordBar: 'bg-[#6C5138] text-white',
    badgeCls: '',
  };
}

export function CodenamesBoard({
  game,
  players,
  hostId,
  currentPlayerId,
  isHost,
  error,
  colorblindMode,
  onAssignPlayer,
  onSubmitClue,
  onGuessCard,
  onEndTurn,
}: CodenamesBoardProps) {
  const [clueWord, setClueWord] = useState('');
  const [clueCount, setClueCount] = useState<number>(2);
  const [countPickerOpen, setCountPickerOpen] = useState(false);
  const [hideKeyTemporarily, setHideKeyTemporarily] = useState(false);
  const [logExpanded, setLogExpanded] = useState(true);
  const [localError, setLocalError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const countPickerRef = useRef<HTMLDivElement | null>(null);
  const timedOutTurnKeyRef = useRef<string | null>(null);

  const settings = normalizeCodenamesSettings(game.settings);
  const playerList = useMemo(
    () => Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt),
    [players],
  );

  const myAssignment = game.assignments[currentPlayerId];
  const isSpymaster = myAssignment?.role === 'spymaster';
  const showSpymasterKey = isSpymaster && !hideKeyTemporarily;
  const isMyTeamsTurn = myAssignment?.team === game.currentTeam;
  const canSwitchRoles = !settings.teamsLocked || isHost;

  const blueOperatives = playerList.filter(
    (p) =>
      game.assignments[p.id]?.team === 'blue' &&
      game.assignments[p.id]?.role === 'operative',
  );
  const blueSpymasters = playerList.filter(
    (p) =>
      game.assignments[p.id]?.team === 'blue' &&
      game.assignments[p.id]?.role === 'spymaster',
  );
  const redOperatives = playerList.filter(
    (p) =>
      game.assignments[p.id]?.team === 'red' &&
      game.assignments[p.id]?.role === 'operative',
  );
  const redSpymasters = playerList.filter(
    (p) =>
      game.assignments[p.id]?.team === 'red' &&
      game.assignments[p.id]?.role === 'spymaster',
  );

  const activeTeamSpymasters =
    game.currentTeam === 'blue' ? blueSpymasters : redSpymasters;
  const activeTeamOperatives =
    game.currentTeam === 'blue' ? blueOperatives : redOperatives;

  const canGiveClue =
    game.turnStage === 'giving-clue' &&
    isTeamSpymaster(game.assignments, game.currentTeam, currentPlayerId);

  const canGuess =
    game.turnStage === 'guessing' &&
    Boolean(myAssignment) &&
    isMyTeamsTurn &&
    (myAssignment?.role === 'operative' || activeTeamOperatives.length === 0);

  const canEndTurn =
    game.turnStage === 'guessing' && (canGuess || (isHost && !settings.timerEnabled));

  // Close number picker popover on outside click
  useEffect(() => {
    if (!countPickerOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        countPickerRef.current &&
        !countPickerRef.current.contains(e.target as Node)
      ) {
        setCountPickerOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [countPickerOpen]);

  // Optional Turn Timer tick + host auto-end on timeout
  useEffect(() => {
    if (!settings.timerEnabled || !game.turnStartedAt || game.phase !== 'playing') {
      setSecondsLeft(null);
      return;
    }

    const turnKey = `${game.roundNumber}-${game.turnNumber}-${game.turnStage}-${game.turnStartedAt}`;
    const updateRemaining = () => {
      const elapsedSec = Math.floor((Date.now() - (game.turnStartedAt ?? Date.now())) / 1000);
      const rem = Math.max(0, settings.turnDurationSec - elapsedSec);
      setSecondsLeft(rem);

      if (rem === 0 && isHost && timedOutTurnKeyRef.current !== turnKey) {
        timedOutTurnKeyRef.current = turnKey;
        onEndTurn(true);
      }
    };

    updateRemaining();
    const id = window.setInterval(updateRemaining, 400);
    return () => window.clearInterval(id);
  }, [
    settings.timerEnabled,
    settings.turnDurationSec,
    game.turnStartedAt,
    game.phase,
    game.roundNumber,
    game.turnNumber,
    game.turnStage,
    isHost,
    onEndTurn,
  ]);

  const handleClueSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = clueWord.trim();
    if (!trimmed) {
      setLocalError('اكتب كلمة تلميح واحدة قبل الإرسال.');
      return;
    }
    if (/\s/.test(trimmed)) {
      setLocalError('التلميح يجب أن يكون كلمة واحدة فقط بدون مسافات.');
      return;
    }
    setLocalError(null);
    sound.click();
    onSubmitClue(trimmed, clueCount);
    setClueWord('');
    setCountPickerOpen(false);
  };

  // Status Headline (clear & centered)
  const activeTeamName = getTeamLabel(game.currentTeam);
  let statusHeadline = '';
  if (game.turnStage === 'giving-clue') {
    if (activeTeamSpymasters.length === 0) {
      statusHeadline = `${activeTeamName} يحتاج إلى قائد تجسس`;
    } else if (canGiveClue) {
      statusHeadline = 'أعطِ عملاءك تلميحاً الآن';
    } else {
      statusHeadline = `بانتظار تلميح قائد ${activeTeamName}...`;
    }
  } else if (canGuess) {
    statusHeadline = 'دورك للتخمين — اختر بطاقة من اللوحة';
  } else {
    statusHeadline = `${activeTeamName} يخمن الآن...`;
  }

  const renderRoleCard = (
    team: CodenamesTeam,
    role: CodenamesRole,
    members: Player[],
  ) => {
    const isBlue = team === 'blue';
    const isSpyRole = role === 'spymaster';
    const isMyRole = myAssignment?.team === team && myAssignment?.role === role;
    const isNeededSpymaster =
      isSpyRole &&
      game.currentTeam === team &&
      game.turnStage === 'giving-clue' &&
      members.length === 0;

    const surface = isBlue
      ? isSpyRole
        ? 'bg-gradient-to-b from-sky-600/85 to-sky-800/90 border-sky-300/35'
        : 'bg-gradient-to-b from-sky-500/85 to-sky-700/90 border-sky-300/40'
      : isSpyRole
        ? 'bg-gradient-to-b from-rose-600/85 to-rose-800/90 border-rose-300/35'
        : 'bg-gradient-to-b from-rose-500/85 to-rose-700/90 border-rose-300/40';

    return (
      <div
        className={`relative rounded-2xl border p-3 flex flex-col justify-between gap-2.5 min-h-[116px] overflow-hidden shadow-md ${surface} ${
          isNeededSpymaster
            ? 'ring-2 ring-amber-300 shadow-amber-500/20'
            : isMyRole
              ? 'ring-2 ring-white/80'
              : ''
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-3 -left-2 opacity-[0.11] text-white"
        >
          {isSpyRole ? (
            <KeyRound className="w-16 h-16" />
          ) : (
            <Users className="w-16 h-16" />
          )}
        </div>

        <div className="relative z-10 space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-display font-extrabold text-xs tracking-wide text-white flex items-center gap-1">
              {isSpyRole ? (
                <KeyRound className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              ) : (
                <Users className="w-3.5 h-3.5 text-white/90 shrink-0" />
              )}
              <span>{isSpyRole ? 'قادة التجسس' : 'العملاء'}</span>
            </span>
            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-black/25 text-white/90 tabular-nums">
              {members.length}
            </span>
          </div>

          {members.length === 0 ? (
            <p className="text-[11px] text-white/75 text-center py-1">
              {isSpyRole ? 'لا يوجد قائد بعد' : 'لا يوجد عملاء بعد'}
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {members.map((p) => {
                const av = getAvatarById(p.avatarId);
                return (
                  <div
                    key={p.id}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-xl bg-black/30 border border-white/15 max-w-full"
                  >
                    <span
                      className={`w-5 h-5 rounded-full ${av.bgClass} flex items-center justify-center text-[11px] shrink-0`}
                      aria-hidden="true"
                    >
                      {av.emoji}
                    </span>
                    <span className="text-[11px] font-bold text-white truncate max-w-[92px]">
                      {p.name}
                    </span>
                    {p.id === hostId && (
                      <Crown className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                    )}
                    {p.isBot && (
                      <Bot className="w-2.5 h-2.5 text-sky-200 shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {!isMyRole && canSwitchRoles && (
          <button
            type="button"
            onClick={() => {
              sound.click();
              onAssignPlayer(currentPlayerId, team, role);
            }}
            className="relative z-10 w-full min-h-[32px] px-2.5 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white font-display font-extrabold text-[11px] shadow-sm inline-flex items-center justify-center transition-all cursor-pointer"
          >
            {isSpyRole ? 'انضم كقائد' : 'انضم للفريق'}
          </button>
        )}
      </div>
    );
  };

  const renderRemainingCounter = (
    team: CodenamesTeam,
    remaining: number,
    compact = false,
  ) => {
    const isBlue = team === 'blue';
    const isActive = game.currentTeam === team;

    return (
      <div
        className={`h-full min-w-0 rounded-2xl border flex items-center justify-between transition-all overflow-hidden ${
          compact
            ? 'px-2.5 py-2 sm:px-3.5 sm:py-2.5 gap-2'
            : 'px-3.5 py-2.5 gap-3'
        } ${
          isBlue
            ? isActive
              ? 'bg-sky-500/20 border-sky-400/75 shadow-lg shadow-sky-950/50'
              : 'bg-[#11192B] border-sky-500/25'
            : isActive
              ? 'bg-rose-500/20 border-rose-400/75 shadow-lg shadow-rose-950/50'
              : 'bg-[#11192B] border-rose-500/25'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div
            className={`rounded-xl border flex items-center justify-center shrink-0 ${
              compact ? 'w-8 h-8 sm:w-10 sm:h-10' : 'w-11 h-11'
            } ${
              isBlue
                ? 'bg-sky-600/35 border-sky-300/40 text-sky-200'
                : 'bg-rose-600/35 border-rose-300/40 text-rose-200'
            }`}
          >
            <Shield className={compact ? 'w-4 h-4 sm:w-5 sm:h-5' : 'w-5 h-5'} />
          </div>
          <div className="min-w-0 flex-1 text-right">
            <span
              className={`block font-display font-bold truncate leading-tight ${
                compact ? 'text-xs sm:text-sm' : 'text-xs'
              } ${isBlue ? 'text-sky-200' : 'text-rose-200'}`}
            >
              {isBlue ? 'الفريق الأزرق' : 'الفريق الأحمر'}
            </span>
            <span className="block text-[10px] sm:text-[11px] text-slate-400 truncate mt-0.5">
              {isActive ? 'دور الفريق الآن' : 'كلمات متبقية'}
            </span>
          </div>
        </div>

        <span
          className={`font-display font-black leading-none tabular-nums drop-shadow shrink-0 ${
            compact ? 'text-2xl sm:text-3xl' : 'text-4xl'
          } ${isBlue ? 'text-sky-300' : 'text-rose-300'}`}
        >
          {remaining}
        </span>
      </div>
    );
  };

  // Merge gameLog with fallback clueHistory so log always looks rich
  const logEntries = useMemo(() => {
    if (game.gameLog && game.gameLog.length > 0) return game.gameLog;
    return (game.clueHistory ?? []).map((c, idx) => ({
      id: `clue-legacy-${idx}`,
      type: 'clue' as const,
      team: c.team,
      actorName: c.givenByName,
      word: c.word,
      count: c.count,
      message: `تلميح «${c.word}» (${formatClueCount(c.count)})`,
      createdAt: 0,
    }));
  }, [game.gameLog, game.clueHistory]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="w-full min-w-0 space-y-3"
    >
      {/* Centered Clean Turn Status Banner */}
      <div className="flex flex-col items-center gap-2.5 w-full min-w-0">
        <div
          className={`w-full max-w-2xl mx-auto rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-center shadow-sm ${
            game.currentTeam === 'blue'
              ? 'bg-sky-500/12 border-sky-400/40'
              : 'bg-rose-500/12 border-rose-400/40'
          }`}
        >
          <div className="inline-flex items-center justify-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full animate-pulse shrink-0 ${
                game.currentTeam === 'blue' ? 'bg-sky-400' : 'bg-rose-400'
              }`}
            />
            <h2 className="font-display font-extrabold text-sm sm:text-base md:text-lg text-white leading-snug">
              {statusHeadline}
            </h2>
          </div>

          {/* Live Optional Timer Pill */}
          {settings.timerEnabled && secondsLeft !== null && (
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-mono font-extrabold text-xs sm:text-sm tabular-nums shrink-0 ${
                secondsLeft <= 10
                  ? 'bg-rose-600/30 border-rose-400 text-rose-100 animate-pulse'
                  : 'bg-[#0F1117] border-amber-400/40 text-amber-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{formatTimerClock(secondsLeft)}</span>
            </div>
          )}

          {/* Spymaster Key Visibility Toggle */}
          {isSpymaster && (
            <button
              type="button"
              onClick={() => {
                sound.click();
                setHideKeyTemporarily((prev) => !prev);
              }}
              className="min-h-[30px] px-2.5 rounded-xl bg-[#0F1117] border border-amber-400/35 hover:border-amber-400 text-amber-200 text-[11px] sm:text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {hideKeyTemporarily ? (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span>إظهار الخريطة</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>إخفاء الخريطة</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Balanced Mobile / Tablet Team Score Cards (visible below xl) */}
        <div className="w-full grid grid-cols-2 gap-2 items-stretch min-w-0 xl:hidden">
          {renderRemainingCounter('blue', game.blueRemaining, true)}
          {renderRemainingCounter('red', game.redRemaining, true)}
        </div>
      </div>

      {/* Main 3-Column Tabletop Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-[235px_minmax(0,1fr)_235px] gap-3.5 sm:gap-4 items-start w-full min-w-0">
        {/* BLUE TEAM SIDEBAR */}
        <aside
          aria-label="الفريق الأزرق"
          className="order-2 xl:order-1 space-y-3 min-w-0"
        >
          {renderRoleCard('blue', 'operative', blueOperatives)}
          <div className="hidden xl:block">
            {renderRemainingCounter('blue', game.blueRemaining)}
          </div>
          {renderRoleCard('blue', 'spymaster', blueSpymasters)}
        </aside>

        {/* CENTER 5x5 WORD BOARD + CLUE / GUESS BAR */}
        <section
          aria-label="لوحة الكلمات 5 في 5"
          className="order-1 xl:order-2 w-full min-w-0 space-y-3"
        >
          {/* 5x5 Grid Frame — Strict zero horizontal overflow on narrow mobile screens */}
          <div className="w-full max-w-full overflow-x-clip rounded-2xl sm:rounded-3xl bg-[#11192B]/90 border border-white/[0.09] p-1.5 sm:p-3 lg:p-3.5 shadow-2xl shadow-black/40">
            <div className="grid grid-cols-5 gap-1 sm:gap-2 lg:gap-2.5 w-full min-w-0">
              {game.board.map((card) => {
                const { outer, wordBar, badgeCls } = getCardSurfaceClasses(
                  card,
                  showSpymasterKey,
                  canGuess,
                );
                const clickable = canGuess && !card.revealed;
                const showTypeIcon =
                  (card.revealed || showSpymasterKey) &&
                  (colorblindMode || card.color === 'assassin' || card.revealed);

                return (
                  <motion.button
                    key={card.index}
                    type="button"
                    whileTap={clickable ? { scale: 0.96 } : undefined}
                    disabled={!clickable}
                    onClick={() => {
                      if (!clickable) return;
                      sound.click();
                      onGuessCard(card.index);
                    }}
                    aria-label={`${card.word}${card.revealed ? ' (مكشوفة)' : ''}`}
                    className={`relative min-w-0 w-full overflow-hidden h-[66px] min-[400px]:h-[72px] sm:h-auto sm:aspect-[1.36/1] sm:min-h-[82px] lg:min-h-[92px] rounded-lg sm:rounded-2xl border sm:border-2 p-0.5 sm:p-1.5 flex flex-col justify-between transition-all duration-150 select-none ${outer}`}
                  >
                    {/* Subtle inner top frame line on tablet/desktop */}
                    <div
                      aria-hidden="true"
                      className="hidden sm:block pointer-events-none absolute inset-1 rounded-xl border border-black/10"
                    />

                    {/* Top Card Area: Status Icon / Colorblind Marker / Desktop Revealed Pill */}
                    <div className="relative z-10 w-full min-w-0 flex items-center justify-between px-0.5 pt-0.5 min-h-[14px] sm:min-h-[18px]">
                      {showTypeIcon ? (
                        <span
                          className={`inline-flex items-center justify-center w-3.5 h-3.5 sm:w-5 sm:h-5 rounded-full border shrink-0 ${badgeCls}`}
                        >
                          {card.revealed && card.color !== 'assassin' && !colorblindMode ? (
                            <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                          ) : (
                            getCardSymbol(card.color)
                          )}
                        </span>
                      ) : (
                        <span className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                      )}

                      {card.revealed && (
                        <span className="hidden sm:inline-block text-[9px] font-display font-extrabold px-1.5 py-0.5 rounded-md bg-black/35 text-white/95 leading-none shrink-0">
                          مكشوفة
                        </span>
                      )}
                    </div>

                    {/* Bottom Dark Word Strip with crisp high-contrast Arabic text */}
                    <div
                      className={`relative z-10 w-full min-w-0 rounded-md sm:rounded-xl px-0.5 sm:px-1.5 py-0.5 sm:py-1.5 flex items-center justify-center overflow-hidden shadow-inner ${wordBar}`}
                    >
                      <span className="block w-full min-w-0 font-display font-extrabold text-[10px] min-[390px]:text-[11px] sm:text-sm lg:text-[15px] leading-[1.15] text-center break-words [overflow-wrap:anywhere] line-clamp-2">
                        {card.word}
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* BOTTOM CLUE INPUT BAR OR ACTIVE CLUE / GUESS CONTROLS */}
          <div className="space-y-2 w-full min-w-0">
            {/* Case 1: Spymaster Giving Clue */}
            {canGiveClue && (
              <form
                onSubmit={handleClueSubmit}
                className="relative rounded-2xl bg-[#0B0C10] border border-white/15 p-2 sm:p-2.5 flex flex-wrap sm:flex-nowrap items-center gap-2 shadow-xl shadow-black/35"
              >
                <input
                  type="text"
                  maxLength={24}
                  value={clueWord}
                  onChange={(e) => {
                    setClueWord(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder="اكتب تلميحك هنا (كلمة واحدة)..."
                  className="flex-1 min-w-[140px] min-h-[44px] sm:min-h-[46px] px-3 sm:px-4 rounded-xl bg-white text-[#0B0C10] placeholder:text-slate-400 font-display font-extrabold text-sm sm:text-base text-center outline-none focus:ring-2 focus:ring-amber-400 transition-shadow"
                />

                {/* Compact Number Selector Button + Floating Popover */}
                <div ref={countPickerRef} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      sound.click();
                      setCountPickerOpen((prev) => !prev);
                    }}
                    title="اختر عدد الكلمات المرتبطة بالتلميح"
                    aria-label="عدد الكلمات المرتبطة بالتلميح"
                    aria-expanded={countPickerOpen}
                    className="w-12 sm:w-14 min-h-[44px] sm:min-h-[46px] rounded-xl bg-white hover:bg-amber-50 text-rose-600 font-mono font-black text-lg sm:text-xl flex items-center justify-center border-2 border-white focus:border-red-500 shadow-sm transition-colors cursor-pointer tabular-nums"
                  >
                    {formatClueCount(clueCount)}
                  </button>

                  <AnimatePresence>
                    {countPickerOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.96 }}
                        transition={{ duration: 0.14 }}
                        className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-30 w-[210px] rounded-2xl bg-[#15171E] border border-white/20 shadow-2xl shadow-black/70 p-2.5 space-y-1.5"
                      >
                        <p className="text-[11px] font-display font-bold text-slate-300 text-center">
                          عدد الكلمات
                        </p>
                        <div className="grid grid-cols-4 gap-1.5">
                          {CLUE_COUNT_CHOICES.map((num) => {
                            const selected = clueCount === num;
                            return (
                              <button
                                key={num}
                                type="button"
                                onClick={() => {
                                  sound.click();
                                  setClueCount(num);
                                  setCountPickerOpen(false);
                                }}
                                className={`min-h-[34px] rounded-xl font-mono font-extrabold text-sm tabular-nums transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-[#C81E2B] text-white'
                                    : 'bg-[#0F1117] text-white border border-white/10 hover:border-amber-400/50'
                                }`}
                              >
                                {formatClueCount(num)}
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Emerald Send Button */}
                <button
                  type="submit"
                  className="min-h-[44px] sm:min-h-[46px] px-4 sm:px-5 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-md shadow-emerald-950/50 transition-all cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>إرسال</span>
                </button>
              </form>
            )}

            {/* Case 2: Guessing Stage -> Active Clue Pill + End Turn */}
            {game.turnStage === 'guessing' && game.currentClue && (
              <div
                className={`rounded-2xl border px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 shadow-lg ${
                  game.currentTeam === 'blue'
                    ? 'bg-sky-950/60 border-sky-400/45'
                    : 'bg-rose-950/60 border-rose-400/45'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="text-xs text-slate-300 font-semibold">
                    التلميح الحالي:
                  </span>
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-white text-[#0B0C10] shadow-sm">
                    <span className="font-display font-black text-sm sm:text-base">
                      {game.currentClue.word}
                    </span>
                    <span
                      className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg font-mono font-black text-xs sm:text-sm flex items-center justify-center tabular-nums text-white ${
                        game.currentTeam === 'blue' ? 'bg-sky-600' : 'bg-rose-600'
                      }`}
                    >
                      {formatClueCount(game.currentClue.count)}
                    </span>
                  </div>
                  <span className="text-xs text-slate-200 font-semibold tabular-nums">
                    {game.guessesRemaining >= 20
                      ? 'تخمينات مفتوحة'
                      : `متبقّي ${game.guessesRemaining} ${
                          game.guessesRemaining === 1 ? 'تخمين' : 'تخمينات'
                        }`}
                  </span>
                </div>

                {canEndTurn && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.click();
                      onEndTurn(false);
                    }}
                    className="min-h-[38px] sm:min-h-[40px] px-3.5 sm:px-4 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer shrink-0"
                  >
                    <SkipForward className="w-4 h-4" />
                    <span>إنهاء التخمين</span>
                  </button>
                )}
              </div>
            )}

            {/* Case 3: Waiting for Spymaster */}
            {game.turnStage === 'giving-clue' && !canGiveClue && (
              <div className="rounded-2xl bg-[#15171E]/85 border border-white/[0.08] px-4 py-3 text-center text-xs sm:text-sm text-slate-300">
                {activeTeamSpymasters.length === 0 ? (
                  <span className="text-amber-300 font-semibold">
                    لا يوجد قائد تجسس لـ {activeTeamName} — يمكن لأي لاعب الضغط على «انضم كقائد» في بطاقة الفريق.
                  </span>
                ) : (
                  <span>
                    قائد تجسس <strong className="text-white">{activeTeamName}</strong> يجهّز التلميح الآن...
                  </span>
                )}
              </div>
            )}

            {/* Validation / Error Banner */}
            {(localError || error) && (
              <div
                role="alert"
                className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2.5 text-rose-200 text-xs flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{localError ?? error}</span>
              </div>
            )}
          </div>
        </section>

        {/* RED TEAM SIDEBAR + SLEEK GAME LOG */}
        <aside
          aria-label="الفريق الأحمر وسجل الأحداث"
          className="order-3 space-y-3 min-w-0"
        >
          {renderRoleCard('red', 'operative', redOperatives)}
          <div className="hidden xl:block">
            {renderRemainingCounter('red', game.redRemaining)}
          </div>
          {renderRoleCard('red', 'spymaster', redSpymasters)}

          {/* Sleek Collapsible Game Log */}
          <div className="rounded-2xl bg-[#11192B]/90 border border-white/[0.09] overflow-hidden shadow-md">
            <button
              type="button"
              onClick={() => setLogExpanded((prev) => !prev)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white/[0.03] hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <span className="font-display font-bold text-xs text-slate-200 flex items-center gap-1.5">
                <ScrollText className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>سجل الأحداث</span>
                {logEntries.length > 0 && (
                  <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                    ({logEntries.length})
                  </span>
                )}
              </span>
              {logExpanded ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {logExpanded && (
              <div className="p-2.5 max-h-[220px] overflow-y-auto space-y-1.5 border-t border-white/[0.06]">
                {logEntries.length === 0 ? (
                  <p className="text-[11px] text-slate-400 text-center py-4">
                    ستظهر التلميحات والكلمات المكشوفة هنا لحظة بلحظة.
                  </p>
                ) : (
                  logEntries.map((entry) => {
                    const teamTone =
                      entry.team === 'blue'
                        ? 'border-sky-400/25 bg-sky-500/10'
                        : entry.team === 'red'
                          ? 'border-rose-400/25 bg-rose-500/10'
                          : 'border-white/[0.07] bg-white/[0.03]';

                    return (
                      <div
                        key={entry.id}
                        className={`rounded-xl border px-2.5 py-1.5 text-[11px] leading-relaxed ${teamTone}`}
                      >
                        {entry.type === 'clue' && entry.word ? (
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-slate-200 truncate">
                              <strong className="text-white">{entry.actorName}</strong>:{' '}
                              «{entry.word}»
                            </span>
                            {typeof entry.count === 'number' && (
                              <span
                                className={`px-1.5 py-0.5 rounded-md font-mono font-bold text-[10px] text-white shrink-0 ${
                                  entry.team === 'blue' ? 'bg-sky-600' : 'bg-rose-600'
                                }`}
                              >
                                {formatClueCount(entry.count)}
                              </span>
                            )}
                          </div>
                        ) : (
                          <p className="text-slate-200">{entry.message}</p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </motion.div>
  );
}
