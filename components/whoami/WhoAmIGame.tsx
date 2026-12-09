import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  HelpCircle,
  Lightbulb,
  MessageCircle,
  Send,
  SkipForward,
  Sparkles,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { getWhoAmICategoryLabel } from '../../data/whoAmICharacters';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import {
  calculateWhoAmIHintPoints,
  WHO_AM_I_HINT_POINTS,
  WHO_AM_I_MAX_GUESSES,
  WHO_AM_I_MAX_HINTS,
} from '../../lib/whoAmIEngine';
import type { Player, RoomState, WhoAmIGameState } from '../../types/game';
import { WinnerPodium } from '../WinnerPodium';

interface WhoAmIGameProps {
  room: RoomState;
  game: WhoAmIGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onRevealHint: (forceManual?: boolean) => Promise<void> | void;
  onSubmitGuess: (
    guessText: string,
  ) => Promise<'correct' | 'close' | 'wrong' | 'ignored'>;
  onSendChatMessage: (
    text: string,
  ) => Promise<'sent' | 'blocked-spoiler' | 'ignored'>;
  onEndTurn: () => Promise<void> | void;
  onNextTurn: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => Promise<void> | void;
}

export function WhoAmIGame({
  room,
  game,
  players,
  currentPlayerId,
  isHost,
  onRevealHint,
  onSubmitGuess,
  onSendChatMessage,
  onEndTurn,
  onNextTurn,
  onRestartGame,
  onReturnToLobby,
}: WhoAmIGameProps) {
  const [guessInput, setGuessInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [isChatBusy, setIsChatBusy] = useState(false);
  const [guessFeedback, setGuessFeedback] = useState<{
    type: 'close' | 'wrong' | 'correct';
    message: string;
  } | null>(null);
  const [chatWarning, setChatWarning] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const autoEndedRoundRef = useRef<number | null>(null);
  const autoHintTriggeredCountRef = useRef<number>(0);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const roundNumber = game.turnIndex + 1;
  const totalRounds = Math.max(1, game.turnOrder.length);
  const isUntimed = game.turnEndsAt === null || room.timerEnabled === false;

  // Reset per-round local state
  useEffect(() => {
    setGuessInput('');
    setChatInput('');
    setGuessFeedback(null);
    setChatWarning(null);
    autoEndedRoundRef.current = null;
    autoHintTriggeredCountRef.current = 0;
  }, [game.turnIndex, game.currentCharacter.id]);

  // Live 250ms clock for smooth round countdown + progressive hint countdown
  useEffect(() => {
    if (game.phase !== 'playing-turn') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [game.phase, game.turnIndex]);

  const remainingRoundSec = useMemo(() => {
    if (game.phase !== 'playing-turn' || isUntimed || !game.turnEndsAt) return 0;
    return Math.max(0, Math.ceil((game.turnEndsAt - nowMs) / 1000));
  }, [game.phase, isUntimed, game.turnEndsAt, nowMs]);

  const nextHintRemainingSec = useMemo(() => {
    if (
      game.phase !== 'playing-turn' ||
      isUntimed ||
      !game.nextHintAt ||
      game.revealedHintsCount >= WHO_AM_I_MAX_HINTS
    ) {
      return null;
    }
    return Math.max(0, Math.ceil((game.nextHintAt - nowMs) / 1000));
  }, [game.phase, isUntimed, game.nextHintAt, game.revealedHintsCount, nowMs]);

  useCountdownSound(remainingRoundSec, game.phase === 'playing-turn' && !isUntimed);

  // Progressive hint auto-reveal driven by Host when nextHintAt is reached
  useEffect(() => {
    if (!isHost || game.phase !== 'playing-turn' || isUntimed) return;
    if (!game.nextHintAt || game.revealedHintsCount >= WHO_AM_I_MAX_HINTS) return;
    if (nowMs < game.nextHintAt) return;
    if (autoHintTriggeredCountRef.current >= game.revealedHintsCount) return;

    autoHintTriggeredCountRef.current = game.revealedHintsCount;
    void onRevealHint(false);
  }, [
    isHost,
    game.phase,
    isUntimed,
    game.nextHintAt,
    game.revealedHintsCount,
    nowMs,
    onRevealHint,
  ]);

  // Auto-finalize round on timeout (Host triggers)
  useEffect(() => {
    if (!isHost || game.phase !== 'playing-turn' || isUntimed || !game.turnEndsAt) {
      return;
    }
    if (remainingRoundSec > 0) return;
    if (autoEndedRoundRef.current === game.turnIndex) return;
    autoEndedRoundRef.current = game.turnIndex;
    void onEndTurn();
  }, [
    isHost,
    game.phase,
    isUntimed,
    game.turnEndsAt,
    remainingRoundSec,
    game.turnIndex,
    onEndTurn,
  ]);

  const myGuesses = useMemo(
    () => game.guesses.filter((g) => g.playerId === currentPlayerId),
    [game.guesses, currentPlayerId],
  );
  const myRemainingGuesses = Math.max(0, WHO_AM_I_MAX_GUESSES - myGuesses.length);
  const revealedCount = Math.max(
    1,
    Math.min(WHO_AM_I_MAX_HINTS, game.revealedHintsCount),
  );
  const currentPointsValue = calculateWhoAmIHintPoints(revealedCount);

  const standings = useMemo(() => {
    return [...players].sort((a, b) => {
      const diff = (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
      if (diff !== 0) return diff;
      return (game.solvedCountByPlayer[b.id] ?? 0) - (game.solvedCountByPlayer[a.id] ?? 0);
    });
  }, [players, game.matchScores, game.solvedCountByPlayer]);

  const chatMessages = game.chatMessages ?? [];

  const {
    autoAdvanceSec,
    remainingSec: autoAdvanceRemainingSec,
    cancelAutoAdvance,
  } = useAutoAdvance({
    active: game.phase === 'turn-summary' && Boolean(game.turnSummary),
    isHost,
    roundKey: game.turnIndex,
    autoAdvanceSec: game.autoAdvanceSec,
    onAdvance: onNextTurn,
  });

  const handleGuessSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isBusy || myRemainingGuesses <= 0 || !guessInput.trim()) return;
    setIsBusy(true);
    setGuessFeedback(null);
    try {
      const outcome = await onSubmitGuess(guessInput.trim());
      if (outcome === 'correct') {
        setGuessInput('');
        setGuessFeedback({
          type: 'correct',
          message: 'إجابة صحيحة! كسبت نقاط الجولة.',
        });
      } else if (outcome === 'close') {
        setGuessInput('');
        setGuessFeedback({
          type: 'close',
          message: 'قريب جداً! اقتربت كثيراً من الاسم الصحيح — جرّب تعديل الاسم بدقة.',
        });
      } else if (outcome === 'wrong') {
        setGuessInput('');
        setGuessFeedback({
          type: 'wrong',
          message:
            myRemainingGuesses - 1 > 0
              ? 'إجابة غير صحيحة، ركّز في التلميحات وحاول مجدداً.'
              : 'إجابة غير صحيحة! استنفدت محاولاتك الثلاث لهذه الجولة.',
        });
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isChatBusy || !chatInput.trim()) return;
    setIsChatBusy(true);
    setChatWarning(null);
    try {
      const outcome = await onSendChatMessage(chatInput.trim());
      if (outcome === 'sent') {
        setChatInput('');
      } else if (outcome === 'blocked-spoiler') {
        setChatWarning('ممنوع كتابة اسم الشخصية السرية أو تلميح يكشفها في الدردشة!');
      }
    } finally {
      setIsChatBusy(false);
    }
  };

  const handleInputFocusScroll = (el: HTMLElement | null) => {
    if (!el) return;
    window.setTimeout(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 180);
  };

  // ---------------- FINAL RESULTS ----------------
  if (game.phase === 'final-results') {
    const podiumEntries = [...players]
      .sort((a, b) => {
        const scoreDiff =
          (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
        if (scoreDiff !== 0) return scoreDiff;
        const solvedDiff =
          (game.solvedCountByPlayer[b.id] ?? 0) -
          (game.solvedCountByPlayer[a.id] ?? 0);
        if (solvedDiff !== 0) return solvedDiff;
        return a.joinedAt - b.joinedAt;
      })
      .map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        isBot: p.isBot,
        score: game.matchScores[p.id] ?? 0,
        subtitle: `عرف ${game.solvedCountByPlayer[p.id] ?? 0} شخصية`,
      }));

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <WinnerPodium
          title="النتائج النهائية — من أنا؟"
          subtitle={`تم لعب ${totalRounds} جولات من سباق التلميحات`}
          entries={podiumEntries}
          currentPlayerId={currentPlayerId}
          isHost={isHost}
          playAgainLabel="لعب مرة أخرى"
          lobbyLabel="العودة للوبي"
          waitingMessage="في انتظار صاحب الغرفة لبدء مباراة جديدة أو العودة للوبي..."
          onPlayAgain={() => void onRestartGame()}
          onReturnToLobby={() => void onReturnToLobby()}
        />
      </div>
    );
  }

  // ---------------- TURN SUMMARY (ROUND RESULTS) ----------------
  if (game.phase === 'turn-summary' && game.turnSummary) {
    const summary = game.turnSummary;
    const winner = summary.winnerId ? playerMap[summary.winnerId] : null;
    const winnerAvatar = winner ? getAvatarById(winner.avatarId) : null;

    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6"
      >
        <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-6 sm:p-8 text-center space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.05] border border-white/10 text-xs font-semibold text-slate-300">
            <span>
              نتيجة الجولة {summary.turnNumber} من {totalRounds}
            </span>
            <span>·</span>
            <span className="text-amber-300">
              {getWhoAmICategoryLabel(summary.category)}
            </span>
          </div>

          <div className="space-y-2">
            <p className="text-xs uppercase tracking-wider text-slate-400">
              الشخصية السرية كانت
            </p>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white">
              {summary.characterName}
            </h2>
          </div>

          {summary.solved && winner ? (
            <div className="max-w-md mx-auto rounded-2xl bg-emerald-500/12 border border-emerald-400/30 p-4 flex items-center justify-between gap-3 text-right">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0 ${
                    winnerAvatar?.bgClass ?? 'bg-slate-800'
                  }`}
                >
                  {winnerAvatar?.emoji ?? '🏆'}
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-emerald-300 font-semibold flex items-center gap-1">
                    <Trophy className="w-3.5 h-3.5" />
                    <span>الأسرع في المعرفة!</span>
                  </p>
                  <p className="font-display font-bold text-lg text-white truncate">
                    {winner.name}
                  </p>
                  <p className="text-xs text-slate-300">
                    من التلميح رقم {summary.hintsUsed} خلال {summary.elapsedSec} ثانية
                  </p>
                </div>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-300 font-display font-extrabold text-lg shrink-0">
                +{summary.pointsEarned}
              </div>
            </div>
          ) : (
            <div className="max-w-md mx-auto rounded-2xl bg-rose-500/10 border border-rose-400/25 p-4 text-sm text-rose-200 flex items-center justify-center gap-2">
              <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
              <span>
                {summary.reason === 'out-of-guesses'
                  ? 'نفدت محاولات جميع اللاعبين دون معرفة الشخصية!'
                  : summary.reason === 'timeout'
                    ? 'انتهى الوقت ولم يتمكن أحد من معرفة الشخصية!'
                    : 'تم تخطي هذه الجولة وكشف الشخصية.'}
              </span>
            </div>
          )}

          {/* All 5 hints review */}
          <div className="text-right space-y-2 pt-2">
            <p className="text-xs font-semibold text-slate-400">تلميحات الشخصية:</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {game.currentCharacter.hints.map((hint, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-[#0F1117] border border-white/[0.07] px-3.5 py-2.5 text-xs text-slate-200 flex items-start gap-2"
                >
                  <span className="w-5 h-5 rounded-md bg-amber-400/15 text-amber-300 font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{hint}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Mini Standings */}
        <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 space-y-3">
          <h3 className="font-display font-bold text-sm text-slate-300 flex items-center gap-2">
            <Crown className="w-4 h-4 text-amber-400" />
            <span>الترتيب الحالي</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {standings.map((p, idx) => {
              const avatar = getAvatarById(p.avatarId);
              const pts = game.matchScores[p.id] ?? 0;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border ${
                    p.id === currentPlayerId
                      ? 'bg-amber-400/10 border-amber-400/35'
                      : 'bg-[#0F1117] border-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xs font-bold text-slate-400 w-5 text-center">
                      #{idx + 1}
                    </span>
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0 ${
                        avatar?.bgClass ?? 'bg-slate-800'
                      }`}
                    >
                      {avatar?.emoji ?? '😀'}
                    </span>
                    <span className="font-semibold text-sm text-white truncate">
                      {p.name}
                    </span>
                  </div>
                  <span className="font-display font-bold text-sm text-amber-300">
                    {pts} نقطة
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {autoAdvanceSec > 0 ? (
            <span className="text-xs font-semibold text-amber-300 tabular-nums inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>
                {roundNumber >= totalRounds
                  ? `الانتقال للترتيب النهائي تلقائياً خلال ${autoAdvanceRemainingSec} ث...`
                  : `الانتقال للجولة التالية تلقائياً خلال ${autoAdvanceRemainingSec} ث...`}
              </span>
            </span>
          ) : (
            <span />
          )}

          {isHost ? (
            <button
              type="button"
              onClick={() => {
                cancelAutoAdvance();
                void onNextTurn();
              }}
              className="min-h-[50px] px-8 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-base inline-flex items-center gap-2 transition-colors cursor-pointer shadow-lg shadow-amber-500/15"
            >
              <span>
                {roundNumber >= totalRounds
                  ? 'عرض الترتيب النهائي'
                  : autoAdvanceSec > 0
                    ? 'الجولة التالية الآن'
                    : 'الجولة التالية'}
              </span>
              <SkipForward className="w-4 h-4" />
            </button>
          ) : autoAdvanceSec <= 0 ? (
            <div className="px-5 py-3 rounded-2xl bg-[#15171E] border border-white/10 text-sm text-slate-300">
              بانتظار صاحب الغرفة للانتقال للجولة التالية...
            </div>
          ) : null}
        </div>
      </motion.div>
    );
  }

  // ---------------- PLAYING-TURN (SIMULTANEOUS HINT RACE) ----------------
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5"
    >
      {/* Top Bar: Round Info + Descending Points Ladder + Timer */}
      <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-3 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-300 font-display font-bold text-xs sm:text-sm">
            الجولة {roundNumber} / {totalRounds}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-[#0F1117] border border-white/[0.08] text-slate-200 text-xs sm:text-sm font-semibold">
            {getWhoAmICategoryLabel(game.currentCharacter.category)}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>جائزة الإجابة الآن: {currentPointsValue} نقطة</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
          {/* Descending Points Tiers (500 -> 400 -> 300 -> 200 -> 100) */}
          <div
            className="flex items-center gap-1.5 bg-[#0F1117] border border-white/[0.06] rounded-xl px-2.5 py-1.5"
            aria-label="سلم النقاط التنازلي حسب التلميح"
          >
            {WHO_AM_I_HINT_POINTS.map((pts, idx) => {
              const tierNum = idx + 1;
              const isCurrent = tierNum === revealedCount;
              const isPassed = tierNum < revealedCount;
              return (
                <span
                  key={pts}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition-colors ${
                    isCurrent
                      ? 'bg-amber-400 text-slate-950'
                      : isPassed
                        ? 'text-slate-500 line-through'
                        : 'text-slate-300'
                  }`}
                >
                  {pts}
                </span>
              );
            })}
          </div>

          <div
            className={`px-3.5 py-1.5 rounded-xl border font-display font-bold text-sm inline-flex items-center gap-1.5 ${
              isUntimed
                ? 'bg-[#0F1117] border-white/10 text-slate-300'
                : remainingRoundSec <= 10
                  ? 'bg-rose-500/20 border-rose-400/40 text-rose-300 animate-pulse'
                  : 'bg-[#0F1117] border-white/10 text-white'
            }`}
          >
            <Clock className="w-4 h-4 text-amber-400" />
            <span>{isUntimed ? 'بدون مؤقت' : `${remainingRoundSec} ث`}</span>
          </div>
        </div>
      </div>

      {/* Mystery Card + Progressive Hints */}
      <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400/25 to-orange-500/20 border border-amber-400/35 flex items-center justify-center shrink-0">
              <HelpCircle className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <h2 className="font-display font-extrabold text-lg sm:text-xl text-white">
                من هذه الشخصية السرية؟
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                يظهر تلميح جديد تلقائياً كل بضع ثوانٍ — أول من يكتب الاسم الصحيح يفوز!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {revealedCount < WHO_AM_I_MAX_HINTS && nextHintRemainingSec !== null && (
              <span className="px-3 py-1.5 rounded-xl bg-[#0F1117] border border-amber-400/25 text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                <span>التلميح القادم خلال {nextHintRemainingSec} ث</span>
              </span>
            )}
            {isHost && revealedCount < WHO_AM_I_MAX_HINTS && (
              <button
                type="button"
                onClick={() => void onRevealHint(true)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>كشف التلميح التالي ({revealedCount + 1}/٥)</span>
              </button>
            )}
            {isHost && (
              <button
                type="button"
                onClick={() => void onEndTurn()}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>إنهاء وكشف الإجابة</span>
              </button>
            )}
          </div>
        </div>

        {/* 5 Hint Slots */}
        <div className="space-y-2.5">
          {game.currentCharacter.hints.map((hintText, idx) => {
            const hintNum = idx + 1;
            const isRevealed = hintNum <= revealedCount;
            const tierPts = WHO_AM_I_HINT_POINTS[idx];
            return (
              <motion.div
                key={hintNum}
                initial={false}
                animate={{ opacity: isRevealed ? 1 : 0.45 }}
                className={`rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                  isRevealed
                    ? hintNum === revealedCount
                      ? 'bg-[#0F1117] border-amber-400/45 shadow-sm shadow-amber-500/10'
                      : 'bg-[#0F1117] border-white/[0.08]'
                    : 'bg-[#0F1117]/50 border-white/[0.04]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-xl text-xs font-extrabold flex items-center justify-center shrink-0 ${
                      isRevealed
                        ? 'bg-amber-400/20 text-amber-300 border border-amber-400/35'
                        : 'bg-white/[0.04] text-slate-500'
                    }`}
                  >
                    {hintNum}
                  </span>
                  <p
                    className={`text-sm sm:text-base leading-relaxed ${
                      isRevealed ? 'text-white font-medium' : 'text-slate-500 italic'
                    }`}
                  >
                    {isRevealed ? hintText : `تلميح #${hintNum} سيظهر لاحقاً...`}
                  </p>
                </div>
                <span
                  className={`text-[11px] font-bold px-2 py-1 rounded-lg shrink-0 ${
                    isRevealed
                      ? 'bg-white/[0.05] text-amber-300'
                      : 'bg-white/[0.03] text-slate-500'
                  }`}
                >
                  {tierPts} ن
                </span>
              </motion.div>
            );
          })}
        </div>

        {/* Guess Input Form */}
        <div className="pt-2 border-t border-white/[0.06] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="whoami-guess-input"
              className="text-sm font-bold text-white flex items-center gap-2"
            >
              <Target className="w-4 h-4 text-amber-400" />
              <span>اكتب تخمينك هنا</span>
            </label>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-400">المحاولات المتبقية:</span>
              <div className="flex items-center gap-1">
                {[0, 1, 2].map((slotIdx) => {
                  const usedGuess = myGuesses[slotIdx];
                  return (
                    <span
                      key={slotIdx}
                      className={`w-3 h-3 rounded-full border ${
                        usedGuess
                          ? usedGuess.isClose
                            ? 'bg-amber-400 border-amber-300'
                            : 'bg-rose-500 border-rose-400'
                          : 'bg-emerald-400/30 border-emerald-400'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="text-xs font-bold text-amber-300 mr-1">
                ({myRemainingGuesses} / {WHO_AM_I_MAX_GUESSES})
              </span>
            </div>
          </div>

          <form onSubmit={handleGuessSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="whoami-guess-input"
              name={`whoami_guess_${game.turnIndex}`}
              type="text"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-autocomplete="none"
              disabled={isBusy || myRemainingGuesses <= 0}
              value={guessInput}
              onChange={(e) => setGuessInput(e.target.value)}
              onFocus={(e) => handleInputFocusScroll(e.currentTarget)}
              placeholder={
                myRemainingGuesses > 0
                  ? 'اكتب اسم الشخصية السرية...'
                  : 'استنفدت تخميناتك الثلاثة لهذه الجولة'
              }
              className="flex-1 min-h-[48px] px-4 py-3 rounded-2xl bg-[#0F1117] border border-white/15 focus:border-red-500 focus:outline-none text-white placeholder:text-slate-500 text-base disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isBusy || myRemainingGuesses <= 0 || !guessInput.trim()}
              className="min-h-[48px] px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>تخمين</span>
            </button>
          </form>

          <AnimatePresence mode="wait">
            {guessFeedback && (
              <motion.div
                key={guessFeedback.type + guessFeedback.message}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className={`rounded-2xl px-4 py-3 text-xs sm:text-sm font-bold flex items-center gap-2 border ${
                  guessFeedback.type === 'close'
                    ? 'bg-amber-400/15 border-amber-400/50 text-amber-200'
                    : guessFeedback.type === 'correct'
                      ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                      : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                }`}
              >
                {guessFeedback.type === 'close' ? (
                  <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                ) : guessFeedback.type === 'correct' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span>{guessFeedback.message}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom Split: Live Guesses Log + Anti-Spoiler Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Live Guesses Feed */}
        <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm sm:text-base text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-amber-400" />
              <span>محاولات اللاعبين</span>
            </h3>
            <span className="text-xs text-slate-400">
              {game.guesses.length} محاولة
            </span>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {game.guesses.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                لم يُرسل أحد تخميناً بعد... كن أول من يخمن!
              </p>
            ) : (
              [...game.guesses].reverse().map((g) => {
                const p = playerMap[g.playerId];
                const avatar = p ? getAvatarById(p.avatarId) : null;
                const isMine = g.playerId === currentPlayerId;
                return (
                  <div
                    key={g.id}
                    className={`rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2 ${
                      g.isClose
                        ? 'bg-amber-400/10 border-amber-400/35'
                        : 'bg-[#0F1117] border-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm shrink-0 ${
                          avatar?.bgClass ?? 'bg-slate-800'
                        }`}
                      >
                        {avatar?.emoji ?? '😀'}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {p?.name ?? 'لاعب'}
                          <span className="text-slate-400 font-normal mr-1.5">
                            (محاولة {g.attemptNumber}/{WHO_AM_I_MAX_GUESSES})
                          </span>
                        </p>
                        {isMine && (
                          <p className="text-xs text-slate-300 truncate">
                            تخمينك: {g.text}
                          </p>
                        )}
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                        g.isClose
                          ? 'bg-amber-400/20 text-amber-300 border border-amber-400/35'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {g.isClose ? 'قريب جداً!' : 'خطأ'}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Anti-Spoiler Round Chat */}
        <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm sm:text-base text-white flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-amber-400" />
                <span>دردشة الجولة</span>
              </h3>
              <span className="text-[11px] text-slate-400">
                يُمنع كتابة الإجابة
              </span>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {chatMessages.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  تفاعل مع أصدقائك هنا — الدردشة محمية تلقائياً ضد كشف الإجابة.
                </p>
              ) : (
                chatMessages.map((m) => {
                  const p = playerMap[m.playerId];
                  const avatar = p ? getAvatarById(p.avatarId) : null;
                  return (
                    <div
                      key={m.id}
                      className="rounded-2xl bg-[#0F1117] border border-white/[0.06] px-3 py-2 flex items-start gap-2.5"
                    >
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs shrink-0 mt-0.5 ${
                          avatar?.bgClass ?? 'bg-slate-800'
                        }`}
                      >
                        {avatar?.emoji ?? '😀'}
                      </span>
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold text-amber-300 ml-1.5">
                          {p?.name ?? 'لاعب'}:
                        </span>
                        <span className="text-xs text-slate-200 break-words">
                          {m.text}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="space-y-2">
            {chatWarning && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-xs text-rose-200 font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{chatWarning}</span>
              </div>
            )}

            <form onSubmit={handleChatSubmit} className="flex gap-2">
              <input
                name={`whoami_chat_${game.turnIndex}`}
                type="text"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                disabled={isChatBusy}
                value={chatInput}
                onChange={(e) => {
                  setChatInput(e.target.value);
                  if (chatWarning) setChatWarning(null);
                }}
                onFocus={(e) => handleInputFocusScroll(e.currentTarget)}
                placeholder="اكتب رسالة (ممنوع كتابة الإجابة)..."
                className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0F1117] border border-white/10 focus:border-red-500 focus:outline-none text-white placeholder:text-slate-500 text-sm"
              />
              <button
                type="submit"
                disabled={isChatBusy || !chatInput.trim()}
                className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-white font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>إرسال</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
