import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Edit3,
  Eye,
  Flame,
  Gavel,
  Infinity as InfinityIcon,
  Link2,
  Lock,
  RotateCcw,
  Send,
  Swords,
  Trophy,
  Unlink2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import { sound } from '../../lib/sound';
import type {
  Player,
  RoomState,
  RoyalRumbleGameState,
  RoyalRumbleJudgeAction,
  RoyalRumbleRoundEntry,
} from '../../types/game';
import { WinnerPodium } from '../WinnerPodium';

interface RoyalRumbleGameProps {
  room: RoomState;
  game: RoyalRumbleGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onSubmitAnswer: (text: string) => Promise<void> | void;
  onRevealRound: () => Promise<void> | void;
  onJudgeRound: (action: RoyalRumbleJudgeAction) => Promise<void> | void;
  onNextRound: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => void;
}

const CATEGORY_ACCENT: Record<string, string> = {
  gamers: 'text-indigo-300',
  football: 'text-emerald-300',
  daily: 'text-amber-300',
  general: 'text-sky-300',
};

export function RoyalRumbleGame({
  game,
  players,
  currentPlayerId,
  isHost,
  onSubmitAnswer,
  onRevealRound,
  onJudgeRound,
  onNextRound,
  onRestartGame,
  onReturnToLobby,
}: RoyalRumbleGameProps) {
  const [now, setNow] = useState(() => Date.now());
  const [answerInput, setAnswerInput] = useState('');
  const [isEditingAnswer, setIsEditingAnswer] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mergeSourcePlayerId, setMergeSourcePlayerId] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const autoRevealRoundRef = useRef<number | null>(null);
  const revealSoundRoundRef = useRef<number | null>(null);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const myAnswer = game.answers?.[currentPlayerId];
  const hasSubmitted = Boolean(myAnswer);

  const submittedCount = useMemo(
    () => players.filter((p) => Boolean(game.answers?.[p.id])).length,
    [players, game.answers],
  );

  // Reset local input & merge state on new round or phase change
  useEffect(() => {
    setAnswerInput('');
    setIsEditingAnswer(false);
    setMergeSourcePlayerId(null);
    if (
      game.phase === 'writing' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: fine)').matches
    ) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 70);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [game.roundNumber, game.phase]);

  // Play reveal sound when round enters review
  useEffect(() => {
    if (game.phase === 'review' && revealSoundRoundRef.current !== game.roundNumber) {
      revealSoundRoundRef.current = game.roundNumber;
      const myEntry = game.roundSummary?.entries.find(
        (e) => e.playerId === currentPlayerId,
      );
      if (myEntry?.status === 'unique') {
        sound.correct();
      } else {
        sound.reveal();
      }
    }
  }, [game.phase, game.roundNumber, game.roundSummary, currentPlayerId]);

  // Live countdown ticker
  useEffect(() => {
    if (game.phase !== 'writing' || !game.writingEndsAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [game.phase, game.writingEndsAt]);

  const hasTimer = Boolean(game.writingEndsAt);
  const remainingMs =
    game.phase === 'writing' && game.writingEndsAt
      ? Math.max(0, game.writingEndsAt - now)
      : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const totalMs = Math.max(1000, (game.roundDurationSec || 30) * 1000);
  const progressRatio =
    game.phase === 'writing' && hasTimer
      ? Math.max(0, Math.min(1, remainingMs / totalMs))
      : 1;
  const isUrgent = game.phase === 'writing' && hasTimer && remainingSec <= 5;

  useCountdownSound(remainingSec, game.phase === 'writing' && hasTimer);

  // Auto-reveal when countdown hits zero (host driven)
  useEffect(() => {
    if (!isHost || game.phase !== 'writing' || !game.writingEndsAt) return;
    if (remainingMs > 0) return;
    if (autoRevealRoundRef.current === game.roundNumber) return;
    autoRevealRoundRef.current = game.roundNumber;
    void onRevealRound();
  }, [isHost, game.phase, game.writingEndsAt, game.roundNumber, remainingMs, onRevealRound]);

  const leaderboard = useMemo(() => {
    return [...players].sort((a, b) => {
      const sa = game.matchScores?.[a.id] ?? 0;
      const sb = game.matchScores?.[b.id] ?? 0;
      if (sb !== sa) return sb - sa;
      const ua = game.uniqueCounts?.[a.id] ?? 0;
      const ub = game.uniqueCounts?.[b.id] ?? 0;
      if (ub !== ua) return ub - ua;
      return a.joinedAt - b.joinedAt;
    });
  }, [players, game.matchScores, game.uniqueCounts]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = answerInput.trim();
    if (!trimmed || game.phase !== 'writing' || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onSubmitAnswer(trimmed);
      setIsEditingAnswer(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEdit = () => {
    if (!myAnswer || game.phase !== 'writing') return;
    setAnswerInput(myAnswer.text);
    setIsEditingAnswer(true);
    window.setTimeout(() => inputRef.current?.focus(), 40);
  };

  // Group lookup for showing who collided with whom in review phase
  const groupMembersMap = useMemo(() => {
    const map: Record<string, RoyalRumbleRoundEntry[]> = {};
    for (const entry of game.roundSummary?.entries ?? []) {
      if (entry.status === 'duplicate' && entry.groupKey) {
        if (!map[entry.groupKey]) map[entry.groupKey] = [];
        map[entry.groupKey].push(entry);
      }
    }
    return map;
  }, [game.roundSummary]);

  const handleMergeClick = async (playerId: string) => {
    if (!isHost) return;
    if (!mergeSourcePlayerId) {
      setMergeSourcePlayerId(playerId);
      sound.click();
      return;
    }
    if (mergeSourcePlayerId === playerId) {
      setMergeSourcePlayerId(null);
      return;
    }
    const sourceId = mergeSourcePlayerId;
    setMergeSourcePlayerId(null);
    await onJudgeRound({
      type: 'merge',
      sourcePlayerId: sourceId,
      targetPlayerId: playerId,
    });
  };

  // ---------- FINISHED PODIUM ----------
  if (game.phase === 'finished') {
    const podiumEntries = leaderboard.map((p) => {
      const score = game.matchScores?.[p.id] ?? 0;
      const uniques = game.uniqueCounts?.[p.id] ?? 0;
      const dups = game.duplicateCounts?.[p.id] ?? 0;
      return {
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        score,
        subtitle: `${uniques} فريدة · ${dups} اصطدام`,
        isBot: p.isBot,
      };
    });

    return (
      <WinnerPodium
        title="نتائج الرويال رامبل"
        subtitle={`انتهت ${game.totalRounds} جولات من التحدي والإجابات الفريدة!`}
        entries={podiumEntries}
        scoreUnit="نقطة"
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        playAgainLabel="جولة جديدة"
        onPlayAgain={() => void onRestartGame()}
        onReturnToLobby={onReturnToLobby}
      />
    );
  }

  const prompt = game.currentPrompt;
  const categoryAccent = CATEGORY_ACCENT[prompt.category] ?? 'text-amber-300';
  const myScore = game.matchScores?.[currentPlayerId] ?? 0;
  const summary = game.roundSummary;
  const mergeSourceName = mergeSourcePlayerId
    ? playerMap[mergeSourcePlayerId]?.name ?? 'اللاعب'
    : null;
  const hasAnyHostOverride = Boolean(
    summary?.entries.some(
      (e) => Boolean(e.hostOverride) || Boolean(e.mergedWithGroupKey),
    ),
  );

  return (
    <div className="w-full max-w-4xl mx-auto space-y-5" dir="rtl">
      {/* Top Arena HUD Strip */}
      <div className="rounded-2xl bg-[#131B2E] border border-white/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm font-bold text-white min-w-0">
          <Swords className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="tabular-nums whitespace-nowrap">
            جولة {game.roundNumber} / {game.totalRounds}
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className={`truncate font-semibold ${categoryAccent}`}>
            {prompt.categoryLabel}
          </span>
        </div>

        <div className="flex items-center gap-4 text-xs sm:text-sm font-semibold text-slate-300">
          {game.phase === 'writing' && (
            <span className="inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap">
              <Users className="w-3.5 h-3.5 text-sky-400" />
              <span>
                سَلّم {submittedCount} من {players.length}
              </span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 tabular-nums text-amber-300 whitespace-nowrap">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>نقاطك: {myScore}</span>
          </span>
        </div>
      </div>

      {/* Main Prompt Card */}
      <motion.section
        key={`rr-prompt-${game.roundNumber}`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="rounded-3xl bg-[#131B2E] border border-white/[0.09] p-5 sm:p-7 space-y-4 relative overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
            <Flame className="w-4 h-4 text-amber-400 shrink-0" />
            <span className={categoryAccent}>{prompt.categoryLabel}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-400 font-medium">
              {game.phase === 'writing'
                ? 'إجابة مختلفة = +1 نقطة · المتشابهة = 0'
                : 'كشف ومقارنة الإجابات'}
            </span>
          </div>

          {game.phase === 'writing' && (
            <div
              className={`inline-flex items-center gap-1.5 text-sm font-extrabold tabular-nums whitespace-nowrap ${
                hasTimer
                  ? isUrgent
                    ? 'text-rose-400'
                    : 'text-amber-300'
                  : 'text-emerald-300'
              }`}
            >
              {hasTimer ? (
                <>
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>{remainingSec} ث</span>
                </>
              ) : (
                <>
                  <InfinityIcon className="w-4 h-4 shrink-0" />
                  <span>وقت مفتوح</span>
                </>
              )}
            </div>
          )}
        </div>

        <h2 className="text-2xl sm:text-3xl font-black text-white leading-snug text-balance">
          {prompt.prompt}
        </h2>

        {/* Countdown Progress Bar */}
        {game.phase === 'writing' && hasTimer && (
          <div className="h-2 w-full rounded-full bg-white/[0.07] overflow-hidden">
            <motion.div
              className={`h-full rounded-full transition-colors ${
                isUrgent
                  ? 'bg-rose-500'
                  : progressRatio < 0.4
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
              }`}
              initial={false}
              animate={{ width: `${Math.round(progressRatio * 100)}%` }}
              transition={{ duration: 0.2, ease: 'linear' }}
            />
          </div>
        )}
      </motion.section>

      {/* ================= PHASE 1: SECRET WRITING ================= */}
      {game.phase === 'writing' && (
        <div className="space-y-4">
          {!hasSubmitted || isEditingAnswer ? (
            <form
              onSubmit={handleSubmit}
              className="rounded-3xl bg-[#131B2E] border border-white/[0.08] p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-300">
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  <span>اكتب إجابتك بسرية — لن يراها أحد قبل كشف الجولة</span>
                </span>
                <span className="tabular-nums text-[11px] text-slate-500">
                  {answerInput.length}/60
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  ref={inputRef}
                  type="text"
                  value={answerInput}
                  onChange={(e) => setAnswerInput(e.target.value.slice(0, 60))}
                  placeholder="اكتب اختيارك المختلف عن الكل هنا..."
                  autoComplete="off"
                  className="flex-1 min-w-0 h-12 px-4 rounded-2xl bg-[#0B0C10] border border-white/15 text-white placeholder:text-slate-500 text-base font-semibold focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20 transition-all"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="submit"
                    disabled={!answerInput.trim() || isSubmitting}
                    className="flex-1 sm:flex-initial h-12 px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:opacity-45 disabled:cursor-not-allowed text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Send className="w-4 h-4 shrink-0" />
                    <span>{isEditingAnswer ? 'حفظ التعديل' : 'تسليم سراً'}</span>
                  </button>
                  {isEditingAnswer && (
                    <button
                      type="button"
                      onClick={() => setIsEditingAnswer(false)}
                      className="h-12 px-4 rounded-2xl bg-[#0B0C10] border border-white/10 hover:border-white/25 text-slate-300 text-sm font-bold cursor-pointer whitespace-nowrap"
                    >
                      إلغاء
                    </button>
                  )}
                </div>
              </div>
            </form>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.18 }}
              className="rounded-3xl bg-emerald-500/10 border border-emerald-400/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-emerald-300 text-sm font-extrabold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>تم حفظ إجابتك بسرية!</span>
                </div>
                <p className="text-base font-bold text-white truncate">
                  إجابتك: <span className="text-amber-300">{myAnswer?.text}</span>
                </p>
                <p className="text-xs text-slate-400">
                  في انتظار بقية اللاعبين... ستُكشف جميع الإجابات معاً عند الانتهاء.
                </p>
              </div>
              <button
                type="button"
                onClick={handleStartEdit}
                className="min-h-[40px] px-4 rounded-xl bg-[#0B0C10]/80 border border-white/15 hover:border-amber-400/50 text-slate-200 hover:text-amber-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>تعديل إجابتي</span>
              </button>
            </motion.div>
          )}

          {/* Live Submission Readiness Grid */}
          <div className="rounded-2xl bg-[#131B2E] border border-white/[0.07] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-300">
                حالة اللاعبين في الجولة
              </span>
              <span className="text-xs text-slate-400 tabular-nums">
                {submittedCount} / {players.length} جاهز
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {players.map((p) => {
                const avatar = getAvatarById(p.avatarId);
                const done = Boolean(game.answers?.[p.id]);
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 transition-colors ${
                      done
                        ? 'bg-emerald-500/10 border-emerald-400/30'
                        : 'bg-[#0F1117] border-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg ${avatar.bgClass} flex items-center justify-center text-sm shrink-0`}
                        aria-hidden="true"
                      >
                        {avatar.emoji}
                      </span>
                      <span className="text-xs font-bold text-white truncate">
                        {p.name}
                      </span>
                    </div>
                    <span
                      className={`text-[11px] font-bold shrink-0 ${
                        done ? 'text-emerald-300' : 'text-slate-500'
                      }`}
                    >
                      {done ? 'تم' : 'يكتب...'}
                    </span>
                  </div>
                );
              })}
            </div>

            {isHost && (
              <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-400">
                  {hasTimer
                    ? 'ستُكشف الإجابات تلقائياً عند تسليم الجميع أو انتهاء المؤقت.'
                    : 'الوقت مفتوح — يمكنك كشف الإجابات في أي لحظة عندما يجهز اللاعبون.'}
                </p>
                <button
                  type="button"
                  onClick={() => void onRevealRound()}
                  className="min-h-[42px] px-5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/50 text-amber-200 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-4 h-4 shrink-0" />
                  <span>إنهاء الكتابة وكشف الإجابات</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= PHASE 2: REVEAL & HOST JUDGING ================= */}
      {game.phase === 'review' && summary && (
        <div className="space-y-4">
          {/* Clash Summary & Host Reset Bar */}
          <div className="rounded-2xl bg-[#131B2E] border border-white/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-bold">
              <span className="text-emerald-300 tabular-nums">
                {summary.uniqueCount} إجابة فريدة (+1 نقطة)
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-rose-300 tabular-nums">
                {summary.duplicateCount} إجابة مكررة (0 نقطة)
              </span>
            </div>

            {isHost && (
              <div className="flex items-center gap-2">
                {hasAnyHostOverride && (
                  <button
                    type="button"
                    onClick={() => void onJudgeRound({ type: 'reset-auto' })}
                    className="min-h-[36px] px-3 rounded-xl bg-[#0F1117] border border-white/10 hover:border-amber-400/40 text-slate-300 hover:text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إعادة التقييم التلقائي</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Live Transparent Host Action Notice */}
          <AnimatePresence mode="wait">
            {summary.lastHostAction && (
              <motion.div
                key={summary.lastHostAction.id}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="rounded-2xl bg-amber-400/10 border border-amber-400/35 px-4 py-2.5 flex items-center gap-2.5 text-xs sm:text-sm text-amber-100"
              >
                <Gavel className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-semibold">
                  تحكيم فوري: {summary.lastHostAction.summary}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Interactive Merge Mode Instruction Banner for Host */}
          <AnimatePresence>
            {isHost && mergeSourcePlayerId && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="rounded-2xl bg-indigo-500/15 border border-indigo-400/50 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-indigo-100">
                  <Link2 className="w-4 h-4 text-indigo-300 shrink-0" />
                  <span>
                    اختر إجابة لاعب آخر لدمجها مع إجابة «{mergeSourceName}» كإجابة مكررة (0 نقطة للطرفين)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMergeSourcePlayerId(null)}
                  className="min-h-[34px] px-3 rounded-xl bg-[#0B0C10] border border-white/15 text-slate-200 hover:text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>إلغاء الدمج</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Revealed Player Answer Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {summary.entries.map((entry, idx) => {
              const p = playerMap[entry.playerId];
              if (!p) return null;
              const avatar = getAvatarById(p.avatarId);
              const isMe = p.id === currentPlayerId;
              const isUnique = entry.status === 'unique';
              const isDuplicate = entry.status === 'duplicate';
              const isInvalid = entry.status === 'invalid';
              const isEmpty = entry.status === 'empty';
              const isMergeSource = mergeSourcePlayerId === p.id;
              const isEligibleMergeTarget =
                Boolean(mergeSourcePlayerId) &&
                mergeSourcePlayerId !== p.id &&
                !isEmpty;

              const collidingPeers = isDuplicate
                ? (groupMembersMap[entry.groupKey] ?? [])
                    .filter((other) => other.playerId !== p.id)
                    .map((other) => playerMap[other.playerId]?.name)
                    .filter(Boolean)
                : [];

              const cardStyle = isMergeSource
                ? 'bg-indigo-500/15 border-indigo-400 ring-2 ring-indigo-400/40'
                : isEligibleMergeTarget
                  ? 'bg-[#131B2E] border-amber-400/60 hover:bg-amber-400/10 cursor-pointer'
                  : isUnique
                    ? 'bg-emerald-500/[0.08] border-emerald-400/35'
                    : isDuplicate
                      ? 'bg-rose-500/[0.08] border-rose-400/35'
                      : 'bg-[#131B2E] border-white/[0.08] opacity-85';

              return (
                <motion.div
                  key={entry.playerId}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, delay: Math.min(idx * 0.03, 0.2) }}
                  onClick={() => {
                    if (isEligibleMergeTarget) {
                      void handleMergeClick(p.id);
                    }
                  }}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${cardStyle}`}
                >
                  {/* Top Row: Player Identity & Status/Points */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl ${avatar.bgClass} border border-white/10 flex items-center justify-center text-lg shrink-0 select-none`}
                        aria-hidden="true"
                      >
                        {avatar.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-extrabold text-white truncate">
                            {p.name}
                          </span>
                          {isMe && (
                            <span className="text-[11px] font-bold text-amber-300">
                              (أنت)
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          الإجمالي: {game.matchScores?.[p.id] ?? 0} نقطة
                        </p>
                      </div>
                    </div>

                    <div className="text-left shrink-0">
                      {isUnique && (
                        <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-300 tabular-nums">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>+1 نقطة</span>
                        </span>
                      )}
                      {isDuplicate && (
                        <span className="inline-flex items-center gap-1 text-xs font-black text-rose-300 tabular-nums">
                          <Swords className="w-4 h-4 shrink-0" />
                          <span>اصطدام · 0</span>
                        </span>
                      )}
                      {isInvalid && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 tabular-nums">
                          <XCircle className="w-4 h-4 shrink-0" />
                          <span>ملغاة · 0</span>
                        </span>
                      )}
                      {isEmpty && (
                        <span className="text-xs font-bold text-slate-500 tabular-nums">
                          لم يُجب · 0
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Revealed Answer Text */}
                  <div className="rounded-xl bg-[#0B0C10]/80 border border-white/[0.06] px-3.5 py-2.5 space-y-1">
                    <p
                      className={`text-base sm:text-lg font-extrabold leading-snug break-words ${
                        isEmpty
                          ? 'text-slate-500 italic text-sm font-medium'
                          : isInvalid
                            ? 'text-slate-400 line-through'
                            : 'text-white'
                      }`}
                    >
                      {entry.rawText || 'لم يكتب إجابة قبل انتهاء الوقت'}
                    </p>
                    {collidingPeers.length > 0 && (
                      <p className="text-[11px] font-semibold text-rose-300/90">
                        مكررة مع: {collidingPeers.join('، ')}
                      </p>
                    )}
                    {entry.hostOverride === 'accept' && (
                      <p className="text-[11px] font-semibold text-amber-300/90">
                        تم اعتمادها بقرار الهوست
                      </p>
                    )}
                    {entry.hostOverride === 'reject' && (
                      <p className="text-[11px] font-semibold text-slate-400">
                        تم استبعادها بقرار الهوست
                      </p>
                    )}
                  </div>

                  {/* Quick Host Judging Controls */}
                  {isHost && (
                    <div
                      className="flex flex-wrap items-center gap-1.5 pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isEligibleMergeTarget ? (
                        <button
                          type="button"
                          onClick={() => void handleMergeClick(p.id)}
                          className="w-full min-h-[36px] px-3 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          <span>دمج مع «{mergeSourceName}» كمكررة (0 نقطة)</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isUnique}
                            onClick={() =>
                              void onJudgeRound({
                                type: 'award',
                                targetPlayerId: p.id,
                              })
                            }
                            className={`flex-1 min-h-[36px] px-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                              isUnique
                                ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 cursor-default'
                                : 'bg-[#0F1117] border border-white/10 hover:border-emerald-400/50 text-slate-200 hover:text-emerald-200 cursor-pointer'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span>احتساب +1</span>
                          </button>

                          <button
                            type="button"
                            disabled={isInvalid}
                            onClick={() =>
                              void onJudgeRound({
                                type: 'reject',
                                targetPlayerId: p.id,
                              })
                            }
                            className={`flex-1 min-h-[36px] px-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                              isInvalid
                                ? 'bg-rose-500/20 border border-rose-400/40 text-rose-200 cursor-default'
                                : 'bg-[#0F1117] border border-white/10 hover:border-rose-400/50 text-slate-200 hover:text-rose-200 cursor-pointer'
                            }`}
                          >
                            <XCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>إلغاء (0)</span>
                          </button>

                          {!isEmpty &&
                            (entry.mergedWithGroupKey ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void onJudgeRound({
                                    type: 'unmerge',
                                    targetPlayerId: p.id,
                                  })
                                }
                                className="min-h-[36px] px-2.5 rounded-xl bg-indigo-500/20 border border-indigo-400/45 hover:bg-indigo-500/30 text-indigo-200 text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Unlink2 className="w-3.5 h-3.5 shrink-0" />
                                <span>فصل</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleMergeClick(p.id)}
                                className={`min-h-[36px] px-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                                  isMergeSource
                                    ? 'bg-indigo-500 text-white border border-indigo-300'
                                    : 'bg-[#0F1117] border border-white/10 hover:border-indigo-400/50 text-slate-200 hover:text-indigo-200'
                                }`}
                              >
                                <Link2 className="w-3.5 h-3.5 shrink-0" />
                                <span>{isMergeSource ? 'اختر شريك الدمج' : 'دمج كمكررة'}</span>
                              </button>
                            ))}
                        </>
                      )}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>

          {/* Live Standings Leaderboard */}
          <div className="rounded-2xl bg-[#131B2E] border border-white/[0.07] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>جدول الترتيب الحالي</span>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                جولة {game.roundNumber} من {game.totalRounds}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {leaderboard.map((p, index) => {
                const avatar = getAvatarById(p.avatarId);
                const score = game.matchScores?.[p.id] ?? 0;
                const uniques = game.uniqueCounts?.[p.id] ?? 0;
                const isFirst = index === 0 && score > 0;
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 ${
                      isFirst
                        ? 'bg-amber-400/10 border-amber-400/40'
                        : 'bg-[#0F1117] border-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 text-center text-xs font-black text-slate-400 tabular-nums shrink-0">
                        {isFirst ? (
                          <Crown className="w-4 h-4 text-amber-400 inline" />
                        ) : (
                          `#${index + 1}`
                        )}
                      </span>
                      <span
                        className={`w-7 h-7 rounded-lg ${avatar.bgClass} flex items-center justify-center text-sm shrink-0`}
                        aria-hidden="true"
                      >
                        {avatar.emoji}
                      </span>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-white truncate block">
                          {p.name}
                        </span>
                        <span className="text-[10px] text-slate-400 tabular-nums">
                          {uniques} فريدة
                        </span>
                      </div>
                    </div>
                    <span className="text-sm font-black text-amber-300 tabular-nums shrink-0">
                      {score}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Next Round / Finish Action Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
            {isHost ? (
              <>
                <p className="text-xs text-slate-400">
                  يمكنك تعديل أي قرار تحكيمي أعلاه قبل الانتقال، وتُحدّث النقاط لجميع اللاعبين فوراً.
                </p>
                <button
                  type="button"
                  onClick={() => void onNextRound()}
                  className="w-full sm:w-auto min-h-[48px] px-7 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-black text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-lg shadow-[#C81E2B]/25"
                >
                  <span>
                    {game.roundNumber >= game.totalRounds
                      ? 'عرض النتائج النهائية وتتويج الفائز'
                      : 'الجولة التالية'}
                  </span>
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                </button>
              </>
            ) : (
              <div className="w-full text-center text-xs sm:text-sm font-semibold text-slate-400 py-2">
                في انتظار الهوست لإنهاء التحكيم والانتقال للجولة التالية...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
