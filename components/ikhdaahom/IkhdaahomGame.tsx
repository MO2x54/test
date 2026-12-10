import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  EyeOff,
  PenTool,
  Send,
  Trophy,
  XCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import { getBotDifficultyLabel } from '../../lib/botEngine';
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
              <span className="inline-block mx-1.5 px-2.5 py-0.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-extrabold">
                {filledAnswer}
              </span>
            ) : (
              <span className="inline-block mx-1.5 px-3 py-0.5 rounded-xl bg-amber-400/15 border border-dashed border-amber-400/60 text-amber-300 font-extrabold tracking-wide">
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
  const [now, setNow] = useState(() => Date.now());

  const autoAdvancedVotingRoundRef = useRef<string | null>(null);
  const autoRevealedRoundRef = useRef<string | null>(null);
  const roundResultsSoundRef = useRef<string | null>(null);

  const mySubmittedBluff = game.bluffs[currentPlayerId] ?? '';
  const myVoteOptionId = game.votes[currentPlayerId] ?? null;
  const isResults = game.phase === 'round-results' && Boolean(game.roundSummary);

  const {
    autoAdvanceSec,
    remainingSec: autoAdvanceRemainingSec,
    cancelAutoAdvance,
  } = useAutoAdvance({
    active: isResults,
    isHost,
    roundKey: `${game.roundNumber}:${game.currentQuestion?.id ?? ''}`,
    autoAdvanceSec: game.autoAdvanceSec,
    onAdvance: onNextRound,
  });

  useEffect(() => {
    setLocalError(null);
    setIsSubmitting(false);

    if (game.phase === 'writing-bluff') {
      setBluffInput(game.bluffs[currentPlayerId] ?? '');
      setIsEditingBluff(false);
    } else if (game.phase === 'voting') {
      sound.reveal();
    }
  }, [game.phase, game.roundNumber, currentPlayerId]);

  useEffect(() => {
    if (!isResults || !game.roundSummary) return;
    const key = `${game.roundNumber}:round-results`;
    if (roundResultsSoundRef.current === key) return;
    roundResultsSoundRef.current = key;
    if (game.roundSummary.truthFinders.includes(currentPlayerId)) {
      sound.correct();
    } else {
      sound.roundEnd();
    }
  }, [isResults, game.roundNumber, game.roundSummary, currentPlayerId]);

  // Smooth countdown ticker
  useEffect(() => {
    if (
      (game.phase !== 'writing-bluff' && game.phase !== 'voting') ||
      !game.phaseEndsAt
    ) {
      return;
    }
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [game.phase, game.phaseEndsAt]);

  const hasTimer = Boolean(game.phaseEndsAt);
  const phaseDurationSec =
    game.phase === 'voting'
      ? game.voteDurationSec || 30
      : game.bluffDurationSec || 45;
  const totalMs = Math.max(1000, phaseDurationSec * 1000);
  const remainingMs =
    (game.phase === 'writing-bluff' || game.phase === 'voting') && game.phaseEndsAt
      ? Math.max(0, Math.min(totalMs, game.phaseEndsAt - now))
      : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progressRatio =
    (game.phase === 'writing-bluff' || game.phase === 'voting') && hasTimer
      ? Math.max(0, Math.min(1, remainingMs / totalMs))
      : 0;

  useCountdownSound(
    remainingSec,
    hasTimer && (game.phase === 'writing-bluff' || game.phase === 'voting'),
  );

  // Completion auto-transition: Writing Bluff -> Voting
  useEffect(() => {
    if (!isHost || game.phase !== 'writing-bluff') return;
    const key = `${game.roundNumber}:${game.phaseEndsAt ?? 'nt'}`;
    if (autoAdvancedVotingRoundRef.current === key) return;

    if (haveAllActiveIkhdaahomBluffsSubmitted(room.players, game)) {
      autoAdvancedVotingRoundRef.current = key;
      void onAdvanceToVoting();
    }
  }, [
    game.phase,
    game.roundNumber,
    game.phaseEndsAt,
    game.bluffs,
    isHost,
    onAdvanceToVoting,
    room.players,
  ]);

  // Timer expiry auto-transition: Writing Bluff -> Voting
  useEffect(() => {
    if (!isHost || game.phase !== 'writing-bluff' || !game.phaseEndsAt) return;
    if (remainingMs > 0) return;
    const key = `${game.roundNumber}:${game.phaseEndsAt}`;
    if (autoAdvancedVotingRoundRef.current === key) return;

    const timer = window.setTimeout(() => {
      if (autoAdvancedVotingRoundRef.current === key) return;
      autoAdvancedVotingRoundRef.current = key;
      void onAdvanceToVoting();
    }, 300);
    return () => window.clearTimeout(timer);
  }, [game.phase, game.phaseEndsAt, game.roundNumber, isHost, onAdvanceToVoting, remainingMs]);

  // Completion auto-transition: Voting -> Round Results
  useEffect(() => {
    if (!isHost || game.phase !== 'voting') return;
    const key = `${game.roundNumber}:${game.phaseEndsAt ?? 'nt'}`;
    if (autoRevealedRoundRef.current === key) return;

    if (haveAllActiveIkhdaahomVotesCast(room.players, game)) {
      autoRevealedRoundRef.current = key;
      void onRevealRound();
    }
  }, [
    game.phase,
    game.roundNumber,
    game.phaseEndsAt,
    game.votes,
    isHost,
    onRevealRound,
    room.players,
  ]);

  // Timer expiry auto-transition: Voting -> Round Results
  useEffect(() => {
    if (!isHost || game.phase !== 'voting' || !game.phaseEndsAt) return;
    if (remainingMs > 0) return;
    const key = `${game.roundNumber}:${game.phaseEndsAt}`;
    if (autoRevealedRoundRef.current === key) return;

    const timer = window.setTimeout(() => {
      if (autoRevealedRoundRef.current === key) return;
      autoRevealedRoundRef.current = key;
      void onRevealRound();
    }, 300);
    return () => window.clearTimeout(timer);
  }, [game.phase, game.phaseEndsAt, game.roundNumber, isHost, onRevealRound, remainingMs]);

  const rankedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      const scoreDiff = (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      return a.joinedAt - b.joinedAt;
    });
  }, [game.matchScores, players]);

  // =========================================================================
  // FINAL RESULTS VIEW
  // =========================================================================
  if (game.phase === 'final-results') {
    const champion = rankedPlayers[0];

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <WinnerPodium
          title={champion ? `أستاذ الخداع: ${champion.name}` : 'النتائج النهائية — اخدعهم'}
          subtitle={`اخدعهم · ${game.totalRounds} جولات`}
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
          lobbyLabel="رجوع للغرفة"
          waitingMessage="بانتظار صاحب الغرفة لبدء جولة جديدة أو العودة للغرفة"
          onPlayAgain={() => void onRestartGame()}
          onReturnToLobby={onReturnToLobby}
        />
      </div>
    );
  }

  // =========================================================================
  // WRITING, VOTING & ROUND RESULTS (UNIFIED FLAGS 2-COLUMN LAYOUT)
  // =========================================================================
  const activeBluffCount = players.filter((p) => Boolean(game.bluffs[p.id]?.trim())).length;
  const activeVoteCount = players.filter((p) => Boolean(game.votes[p.id])).length;
  const isUrgent =
    (game.phase === 'writing-bluff' || game.phase === 'voting') &&
    hasTimer &&
    remainingSec <= 5;
  const isLastRound = game.roundNumber >= game.totalRounds;
  const summary = game.roundSummary;

  const phaseLabel =
    game.phase === 'writing-bluff'
      ? 'كتابة الكذبة'
      : game.phase === 'voting'
        ? 'كشف الحقيقة'
        : 'نتائج الجولة';

  const myPointsEarned = summary?.pointsEarned[currentPlayerId] ?? 0;
  const didIFindTruth = Boolean(summary?.truthFinders.includes(currentPlayerId));
  const myVictimsCount = summary?.fooledByPlayer[currentPlayerId]?.length ?? 0;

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
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4"
    >
      {/* Top Compact HUD */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-300 font-medium tabular-nums">
          <span className="font-display font-bold text-white inline-flex items-center gap-1.5">
            <EyeOff className="w-4 h-4 text-amber-400" />
            <span>اخدعهم</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-amber-300 font-bold">
            الجولة {game.roundNumber} / {game.totalRounds}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>{game.currentQuestion.category}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-400">{phaseLabel}</span>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        {/* Main Prompt & Interaction Stage (Right column in RTL on desktop) */}
        <section
          className={`rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-4 ${
            isResults ? 'lg:col-span-6' : 'lg:col-span-7'
          }`}
        >
          {/* Timer & Progress Bar (Active Phases) */}
          {(game.phase === 'writing-bluff' || game.phase === 'voting') && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs sm:text-sm tabular-nums">
                <span className="text-slate-400">
                  {game.phase === 'writing-bluff' ? (
                    <>
                      كتب الكذبة: <strong className="text-white">{activeBluffCount}</strong> / {players.length}
                    </>
                  ) : (
                    <>
                      تم التصويت: <strong className="text-white">{activeVoteCount}</strong> / {players.length}
                    </>
                  )}
                </span>
                {hasTimer ? (
                  <span
                    className={`inline-flex items-center gap-1.5 font-mono font-bold ${
                      isUrgent ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    <span>{remainingSec} ثانية</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                    <Clock className="w-4 h-4" />
                    <span>بدون مؤقت</span>
                  </span>
                )}
              </div>
              {hasTimer && (
                <div className="h-2 rounded-full bg-[#0F1117] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-transform duration-200 origin-right ${
                      isUrgent ? 'bg-rose-500' : 'bg-amber-400'
                    }`}
                    style={{ transform: `scaleX(${progressRatio})` }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Prompt Showcase */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0F1117] border border-white/[0.07] text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
              {game.phase === 'writing-bluff' ? (
                <>
                  <PenTool className="w-3.5 h-3.5" />
                  <span>المرحلة ١: اخترع كذبة مقنعة لخداع أصحابك</span>
                </>
              ) : game.phase === 'voting' ? (
                <span>المرحلة ٢: أي إجابة هي الحقيقة وأيها فخ من أصدقائك؟</span>
              ) : (
                <span className="text-emerald-300">كشف الحقيقة والإجابات</span>
              )}
            </div>

            <h2 className="font-display font-extrabold text-lg sm:text-2xl text-white leading-relaxed [text-wrap:balance]">
              {renderPromptWithBlank(
                game.currentQuestion.prompt,
                isResults
                  ? stripParentheticalExtras(game.currentQuestion.correctAnswer)
                  : null,
              )}
            </h2>

            {game.phase === 'writing-bluff' && (
              <p className="text-[11px] sm:text-xs text-slate-400">
                اكتب إجابة تبدو حقيقية (+{IKHDAAHOM_FOOL_POINTS} نقطة عن كل لاعب تخدعه).
              </p>
            )}
          </div>

          {localError && (
            <div
              role="alert"
              className="rounded-2xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2.5 flex items-center gap-2 text-xs sm:text-sm text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{localError}</span>
            </div>
          )}

          {/* PHASE 1: WRITING BLUFF */}
          {game.phase === 'writing-bluff' && (
            <div className="space-y-3">
              {!mySubmittedBluff || isEditingBluff ? (
                <form onSubmit={handleBluffSubmit} className="space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label
                        htmlFor="ikhdaahom-bluff-input"
                        className="font-bold text-slate-200"
                      >
                        كذبتك للجولة
                      </label>
                      <span className="text-slate-400 tabular-nums">
                        {bluffInput.length} / 70
                      </span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        id="ikhdaahom-bluff-input"
                        type="text"
                        value={bluffInput}
                        maxLength={70}
                        disabled={isSubmitting}
                        onChange={(e) => {
                          setLocalError(null);
                          setBluffInput(e.target.value);
                        }}
                        onFocus={(e) => {
                          const target = e.currentTarget;
                          window.setTimeout(() => {
                            target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                          }, 220);
                        }}
                        placeholder="اكتب إجابة كاذبة قصيرة ومقنعة..."
                        className="flex-1 min-h-[50px] px-4 rounded-2xl bg-[#0F1117] border border-white/15 focus:border-red-500 focus:outline-none text-base text-white placeholder:text-slate-500"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        {mySubmittedBluff && isEditingBluff && (
                          <button
                            type="button"
                            onClick={() => {
                              setLocalError(null);
                              setBluffInput(mySubmittedBluff);
                              setIsEditingBluff(false);
                            }}
                            className="min-h-[50px] px-4 rounded-2xl bg-[#0F1117] border border-white/10 text-slate-300 text-xs font-semibold cursor-pointer"
                          >
                            إلغاء
                          </button>
                        )}
                        <motion.button
                          type="submit"
                          whileTap={{ scale: 0.97 }}
                          disabled={isSubmitting || bluffInput.trim().length === 0}
                          className="min-h-[50px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:bg-zinc-800 disabled:text-slate-400 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Send className="w-4 h-4" />
                          <span>{isSubmitting ? 'جارٍ التثبيت...' : 'تثبيت الكذبة'}</span>
                        </motion.button>
                      </div>
                    </div>
                  </div>
                </form>
              ) : (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-1.5 text-emerald-300 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>تم تسجيل كذبتك بنجاح</span>
                    </div>
                    <p className="text-sm sm:text-base font-display font-bold text-white break-words">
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
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#0F1117] border border-white/10 hover:border-amber-400/40 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                    <span>تعديل</span>
                  </button>
                </div>
              )}

              <div className="pt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06]">
                <span className="text-xs text-slate-400">
                  {hasTimer
                    ? 'ينتقل اللعب للتصويت تلقائياً عند انتهاء الجميع أو انتهاء الوقت.'
                    : 'ينتقل اللعب للتصويت تلقائياً عند انتهاء الجميع.'}
                </span>
                {isHost && !hasTimer && (
                  <button
                    type="button"
                    onClick={() => void onAdvanceToVoting()}
                    className="min-h-[38px] px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-bold text-amber-300 transition-colors cursor-pointer"
                  >
                    الانتقال للتصويت الآن
                  </button>
                )}
              </div>
            </div>
          )}

          {/* PHASE 2: VOTING */}
          {game.phase === 'voting' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                {game.options.map((opt, idx) => {
                  const isOwnBluff = opt.authorIds.includes(currentPlayerId);
                  const isSelected = myVoteOptionId === opt.id;

                  return (
                    <motion.button
                      key={opt.id}
                      type="button"
                      whileTap={!isOwnBluff ? { scale: 0.98 } : undefined}
                      disabled={isOwnBluff || isSubmitting}
                      onClick={() => !isOwnBluff && void handleOptionVote(opt.id)}
                      aria-pressed={isSelected}
                      className={`min-h-[82px] p-3.5 sm:p-4 rounded-2xl text-right flex flex-col justify-between gap-2 border transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                        isOwnBluff
                          ? 'bg-[#0F1117]/70 border-white/[0.05] opacity-65 cursor-not-allowed'
                          : isSelected
                            ? 'bg-[#C81E2B]/18 border-[#E12D39] text-white cursor-pointer'
                            : 'bg-[#0F1117] border-white/[0.09] hover:border-amber-400/50 hover:bg-[#171A23] text-white cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="font-mono text-xs font-bold text-slate-400 tabular-nums">
                          #{idx + 1}
                        </span>
                        {isOwnBluff ? (
                          <span className="text-[11px] font-semibold text-slate-400">
                            كذبتك · لا يمكن التصويت لها
                          </span>
                        ) : isSelected ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                            <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                            <span>اختيارك</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-500">اضغط للتصويت</span>
                        )}
                      </div>

                      <p className="font-display font-bold text-sm sm:text-base text-white leading-snug">
                        {opt.isTruth || opt.authorIds.length === 0
                          ? stripParentheticalExtras(opt.text)
                          : opt.text}
                      </p>
                    </motion.button>
                  );
                })}
              </div>

              <div className="pt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06]">
                <span className="text-xs text-slate-400">
                  {hasTimer
                    ? 'تُكشف الإجابات تلقائياً فور تصويت الجميع أو انتهاء الوقت.'
                    : 'تُكشف الإجابات تلقائياً فور تصويت الجميع.'}
                </span>
                {isHost && !hasTimer && (
                  <button
                    type="button"
                    onClick={() => void onRevealRound()}
                    className="min-h-[38px] px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-bold text-amber-300 transition-colors cursor-pointer"
                  >
                    كشف الإجابات الآن
                  </button>
                )}
              </div>
            </div>
          )}

          {/* PHASE 3: REVEALED OPTIONS BREAKDOWN */}
          {isResults && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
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
                  <div
                    key={opt.id}
                    className={`rounded-2xl p-3.5 space-y-2.5 border ${
                      opt.isTruth
                        ? 'bg-emerald-500/12 border-emerald-400/50'
                        : votersForOpt.length > 0 && authors.length > 0
                          ? 'bg-amber-400/10 border-amber-400/35'
                          : 'bg-[#0F1117] border-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
                      {opt.isTruth ? (
                        <span className="inline-flex items-center gap-1 font-extrabold text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>الإجابة الحقيقية</span>
                        </span>
                      ) : authors.length > 0 ? (
                        <span className="font-bold text-amber-300 truncate">
                          كذبة: {authors.map((a) => a.name).join('، ')}
                        </span>
                      ) : (
                        <span className="font-semibold text-slate-400">
                          خيار تمويه من اللعبة
                        </span>
                      )}

                      {opt.isTruth && votersForOpt.length > 0 && (
                        <span className="font-mono font-bold text-emerald-300 tabular-nums">
                          +{IKHDAAHOM_TRUTH_POINTS}
                        </span>
                      )}
                      {!opt.isTruth && fooledBonus > 0 && (
                        <span className="font-mono font-bold text-amber-300 tabular-nums">
                          +{fooledBonus} خداع
                        </span>
                      )}
                    </div>

                    <p className="font-display font-bold text-sm sm:text-base text-white leading-snug">
                      «{opt.isTruth || opt.authorIds.length === 0 ? stripParentheticalExtras(opt.text) : opt.text}»
                    </p>

                    <div className="pt-2 border-t border-white/[0.06] flex flex-wrap gap-1.5">
                      {votersForOpt.length === 0 ? (
                        <span className="text-[11px] text-slate-500">
                          {opt.isTruth ? 'لم يصوّت لها أحد' : 'لم ينخدع بها أحد'}
                        </span>
                      ) : (
                        votersForOpt.map((vid) => {
                          const vp = room.players[vid];
                          if (!vp) return null;
                          const vav = getAvatarById(vp.avatarId);
                          return (
                            <span
                              key={vid}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#15171E] border border-white/[0.07] text-[11px] font-medium text-slate-100"
                            >
                              <span aria-hidden="true">{vav.emoji}</span>
                              <span>{vp.name}</span>
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Left Column in RTL on desktop: Round Results + Live Leaderboard */}
        <div
          className={`space-y-4 ${
            isResults ? 'lg:col-span-6' : 'lg:col-span-5'
          }`}
        >
          {/* Round Results Card */}
          {isResults && summary && (
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-3.5">
              {/* Personal Outcome Banner */}
              <div
                className={`p-3 sm:p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2.5 ${
                  myPointsEarned > 0
                    ? 'bg-emerald-500/10 border-emerald-400/35'
                    : 'bg-rose-500/10 border-rose-400/30'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {myPointsEarned > 0 ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                  )}
                  <div className="text-xs sm:text-sm font-bold text-white">
                    {didIFindTruth && myVictimsCount > 0
                      ? `اكتشفت الحقيقة وخدعت ${myVictimsCount} من أصدقائك!`
                      : didIFindTruth
                        ? 'أحسنت! اكتشفت الإجابة الحقيقية'
                        : myVictimsCount > 0
                          ? `خدعت ${myVictimsCount} ${myVictimsCount === 1 ? 'لاعباً' : 'لاعبين'} بكذبتك!`
                          : 'لم تكسب نقاطاً في هذه الجولة — حاول خداعهم في القادمة!'}
                  </div>
                </div>
                <div className="font-display font-extrabold text-sm sm:text-base tabular-nums text-amber-300">
                  {myPointsEarned > 0 ? `+${myPointsEarned} نقطة` : '0 نقطة'}
                </div>
              </div>

              {/* Players Round Breakdown */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
                  <span>نتائج اللاعبين في هذه الجولة</span>
                  <span>
                    اكتشف الحقيقة: {summary.truthFinders.length} / {players.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 lg:max-h-[280px] lg:overflow-y-auto lg:pl-0.5">
                  {players.map((p) => {
                    const av = getAvatarById(p.avatarId);
                    const pts = summary.pointsEarned[p.id] ?? 0;
                    const foundTruth = summary.truthFinders.includes(p.id);
                    const victims = summary.fooledByPlayer[p.id]?.length ?? 0;

                    return (
                      <div
                        key={p.id}
                        className="p-2.5 rounded-xl bg-[#0F1117] border border-white/[0.06] flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg ${av.bgClass} flex items-center justify-center text-xs sm:text-sm shrink-0`}
                            aria-hidden="true"
                          >
                            {av.emoji}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {p.name}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {foundTruth && victims > 0
                                ? `أصاب الحقيقة + خدع ${victims}`
                                : foundTruth
                                  ? 'أصاب الحقيقة'
                                  : victims > 0
                                    ? `خدع ${victims} بكذبته`
                                    : 'لم يكسب نقاطاً'}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                            pts > 0 ? 'text-emerald-400' : 'text-slate-500'
                          }`}
                        >
                          {pts > 0 ? `+${pts}` : '0'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Host Next Button / Auto-Advance Countdown */}
              <div className="pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5">
                {autoAdvanceSec > 0 ? (
                  <span className="text-xs font-semibold text-amber-300 tabular-nums inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {isLastRound
                        ? `الانتقال للنتائج النهائية تلقائياً خلال ${autoAdvanceRemainingSec} ث...`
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
                    className="min-h-[46px] px-5 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-bold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>
                      {isLastRound
                        ? 'عرض النتائج النهائية'
                        : autoAdvanceSec > 0
                          ? 'الجولة التالية الآن'
                          : 'الجولة التالية'}
                    </span>
                    <ArrowLeft className="w-4 h-4" />
                  </motion.button>
                ) : autoAdvanceSec <= 0 ? (
                  <span className="text-xs text-slate-400">
                    بانتظار صاحب الغرفة للانتقال للجولة التالية...
                  </span>
                ) : null}
              </div>
            </section>
          )}

          {/* Live Leaderboard Sidebar */}
          <aside className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>لوحة الترتيب</span>
              </h3>
              <span className="text-xs text-slate-400 tabular-nums">
                غرفة {room.code}
              </span>
            </div>

            <div
              className={`${
                isResults
                  ? 'grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[260px] lg:max-h-[230px]'
                  : 'space-y-2 max-h-[440px]'
              } overflow-y-auto pl-0.5`}
            >
              {rankedPlayers.map((p, index) => {
                const avatar = getAvatarById(p.avatarId);
                const score = game.matchScores[p.id] ?? 0;
                const doneWriting =
                  game.phase === 'writing-bluff' && Boolean(game.bluffs[p.id]?.trim());
                const doneVoting =
                  game.phase === 'voting' && Boolean(game.votes[p.id]);
                const isReady = doneWriting || doneVoting;
                const isMe = p.id === currentPlayerId;

                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-2xl border ${
                      isMe
                        ? 'bg-amber-400/10 border-amber-400/35'
                        : 'bg-[#0F1117] border-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-xs font-bold text-slate-400 w-5 text-center tabular-nums shrink-0">
                        {index + 1}
                      </span>
                      <div
                        className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl ${avatar.bgClass} flex items-center justify-center text-sm sm:text-base shrink-0`}
                        aria-hidden="true"
                      >
                        {avatar.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-white truncate">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                          {p.isBot && <span>{getBotDifficultyLabel(p.botDifficulty)}</span>}
                          {!isResults ? (
                            <span className={isReady ? 'text-emerald-400' : 'text-slate-500'}>
                              {isReady ? 'جاهز' : 'يفكر...'}
                            </span>
                          ) : (
                            <span className="tabular-nums">{score} نقطة</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {index === 0 && score > 0 && (
                        <Award className="w-3.5 h-3.5 text-amber-400" />
                      )}
                      <span className="font-mono text-sm font-bold text-amber-300 tabular-nums">
                        {score}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      </div>
    </motion.div>
  );
}
