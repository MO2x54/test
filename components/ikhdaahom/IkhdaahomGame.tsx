import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  EyeOff,
  PenTool,
  Send,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { getSharedQuizCategoryLabel } from '../../data/quizCategories';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import {
  haveAllActiveIkhdaahomBluffsSubmitted,
  haveAllActiveIkhdaahomVotesCast,
  IKHDAAHOM_FOOL_POINTS,
  IKHDAAHOM_TRUTH_POINTS,
} from '../../lib/ikhdaahomEngine';
import { stripParentheticalExtras } from '../../lib/quizOptionSanitizer';
import { sound } from '../../lib/sound';
import type { IkhdaahomGameState, Player, RoomState } from '../../types/game';
import { WinnerPodium } from '../WinnerPodium';

interface IkhdaahomGameProps {
  room: RoomState;
  game: IkhdaahomGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onSubmitBluff: (bluffText: string) => Promise<void>;
  onAdvanceToVoting: () => Promise<void> | void;
  onCastVote: (optionId: string) => Promise<void>;
  onRevealRound: () => Promise<void> | void;
  onNextRound: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => void;
}

function formatSec(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function renderPromptWithBlank(
  prompt: string,
  filledAnswer?: string | null,
) {
  const parts = prompt.split('______');
  if (parts.length === 1) {
    return <span>{prompt}</span>;
  }

  return (
    <>
      {parts.map((part, idx) => (
        <span key={idx}>
          {part}
          {idx < parts.length - 1 &&
            (filledAnswer ? (
              <span className="inline-block mx-1.5 px-3 py-0.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-extrabold">
                {filledAnswer}
              </span>
            ) : (
              <span className="inline-block mx-1.5 px-3.5 py-0.5 rounded-xl bg-amber-400/15 border border-dashed border-amber-400/60 text-amber-300 font-extrabold tracking-wide">
                ؟؟؟
              </span>
            ))}
        </span>
      ))}
    </>
  );
}

export function IkhdaahomGame({
  room,
  game,
  players,
  currentPlayerId,
  isHost,
  onSubmitBluff,
  onAdvanceToVoting,
  onCastVote,
  onRevealRound,
  onNextRound,
  onRestartGame,
  onReturnToLobby,
}: IkhdaahomGameProps) {
  const [bluffInput, setBluffInput] = useState('');
  const [isEditingBluff, setIsEditingBluff] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(0);

  const autoAdvancedVotingRoundRef = useRef<number | null>(null);
  const autoRevealedRoundRef = useRef<number | null>(null);

  const mySubmittedBluff = game.bluffs[currentPlayerId] ?? '';
  const myVoteOptionId = game.votes[currentPlayerId] ?? null;

  const {
    autoAdvanceSec,
    remainingSec: autoAdvanceRemainingSec,
    cancelAutoAdvance,
  } = useAutoAdvance({
    active: game.phase === 'round-results' && Boolean(game.roundSummary),
    isHost,
    roundKey: game.roundNumber,
    autoAdvanceSec: game.autoAdvanceSec,
    onAdvance: onNextRound,
  });

  useEffect(() => {
    setLocalError(null);
    setIsSubmitting(false);

    if (game.phase === 'writing-bluff') {
      autoAdvancedVotingRoundRef.current = null;
      autoRevealedRoundRef.current = null;
      setBluffInput(game.bluffs[currentPlayerId] ?? '');
      setIsEditingBluff(false);
    } else if (game.phase === 'voting') {
      autoRevealedRoundRef.current = null;
      sound.reveal();
    } else if (game.phase === 'round-results') {
      if (game.roundSummary?.truthFinders.includes(currentPlayerId)) {
        sound.correct();
      } else {
        sound.roundEnd();
      }
    }
  }, [game.phase, game.roundNumber, currentPlayerId, game.roundSummary]);

  useCountdownSound(
    remainingSec,
    Boolean(game.phaseEndsAt) &&
      (game.phase === 'writing-bluff' || game.phase === 'voting'),
  );

  // Synced phase countdown timer
  useEffect(() => {
    if (
      (game.phase !== 'writing-bluff' && game.phase !== 'voting') ||
      !game.phaseEndsAt
    ) {
      setRemainingSec(0);
      return;
    }

    const tick = () => {
      const diff = Math.max(0, Math.ceil((game.phaseEndsAt! - Date.now()) / 1000));
      setRemainingSec(diff);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [game.phase, game.phaseEndsAt]);

  // Disconnect resilience & completion auto-transition: Writing Bluff -> Voting
  useEffect(() => {
    if (!isHost || game.phase !== 'writing-bluff') return;
    if (autoAdvancedVotingRoundRef.current === game.roundNumber) return;

    if (haveAllActiveIkhdaahomBluffsSubmitted(room.players, game)) {
      autoAdvancedVotingRoundRef.current = game.roundNumber;
      void onAdvanceToVoting();
    }
  }, [game, isHost, onAdvanceToVoting, players.length, room.players]);

  // Timer expiry auto-transition: Writing Bluff -> Voting
  useEffect(() => {
    if (!isHost || game.phase !== 'writing-bluff' || !game.phaseEndsAt) return;
    if (remainingSec > 0) return;
    if (autoAdvancedVotingRoundRef.current === game.roundNumber) return;

    const timer = window.setTimeout(() => {
      if (autoAdvancedVotingRoundRef.current === game.roundNumber) return;
      autoAdvancedVotingRoundRef.current = game.roundNumber;
      void onAdvanceToVoting();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [game.phase, game.phaseEndsAt, game.roundNumber, isHost, onAdvanceToVoting, remainingSec]);

  // Disconnect resilience & completion auto-transition: Voting -> Round Results
  useEffect(() => {
    if (!isHost || game.phase !== 'voting') return;
    if (autoRevealedRoundRef.current === game.roundNumber) return;

    if (haveAllActiveIkhdaahomVotesCast(room.players, game)) {
      autoRevealedRoundRef.current = game.roundNumber;
      void onRevealRound();
    }
  }, [game, isHost, onRevealRound, players.length, room.players]);

  // Timer expiry auto-transition: Voting -> Round Results
  useEffect(() => {
    if (!isHost || game.phase !== 'voting' || !game.phaseEndsAt) return;
    if (remainingSec > 0) return;
    if (autoRevealedRoundRef.current === game.roundNumber) return;

    const timer = window.setTimeout(() => {
      if (autoRevealedRoundRef.current === game.roundNumber) return;
      autoRevealedRoundRef.current = game.roundNumber;
      void onRevealRound();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [game.phase, game.phaseEndsAt, game.roundNumber, isHost, onRevealRound, remainingSec]);

  const rankedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      const scoreDiff = (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      return a.joinedAt - b.joinedAt;
    });
  }, [game.matchScores, players]);

  const hasTimer = Boolean(game.phaseEndsAt);
  const activeBluffCount = players.filter((p) => Boolean(game.bluffs[p.id]?.trim())).length;
  const activeVoteCount = players.filter((p) => Boolean(game.votes[p.id])).length;
  const isUrgent = hasTimer && remainingSec > 0 && remainingSec <= 5;
  const isLastRound = game.roundNumber >= game.totalRounds;

  const handleBluffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setLocalError(null);

    const trimmed = bluffInput.trim();
    if (!trimmed) {
      setLocalError('اكتب إجابة كاذبة مقنعة أولاً قبل التثبيت!');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmitBluff(trimmed);
      setIsEditingBluff(false);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'تعذر إرسال الإجابة، حاول مرة أخرى.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOptionVote = async (optionId: string) => {
    if (isSubmitting) return;
    setLocalError(null);
    setIsSubmitting(true);
    try {
      await onCastVote(optionId);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'لا يمكنك التصويت لهذا الخيار.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6"
    >
      {/* Top Stage Header */}
      <header className="rounded-3xl bg-[#15171E] border border-white/[0.08] px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
            <EyeOff className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display font-extrabold text-lg sm:text-xl text-white">
              اخدعهم
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums flex-wrap">
              <span>غرفة {room.code}</span>
              <span aria-hidden="true">·</span>
              <span>
                الجولة {game.roundNumber} من {game.totalRounds}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300 font-semibold">
                {game.currentQuestion.category}
              </span>
              {game.category === 'mixed' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{getSharedQuizCategoryLabel(game.category)}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {(game.phase === 'writing-bluff' || game.phase === 'voting') &&
            (hasTimer ? (
              <div
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border tabular-nums transition-colors ${
                  isUrgent
                    ? 'bg-rose-500/15 border-rose-400/45 text-rose-200'
                    : 'bg-[#0F1117] border-white/[0.08] text-amber-300'
                }`}
              >
                <Clock className="w-4 h-4 shrink-0" />
                <span dir="ltr" className="font-mono font-bold text-sm sm:text-base">
                  {formatSec(remainingSec)}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl border bg-[#0F1117] border-white/[0.08] text-slate-300">
                <Clock className="w-4 h-4 shrink-0 text-slate-400" />
                <span className="font-display font-bold text-xs">بدون مؤقت</span>
              </div>
            ))}
        </div>
      </header>

      {/* Compact Live Scoreboard Strip */}
      {game.phase !== 'final-results' && (
        <section
          aria-label="نقاط اللاعبين الحالية"
          className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-3.5 sm:p-4"
        >
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {rankedPlayers.map((p) => {
              const av = getAvatarById(p.avatarId);
              const pts = game.matchScores[p.id] ?? 0;
              const isSelf = p.id === currentPlayerId;
              const doneWriting =
                game.phase === 'writing-bluff' && Boolean(game.bluffs[p.id]?.trim());
              const doneVoting =
                game.phase === 'voting' && Boolean(game.votes[p.id]);
              const isReady = doneWriting || doneVoting;

              return (
                <div
                  key={p.id}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-2xl border shrink-0 transition-colors ${
                    isSelf
                      ? 'bg-amber-400/10 border-amber-400/35'
                      : 'bg-[#0F1117] border-white/[0.07]'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl ${av.bgClass} flex items-center justify-center text-sm shrink-0`}
                    aria-hidden="true"
                  >
                    {av.emoji}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-bold text-white truncate max-w-[90px]">
                        {p.name}
                      </span>
                      {p.isBot && (
                        <Bot className="w-3 h-3 text-amber-300 shrink-0" aria-label="بوت" />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                      <span className="text-amber-300 font-mono font-bold">{pts} نقطة</span>
                      {(game.phase === 'writing-bluff' || game.phase === 'voting') && (
                        <>
                          <span aria-hidden="true">·</span>
                          {isReady ? (
                            <span className="text-emerald-300 font-semibold">جاهز</span>
                          ) : (
                            <span className="text-slate-500">يفكر...</span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Active Phase */}
      <AnimatePresence mode="wait">
        {/* ==================== PHASE 1: WRITING BLUFF ==================== */}
        {game.phase === 'writing-bluff' && (
          <motion.div
            key={`ikh-bluff-${game.roundNumber}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-5"
          >
            {/* Fact Prompt Card */}
            <section className="rounded-3xl bg-[#15171E] border border-amber-400/30 p-6 sm:p-8 space-y-4 text-center">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-300">
                <PenTool className="w-4 h-4" />
                <span>المرحلة ١: اخترع كذبة مقنعة لخداع أصحابك!</span>
              </div>

              <h2 className="font-display font-extrabold text-xl sm:text-2xl md:text-3xl text-white leading-relaxed text-balance">
                {renderPromptWithBlank(game.currentQuestion.prompt)}
              </h2>

              <p className="text-xs sm:text-sm text-slate-400">
                اكتب إجابة تبدو حقيقية لتقنع الآخرين بالتصويت لها (+{IKHDAAHOM_FOOL_POINTS} نقطة عن كل لاعب تخدعه).
              </p>
            </section>

            {/* Bluff Input Form or Confirmed State */}
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-4">
              {(!mySubmittedBluff || isEditingBluff) ? (
                <form onSubmit={handleBluffSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="ikhdaahom-bluff-input"
                        className="text-sm font-bold text-white"
                      >
                        كذبتك للجولة
                      </label>
                      <span className="text-xs text-slate-400 tabular-nums">
                        {bluffInput.length} / 70
                      </span>
                    </div>

                    <input
                      id="ikhdaahom-bluff-input"
                      type="text"
                      value={bluffInput}
                      maxLength={70}
                      autoFocus
                      disabled={isSubmitting}
                      onChange={(e) => {
                        setLocalError(null);
                        setBluffInput(e.target.value);
                      }}
                      placeholder="اكتب إجابة كاذبة قصيرة ومقنعة..."
                      className="w-full min-h-[54px] px-4 rounded-2xl bg-[#0F1117] border border-white/15 focus:border-red-500 focus:outline-none text-base text-white placeholder:text-slate-500"
                    />
                  </div>

                  {localError && (
                    <div
                      role="alert"
                      className="rounded-2xl bg-rose-500/15 border border-rose-400/40 px-4 py-3 flex items-center gap-2.5 text-sm text-rose-200"
                    >
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>{localError}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2.5">
                    {mySubmittedBluff && isEditingBluff && (
                      <button
                        type="button"
                        onClick={() => {
                          setLocalError(null);
                          setBluffInput(mySubmittedBluff);
                          setIsEditingBluff(false);
                        }}
                        className="min-h-[46px] px-4 rounded-2xl bg-[#0F1117] border border-white/10 text-slate-300 text-sm font-semibold cursor-pointer"
                      >
                        إلغاء
                      </button>
                    )}

                    <motion.button
                      type="submit"
                      whileTap={{ scale: 0.97 }}
                      disabled={isSubmitting || bluffInput.trim().length === 0}
                      className="min-h-[48px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:bg-zinc-800 disabled:text-slate-400 text-white font-display font-extrabold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Send className="w-4 h-4" />
                      <span>{isSubmitting ? 'جارٍ التثبيت...' : 'تثبيت الكذبة'}</span>
                    </motion.button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-emerald-300 text-sm font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>تم تسجيل كذبتك بنجاح!</span>
                    </div>
                    <p className="text-base font-display font-bold text-white">
                      «{mySubmittedBluff}»
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      sound.click();
                      setBluffInput(mySubmittedBluff);
                      setIsEditingBluff(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#0F1117] border border-white/10 hover:border-amber-400/40 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-center cursor-pointer transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                    <span>تعديل الكذبة</span>
                  </button>
                </div>
              )}

              {/* Readiness Footer */}
              <div className="pt-4 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs sm:text-sm text-slate-300 tabular-nums flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    كتب {activeBluffCount} من {players.length} لاعبين أكاذيبهم حتى الآن
                  </span>
                </div>
                {isHost && !hasTimer ? (
                  <button
                    type="button"
                    onClick={() => void onAdvanceToVoting()}
                    className="min-h-[40px] px-4 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-bold text-xs inline-flex items-center gap-1.5 transition-colors self-start sm:self-center cursor-pointer"
                  >
                    <span>الانتقال للتصويت الآن</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="text-xs text-slate-400">
                    {hasTimer
                      ? 'ينتقل اللعب للتصويت تلقائياً عند انتهاء الجميع أو انتهاء الوقت.'
                      : 'ينتقل اللعب للتصويت تلقائياً عند انتهاء الجميع.'}
                  </span>
                )}
              </div>
            </section>
          </motion.div>
        )}

        {/* ==================== PHASE 2: VOTING ==================== */}
        {game.phase === 'voting' && (
          <motion.div
            key={`ikh-vote-${game.roundNumber}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-5"
          >
            {/* Prompt Reminder */}
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 text-center space-y-2">
              <p className="text-xs font-bold text-amber-300">
                المرحلة ٢: أي إجابة هي الحقيقة وأيها فخ من أصدقائك؟
              </p>
              <h2 className="font-display font-extrabold text-lg sm:text-2xl text-white leading-relaxed">
                {renderPromptWithBlank(game.currentQuestion.prompt)}
              </h2>
            </section>

            {localError && (
              <div
                role="alert"
                className="rounded-2xl bg-rose-500/15 border border-rose-400/40 px-4 py-3 flex items-center gap-2.5 text-sm text-rose-200"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{localError}</span>
              </div>
            )}

            {/* Shuffled Answers Grid (NO author spoilers!) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {game.options.map((opt, idx) => {
                const isOwnBluff = opt.authorIds.includes(currentPlayerId);
                const isSelected = myVoteOptionId === opt.id;

                return (
                  <motion.button
                    key={opt.id}
                    type="button"
                    whileTap={!isOwnBluff ? { scale: 0.985 } : undefined}
                    disabled={isOwnBluff || isSubmitting}
                    onClick={() => !isOwnBluff && void handleOptionVote(opt.id)}
                    aria-pressed={isSelected}
                    className={`min-h-[104px] p-5 rounded-3xl text-right flex flex-col justify-between gap-3 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                      isOwnBluff
                        ? 'bg-[#0F1117]/80 border border-white/[0.06] opacity-70 cursor-not-allowed'
                        : isSelected
                          ? 'bg-amber-400/15 border-2 border-amber-400 shadow-lg shadow-amber-500/15 cursor-pointer'
                          : 'bg-[#15171E] border border-white/[0.09] hover:border-amber-400/50 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="font-mono text-xs font-bold text-slate-400 tabular-nums">
                        #{idx + 1}
                      </span>

                      {isOwnBluff ? (
                        <span className="text-xs font-semibold text-slate-400">
                          كذبتك · لا يمكن التصويت لها
                        </span>
                      ) : isSelected ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                          <Check className="w-4 h-4 stroke-[2.75]" />
                          <span>اختيارك</span>
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">اضغط للتصويت</span>
                      )}
                    </div>

                    <p className="font-display font-bold text-lg sm:text-xl text-white leading-snug">
                      {opt.isTruth || opt.authorIds.length === 0
                        ? stripParentheticalExtras(opt.text)
                        : opt.text}
                    </p>
                  </motion.button>
                );
              })}
            </div>

            {/* Voting Readiness Strip */}
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-slate-300 tabular-nums">
                التصويت:{' '}
                <span className="text-amber-300 font-bold">
                  {activeVoteCount} من {players.length}
                </span>
              </div>
              {isHost && !hasTimer ? (
                <button
                  type="button"
                  onClick={() => void onRevealRound()}
                  className="min-h-[40px] px-4 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-bold text-xs inline-flex items-center gap-1.5 transition-colors self-start sm:self-center cursor-pointer"
                >
                  <span>كشف الإجابات الآن</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              ) : (
                <span className="text-xs text-slate-400">
                  {hasTimer
                    ? 'تُكشف الإجابات تلقائياً فور تصويت الجميع أو انتهاء الوقت.'
                    : 'تُكشف الإجابات تلقائياً فور تصويت الجميع.'}
                </span>
              )}
            </section>
          </motion.div>
        )}

        {/* ==================== PHASE 3: ROUND RESULTS ==================== */}
        {game.phase === 'round-results' && game.roundSummary && (
          <motion.div
            key={`ikh-results-${game.roundNumber}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="space-y-6"
          >
            {/* Completed Fact Reveal Banner */}
            <section className="rounded-3xl bg-[#15171E] border border-emerald-400/35 p-6 sm:p-7 text-center space-y-3">
              <p className="text-xs font-bold text-emerald-300 tabular-nums">
                كشف الحقيقة · الجولة {game.roundNumber} من {game.totalRounds}
              </p>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white leading-relaxed">
                {renderPromptWithBlank(
                  game.currentQuestion.prompt,
                  stripParentheticalExtras(game.currentQuestion.correctAnswer),
                )}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 tabular-nums">
                {game.roundSummary.truthFinders.length > 0
                  ? `${game.roundSummary.truthFinders.length} ${
                      game.roundSummary.truthFinders.length === 1
                        ? 'لاعب اكتشف'
                        : 'لاعبين اكتشفوا'
                    } الحقيقة (+${IKHDAAHOM_TRUTH_POINTS} نقطة)`
                  : 'لم ينجح أحد في كشف الإجابة الحقيقية هذه الجولة!'}
              </p>
            </section>

            {/* Detailed Reveal Breakdown per Option */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {game.options.map((opt) => {
                const votersForOpt = Object.entries(game.votes)
                  .filter(([, votedId]) => votedId === opt.id)
                  .map(([voterId]) => voterId);

                const authors = opt.authorIds
                  .map((id) => room.players[id])
                  .filter((p): p is Player => Boolean(p));

                const fooledBonus =
                  !opt.isTruth && opt.authorIds.length > 0
                    ? votersForOpt.length * IKHDAAHOM_FOOL_POINTS
                    : 0;

                return (
                  <section
                    key={opt.id}
                    className={`rounded-3xl p-5 space-y-3.5 border ${
                      opt.isTruth
                        ? 'bg-emerald-500/10 border-emerald-400/50'
                        : votersForOpt.length > 0 && authors.length > 0
                          ? 'bg-amber-400/10 border-amber-400/40'
                          : 'bg-[#15171E] border-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {opt.isTruth ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>الإجابة الحقيقية</span>
                        </span>
                      ) : authors.length > 0 ? (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-amber-300">
                            كذبة من تأليف:
                          </span>
                          {authors.map((a) => {
                            const av = getAvatarById(a.avatarId);
                            return (
                              <span
                                key={a.id}
                                className="inline-flex items-center gap-1 text-xs font-bold text-white"
                              >
                                <span aria-hidden="true">{av.emoji}</span>
                                <span>{a.name}</span>
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-slate-400">
                          خيار تمويه من اللعبة
                        </span>
                      )}

                      {opt.isTruth && votersForOpt.length > 0 && (
                        <span className="font-mono text-xs font-bold text-emerald-300 tabular-nums">
                          +{IKHDAAHOM_TRUTH_POINTS} نقطة لكل مصيب
                        </span>
                      )}

                      {!opt.isTruth && fooledBonus > 0 && (
                        <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                          +{fooledBonus} نقطة خداع
                        </span>
                      )}
                    </div>

                    <p className="font-display font-bold text-lg sm:text-xl text-white">
                      «{opt.isTruth || opt.authorIds.length === 0 ? stripParentheticalExtras(opt.text) : opt.text}»
                    </p>

                    <div className="pt-2.5 border-t border-white/[0.07] space-y-2">
                      <p className="text-xs text-slate-400">
                        {opt.isTruth
                          ? 'من أصابوا الحقيقة:'
                          : 'من انخدعوا وصوّتوا لها:'}
                      </p>

                      {votersForOpt.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          {opt.isTruth
                            ? 'لم يصوّت لها أحد'
                            : 'لم ينخدع بها أي لاعب'}
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {votersForOpt.map((vid) => {
                            const vp = room.players[vid];
                            if (!vp) return null;
                            const vav = getAvatarById(vp.avatarId);
                            return (
                              <span
                                key={vid}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#0F1117] border border-white/[0.08] text-xs font-semibold text-slate-100"
                              >
                                <span aria-hidden="true">{vav.emoji}</span>
                                <span>{vp.name}</span>
                                {opt.isTruth && (
                                  <span className="text-emerald-300 font-mono font-bold tabular-nums">
                                    +{IKHDAAHOM_TRUTH_POINTS}
                                  </span>
                                )}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>

            {/* Host Next Round Action Bar */}
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-white">
                  {isLastRound ? 'اكتملت جميع الجولات!' : 'نقاط الجولة حُسبت بنجاح'}
                </p>
                <p className="text-xs text-slate-400 tabular-nums">
                  {autoAdvanceSec > 0 ? (
                    <span className="text-amber-300 font-semibold inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        {isLastRound
                          ? `الانتقال للنتائج النهائية تلقائياً خلال ${autoAdvanceRemainingSec} ث...`
                          : `الانتقال للسؤال التالي تلقائياً خلال ${autoAdvanceRemainingSec} ث...`}
                      </span>
                    </span>
                  ) : isHost ? (
                    isLastRound
                      ? 'اضغط لعرض الترتيب النهائي وبطل الخداع.'
                      : 'عندما تكونوا جاهزين، انتقل للسؤال التالي.'
                  ) : (
                    'ينتقل صاحب الغرفة للخطوة التالية...'
                  )}
                </p>
              </div>

              {isHost && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    cancelAutoAdvance();
                    void onNextRound();
                  }}
                  className="min-h-[48px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#C81E2B]/25 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>
                    {isLastRound
                      ? 'عرض النتائج النهائية'
                      : autoAdvanceSec > 0
                        ? 'السؤال التالي الآن'
                        : 'الجولة التالية'}
                  </span>
                  <ArrowLeft className="w-4 h-4" />
                </motion.button>
              )}
            </section>
          </motion.div>
        )}

        {/* ==================== PHASE 4: FINAL RESULTS ==================== */}
        {game.phase === 'final-results' && (
          <WinnerPodium
            key="ikh-final-results"
            title={
              rankedPlayers[0]
                ? `أستاذ الخداع: ${rankedPlayers[0].name}`
                : 'النتائج النهائية'
            }
            subtitle={`انتهت جميع الجولات (${game.totalRounds} جولات)`}
            entries={rankedPlayers.map((p) => {
              const pts = game.matchScores[p.id] ?? 0;
              const roomTotal = room.scores?.[p.id] ?? pts;
              return {
                id: p.id,
                name: p.name,
                avatarId: p.avatarId,
                isBot: p.isBot,
                score: pts,
                subtitle: `رصيد الغرفة الكلي: ${roomTotal} نقطة`,
              };
            })}
            currentPlayerId={currentPlayerId}
            isHost={isHost}
            playAgainLabel="العب مرة أخرى"
            lobbyLabel="الرجوع للوبي"
            waitingMessage="بانتظار صاحب الغرفة لبدء جولة جديدة أو الرجوع للوبي..."
            onPlayAgain={() => void onRestartGame()}
            onReturnToLobby={onReturnToLobby}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
