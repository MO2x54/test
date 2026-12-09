import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Gavel,
  LogOut,
  Plus,
  Send,
  ShieldCheck,
  Trophy,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { getSharedQuizCategoryLabel } from '../../data/quizCategories';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import {
  MAZAD_FAIL_BIDDER_PENALTY,
  MAZAD_FAIL_OTHERS_BONUS,
  MAZAD_PROOF_DURATION_SEC,
  MAZAD_WIN_BASE_POINTS,
  MAZAD_WIN_PER_ANSWER_POINTS,
} from '../../lib/mazadEngine';
import { sound } from '../../lib/sound';
import type {
  MazadGameState,
  Player,
  RoomState,
} from '../../types/game';
import { WinnerPodium } from '../WinnerPodium';

interface MazadGameProps {
  room: RoomState;
  game: MazadGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onPlaceBid: (amount: number) => Promise<void> | void;
  onPassBid: () => Promise<void> | void;
  onLockBidding: () => Promise<void> | void;
  onSubmitAnswer: (
    answerText: string,
  ) => Promise<'accepted' | 'duplicate' | 'invalid' | 'ignored'>;
  onFinishProving: () => Promise<void> | void;
  onToggleAnswerRejection: (answerId: string) => Promise<void> | void;
  onFinalizeReview: () => Promise<void> | void;
  onNextRound: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => void;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MazadGame({
  room,
  game,
  players,
  currentPlayerId,
  isHost,
  onPlaceBid,
  onPassBid,
  onLockBidding,
  onSubmitAnswer,
  onFinishProving,
  onToggleAnswerRejection,
  onFinalizeReview,
  onNextRound,
  onRestartGame,
  onReturnToLobby,
}: MazadGameProps) {
  const [customBidInput, setCustomBidInput] = useState('');
  const [answerInput, setAnswerInput] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'info' | 'success';
    text: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [remainingSec, setRemainingSec] = useState(0);

  const answerInputRef = useRef<HTMLInputElement | null>(null);
  const autoActionKeyRef = useRef<string | null>(null);

  const playersMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const minNextBid = Math.max(game.currentPrompt.minBid, game.highestBid + 1);
  const maxAllowedBid = game.currentPrompt.maxBid;
  const hasPassed = Boolean(game.passedPlayerIds[currentPlayerId]);
  const isHighestBidder = game.highestBidderId === currentPlayerId;
  const canBid =
    game.phase === 'bidding' &&
    !hasPassed &&
    !isHighestBidder &&
    minNextBid <= maxAllowedBid;

  const bidderPlayer = game.highestBidderId
    ? playersMap[game.highestBidderId]
    : undefined;
  const targetBid = Math.max(game.currentPrompt.minBid, game.highestBid);

  const hasOtherHumanReviewer = useMemo(
    () =>
      players.some(
        (p) => !p.isBot && !p.isDemo && p.id !== game.highestBidderId,
      ),
    [players, game.highestBidderId],
  );
  const canReviewAnswers =
    game.phase === 'review' &&
    (currentPlayerId !== game.highestBidderId || !hasOtherHumanReviewer);

  const activeEndsAt =
    game.phase === 'bidding'
      ? game.biddingEndsAt
      : game.phase === 'proving'
        ? game.proofEndsAt
        : game.phase === 'review'
          ? game.reviewEndsAt
          : null;

  const {
    autoAdvanceSec,
    remainingSec: autoAdvanceRemainingSec,
    cancelAutoAdvance,
  } = useAutoAdvance({
    active:
      game.phase === 'round-results' &&
      Boolean(game.roundSummary),
    isHost,
    roundKey: game.roundNumber,
    autoAdvanceSec: game.autoAdvanceSec,
    onAdvance: onNextRound,
  });

  // Reset UI state & trigger sound cues on phase/round transitions
  useEffect(() => {
    setFeedback(null);
    setIsSubmitting(false);
    autoActionKeyRef.current = null;
    if (game.phase === 'bidding') {
      setCustomBidInput('');
    } else if (game.phase === 'proving') {
      setAnswerInput('');
      sound.startGame();
      if (game.highestBidderId === currentPlayerId) {
        window.setTimeout(() => answerInputRef.current?.focus(), 60);
      }
    } else if (game.phase === 'review') {
      sound.reveal();
    } else if (game.phase === 'round-results') {
      if (game.roundSummary?.succeeded) {
        sound.correct();
      } else {
        sound.wrong();
      }
    }
  }, [game.phase, game.roundNumber, game.highestBidderId, currentPlayerId, game.roundSummary]);

  useCountdownSound(
    remainingSec,
    Boolean(activeEndsAt) &&
      (game.phase === 'bidding' ||
        game.phase === 'proving' ||
        game.phase === 'review'),
  );

  // Countdown display ticker
  useEffect(() => {
    if (!activeEndsAt) {
      setRemainingSec(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.ceil((activeEndsAt - Date.now()) / 1000));
      setRemainingSec(diff);
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [activeEndsAt]);

  // Auto-advance timers driven by Host (with bidder backup on proving timeout)
  useEffect(() => {
    if (!activeEndsAt) return;
    const canDriveTimer =
      isHost || (game.phase === 'proving' && game.highestBidderId === currentPlayerId);
    if (!canDriveTimer) return;

    const actionKey = `${game.roundNumber}:${game.phase}:${activeEndsAt}`;
    if (autoActionKeyRef.current === actionKey) return;

    const trigger = () => {
      if (autoActionKeyRef.current === actionKey) return;
      autoActionKeyRef.current = actionKey;
      if (game.phase === 'bidding') {
        void onLockBidding();
      } else if (game.phase === 'proving') {
        void onFinishProving();
      } else if (game.phase === 'review') {
        void onFinalizeReview();
      }
    };

    const msLeft = activeEndsAt - Date.now();
    if (msLeft <= 0) {
      trigger();
      return;
    }

    const timer = window.setTimeout(trigger, msLeft + 250);
    return () => window.clearTimeout(timer);
  }, [
    activeEndsAt,
    currentPlayerId,
    game.highestBidderId,
    game.phase,
    game.roundNumber,
    isHost,
    onFinalizeReview,
    onFinishProving,
    onLockBidding,
  ]);

  const leaderboard = useMemo(() => {
    return [...players].sort((a, b) => {
      const scoreDiff = (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      const winDiff =
        (game.successfulBidsByPlayer[b.id] ?? 0) -
        (game.successfulBidsByPlayer[a.id] ?? 0);
      if (winDiff !== 0) return winDiff;
      return a.joinedAt - b.joinedAt;
    });
  }, [players, game.matchScores, game.successfulBidsByPlayer]);

  const handleQuickBid = async (amount: number) => {
    if (!canBid || isSubmitting) return;
    if (amount < minNextBid || amount > maxAllowedBid) return;
    setFeedback(null);
    setIsSubmitting(true);
    try {
      await onPlaceBid(amount);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCustomBidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canBid || isSubmitting) return;
    const normalizedDigits = customBidInput
      .trim()
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
    const parsed = Number.parseInt(normalizedDigits, 10);
    if (!Number.isFinite(parsed) || parsed < minNextBid || parsed > maxAllowedBid) {
      setFeedback({
        type: 'error',
        text: `أدخل رقماً بين ${minNextBid} و ${maxAllowedBid}.`,
      });
      return;
    }
    setFeedback(null);
    setCustomBidInput('');
    setIsSubmitting(true);
    try {
      await onPlaceBid(parsed);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePass = async () => {
    if (!canBid || isSubmitting) return;
    setFeedback(null);
    setIsSubmitting(true);
    try {
      await onPassBid();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAnswerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (game.phase !== 'proving' || !isHighestBidder || isSubmitting) return;
    const cleaned = answerInput.trim();
    if (!cleaned) return;

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const outcome = await onSubmitAnswer(cleaned);
      if (outcome === 'accepted') {
        setAnswerInput('');
        setFeedback({ type: 'success', text: 'تم تسجيل الإجابة!' });
        window.setTimeout(() => answerInputRef.current?.focus(), 20);
      } else if (outcome === 'duplicate') {
        setFeedback({
          type: 'error',
          text: 'هذه الإجابة مكررة في نفس الجولة — اكتب إجابة مختلفة!',
        });
        answerInputRef.current?.select();
      } else if (outcome === 'invalid') {
        setFeedback({
          type: 'error',
          text: 'اكتب إجابة واضحة مكوّنة من حرفين مختلفين على الأقل.',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const quickIncrements = useMemo(() => {
    const values: number[] = [];
    for (const delta of [0, 1, 2]) {
      const candidate = minNextBid + delta;
      if (candidate <= maxAllowedBid) values.push(candidate);
    }
    return values;
  }, [minNextBid, maxAllowedBid]);

  const acceptedNowCount = game.answers.filter((a) => !a.rejected).length;
  const proofProgressPct = Math.min(
    100,
    Math.round((game.answers.length / Math.max(1, targetBid)) * 100),
  );
  const potentialWinReward =
    MAZAD_WIN_BASE_POINTS + targetBid * MAZAD_WIN_PER_ANSWER_POINTS;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6"
    >
      {/* Top Game HUD */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-3xl bg-[#15171E] border border-white/[0.08] px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
            <Gavel className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap tabular-nums">
              <span className="font-display font-extrabold text-xl text-white">
                مزاد
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-bold text-amber-300">
                جولة {game.roundNumber} / {game.totalRounds}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">
                {game.currentPrompt.category}
                {game.category === 'mixed'
                  ? ` (${getSharedQuizCategoryLabel(game.category)})`
                  : ''}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {game.phase === 'bidding'
                ? 'مرحلة المزايدة — زايد برقم أعلى أو انسحب'
                : game.phase === 'proving'
                  ? `مرحلة الإثبات — ${game.proofDurationSec ?? MAZAD_PROOF_DURATION_SEC} ثانية لإثبات الرقم`
                  : game.phase === 'review'
                    ? 'مراجعة سريعة للإجابات قبل اعتماد النقاط'
                    : game.phase === 'round-results'
                      ? 'نتيجة الجولة وتحديث الترتيب'
                      : 'الترتيب النهائي لبطل المزاد'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {(game.phase === 'bidding' ||
            game.phase === 'proving' ||
            game.phase === 'review') &&
            (activeEndsAt ? (
              <div
                className={`min-h-[40px] px-3.5 rounded-xl border flex items-center gap-1.5 font-mono font-bold text-sm tabular-nums whitespace-nowrap shrink-0 ${
                  remainingSec <= 5
                    ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                    : 'bg-[#0F1117] border-white/10 text-amber-300'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span dir="ltr">{formatClock(remainingSec)}</span>
              </div>
            ) : (
              <div className="min-h-[40px] px-3.5 rounded-xl border bg-[#0F1117] border-white/10 text-slate-300 flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0">
                <Clock className="w-4 h-4 text-slate-400" />
                <span>بدون مؤقت</span>
              </div>
            ))}
        </div>
      </header>

      <AnimatePresence mode="wait">
        {/* ================= PHASE 1: BIDDING ================= */}
        {game.phase === 'bidding' && (
          <motion.section
            key={`bidding-${game.roundNumber}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
          >
            {/* Primary Auction Stage */}
            <div className="lg:col-span-7 rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-6">
              {/* Challenge Title */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <span>تحدي الجولة</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-400">{game.currentPrompt.category}</span>
                </div>
                <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white leading-snug text-balance">
                  اذكر أكبر عدد من: {game.currentPrompt.title}
                </h2>
                <p className="text-sm text-slate-400">
                  {game.currentPrompt.hint} — خلال{' '}
                  <span className="tabular-nums">
                    {game.proofDurationSec ?? MAZAD_PROOF_DURATION_SEC}
                  </span>{' '}
                  ثانية فقط
                </p>
              </div>

              {/* Current Highest Bid Focal Card */}
              <div className="rounded-2xl bg-[#0F1117] border border-amber-400/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-slate-400">
                    أعلى مزايدة حالية
                  </span>
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono font-extrabold text-4xl sm:text-5xl text-amber-300 tabular-nums">
                      {game.highestBid > 0 ? game.highestBid : '—'}
                    </span>
                    <span className="text-sm font-semibold text-slate-300">
                      {game.highestBid > 0
                        ? `إجابات خلال ${game.proofDurationSec ?? MAZAD_PROOF_DURATION_SEC} ثانية`
                        : `تبدأ المزايدة من ${game.currentPrompt.minBid}`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {bidderPlayer ? (
                    <>
                      <div
                        className={`w-12 h-12 rounded-2xl ${
                          getAvatarById(bidderPlayer.avatarId).bgClass
                        } flex items-center justify-center text-2xl shrink-0`}
                        aria-hidden="true"
                      >
                        {getAvatarById(bidderPlayer.avatarId).emoji}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-slate-400">صاحب الرقم الأعلى</p>
                        <p className="font-display font-bold text-base text-white truncate flex items-center gap-1.5">
                          <span>{bidderPlayer.name}</span>
                          {bidderPlayer.isBot && (
                            <Bot className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                          )}
                        </p>
                      </div>
                    </>
                  ) : (
                    <span className="text-xs font-semibold text-amber-200/80">
                      كن أول من يفتح المزاد!
                    </span>
                  )}
                </div>
              </div>

              {/* Bidding Action Zone */}
              {canBid ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-300">
                      مزايدة سريعة (ارفع الرقم وتحدَّ الجميع):
                    </p>
                    <div className="grid grid-cols-3 gap-2.5">
                      {quickIncrements.map((amount, idx) => (
                        <motion.button
                          key={amount}
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          disabled={isSubmitting}
                          onClick={() => handleQuickBid(amount)}
                          className={`min-h-[54px] px-3 rounded-2xl font-display font-extrabold text-sm sm:text-base transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                            idx === 0
                              ? 'bg-[#C81E2B] hover:bg-[#DC2626] text-white shadow-lg shadow-[#C81E2B]/25'
                              : 'bg-[#0F1117] hover:bg-amber-400/15 border border-amber-400/35 text-amber-200'
                          }`}
                        >
                          <Plus className="w-4 h-4 shrink-0" />
                          <span className="tabular-nums">زايد بـ {amount}</span>
                        </motion.button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Higher Bid + Pass */}
                  <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-white/[0.07]">
                    <form
                      onSubmit={handleCustomBidSubmit}
                      autoComplete="off"
                      className="flex-1 flex items-center gap-2"
                    >
                      <input
                        name={`mazad_bid_${game.roundNumber}_${game.highestBid}`}
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        aria-autocomplete="none"
                        data-form-type="other"
                        data-lpignore="true"
                        enterKeyHint="send"
                        value={customBidInput}
                        onChange={(e) =>
                          setCustomBidInput(e.target.value.replace(/[^\d٠-٩]/g, ''))
                        }
                        placeholder={`رقم مخصص (${minNextBid}–${maxAllowedBid})`}
                        className="flex-1 min-h-[46px] px-4 rounded-2xl bg-[#0F1117] border border-white/10 text-white placeholder:text-slate-500 text-base font-mono tabular-nums focus:outline-none focus:border-red-500"
                      />
                      <button
                        type="submit"
                        disabled={isSubmitting || !customBidInput.trim()}
                        className="min-h-[46px] px-4 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-40 text-white font-display font-bold text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                      >
                        تأكيد الرقم
                      </button>
                    </form>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handlePass}
                      className="min-h-[46px] px-5 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/30 text-rose-200 font-display font-bold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>انسحاب</span>
                    </button>
                  </div>
                </div>
              ) : isHighestBidder ? (
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/25 p-4 flex items-center gap-3 text-sm text-emerald-100">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>
                    أنت صاحب أعلى مزايدة الآن (<strong className="font-mono tabular-nums">{game.highestBid}</strong>)! استعد للكتابة فور إغلاق المزاد أو انتظار رد المنافسين.
                  </span>
                </div>
              ) : hasPassed ? (
                <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-4 flex items-center gap-3 text-sm text-slate-300">
                  <LogOut className="w-5 h-5 text-slate-400 shrink-0" />
                  <span>
                    انسحبت من مزاد هذه الجولة. انتظر رسو المزاد ومحاولة الإثبات!
                  </span>
                </div>
              ) : null}

              {feedback && (
                <div
                  role="alert"
                  className="rounded-2xl bg-rose-500/12 border border-rose-400/30 px-4 py-3 text-xs sm:text-sm text-rose-200 flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{feedback.text}</span>
                </div>
              )}

              {/* Rules summary + Host quick lock */}
              <div className="pt-3 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400">
                <span className="tabular-nums">
                  مكافأة النجاح: +{MAZAD_WIN_BASE_POINTS} + ({MAZAD_WIN_PER_ANSWER_POINTS} × الرقم) · الإخفاق: -{MAZAD_FAIL_BIDDER_PENALTY} لك و+{MAZAD_FAIL_OTHERS_BONUS} للبقية
                </span>
                {isHost && game.highestBidderId && (
                  <button
                    type="button"
                    onClick={() => void onLockBidding()}
                    className="min-h-[38px] px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-amber-200 font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    تثبيت المزاد الآن
                  </button>
                )}
              </div>
            </div>

            {/* Right Sidebar: Participants & Bid Feed */}
            <aside className="lg:col-span-5 space-y-5">
              {/* Players Auction Status */}
              <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 space-y-3.5">
                <div className="flex items-center justify-between text-sm">
                  <h3 className="font-display font-bold text-white">
                    المتنافسون في المزاد
                  </h3>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {players.filter((p) => !game.passedPlayerIds[p.id]).length} /{' '}
                    {players.length} نشط
                  </span>
                </div>

                <div className="space-y-2 max-h-[260px] overflow-y-auto pl-1">
                  {leaderboard.map((p) => {
                    const av = getAvatarById(p.avatarId);
                    const passed = Boolean(game.passedPlayerIds[p.id]);
                    const leading = game.highestBidderId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl border ${
                          leading
                            ? 'bg-amber-400/12 border-amber-400/40'
                            : passed
                              ? 'bg-[#0F1117]/50 border-white/[0.04] opacity-60'
                              : 'bg-[#0F1117] border-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl ${av.bgClass} flex items-center justify-center text-base shrink-0`}
                            aria-hidden="true"
                          >
                            {av.emoji}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate flex items-center gap-1">
                              <span>{p.name}</span>
                              {p.isBot && (
                                <Bot className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                              )}
                            </p>
                            <p className="text-[11px] text-slate-400 tabular-nums">
                              {game.matchScores[p.id] ?? 0} نقطة
                            </p>
                          </div>
                        </div>

                        <span
                          className={`text-xs font-bold whitespace-nowrap shrink-0 tabular-nums ${
                            leading
                              ? 'text-amber-300'
                              : passed
                                ? 'text-slate-500'
                                : 'text-slate-300'
                          }`}
                        >
                          {leading
                            ? `الأعلى (${game.highestBid})`
                            : passed
                              ? 'انسحب'
                              : 'يفكر...'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent Bid Log */}
              <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 space-y-3">
                <h3 className="font-display font-bold text-sm text-white">
                  سجل المزايدات
                </h3>
                {game.bidHistory.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    لا توجد مزايدات بعد — افتح المزاد برقم {game.currentPrompt.minBid} أو أعلى!
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[180px] overflow-y-auto pl-1">
                    {[...game.bidHistory].reverse().map((entry) => {
                      const bp = playersMap[entry.playerId];
                      return (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-[#0F1117] border border-white/[0.06]"
                        >
                          <span className="text-slate-200 font-semibold truncate">
                            {bp?.name ?? 'لاعب'}
                          </span>
                          <span className="font-mono font-bold text-amber-300 tabular-nums shrink-0">
                            زايد بـ {entry.amount}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </aside>
          </motion.section>
        )}

        {/* ================= PHASE 2: PROVING (30 SECONDS) ================= */}
        {game.phase === 'proving' && (
          <motion.section
            key={`proving-${game.roundNumber}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
          >
            <div className="lg:col-span-8 rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-6">
              {/* Proving Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                    <span className="tabular-nums">
                      تحدي الـ {game.proofDurationSec ?? MAZAD_PROOF_DURATION_SEC} ثانية
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-400">{game.currentPrompt.category}</span>
                  </div>
                  <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
                    {game.currentPrompt.title}
                  </h2>
                </div>

                {/* Big Timer / Untimed Box */}
                {activeEndsAt ? (
                  <div
                    className={`rounded-2xl px-5 py-3 border text-center shrink-0 ${
                      remainingSec <= 7
                        ? 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                        : 'bg-[#0F1117] border-amber-400/35 text-amber-300'
                    }`}
                  >
                    <p className="text-[11px] font-semibold opacity-80">الوقت المتبقي</p>
                    <p
                      dir="ltr"
                      className="font-mono font-extrabold text-3xl tabular-nums leading-tight"
                    >
                      {remainingSec}s
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl px-5 py-3 border text-center shrink-0 bg-[#0F1117] border-white/10 text-slate-300">
                    <p className="text-[11px] font-semibold opacity-80">المؤقت</p>
                    <p className="font-display font-bold text-sm mt-1">بدون مؤقت</p>
                  </div>
                )}
              </div>

              {/* Target Progress Meter */}
              <div className="rounded-2xl bg-[#0F1117] border border-white/[0.07] p-4 space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    {bidderPlayer && (
                      <span
                        className={`w-8 h-8 rounded-lg ${
                          getAvatarById(bidderPlayer.avatarId).bgClass
                        } inline-flex items-center justify-center text-base shrink-0`}
                        aria-hidden="true"
                      >
                        {getAvatarById(bidderPlayer.avatarId).emoji}
                      </span>
                    )}
                    <span className="font-semibold text-white truncate">
                      {isHighestBidder
                        ? 'دورك لإثبات المزاد!'
                        : `يتحدى الآن: ${bidderPlayer?.name ?? 'الفائز بالمزاد'}`}
                    </span>
                  </div>
                  <span className="font-mono font-extrabold text-base text-amber-300 tabular-nums shrink-0">
                    {game.answers.length} / {targetBid}
                  </span>
                </div>

                <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-transform duration-200 origin-right"
                    style={{
                      transform: `scaleX(${Math.max(0.02, proofProgressPct / 100)})`,
                    }}
                  />
                </div>
              </div>

              {/* Input Form for Active Bidder */}
              {isHighestBidder ? (
                <form onSubmit={handleAnswerSubmit} className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <input
                      ref={answerInputRef}
                      type="text"
                      value={answerInput}
                      onChange={(e) => setAnswerInput(e.target.value)}
                      placeholder={`اكتب إجابة (${game.currentPrompt.hint.replace('مثل: ', '')})...`}
                      autoComplete="off"
                      className="flex-1 min-h-[52px] px-4 rounded-2xl bg-[#0F1117] border border-amber-400/40 text-white placeholder:text-slate-500 text-base focus:outline-none focus:border-amber-300"
                    />
                    <motion.button
                      type="submit"
                      whileTap={{ scale: 0.97 }}
                      disabled={isSubmitting || !answerInput.trim()}
                      className="min-h-[52px] px-5 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:opacity-45 text-white font-display font-extrabold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>إضافة</span>
                    </motion.button>
                  </div>

                  {feedback && (
                    <div
                      role="status"
                      className={`text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border flex items-center gap-2 ${
                        feedback.type === 'error'
                          ? 'bg-rose-500/12 border-rose-400/30 text-rose-200'
                          : 'bg-emerald-500/12 border-emerald-400/30 text-emerald-200'
                      }`}
                    >
                      {feedback.type === 'error' ? (
                        <AlertCircle className="w-4 h-4 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      )}
                      <span>{feedback.text}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                    <span>اضغط Enter لإدخال كل إجابة بسرعة دون تكرار</span>
                    <button
                      type="button"
                      onClick={() => void onFinishProving()}
                      className="text-rose-300 hover:text-rose-200 underline underline-offset-4 cursor-pointer"
                    >
                      إنهاء المحاولة الآن
                    </button>
                  </div>
                </form>
              ) : (
                <div className="rounded-2xl bg-[#0F1117]/70 border border-white/[0.06] p-4 text-sm text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span>
                    راقب إجابات <strong className="text-white">{bidderPlayer?.name}</strong> لحظة بلحظة! مطلوب منه{' '}
                    <strong className="text-amber-300 font-mono tabular-nums">{targetBid}</strong>{' '}
                    {activeEndsAt ? 'إجابات قبل انتهاء العداد.' : 'إجابات.'}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {bidderPlayer?.isBot && (
                      <Bot className="w-5 h-5 text-sky-300 shrink-0" />
                    )}
                    {isHost && !activeEndsAt && (
                      <button
                        type="button"
                        onClick={() => void onFinishProving()}
                        className="min-h-[38px] px-3.5 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-bold text-xs transition-colors cursor-pointer"
                      >
                        إنهاء المحاولة الآن
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Live Submitted Answers Stream */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>الإجابات المُدخلة حتى الآن</span>
                  <span className="font-mono tabular-nums">
                    {game.answers.length} / {targetBid}
                  </span>
                </div>

                {game.answers.length === 0 ? (
                  <div className="rounded-2xl bg-[#0F1117]/60 border border-dashed border-white/10 p-6 text-center text-sm text-slate-400">
                    بانتظار الإجابة الأولى...
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {game.answers.map((ans, index) => (
                      <div
                        key={ans.id}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#0F1117] border border-white/[0.08]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono text-xs font-bold text-amber-400 tabular-nums shrink-0">
                            {String(index + 1).padStart(2, '0')}.
                          </span>
                          <span className="text-sm font-semibold text-white truncate">
                            {ans.text}
                          </span>
                        </div>
                        {ans.autoVerified && (
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-400 shrink-0"
                            aria-label="إجابة موثّقة تلقائياً"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Stakes Summary */}
            <aside className="lg:col-span-4 rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 space-y-4">
              <h3 className="font-display font-bold text-base text-white">
                رهان هذه الجولة
              </h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                  <span className="text-slate-400">العدد المطلوب</span>
                  <span className="font-mono font-bold text-amber-300 tabular-nums">
                    {targetBid} إجابات
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                  <span className="text-slate-400">مكافأة النجاح</span>
                  <span className="font-mono font-bold text-emerald-300 tabular-nums">
                    +{potentialWinReward} نقطة
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-400">عند الإخفاق</span>
                  <span className="font-mono font-bold text-rose-300 tabular-nums">
                    -{MAZAD_FAIL_BIDDER_PENALTY} / +{MAZAD_FAIL_OTHERS_BONUS} للبقية
                  </span>
                </div>
              </div>
            </aside>
          </motion.section>
        )}

        {/* ================= PHASE 3: QUICK FAIRNESS REVIEW ================= */}
        {game.phase === 'review' && (
          <motion.section
            key={`review-${game.roundNumber}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <ShieldCheck className="w-4 h-4" />
                  <span>مراجعة سريعة للعدالة</span>
                </div>
                <h2 className="font-display font-extrabold text-2xl text-white">
                  تأكد من صحة إجابات {bidderPlayer?.name ?? 'الفائز بالمزاد'} لفئة «{game.currentPrompt.title}»
                </h2>
                <p className="text-sm text-slate-400">
                  الإجابات الموثقة تلقائياً مقبولة، ويمكنك النقر على أي إجابة مخصصة لرفضها إذا كانت خارج الفئة.
                </p>
              </div>

              <div className="rounded-2xl bg-[#0F1117] border border-white/10 px-4 py-3 text-center shrink-0">
                <p className="text-[11px] text-slate-400">المقبول حالياً</p>
                <p
                  className={`font-mono font-extrabold text-2xl tabular-nums ${
                    acceptedNowCount >= targetBid ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {acceptedNowCount} / {targetBid}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {game.answers.map((ans, idx) => (
                  <button
                    key={ans.id}
                    type="button"
                    disabled={!canReviewAnswers}
                    onClick={() => void onToggleAnswerRejection(ans.id)}
                    className={`min-h-[56px] px-4 py-3 rounded-2xl border text-right flex items-center justify-between gap-3 transition-colors ${
                      ans.rejected
                        ? 'bg-rose-500/12 border-rose-400/40 text-rose-200'
                        : ans.autoVerified
                          ? 'bg-emerald-500/10 border-emerald-400/30 text-white'
                          : 'bg-[#0F1117] border-amber-400/35 text-white hover:border-amber-300'
                    } ${canReviewAnswers ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-slate-400 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span
                          className={`text-sm font-bold truncate ${
                            ans.rejected ? 'line-through opacity-80' : ''
                          }`}
                        >
                          {ans.text}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {ans.rejected
                          ? 'مرفوضة — اضغط لإلغاء الرفض'
                          : ans.autoVerified
                            ? 'تحقق تلقائي ذكي'
                            : canReviewAnswers
                              ? 'إجابة مخصصة — اضغط للرفض إن كانت خاطئة'
                              : 'بانتظار مراجعة اللاعبين'}
                      </p>
                    </div>

                    {ans.rejected ? (
                      <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    )}
                  </button>
              ))}
            </div>

            <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-slate-400 tabular-nums">
                {activeEndsAt
                  ? `تُعتمد النتيجة تلقائياً بعد انتهاء عداد المراجعة (${remainingSec} ثانية).`
                  : 'تنتهي المراجعة عند ضغط «اعتماد النتيجة الآن».'}
              </span>
              {(canReviewAnswers || isHost) && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => void onFinalizeReview()}
                  className="min-h-[48px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>اعتماد النتيجة الآن</span>
                </motion.button>
              )}
            </div>
          </motion.section>
        )}

        {/* ================= PHASE 4: ROUND RESULTS ================= */}
        {game.phase === 'round-results' && game.roundSummary && (
          <motion.section
            key={`results-${game.roundNumber}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
          >
            <div className="lg:col-span-7 rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-6">
              {/* Verdict Banner */}
              <div
                className={`rounded-2xl p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  game.roundSummary.succeeded
                    ? 'bg-emerald-500/12 border-emerald-400/35'
                    : 'bg-rose-500/12 border-rose-400/35'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    {game.roundSummary.succeeded ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-400" />
                    )}
                    <span
                      className={
                        game.roundSummary.succeeded
                          ? 'text-emerald-300'
                          : 'text-rose-300'
                      }
                    >
                      {game.roundSummary.succeeded
                        ? 'نجح في إثبات المزاد!'
                        : game.roundSummary.reason === 'left'
                          ? 'انسحب المتحدي من الغرفة'
                          : 'أخفق في إكمال العدد المطلوب'}
                    </span>
                  </div>
                  <h2 className="font-display font-extrabold text-2xl text-white">
                    {playersMap[game.roundSummary.bidderId]?.name ?? 'المتحدي'} حقق{' '}
                    <span className="font-mono tabular-nums">
                      {game.roundSummary.acceptedCount} / {game.roundSummary.targetBid}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-300">
                    فئة الجولة: {game.roundSummary.promptTitle}
                  </p>
                </div>

                <div className="text-right sm:text-left shrink-0">
                  <p className="text-xs text-slate-400">نقاط المتحدي</p>
                  <p
                    dir="ltr"
                    className={`font-mono font-extrabold text-3xl tabular-nums ${
                      game.roundSummary.succeeded
                        ? 'text-emerald-300'
                        : 'text-rose-300'
                    }`}
                  >
                    {(game.roundSummary.pointsDelta[game.roundSummary.bidderId] ?? 0) >= 0
                      ? `+${game.roundSummary.pointsDelta[game.roundSummary.bidderId] ?? 0}`
                      : game.roundSummary.pointsDelta[game.roundSummary.bidderId]}
                  </p>
                </div>
              </div>

              {/* Submitted Answers Breakdown */}
              <div className="space-y-3">
                <h3 className="font-display font-bold text-sm text-white">
                  الإجابات المُقدّمة في الجولة ({game.roundSummary.answers.length})
                </h3>
                {game.roundSummary.answers.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    لم تُسجّل أي إجابة قبل انتهاء الوقت.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {game.roundSummary.answers.map((ans, idx) => (
                        <div
                          key={ans.id}
                          className={`flex items-start justify-between gap-2 px-3.5 py-2.5 rounded-2xl border text-sm ${
                            ans.rejected
                              ? 'bg-rose-500/10 border-rose-400/30 text-rose-200'
                              : 'bg-[#0F1117] border-white/[0.08] text-slate-100'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <span
                              className={`block truncate ${
                                ans.rejected ? 'line-through' : ''
                              }`}
                            >
                              <span className="font-mono text-xs text-slate-400 ml-2 tabular-nums">
                                {String(idx + 1).padStart(2, '0')}.
                              </span>
                              {ans.text}
                            </span>
                          </div>
                          {ans.rejected ? (
                            <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          )}
                        </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Next Round CTA */}
              <div className="pt-4 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                {autoAdvanceSec > 0 ? (
                  <span className="text-xs font-semibold text-amber-300 tabular-nums inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {game.roundNumber >= game.totalRounds
                        ? `الانتقال للترتيب النهائي تلقائياً خلال ${autoAdvanceRemainingSec} ث...`
                        : `الانتقال للجولة التالية تلقائياً خلال ${autoAdvanceRemainingSec} ث...`}
                    </span>
                  </span>
                ) : (
                  <span />
                )}

                {isHost ? (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      cancelAutoAdvance();
                      void onNextRound();
                    }}
                    className="min-h-[50px] px-7 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-extrabold text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <span>
                      {game.roundNumber >= game.totalRounds
                        ? 'عرض الترتيب النهائي'
                        : autoAdvanceSec > 0
                          ? 'الجولة التالية الآن'
                          : 'الجولة التالية'}
                    </span>
                    <ArrowLeft className="w-4 h-4" />
                  </motion.button>
                ) : autoAdvanceSec <= 0 ? (
                  <p className="text-xs text-slate-400">
                    بانتظار صاحب الغرفة للانتقال إلى الجولة التالية...
                  </p>
                ) : null}
              </div>
            </div>

            {/* Live Standings Sidebar */}
            <aside className="lg:col-span-5 rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span>جدول النقاط</span>
                </h3>
                <span className="text-xs text-slate-400 tabular-nums">
                  {players.length} لاعبين
                </span>
              </div>

              <div className="space-y-2">
                {leaderboard.map((p, index) => {
                  const av = getAvatarById(p.avatarId);
                  const delta = game.roundSummary?.pointsDelta[p.id] ?? 0;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[#0F1117] border border-white/[0.06]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-xs font-bold text-slate-400 w-5 text-center tabular-nums">
                          {index + 1}
                        </span>
                        <div
                          className={`w-9 h-9 rounded-xl ${av.bgClass} flex items-center justify-center text-base shrink-0`}
                          aria-hidden="true"
                        >
                          {av.emoji}
                        </div>
                        <span className="text-sm font-semibold text-white truncate">
                          {p.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 tabular-nums font-mono">
                        {delta !== 0 && (
                          <span
                            dir="ltr"
                            className={`text-xs font-bold ${
                              delta > 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {delta > 0 ? `+${delta}` : delta}
                          </span>
                        )}
                        <span className="text-sm font-extrabold text-amber-300">
                          {game.matchScores[p.id] ?? 0}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </aside>
          </motion.section>
        )}

        {/* ================= PHASE 5: FINAL RESULTS ================= */}
        {game.phase === 'final-results' && (
          <WinnerPodium
            key="final-results"
            title={
              leaderboard[0]
                ? `بطل لعبة مزاد: ${leaderboard[0].name}`
                : 'النتائج النهائية'
            }
            subtitle={`نهاية المزاد · ${game.totalRounds} جولات`}
            entries={leaderboard.map((p) => ({
              id: p.id,
              name: p.name,
              avatarId: p.avatarId,
              isBot: p.isBot,
              score: game.matchScores[p.id] ?? 0,
              subtitle: `مزادات ناجحة: ${game.successfulBidsByPlayer[p.id] ?? 0} من ${game.wonAuctionsByPlayer[p.id] ?? 0}`,
            }))}
            currentPlayerId={currentPlayerId}
            isHost={isHost}
            playAgainLabel="العب مرة أخرى"
            lobbyLabel="تغيير اللعبة"
            waitingMessage="بانتظار صاحب الغرفة لبدء جولة جديدة أو العودة للغرفة..."
            onPlayAgain={() => void onRestartGame()}
            onReturnToLobby={onReturnToLobby}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
