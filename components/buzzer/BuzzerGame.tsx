import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bell,
  CheckCircle2,
  Clock,
  Keyboard,
  Lightbulb,
  ListChecks,
  Lock,
  Send,
  ShieldCheck,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import { getBotDifficultyLabel } from '../../lib/botEngine';
import {
  BUZZER_CORRECT_BASE_POINTS,
  BUZZER_FAIRNESS_DELAY_MS,
  BUZZER_OPEN_DURATION_SEC,
  BUZZER_STEAL_BASE_POINTS,
  BUZZER_STEAL_FAIRNESS_DELAY_MS,
  BUZZER_STEAL_OPEN_DURATION_SEC,
  BUZZER_WRONG_PENALTY,
  getEligibleBuzzerPlayerIds,
} from '../../lib/buzzerEngine';
import { getQuizDifficultyLabel } from '../../lib/quizDifficulty';
import { stripParentheticalExtras } from '../../lib/quizOptionSanitizer';
import { getServerNow } from '../../lib/serverTime';
import { sound } from '../../lib/sound';
import type {
  BuzzerGameState,
  BuzzerQuestionType,
  Player,
  RoomState,
} from '../../types/game';
import { OptionVoterBadges, type OptionVoterEntry } from '../OptionVoterBadges';
import { WinnerPodium } from '../WinnerPodium';

interface BuzzerGameProps {
  room: RoomState;
  game: BuzzerGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onPressBuzzer: () => Promise<boolean> | void;
  onSubmitAnswer: (
    payload: number | { optionIndex?: number | null; text?: string },
  ) => Promise<void> | void;
  onResolveTimeout: () => Promise<void> | void;
  onReviewAttempt: (
    attemptId: string,
    decision: 'accept' | 'reject',
  ) => Promise<void> | void;
  onNextRound: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => void;
}

const OPTION_LETTERS = ['أ', 'ب', 'ج', 'د'] as const;

function getQuestionTypeLabel(type: BuzzerQuestionType): string {
  if (type === 'mcq') return 'اختيارات متعددة';
  if (type === 'complete') return 'أكمل الفراغ';
  return 'إجابة سريعة';
}

export function BuzzerGame({
  room,
  game,
  players,
  currentPlayerId,
  isHost,
  onPressBuzzer,
  onSubmitAnswer,
  onResolveTimeout,
  onReviewAttempt,
  onNextRound,
  onRestartGame,
  onReturnToLobby,
}: BuzzerGameProps) {
  const [now, setNow] = useState(() => getServerNow());
  const [isPressing, setIsPressing] = useState(false);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [isSubmittingText, setIsSubmittingText] = useState(false);
  const typingInputRef = useRef<HTMLInputElement | null>(null);
  const timeoutGuardRef = useRef<{ key: string; at: number } | null>(null);
  const lastAttemptSoundRef = useRef<string | null>(null);
  const roundResultsSoundRef = useRef<string | null>(null);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const question = game.currentQuestion;
  const questionType: BuzzerQuestionType =
    question.type === 'mcq' || question.type === 'complete' || question.type === 'direct'
      ? question.type
      : game.currentRoundMode === 'typing'
        ? 'direct'
        : 'mcq';
  const isMcqQuestion = questionType === 'mcq';
  const isTypingRound = !isMcqQuestion;

  const isLockedOut = Boolean(game.lockedOutPlayerIds?.[currentPlayerId]);
  const isMyAnswerTurn =
    game.phase === 'answering' && game.activeBuzzerId === currentPlayerId;
  const activeBuzzerPlayer = game.activeBuzzerId
    ? playerMap[game.activeBuzzerId]
    : undefined;

  const typedAttempts = useMemo(
    () =>
      isTypingRound
        ? (game.attempts ?? []).filter((a) => Boolean(a.submittedText?.trim()))
        : [],
    [game.attempts, isTypingRound],
  );

  const {
    autoAdvanceSec,
    remainingSec: autoAdvanceRemainingSec,
    cancelAutoAdvance,
  } = useAutoAdvance({
    active:
      game.phase === 'round-results' &&
      Boolean(game.roundSummary),
    isHost,
    roundKey: `${game.roundNumber}:${game.currentQuestion.id}`,
    autoAdvanceSec: game.autoAdvanceSec,
    onAdvance: onNextRound,
  });

  const activeDeadline =
    game.phase === 'open-buzz'
      ? game.buzzEndsAt
      : game.phase === 'answering'
        ? game.answerEndsAt
        : null;

  const buzzReadyAt =
    game.phase === 'open-buzz' && typeof game.buzzReadyAt === 'number'
      ? game.buzzReadyAt
      : null;

  const totalWindowSec =
    game.phase === 'answering'
      ? game.answerDurationSec
      : game.isStealOpportunity
        ? BUZZER_STEAL_OPEN_DURATION_SEC
        : BUZZER_OPEN_DURATION_SEC;

  useEffect(() => {
    if (!activeDeadline && !buzzReadyAt) return;
    setNow(getServerNow());
    const id = window.setInterval(() => setNow(getServerNow()), 80);
    return () => window.clearInterval(id);
  }, [activeDeadline, buzzReadyAt]);

  useEffect(() => {
    setTypedAnswer('');
    setIsSubmittingText(false);
  }, [game.roundNumber, game.phase, game.activeBuzzerId]);

  const remainingEligibleCount = useMemo(
    () =>
      getEligibleBuzzerPlayerIds(
        room.players ?? {},
        game.lockedOutPlayerIds ?? {},
      ).length,
    [room.players, game.lockedOutPlayerIds],
  );

  const hasTimer = Boolean(activeDeadline);
  const rawRemainingMs = activeDeadline ? Math.max(0, activeDeadline - now) : 0;
  const maxWindowMs = Math.max(1000, totalWindowSec * 1000);
  const remainingMs = Math.min(maxWindowMs, rawRemainingMs);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progressRatio = activeDeadline
    ? Math.max(0, Math.min(1, remainingMs / maxWindowMs))
    : 0;

  const fairnessTotalMs = game.isStealOpportunity
    ? BUZZER_STEAL_FAIRNESS_DELAY_MS
    : BUZZER_FAIRNESS_DELAY_MS;
  const rawFairnessRemainingMs = buzzReadyAt ? Math.max(0, buzzReadyAt - now) : 0;
  const fairnessRemainingMs = Math.min(fairnessTotalMs, rawFairnessRemainingMs);
  const isFairnessLocked = game.phase === 'open-buzz' && fairnessRemainingMs > 0;
  const fairnessSecDisplay = (fairnessRemainingMs / 1000).toFixed(1);
  const fairnessProgress = Math.max(
    0,
    Math.min(1, 1 - fairnessRemainingMs / Math.max(400, fairnessTotalMs)),
  );

  useCountdownSound(
    remainingSec,
    hasTimer &&
      !isFairnessLocked &&
      (game.phase === 'open-buzz' || game.phase === 'answering'),
  );

  useEffect(() => {
    const noEligibleLeft =
      game.phase === 'open-buzz' && remainingEligibleCount === 0;
    const isExpired = Boolean(activeDeadline) && rawRemainingMs <= 0;
    if (!noEligibleLeft && !isExpired) return;
    const canResolve = isHost || isMyAnswerTurn;
    if (!canResolve) return;

    const guardKey = `${game.roundNumber}:${game.phase}:${activeDeadline ?? 'none'}:${noEligibleLeft ? 'empty' : 'exp'}`;
    const prev = timeoutGuardRef.current;
    const clockNow = getServerNow();
    if (prev && prev.key === guardKey && clockNow - prev.at < 1200) {
      return;
    }
    timeoutGuardRef.current = { key: guardKey, at: clockNow };
    void onResolveTimeout();
  }, [
    activeDeadline,
    rawRemainingMs,
    remainingEligibleCount,
    isHost,
    isMyAnswerTurn,
    game.roundNumber,
    game.phase,
    onResolveTimeout,
  ]);

  const handleBuzzClick = async () => {
    if (
      game.phase !== 'open-buzz' ||
      isLockedOut ||
      isFairnessLocked ||
      isPressing
    ) {
      return;
    }
    setIsPressing(true);
    try {
      const won = await onPressBuzzer();
      if (won !== false) {
        sound.buzz();
      }
    } finally {
      setIsPressing(false);
    }
  };

  const handleTypedSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isMyAnswerTurn || !isTypingRound || isSubmittingText) return;
    const clean = typedAnswer.trim();
    if (!clean) return;
    setIsSubmittingText(true);
    try {
      await onSubmitAnswer({ text: clean });
      setTypedAnswer('');
    } finally {
      setIsSubmittingText(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (
        game.phase === 'open-buzz' &&
        !isLockedOut &&
        !isFairnessLocked &&
        e.code === 'Space'
      ) {
        e.preventDefault();
        void handleBuzzClick();
      } else if (
        isMyAnswerTurn &&
        isMcqQuestion &&
        Array.isArray(question.options) &&
        question.options.length === 4 &&
        e.key >= '1' &&
        e.key <= '4'
      ) {
        const idx = Number(e.key) - 1;
        void onSubmitAnswer({ optionIndex: idx });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    game.phase,
    isLockedOut,
    isFairnessLocked,
    isMyAnswerTurn,
    isMcqQuestion,
    question.options,
    onSubmitAnswer,
    isPressing,
  ]);

  const leaderboard = useMemo(() => {
    return [...players].sort((a, b) => {
      const sa = game.matchScores?.[a.id] ?? 0;
      const sb = game.matchScores?.[b.id] ?? 0;
      if (sb !== sa) return sb - sa;
      const ca = game.correctBuzzes?.[a.id] ?? 0;
      const cb = game.correctBuzzes?.[b.id] ?? 0;
      if (cb !== ca) return cb - ca;
      return a.joinedAt - b.joinedAt;
    });
  }, [players, game.matchScores, game.correctBuzzes]);

  const lastAttempt =
    game.attempts && game.attempts.length > 0
      ? game.attempts[game.attempts.length - 1]
      : null;

  useEffect(() => {
    if (!lastAttempt || lastAttempt.id === lastAttemptSoundRef.current) return;
    lastAttemptSoundRef.current = lastAttempt.id;
    if (lastAttempt.outcome === 'correct') {
      sound.correct();
    } else if (lastAttempt.outcome === 'wrong' || lastAttempt.outcome === 'timeout') {
      sound.wrong();
    }
  }, [lastAttempt]);

  useEffect(() => {
    if (game.phase !== 'round-results' || !game.roundSummary) return;
    const key = `${game.roundNumber}:round-results`;
    if (roundResultsSoundRef.current === key) return;
    roundResultsSoundRef.current = key;
    if (!game.roundSummary.winnerId) {
      sound.roundEnd();
    }
  }, [game.phase, game.roundNumber, game.roundSummary]);

  const votersByOption = useMemo(() => {
    const buckets: OptionVoterEntry[][] = [[], [], [], []];
    if (
      game.phase !== 'round-results' ||
      !game.roundSummary ||
      isTypingRound
    ) {
      return buckets;
    }
    const seenPerOption = new Set<string>();
    for (const att of game.roundSummary.attempts) {
      if (
        typeof att.optionIndex === 'number' &&
        att.optionIndex >= 0 &&
        att.optionIndex < 4
      ) {
        const voter = playerMap[att.playerId];
        const dedupeKey = `${att.optionIndex}:${att.playerId}`;
        if (voter && !seenPerOption.has(dedupeKey)) {
          seenPerOption.add(dedupeKey);
          buckets[att.optionIndex].push({
            player: voter,
            outcome: att.outcome === 'correct' ? 'correct' : 'wrong',
          });
        }
      }
    }
    return buckets;
  }, [game.phase, game.roundSummary, isTypingRound, playerMap]);

  if (game.phase === 'final-results') {
    const champion = leaderboard[0];

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <WinnerPodium
          title={champion ? `أسرع جرس: ${champion.name}` : 'منصة تتويج الجرس'}
          subtitle={`نهاية التحدي (${game.totalRounds} جولات)`}
          entries={leaderboard.map((p) => {
            const correct = game.correctBuzzes?.[p.id] ?? 0;
            const steals = game.stealsCount?.[p.id] ?? 0;
            return {
              id: p.id,
              name: p.name,
              avatarId: p.avatarId,
              isBot: p.isBot,
              score: game.matchScores?.[p.id] ?? 0,
              subtitle: `${correct} إجابات صحيحة${steals > 0 ? ` · ${steals} خطف` : ''}`,
            };
          })}
          currentPlayerId={currentPlayerId}
          isHost={isHost}
          playAgainLabel="العب مرة أخرى"
          lobbyLabel="رجوع للغرفة"
          waitingMessage="بانتظار صاحب الغرفة لبدء تحدٍ جديد أو العودة للغرفة"
          onPlayAgain={() => void onRestartGame()}
          onReturnToLobby={onReturnToLobby}
        />
      </div>
    );
  }

  const summary = game.roundSummary;
  const isResults = game.phase === 'round-results' && Boolean(summary);
  const revealedOptions = isResults
    ? summary?.options ?? question.options
    : undefined;
  const isUrgent =
    hasTimer &&
    !isFairnessLocked &&
    ((game.phase === 'answering' && remainingSec <= 3) ||
      (game.phase === 'open-buzz' && remainingSec <= 4));

  const myRoundDelta = summary
    ? summary.attempts
        .filter((a) => a.playerId === currentPlayerId)
        .reduce((acc, a) => acc + a.pointsDelta, 0)
    : 0;
  const correctAttemptsCount = summary
    ? summary.attempts.filter((a) => a.outcome === 'correct').length
    : 0;
  const difficultyLabel = getQuizDifficultyLabel(
    question.difficulty ?? game.difficulty,
  );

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
            <Bell className="w-4 h-4 text-amber-400" />
            <span>الجرس</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-amber-300 font-bold">
            السؤال {game.roundNumber} / {game.totalRounds}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>{question.category}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-400">{difficultyLabel}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="inline-flex items-center gap-1 text-slate-300">
            {isMcqQuestion ? (
              <ListChecks className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Keyboard className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span>{getQuestionTypeLabel(questionType)}</span>
          </span>
        </div>

        <span className="text-xs text-slate-400 tabular-nums">
          {game.isStealOpportunity
            ? `خطف +${BUZZER_STEAL_BASE_POINTS}`
            : `إجابة +${BUZZER_CORRECT_BASE_POINTS}`}
        </span>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        {/* Main Buzzer Stage (Right column in RTL on desktop) */}
        <section
          className={`rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-4 ${
            isResults ? 'lg:col-span-6' : 'lg:col-span-7'
          }`}
        >
          {/* Timer Bar */}
          {(game.phase === 'open-buzz' || game.phase === 'answering') && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm tabular-nums">
                <span className="text-slate-300 font-semibold">
                  {game.phase === 'open-buzz'
                    ? isFairnessLocked
                      ? 'اقرأ السؤال جيداً — يُفتح الجرس خلال لحظة للعدالة'
                      : game.isStealOpportunity
                        ? 'فرصة خطف السؤال — الجرس مفتوح!'
                        : 'الجرس مفتوح — اضغط أولاً لحجز الإجابة'
                    : isMyAnswerTurn
                      ? isMcqQuestion
                        ? 'دورك الآن! اختر الإجابة الصحيحة بسرعة'
                        : questionType === 'complete'
                          ? 'دورك الآن! أكمل الإجابة الصحيحة بسرعة'
                          : 'دورك الآن! اكتب الإجابة الصحيحة بسرعة'
                      : `حجز الجرس: ${activeBuzzerPlayer?.name ?? 'لاعب'}`}
                </span>
                {hasTimer ? (
                  <span
                    className={`inline-flex items-center gap-1.5 font-mono font-bold shrink-0 ${
                      isUrgent ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    <span>{remainingSec} ثانية</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300 shrink-0">
                    <Clock className="w-4 h-4" />
                    <span>بدون مؤقت</span>
                  </span>
                )}
              </div>
              {hasTimer && (
                <div className="h-2 rounded-full bg-[#0F1117] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-transform duration-100 origin-right ${
                      game.phase === 'answering'
                        ? isUrgent
                          ? 'bg-rose-500'
                          : 'bg-emerald-400'
                        : isFairnessLocked
                          ? 'bg-slate-500'
                          : isUrgent
                            ? 'bg-rose-500'
                            : 'bg-amber-400'
                    }`}
                    style={{ transform: `scaleX(${progressRatio})` }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Question Prompt Card (always visible without answers/choices during open-buzz) */}
          <div className="space-y-3 text-center">
            <div className="p-4 sm:p-5 rounded-2xl bg-[#0F1117] border border-white/[0.07]">
              <h2 className="font-display font-extrabold text-lg sm:text-2xl text-white leading-relaxed text-balance">
                {question.prompt}
              </h2>
            </div>

            {isResults && summary && (
              <div className="space-y-0.5 pt-0.5">
                <div className="text-[11px] font-semibold text-slate-400">الإجابة الصحيحة</div>
                <div className="font-display font-extrabold text-xl sm:text-2xl text-amber-300">
                  {stripParentheticalExtras(summary.correctOptionText)}
                </div>
              </div>
            )}
          </div>

          {/* Steal Alert after someone missed */}
          {game.phase === 'open-buzz' && game.isStealOpportunity && lastAttempt && (
            <div className="p-3 rounded-2xl bg-amber-400/10 border border-amber-400/35 flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-amber-200 text-center">
              <Zap className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                {lastAttempt.outcome === 'timeout'
                  ? `انتهى وقت ${playerMap[lastAttempt.playerId]?.name ?? 'اللاعب'} (-${BUZZER_WRONG_PENALTY})!`
                  : `أخطأ ${playerMap[lastAttempt.playerId]?.name ?? 'اللاعب'} (-${BUZZER_WRONG_PENALTY})!`}{' '}
                اضغط الجرس الآن واخطف السؤال بـ +{BUZZER_STEAL_BASE_POINTS} نقطة!
              </span>
            </div>
          )}

          {/* PHASE 1: CENTERPIECE GIANT BUZZER (Prompt ONLY — no options, no answer) */}
          {game.phase === 'open-buzz' && (
            <div className="py-3 flex flex-col items-center justify-center gap-4">
              <motion.button
                type="button"
                disabled={isLockedOut || isFairnessLocked || isPressing}
                whileHover={isLockedOut || isFairnessLocked ? undefined : { scale: 1.03 }}
                whileTap={isLockedOut || isFairnessLocked ? undefined : { scale: 0.93 }}
                onClick={() => void handleBuzzClick()}
                aria-label={
                  isLockedOut
                    ? 'تم قفل جرسك لهذا السؤال'
                    : isFairnessLocked
                      ? 'فترة قراءة وتهيئة قبل فتح الجرس'
                      : 'اضغط الجرس الآن'
                }
                className={`relative w-44 h-44 sm:w-52 sm:h-52 rounded-full flex flex-col items-center justify-center gap-2 border-4 transition-all select-none overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-400 ${
                  isLockedOut
                    ? 'bg-[#0F1117] border-slate-700 text-slate-500 cursor-not-allowed'
                    : isFairnessLocked
                      ? 'bg-[#0F1117] border-amber-400/50 text-amber-200 cursor-wait shadow-[0_0_35px_-12px_rgba(251,191,36,0.4)]'
                      : 'bg-gradient-to-b from-rose-500 via-red-600 to-rose-800 border-amber-300/80 text-white shadow-[0_0_55px_-8px_rgba(244,63,94,0.65),inset_0_4px_18px_rgba(255,255,255,0.3)] hover:shadow-[0_0_70px_-4px_rgba(251,191,36,0.65),inset_0_4px_18px_rgba(255,255,255,0.35)] cursor-pointer'
                }`}
              >
                {isFairnessLocked && !isLockedOut && (
                  <div
                    className="absolute inset-x-0 bottom-0 bg-amber-400/15 transition-all duration-75 pointer-events-none"
                    style={{ height: `${Math.round(fairnessProgress * 100)}%` }}
                    aria-hidden="true"
                  />
                )}

                {isLockedOut ? (
                  <>
                    <Lock className="w-10 h-10 text-slate-500" />
                    <span className="font-display font-bold text-base">جرسك مقفول</span>
                    <span className="text-[11px] text-slate-400 px-4 text-center">
                      انتظر محاولة البقية
                    </span>
                  </>
                ) : isFairnessLocked ? (
                  <>
                    <ShieldCheck className="w-10 h-10 text-amber-300 relative z-10" />
                    <span className="font-display font-extrabold text-base sm:text-lg relative z-10">
                      استعد للقراءة...
                    </span>
                    <span className="font-mono text-sm font-bold text-amber-300 tabular-nums relative z-10">
                      {fairnessSecDisplay} ث
                    </span>
                    <span className="text-[11px] text-slate-400 px-4 text-center relative z-10">
                      تجهيز عادل للجميع
                    </span>
                  </>
                ) : (
                  <>
                    <Bell className="w-11 h-11 sm:w-13 sm:h-13 text-amber-200 drop-shadow" />
                    <span className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">
                      اضغط الجرس!
                    </span>
                    <span className="text-xs text-rose-100/90 font-medium">
                      أو اضغط مفتاح المسافة Space
                    </span>
                  </>
                )}
              </motion.button>

              <p className="text-xs text-slate-400 text-center">
                الصح يمنح{' '}
                <strong className="text-emerald-400 tabular-nums">
                  +{game.isStealOpportunity ? BUZZER_STEAL_BASE_POINTS : BUZZER_CORRECT_BASE_POINTS}
                </strong>{' '}
                نقطة{game.speedBonus !== false ? ' (+مكافأة سرعة)' : ''}، والخطأ يخصم{' '}
                <strong className="text-rose-400 tabular-nums">-{BUZZER_WRONG_PENALTY}</strong>{' '}
                نقطة.
              </p>

              {isHost && !hasTimer && !isFairnessLocked && (
                <button
                  type="button"
                  onClick={() => void onResolveTimeout()}
                  className="min-h-[38px] px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-bold text-amber-300 transition-colors cursor-pointer"
                >
                  تخطي السؤال وكشف الإجابة
                </button>
              )}
            </div>
          )}

          {/* PHASE 2: ANSWERING (Buzzer claimed — options/input shown ONLY to active player) */}
          {game.phase === 'answering' && (
            <div className="space-y-4">
              {activeBuzzerPlayer && (
                <div
                  className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                    isMyAnswerTurn
                      ? 'bg-emerald-500/15 border-emerald-400/50'
                      : 'bg-amber-400/10 border-amber-400/35'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl ${
                        getAvatarById(activeBuzzerPlayer.avatarId).bgClass
                      } flex items-center justify-center text-lg shrink-0`}
                      aria-hidden="true"
                    >
                      {getAvatarById(activeBuzzerPlayer.avatarId).emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm sm:text-base font-display font-bold text-white truncate">
                        {isMyAnswerTurn
                          ? 'أنت من ضغط الجرس أولاً!'
                          : `${activeBuzzerPlayer.name} ضغط الجرس أولاً!`}
                      </div>
                      <div className="text-xs text-slate-300">
                        {isMyAnswerTurn
                          ? isMcqQuestion
                            ? 'اختر الإجابة الصحيحة الآن (أو اضغط ١–٤)'
                            : questionType === 'complete'
                              ? 'أكمل الفراغ بالإجابة الصحيحة الآن واضغط إرسال'
                              : 'اكتب الإجابة السريعة الصحيحة الآن واضغط إرسال'
                          : isMcqQuestion
                            ? 'يختار من الخيارات الأربعة قبل انتهاء الوقت...'
                            : 'يكتب إجابته الآن قبل انتهاء الوقت...'}
                      </div>
                    </div>
                  </div>
                  <Bell className="w-5 h-5 text-amber-300 shrink-0" />
                </div>
              )}

              {isMcqQuestion ? (
                isMyAnswerTurn && Array.isArray(question.options) && question.options.length === 4 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                    {question.options.map((optionText, idx) => (
                      <motion.button
                        key={`${question.id}_bz_opt_${idx}`}
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        onClick={() => void onSubmitAnswer({ optionIndex: idx })}
                        className="min-h-[54px] sm:min-h-[58px] p-3 sm:p-3.5 rounded-2xl border bg-[#0F1117] border-emerald-400/40 hover:border-emerald-400 hover:bg-[#171A23] text-white text-right flex items-center gap-2.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
                      >
                        <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl font-display font-bold text-xs sm:text-sm flex items-center justify-center shrink-0 bg-emerald-400 text-[#0B0C10]">
                          {OPTION_LETTERS[idx]}
                        </span>
                        <span className="font-semibold text-sm sm:text-base leading-snug">
                          {stripParentheticalExtras(optionText)}
                        </span>
                      </motion.button>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-[#0F1117] border border-white/[0.06] text-center space-y-2">
                    <ListChecks className="w-6 h-6 text-amber-400 mx-auto" />
                    <div className="text-sm font-semibold text-slate-200">
                      {activeBuzzerPlayer?.name ?? 'اللاعب'} يختار إجابته من الخيارات الأربعة الآن...
                    </div>
                    <div className="text-xs text-slate-400">
                      تظهر الاختيارات لمن ضغط الجرس فقط، وإذا أخطأ ستُفتح فرصة الخطف!
                    </div>
                  </div>
                )
              ) : isMyAnswerTurn ? (
                <form onSubmit={handleTypedSubmit} className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      ref={typingInputRef}
                      name={`buzzer_typed_answer_${game.roundNumber}_${game.attempts?.length ?? 0}`}
                      type="text"
                      autoFocus
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      aria-autocomplete="none"
                      data-form-type="other"
                      enterKeyHint="send"
                      value={typedAnswer}
                      onChange={(e) => setTypedAnswer(e.target.value)}
                      onFocus={(e) => {
                        const target = e.currentTarget;
                        window.setTimeout(() => {
                          target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                        }, 240);
                      }}
                      placeholder={
                        questionType === 'complete'
                          ? 'أكمل الإجابة هنا...'
                          : 'اكتب الإجابة السريعة هنا...'
                      }
                      maxLength={80}
                      className="flex-1 min-h-[50px] px-4 rounded-2xl bg-[#0F1117] border border-emerald-400/50 focus:border-emerald-300 text-white placeholder:text-slate-500 text-base font-semibold outline-none"
                    />
                    <motion.button
                      type="submit"
                      disabled={!typedAnswer.trim() || isSubmittingText}
                      whileTap={{ scale: 0.97 }}
                      className="min-h-[50px] px-6 rounded-2xl bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#0B0C10] font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Send className="w-4 h-4" />
                      <span>إرسال الإجابة</span>
                    </motion.button>
                  </div>
                  <p className="text-xs text-slate-400">
                    يُراعى تقارب الهمزات والتاء المربوطة والياء والتشكيل والأرقام تلقائياً.
                  </p>
                </form>
              ) : (
                <div className="p-4 rounded-2xl bg-[#0F1117] border border-white/[0.06] text-center space-y-2">
                  <Keyboard className="w-6 h-6 text-amber-400 mx-auto" />
                  <div className="text-sm font-semibold text-slate-200">
                    {activeBuzzerPlayer?.name ?? 'اللاعب'} يكتب إجابته الآن...
                  </div>
                  <div className="text-xs text-slate-400">
                    إذا أخطأ ستنتقل فرصة الخطف إليكم فوراً!
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PHASE 3 MAIN SHOWCASE: Revealed Options OR Typed Answer Card */}
          {isResults && summary && (
            isMcqQuestion && Array.isArray(revealedOptions) && revealedOptions.length === 4 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                {revealedOptions.map((optionText, idx) => {
                  const isCorrect = idx === summary.correctIndex;
                  const optionVoters = votersByOption[idx] ?? [];
                  const hasWrongSelections = !isCorrect && optionVoters.length > 0;

                  return (
                    <div
                      key={`${question.id}_rev_${idx}`}
                      className={`min-h-[54px] sm:min-h-[58px] p-3 sm:p-3.5 rounded-2xl border flex flex-col justify-center gap-2 ${
                        isCorrect
                          ? 'bg-emerald-500/15 border-emerald-400 text-white'
                          : hasWrongSelections
                            ? 'bg-rose-500/12 border-rose-400/45 text-rose-100'
                            : 'bg-[#0F1117]/60 border-white/[0.05] text-slate-400'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl font-display font-bold text-xs sm:text-sm flex items-center justify-center shrink-0 ${
                              isCorrect
                                ? 'bg-emerald-400 text-[#0B0C10]'
                                : hasWrongSelections
                                  ? 'bg-rose-400 text-[#0B0C10]'
                                  : 'bg-white/[0.07] text-slate-400'
                            }`}
                          >
                            {OPTION_LETTERS[idx]}
                          </span>
                          <span className="text-sm sm:text-base font-semibold leading-snug">
                            {stripParentheticalExtras(optionText)}
                          </span>
                        </div>
                        {isCorrect && (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                        )}
                        {hasWrongSelections && (
                          <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                        )}
                      </div>

                      <OptionVoterBadges entries={optionVoters} />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/35 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-emerald-300 block">
                    الإجابة المعتمدة
                  </span>
                  <span className="font-display font-bold text-base sm:text-lg text-white">
                    {stripParentheticalExtras(summary.correctOptionText)}
                  </span>
                </div>
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              </div>
            )
          )}
        </section>

        {/* Left Column in RTL on desktop: Round Results + Live Leaderboard stacked together */}
        <div
          className={`space-y-4 ${
            isResults ? 'lg:col-span-6' : 'lg:col-span-5'
          }`}
        >
          {/* Round Results Side Panel */}
          {isResults && summary && (
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-3.5">
              {/* Round / Personal Outcome Banner */}
              <div
                className={`p-3 sm:p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2.5 ${
                  summary.winnerId === currentPlayerId
                    ? 'bg-emerald-500/10 border-emerald-400/35'
                    : summary.winnerId
                      ? 'bg-[#0F1117] border-amber-400/30'
                      : 'bg-rose-500/10 border-rose-400/30'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {summary.winnerId ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                  )}
                  <div className="text-xs sm:text-sm font-bold text-white leading-snug">
                    {summary.winnerId
                      ? `${playerMap[summary.winnerId]?.name ?? 'اللاعب'} ${
                          summary.wasSteal ? 'خطف السؤال ببراعة!' : 'أجاب بشكل صحيح!'
                        }`
                      : summary.reason === 'timeout'
                        ? 'انتهى الوقت دون ضغط الجرس'
                        : 'لم يتمكن أحد من الإجابة الصحيحة'}
                  </div>
                </div>
                <div
                  className={`font-display font-extrabold text-sm sm:text-base tabular-nums shrink-0 ${
                    myRoundDelta > 0
                      ? 'text-amber-300'
                      : myRoundDelta < 0
                        ? 'text-rose-300'
                        : 'text-slate-400'
                  }`}
                >
                  {myRoundDelta > 0
                    ? `+${myRoundDelta} نقطة`
                    : myRoundDelta < 0
                      ? `${myRoundDelta} نقطة`
                      : '0 نقطة'}
                </div>
              </div>

              {/* Brief Fact / Explanation */}
              {summary.explanation && (
                <div className="p-3 sm:p-3.5 rounded-2xl bg-[#0F1117] border border-white/[0.07] flex items-start gap-2.5">
                  <Lightbulb className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-amber-300">معلومة سريعة</div>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {summary.explanation}
                    </p>
                  </div>
                </div>
              )}

              {/* Attempts Breakdown & Host Review */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 tabular-nums">
                  <span>نتائج اللاعبين في هذه الجولة</span>
                  <span>
                    أجاب صح: {correctAttemptsCount} / {summary.attempts.length}
                  </span>
                </div>

                {isHost && isTypingRound && typedAttempts.length > 0 && (
                  <p className="text-[11px] text-amber-300 font-semibold">
                    مراجعة وتصحيح الإجابات متاحة للهوست — النقطة لأسرع إجابة صحيحة
                  </p>
                )}

                {summary.attempts.length === 0 ? (
                  <div className="p-3 rounded-xl bg-[#0F1117] border border-white/[0.06] text-xs text-slate-400 text-center">
                    لم يضغط أي لاعب الجرس في هذه الجولة.
                  </div>
                ) : (
                  <div className="space-y-2 lg:max-h-[340px] lg:overflow-y-auto lg:pl-0.5">
                    {summary.attempts.map((att, idx) => {
                      const p = playerMap[att.playerId];
                      const avatar = p ? getAvatarById(p.avatarId) : null;
                      const isOwnAttempt = att.playerId === currentPlayerId;
                      const hasTypedText =
                        isTypingRound && Boolean(att.submittedText && att.submittedText.trim());
                      const canHostReview =
                        isHost && hasTypedText && att.outcome !== 'left';
                      const isFastestWinner =
                        att.outcome === 'correct' &&
                        summary.winnerId === att.playerId &&
                        att.pointsDelta > 0;
                      const chosenOptionLetter =
                        isMcqQuestion &&
                        typeof att.optionIndex === 'number' &&
                        att.optionIndex >= 0
                          ? OPTION_LETTERS[att.optionIndex]
                          : null;
                      const chosenOptionText =
                        isMcqQuestion &&
                        typeof att.optionIndex === 'number' &&
                        att.optionIndex >= 0 &&
                        revealedOptions?.[att.optionIndex]
                          ? stripParentheticalExtras(revealedOptions[att.optionIndex])
                          : null;
                      return (
                        <div
                          key={att.id}
                          className={`p-2.5 rounded-xl border space-y-2 ${
                            isFastestWinner
                              ? 'bg-emerald-500/10 border-emerald-400/35'
                              : 'bg-[#0F1117] border-white/[0.06]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                                #{idx + 1}
                              </span>
                              {avatar && (
                                <div
                                  className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg ${avatar.bgClass} flex items-center justify-center text-xs sm:text-sm shrink-0`}
                                  aria-hidden="true"
                                >
                                  {avatar.emoji}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-bold text-white truncate">
                                    {p?.name ?? 'لاعب غادر'}
                                  </span>
                                  {isFastestWinner && (
                                    <span className="text-[10px] font-bold text-amber-300 inline-flex items-center gap-0.5">
                                      <Zap className="w-3 h-3" />
                                      <span>الأسرع</span>
                                    </span>
                                  )}
                                  {att.hostOverride === 'accepted' && (
                                    <span className="text-[10px] font-bold text-emerald-300">
                                      · صُحّح
                                    </span>
                                  )}
                                  {att.hostOverride === 'rejected' && (
                                    <span className="text-[10px] font-bold text-rose-300">
                                      · رُفض
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {att.outcome === 'correct'
                                    ? isFastestWinner
                                      ? att.isSteal
                                        ? 'خطف صحيح (الأسرع)'
                                        : 'إجابة صحيحة (الأسرع)'
                                      : 'إجابة صحيحة (سبقه لاعب أسرع)'
                                    : att.outcome === 'timeout'
                                      ? 'انتهى وقته'
                                      : att.outcome === 'left'
                                        ? 'غادر الجولة'
                                        : 'إجابة خاطئة'}
                                  {hasTypedText && isOwnAttempt && !isHost
                                    ? ` · إجابتك: «${att.submittedText}»`
                                    : chosenOptionText
                                      ? ` · [${chosenOptionLetter}] ${chosenOptionText}`
                                      : ''}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                                att.pointsDelta > 0
                                  ? 'text-emerald-400'
                                  : att.pointsDelta < 0
                                    ? 'text-rose-400'
                                    : 'text-slate-500'
                              }`}
                            >
                              {att.pointsDelta > 0
                                ? `+${att.pointsDelta}`
                                : att.pointsDelta}
                            </span>
                          </div>

                          {canHostReview && (
                            <>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                                <div className="rounded-lg bg-[#15171E] border border-white/[0.06] px-2 py-1">
                                  <span className="text-[10px] text-slate-400 block">
                                    إجابة اللاعب
                                  </span>
                                  <span className="font-bold text-white break-words">
                                    {att.submittedText}
                                  </span>
                                </div>
                                <div className="rounded-lg bg-emerald-500/10 border border-emerald-400/25 px-2 py-1">
                                  <span className="text-[10px] text-emerald-300 block">
                                    الإجابة الصحيحة
                                  </span>
                                  <span className="font-bold text-emerald-200 break-words">
                                    {summary.correctOptionText}
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1 border-t border-white/[0.05]">
                                <button
                                  type="button"
                                  disabled={att.outcome === 'correct'}
                                  onClick={() => void onReviewAttempt(att.id, 'accept')}
                                  className="min-h-[30px] px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-45 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:cursor-default"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>قبول الإجابة</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    att.outcome === 'wrong' &&
                                    att.hostOverride === 'rejected'
                                  }
                                  onClick={() => void onReviewAttempt(att.id, 'reject')}
                                  className="min-h-[30px] px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-45 border border-rose-400/35 text-rose-200 text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:cursor-default"
                                >
                                  <XCircle className="w-3 h-3" />
                                  <span>رفض الإجابة</span>
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Host Next Button / Auto-Advance Countdown */}
              <div className="pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5">
                {autoAdvanceSec > 0 ? (
                  <span className="text-xs font-semibold text-amber-300 tabular-nums inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {game.roundNumber >= game.totalRounds
                        ? `الانتقال للنتائج النهائية تلقائياً خلال ${autoAdvanceRemainingSec} ث...`
                        : `الانتقال للسؤال التالي تلقائياً خلال ${autoAdvanceRemainingSec} ث...`}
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
                      {game.roundNumber >= game.totalRounds
                        ? 'عرض النتائج النهائية'
                        : autoAdvanceSec > 0
                          ? 'السؤال التالي الآن'
                          : 'السؤال التالي'}
                    </span>
                    <ArrowLeft className="w-4 h-4" />
                  </motion.button>
                ) : autoAdvanceSec <= 0 ? (
                  <span className="text-xs text-slate-400">
                    بانتظار صاحب الغرفة للانتقال للسؤال التالي...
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
              {leaderboard.map((p, index) => {
                const avatar = getAvatarById(p.avatarId);
                const score = game.matchScores?.[p.id] ?? 0;
                const isMe = p.id === currentPlayerId;
                const isActive = game.phase === 'answering' && game.activeBuzzerId === p.id;
                const locked = Boolean(game.lockedOutPlayerIds?.[p.id]);

                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-2xl border ${
                      isActive
                        ? 'bg-emerald-500/15 border-emerald-400/50'
                        : isMe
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
                        <div className="text-[11px] flex items-center gap-1.5 text-slate-400">
                          {p.isBot && <span>{getBotDifficultyLabel(p.botDifficulty)}</span>}
                          {isActive ? (
                            <span className="text-emerald-400 font-semibold">يجيب الآن</span>
                          ) : locked && game.phase !== 'round-results' ? (
                            <span className="text-rose-400">مقفول</span>
                          ) : (
                            <span className="tabular-nums">
                              {game.correctBuzzes?.[p.id] ?? 0} صح
                            </span>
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
