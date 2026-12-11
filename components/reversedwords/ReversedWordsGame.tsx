import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  EyeOff,
  FlipHorizontal2,
  Lock,
  Send,
  Sparkles,
  Trophy,
  Unlock,
  XCircle,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import {
  getReversedWordsCategoryLabel,
  getReversedWordsLetterSpeedLabel,
} from '../../data/reversedWordsData';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import { getQuizDifficultyLabel } from '../../lib/quizDifficulty';
import {
  getReversedWordsSubmitUnlockAt,
  normalizeReversedWordAnswer,
  REVERSED_WORDS_TYPING_PHASE_MS,
} from '../../lib/reversedWordsEngine';
import { sound } from '../../lib/sound';
import { getSyncedServerNow } from '../../services/roomService';
import type {
  Player,
  ReversedWordsGameState,
  RoomState,
} from '../../types/game';
import { WinnerPodium } from '../WinnerPodium';

interface ReversedWordsGameProps {
  room: RoomState;
  game: ReversedWordsGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onSubmitGuess: (
    text: string,
  ) => Promise<'won' | 'wrong' | 'locked' | 'ignored'>;
  onRevealRound: (timedOut?: boolean) => Promise<void> | void;
  onNextRound: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => void;
}

const ATTEMPT_COOLDOWN_MS = 900;
const TYPING_PHASE_MS = REVERSED_WORDS_TYPING_PHASE_MS;

export function ReversedWordsGame({
  game,
  players,
  currentPlayerId,
  isHost,
  onSubmitGuess,
  onRevealRound,
  onNextRound,
  onRestartGame,
  onReturnToLobby,
}: ReversedWordsGameProps) {
  const prefersReducedMotion = useReducedMotion();
  const [now, setNow] = useState(() => getSyncedServerNow());
  const [guessText, setGuessText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cooldownUntilMs, setCooldownUntilMs] = useState<number>(0);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isSubmittingRef = useRef(false);
  const submitCooldownUntilRef = useRef<number>(0);
  const solvedRoundKeyRef = useRef<string | null>(null);
  const submittedNormsRef = useRef<Set<string>>(new Set());
  const autoRevealRoundRef = useRef<string | null>(null);
  const unlockCueRoundRef = useRef<number | null>(null);
  const submitCueRoundRef = useRef<number | null>(null);
  const roundResultSoundRef = useRef<string | null>(null);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const question = game.currentQuestion;
  const reversedChars = question.reversedChars;
  const roundKey = `${game.roundNumber}:${game.roundStartedAt}`;

  // Reset per-round local UI state & anti-spam guards
  useEffect(() => {
    setGuessText('');
    setFeedbackError(null);
    setIsSubmitting(false);
    isSubmittingRef.current = false;
    submitCooldownUntilRef.current = 0;
    setCooldownUntilMs(0);
    submittedNormsRef.current = new Set();
    if (game.phase !== 'playing') {
      solvedRoundKeyRef.current = null;
    }
    setNow(getSyncedServerNow());
  }, [game.roundNumber, game.roundStartedAt, game.phase]);

  // Clear cooldown UI lock automatically once ATTEMPT_COOLDOWN_MS elapses
  useEffect(() => {
    if (cooldownUntilMs <= 0) return;
    const delay = cooldownUntilMs - Date.now();
    if (delay <= 0) {
      setCooldownUntilMs(0);
      return;
    }
    const id = window.setTimeout(() => {
      setCooldownUntilMs(0);
    }, delay + 15);
    return () => window.clearTimeout(id);
  }, [cooldownUntilMs]);

  const submitUnlockAt = useMemo(
    () =>
      getReversedWordsSubmitUnlockAt({
        inputUnlockAt: game.inputUnlockAt,
        submitUnlockAt: game.submitUnlockAt,
        typingPhaseMs: game.typingPhaseMs,
      }),
    [game.inputUnlockAt, game.submitUnlockAt, game.typingPhaseMs],
  );
  const typingPhaseDurationMs = Math.max(
    1000,
    typeof game.typingPhaseMs === 'number' && game.typingPhaseMs > 0
      ? game.typingPhaseMs
      : TYPING_PHASE_MS,
  );

  // High-frequency ticker while flashing letters & during 5s typing countdown (35ms), relaxed 180ms after submit opens
  const isBeforeSubmitUnlock =
    game.phase === 'playing' && now < submitUnlockAt;
  useEffect(() => {
    if (game.phase !== 'playing') return;
    setNow(getSyncedServerNow());
    const intervalMs = isBeforeSubmitUnlock ? 35 : 180;
    const id = window.setInterval(() => {
      setNow(getSyncedServerNow());
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [game.phase, game.roundNumber, isBeforeSubmitUnlock]);

  const {
    isRevealing,
    activeFlashIndex,
    revealProgressRatio,
  } = useMemo(() => {
    const totalChars = Math.max(1, reversedChars.length);
    if (game.phase !== 'playing' || now >= game.inputUnlockAt) {
      return {
        isRevealing: false,
        activeFlashIndex: null as number | null,
        revealProgressRatio: 1,
      };
    }

    const elapsed = Math.max(0, now - game.roundStartedAt);
    const intervalMs = Math.max(240, game.letterIntervalMs || 1480);
    const visibleMs = Math.max(
      140,
      Math.min(intervalMs - 80, game.letterVisibleMs || 1100),
    );
    const slotIndex = Math.floor(elapsed / intervalMs);
    const withinSlotMs = elapsed % intervalMs;
    const activeIdx =
      slotIndex >= 0 &&
      slotIndex < reversedChars.length &&
      withinSlotMs < visibleMs
        ? slotIndex
        : null;
    const totalRevealDuration = Math.max(
      1,
      game.revealDurationMs || totalChars * intervalMs,
    );

    return {
      isRevealing: true,
      activeFlashIndex: activeIdx,
      revealProgressRatio: Math.max(
        0,
        Math.min(1, elapsed / totalRevealDuration),
      ),
    };
  }, [
    game.phase,
    game.inputUnlockAt,
    game.roundStartedAt,
    game.letterIntervalMs,
    game.letterVisibleMs,
    game.revealDurationMs,
    now,
    reversedChars.length,
  ]);

  const isInputUnlocked = game.phase === 'playing' && !isRevealing;
  const isTypingGracePhase =
    game.phase === 'playing' && !isRevealing && now < submitUnlockAt;
  const isSubmitUnlocked =
    game.phase === 'playing' && !isRevealing && now >= submitUnlockAt;
  const typingRemainingMs = isTypingGracePhase
    ? Math.max(0, submitUnlockAt - now)
    : 0;
  const typingTotalSec = Math.max(1, Math.round(typingPhaseDurationMs / 1000));
  const typingRemainingSec = isTypingGracePhase
    ? Math.max(1, Math.min(typingTotalSec, Math.ceil(typingRemainingMs / 1000)))
    : 0;
  const typingProgressRatio = isTypingGracePhase
    ? Math.max(0, Math.min(1, typingRemainingMs / typingPhaseDurationMs))
    : 0;

  const isCooldownActive = cooldownUntilMs > 0;
  const isRoundSolvedByMe = solvedRoundKeyRef.current === roundKey;

  // Strictly ignore Enter presses across the game stage during reveal AND the 5s typing-only phase
  // so desktop players cannot buffer, repeat, or trigger early submissions.
  useEffect(() => {
    if (game.phase !== 'playing' || isSubmitUnlocked) return;
    const blockLockedEnter = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.code !== 'NumpadEnter') return;
      const target = e.target as HTMLElement | null;
      const isOtherEditable =
        target &&
        target !== inputRef.current &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isOtherEditable) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', blockLockedEnter, true);
    return () => window.removeEventListener('keydown', blockLockedEnter, true);
  }, [game.phase, isSubmitUnlocked]);

  // Compute smooth fade duration fitted comfortably inside the visible/gap window
  const flashFadeDurationSec = useMemo(() => {
    if (prefersReducedMotion) return 0.08;
    const intervalMs = Math.max(240, game.letterIntervalMs || 1480);
    const visibleMs = Math.max(140, game.letterVisibleMs || 1100);
    const gapMs = Math.max(120, intervalMs - visibleMs);
    const maxSafeSec = Math.min(visibleMs * 0.28, gapMs * 0.65) / 1000;
    return Math.max(0.14, Math.min(0.28, maxSafeSec));
  }, [prefersReducedMotion, game.letterIntervalMs, game.letterVisibleMs]);

  // Focus input & play subtle cue once letters finish revealing and typing opens
  useEffect(() => {
    if (!isInputUnlocked) return;
    if (unlockCueRoundRef.current !== game.roundNumber) {
      unlockCueRoundRef.current = game.roundNumber;
      sound.click();
    }
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: fine)').matches
    ) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [isInputUnlocked, game.roundNumber]);

  // Play subtle cue when the 5-second typing grace ends and sending unlocks
  useEffect(() => {
    if (!isSubmitUnlocked) return;
    if (submitCueRoundRef.current !== game.roundNumber) {
      submitCueRoundRef.current = game.roundNumber;
      sound.click();
    }
  }, [isSubmitUnlocked, game.roundNumber]);

  const hasTimer = Boolean(game.roundEndsAt);
  const totalAnswerMs = Math.max(1000, game.questionDurationSec * 1000);
  const remainingMs =
    game.phase === 'playing' && game.roundEndsAt
      ? !isSubmitUnlocked
        ? totalAnswerMs
        : Math.max(0, Math.min(totalAnswerMs, game.roundEndsAt - now))
      : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progressRatio = hasTimer ? Math.max(0, Math.min(1, remainingMs / totalAnswerMs)) : 1;

  useCountdownSound(
    remainingSec,
    game.phase === 'playing' && isSubmitUnlocked && hasTimer,
  );

  // Auto-resolve when timer hits 0 (strictly after submission phase ends)
  useEffect(() => {
    if (game.phase !== 'playing' || !game.roundEndsAt || !isSubmitUnlocked) return;
    if (now < game.roundEndsAt) return;
    const roundEndKey = `${game.roundNumber}:${game.roundEndsAt}`;
    if (autoRevealRoundRef.current === roundEndKey) return;
    autoRevealRoundRef.current = roundEndKey;
    void onRevealRound(true);
  }, [game.phase, game.roundEndsAt, game.roundNumber, now, isSubmitUnlocked, onRevealRound]);

  // Round-results audio cue
  useEffect(() => {
    if (game.phase !== 'round-results' || !game.roundSummary) return;
    const key = `${game.roundNumber}:${game.roundSummary.winnerId ?? 'timeout'}`;
    if (roundResultSoundRef.current === key) return;
    roundResultSoundRef.current = key;
    if (game.roundSummary.winnerId === currentPlayerId) {
      sound.correct();
    } else if (game.roundSummary.winnerId) {
      sound.reveal();
    } else {
      sound.wrong();
    }
  }, [game.phase, game.roundNumber, game.roundSummary, currentPlayerId]);

  const rankedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      const scoreDiff = (game.matchScores?.[b.id] ?? 0) - (game.matchScores?.[a.id] ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      const fastA = game.fastestSolveMs?.[a.id] ?? Number.MAX_SAFE_INTEGER;
      const fastB = game.fastestSolveMs?.[b.id] ?? Number.MAX_SAFE_INTEGER;
      if (fastA !== fastB) return fastA - fastB;
      return a.joinedAt - b.joinedAt;
    });
  }, [players, game.matchScores, game.fastestSolveMs]);

  const handleInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement | HTMLFormElement>) => {
    if (e.key !== 'Enter' && e.code !== 'NumpadEnter') return;
    const serverNow = getSyncedServerNow();
    if (
      game.phase !== 'playing' ||
      !isSubmitUnlocked ||
      serverNow < submitUnlockAt ||
      e.repeat ||
      isSubmittingRef.current ||
      Date.now() < submitCooldownUntilRef.current ||
      solvedRoundKeyRef.current === roundKey ||
      !guessText.trim()
    ) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleSubmitForm = async (e: FormEvent) => {
    e.preventDefault();
    const serverNow = getSyncedServerNow();
    if (
      game.phase !== 'playing' ||
      !isSubmitUnlocked ||
      serverNow < submitUnlockAt ||
      isSubmittingRef.current ||
      solvedRoundKeyRef.current === roundKey
    ) {
      return;
    }

    const nowLocal = Date.now();
    if (nowLocal < submitCooldownUntilRef.current) {
      return;
    }

    const trimmed = guessText.trim();
    const normalized = normalizeReversedWordAnswer(trimmed);
    if (!trimmed || !normalized) return;

    if (submittedNormsRef.current.has(normalized)) {
      setFeedbackError(`«${trimmed}» أُرسلت مسبقاً — اكتب إجابة مختلفة!`);
      setGuessText('');
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setFeedbackError(null);
    try {
      const outcome = await onSubmitGuess(trimmed);
      if (outcome === 'won') {
        solvedRoundKeyRef.current = roundKey;
        submittedNormsRef.current.add(normalized);
        setGuessText('');
      } else if (outcome === 'wrong') {
        submittedNormsRef.current.add(normalized);
        const until = Date.now() + ATTEMPT_COOLDOWN_MS;
        submitCooldownUntilRef.current = until;
        setCooldownUntilMs(until);
        setFeedbackError(`«${trimmed}» غير مطابقة — جرّب كلمة أخرى!`);
        setGuessText('');
        window.setTimeout(() => inputRef.current?.focus(), 20);
      } else if (outcome === 'locked') {
        const until = Date.now() + ATTEMPT_COOLDOWN_MS;
        submitCooldownUntilRef.current = until;
        setCooldownUntilMs(until);
        setFeedbackError('الإرسال مقفل حتى انتهاء مؤقت الكتابة!');
      } else if (outcome === 'ignored') {
        const until = Date.now() + ATTEMPT_COOLDOWN_MS;
        submitCooldownUntilRef.current = until;
        setCooldownUntilMs(until);
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const isLastRound = game.roundNumber >= game.totalRounds;
  const {
    autoAdvanceSec,
    remainingSec: autoAdvanceRemainingSec,
  } = useAutoAdvance({
    active: game.phase === 'round-results' && (game.autoAdvanceSec ?? 0) > 0,
    isHost,
    roundKey: `rw-${game.roundNumber}-${game.phase}`,
    autoAdvanceSec: game.autoAdvanceSec,
    onAdvance: onNextRound,
  });

  if (game.phase === 'final-results') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <WinnerPodium
          title="الترتيب النهائي — الكلمات المعكوسة"
          subtitle="تمت تصفية جميع جولات الكلمات المعكوسة"
          entries={rankedPlayers.map((p) => {
            const bestMs = game.fastestSolveMs?.[p.id];
            return {
              id: p.id,
              name: p.name,
              avatarId: p.avatarId,
              isBot: p.isBot,
              score: game.matchScores?.[p.id] ?? 0,
              subtitle:
                typeof bestMs === 'number'
                  ? `أسرع حل: ${(bestMs / 1000).toFixed(2)} ث`
                  : undefined,
            };
          })}
          currentPlayerId={currentPlayerId}
          scoreUnit="نقطة"
          isHost={isHost}
          onPlayAgain={onRestartGame}
          onReturnToLobby={onReturnToLobby}
        />

        <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-3">
          <h3 className="font-display font-bold text-sm sm:text-base text-white flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>ملخص السرعة والانتصارات</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {rankedPlayers.map((p, index) => {
              const av = getAvatarById(p.avatarId);
              const pts = game.matchScores?.[p.id] ?? 0;
              const bestMs = game.fastestSolveMs?.[p.id];
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2.5 ${
                    index === 0 && pts > 0
                      ? 'bg-amber-500/10 border-amber-400/35'
                      : 'bg-[#0F1117] border-white/[0.07]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xs font-bold text-slate-400 tabular-nums w-4">
                      #{index + 1}
                    </span>
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 ${av.bgClass}`}
                    >
                      {av.emoji}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-white truncate">
                        {p.name}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {typeof bestMs === 'number'
                          ? `أسرع حل: ${(bestMs / 1000).toFixed(2)} ث`
                          : 'لم يحسم جولة'}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-black text-amber-300 tabular-nums shrink-0">
                    {pts} ن
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const wrongFeedbackPlayerAttempt = game.lastWrongAttemptByPlayer?.[currentPlayerId];
  const recentWrongPlayerIds = Object.values(game.lastWrongAttemptByPlayer ?? {})
    .filter((a) => now - a.at < 3500)
    .sort((a, b) => b.at - a.at)
    .slice(0, 3);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Top Round & Timer Bar */}
      <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#C81E2B]/15 border border-[#E12D39]/40 flex items-center justify-center shrink-0">
              <FlipHorizontal2 className="w-5 h-5 text-red-400" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400 font-semibold">
                <span className="tabular-nums text-amber-300 font-bold">
                  الجولة {game.roundNumber} من {game.totalRounds}
                </span>
                <span aria-hidden="true">·</span>
                <span>{question.category || getReversedWordsCategoryLabel(question.categoryId)}</span>
                <span aria-hidden="true">·</span>
                <span>{getQuizDifficultyLabel(question.difficulty)}</span>
                <span aria-hidden="true">·</span>
                <span>{getReversedWordsLetterSpeedLabel(game.letterSpeed)}</span>
              </div>
              <h2 className="font-display font-bold text-base sm:text-lg text-white mt-0.5">
                الكلمات المعكوسة
              </h2>
            </div>
          </div>

          {game.phase === 'playing' ? (
            <div className="flex items-center gap-2.5 shrink-0">
              {isRevealing ? (
                <div className="px-3.5 py-2 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs sm:text-sm font-bold flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>جاري العرض...</span>
                </div>
              ) : isTypingGracePhase ? (
                <div className="px-3.5 py-2 rounded-2xl bg-sky-500/15 border border-sky-400/45 text-sky-200 text-xs sm:text-sm font-black flex items-center gap-2 tabular-nums">
                  <Clock className="w-4 h-4 text-sky-300 shrink-0" />
                  <span>كتابة فقط · {typingRemainingSec} ث</span>
                </div>
              ) : hasTimer ? (
                <div
                  className={`px-3.5 py-2 rounded-2xl border text-xs sm:text-sm font-black flex items-center gap-2 tabular-nums ${
                    remainingSec <= 5
                      ? 'bg-red-500/20 border-red-400/60 text-red-200 animate-pulse'
                      : 'bg-[#0F1117] border-white/10 text-white'
                  }`}
                >
                  <Clock className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{remainingSec} ث</span>
                </div>
              ) : (
                <div className="px-3.5 py-2 rounded-2xl bg-[#0F1117] border border-white/10 text-slate-300 text-xs font-bold flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span>وقت مفتوح</span>
                </div>
              )}
            </div>
          ) : (
            <div className="px-3.5 py-2 rounded-2xl bg-[#0F1117] border border-white/10 text-xs font-bold text-slate-300 flex items-center gap-2 shrink-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>نتيجة الجولة</span>
            </div>
          )}
        </div>

        {/* Countdown Progress Bar */}
        {game.phase === 'playing' && (isRevealing || isTypingGracePhase || hasTimer) && (
          <div className="h-2 rounded-full bg-[#0F1117] overflow-hidden border border-white/[0.05]">
            <div
              className={`h-full transition-all duration-100 ${
                isRevealing
                  ? 'bg-amber-400/80'
                  : isTypingGracePhase
                    ? 'bg-sky-400'
                    : remainingSec <= 5
                      ? 'bg-red-500'
                      : 'bg-gradient-to-l from-[#E12D39] to-amber-400'
              }`}
              style={{
                width: `${
                  isRevealing
                    ? revealProgressRatio * 100
                    : isTypingGracePhase
                      ? typingProgressRatio * 100
                      : progressRatio * 100
                }%`,
              }}
            />
          </div>
        )}
      </div>

      {/* Main Arena Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          {game.phase === 'playing' ? (
            <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-7 space-y-6">
              {/* Lock Status Banner (Letter count & word count intentionally hidden) */}
              <div className="flex items-center justify-between gap-2.5 pb-4 border-b border-white/[0.07]">
                {isRevealing ? (
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-300">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>ركّز في الحروف... الإدخال مقفل على الجميع حتى اختفاء الحرف الأخير</span>
                  </div>
                ) : isTypingGracePhase ? (
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-sky-300">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>
                      مرحلة الكتابة فقط ({typingRemainingSec} ث) — اكتب إجابتك الآن، سيُفتح الإرسال فور انتهاء العداد
                    </span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-300">
                    <Unlock className="w-4 h-4 shrink-0" />
                    <span>انفتح الإرسال! اضغط إرسال الآن لخطف نقطة الجولة</span>
                  </div>
                )}
              </div>

              {/* Single-Letter Sequential Flash Stage -> Completely Hidden After Sequence */}
              <div
                className="py-6 px-4 rounded-2xl bg-[#0F1117] border border-white/[0.07] min-h-[224px] flex flex-col items-center justify-center gap-4 text-center"
                aria-live="polite"
              >
                <AnimatePresence mode="wait">
                  {isRevealing ? (
                    <motion.div
                      key={`reveal-stage-${game.roundNumber}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2, ease: 'easeInOut' }}
                      className="w-full flex flex-col items-center justify-center gap-4"
                    >
                      <p className="text-[11px] sm:text-xs font-semibold text-slate-400">
                        يظهر حرف واحد معكوس بهدوء ثم يختفي قبل الحرف التالي
                      </p>

                      {/* Stationary Dashed Slot Frame holding the Smoothly Fading Letter */}
                      <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-3xl border border-dashed border-white/10 bg-[#15171E]/40 flex items-center justify-center">
                        <span
                          className="w-2.5 h-2.5 rounded-full bg-slate-700/60"
                          aria-hidden="true"
                        />

                        <AnimatePresence mode="wait">
                          {activeFlashIndex !== null && (
                            reversedChars[activeFlashIndex] === ' ' ? (
                              <motion.div
                                key={`flash-space-${game.roundNumber}-${activeFlashIndex}`}
                                initial={
                                  prefersReducedMotion
                                    ? { opacity: 0 }
                                    : { opacity: 0, scale: 0.92 }
                                }
                                animate={{ opacity: 1, scale: 1 }}
                                exit={
                                  prefersReducedMotion
                                    ? { opacity: 0 }
                                    : { opacity: 0, scale: 0.92 }
                                }
                                transition={{
                                  duration: flashFadeDurationSec,
                                  ease: 'easeInOut',
                                }}
                                className="absolute inset-0 rounded-3xl border-2 border-dashed border-amber-400/55 bg-[#181C26] px-3 flex items-center justify-center text-amber-200 font-display text-sm sm:text-base font-bold select-none shadow-xl shadow-amber-500/10"
                              >
                                مسافة
                              </motion.div>
                            ) : (
                              <motion.div
                                key={`flash-char-${game.roundNumber}-${activeFlashIndex}`}
                                initial={
                                  prefersReducedMotion
                                    ? { opacity: 0 }
                                    : { opacity: 0, scale: 0.92 }
                                }
                                animate={{ opacity: 1, scale: 1 }}
                                exit={
                                  prefersReducedMotion
                                    ? { opacity: 0 }
                                    : { opacity: 0, scale: 0.92 }
                                }
                                transition={{
                                  duration: flashFadeDurationSec,
                                  ease: 'easeInOut',
                                }}
                                className="absolute inset-0 rounded-3xl bg-gradient-to-b from-[#1E2330] to-[#141720] border-2 border-amber-400/65 flex items-center justify-center font-display text-5xl sm:text-6xl font-black text-white select-none shadow-xl shadow-amber-500/15"
                              >
                                {reversedChars[activeFlashIndex]}
                              </motion.div>
                            )
                          )}
                        </AnimatePresence>
                      </div>
                    </motion.div>
                  ) : isTypingGracePhase ? (
                    <motion.div
                      key={`typing-grace-${game.roundNumber}`}
                      initial={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.96 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2, ease: 'easeInOut' }}
                      className="flex flex-col items-center gap-3 py-2 max-w-md"
                    >
                      <div className="w-20 h-20 rounded-3xl bg-sky-500/15 border-2 border-sky-400/55 flex flex-col items-center justify-center shadow-lg shadow-sky-500/10">
                        <span className="font-display text-3xl sm:text-4xl font-black text-sky-200 tabular-nums leading-none">
                          {typingRemainingSec}
                        </span>
                        <span className="text-[10px] font-bold text-sky-300 mt-0.5">
                          ثانية
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        <p className="font-display text-lg sm:text-xl font-black text-white">
                          مرحلة الكتابة فقط — استعد للإرسال!
                        </p>
                        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                          اكتب إجابتك في الصندوق الآن، وسيُفتح زر الإرسال تلقائياً بعد{' '}
                          <strong className="text-sky-300 tabular-nums">
                            {typingRemainingSec}
                          </strong>{' '}
                          ث
                        </p>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key={`hidden-race-${game.roundNumber}`}
                      initial={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.96 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.24, ease: 'easeInOut' }}
                      className="flex flex-col items-center gap-3 py-2 max-w-md"
                    >
                      <div className="w-16 h-16 rounded-3xl bg-emerald-500/15 border border-emerald-400/45 flex items-center justify-center shadow-lg shadow-emerald-500/10">
                        <EyeOff className="w-8 h-8 text-emerald-300" />
                      </div>
                      <div className="space-y-1.5">
                        <p className="font-display text-lg sm:text-xl font-black text-white">
                          انفتح الإرسال — أرسل إجابتك الآن!
                        </p>
                        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                          اضغط إرسال أو Enter الآن لخطف نقطة الجولة قبل الجميع
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Strictly Locked Answer Input Form */}
              <form
                onSubmit={handleSubmitForm}
                onKeyDown={handleInputKeyDown}
                className="space-y-3"
              >
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <input
                      ref={inputRef}
                      type="text"
                      dir="rtl"
                      value={guessText}
                      onKeyDown={handleInputKeyDown}
                      onChange={(e) => {
                        if (!isInputUnlocked || isRoundSolvedByMe) return;
                        setGuessText(e.target.value);
                        if (feedbackError) setFeedbackError(null);
                      }}
                      disabled={!isInputUnlocked || isRoundSolvedByMe}
                      readOnly={!isInputUnlocked || isSubmitting || isRoundSolvedByMe}
                      maxLength={80}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      enterKeyHint="send"
                      placeholder={
                        isRevealing
                          ? 'مقفل حتى انتهاء واختفاء جميع الحروف...'
                          : isTypingGracePhase
                            ? `اكتب إجابتك الآن... الإرسال يُفتح بعد ${typingRemainingSec} ث`
                            : 'اكتب أو عدّل الكلمة ثم اضغط إرسال...'
                      }
                      aria-label="إجابة الكلمة المعكوسة"
                      className={`w-full min-h-[50px] px-4 py-3 rounded-2xl border text-base sm:text-lg font-bold transition-colors focus:outline-none ${
                        isRevealing
                          ? 'bg-[#0B0C10] border-amber-500/30 text-slate-500 placeholder:text-amber-300/60 cursor-not-allowed'
                          : isTypingGracePhase
                            ? 'bg-[#0F1117] border-sky-400/50 text-white placeholder:text-sky-300/70 focus:border-sky-300'
                            : feedbackError
                              ? 'bg-[#0F1117] border-red-500/70 text-white placeholder:text-slate-500 focus:border-red-400'
                              : 'bg-[#0F1117] border-white/15 text-white placeholder:text-slate-500 focus:border-amber-400'
                      }`}
                    />
                    {isRevealing && (
                      <Lock className="w-4 h-4 text-amber-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={
                      !isSubmitUnlocked ||
                      isSubmitting ||
                      isCooldownActive ||
                      isRoundSolvedByMe ||
                      !guessText.trim()
                    }
                    className={`min-h-[50px] px-6 rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-2 transition-colors shrink-0 ${
                      !isSubmitUnlocked ||
                      isSubmitting ||
                      isCooldownActive ||
                      isRoundSolvedByMe ||
                      !guessText.trim()
                        ? isTypingGracePhase
                          ? 'bg-sky-500/10 border border-sky-400/30 text-sky-300 cursor-not-allowed'
                          : 'bg-white/[0.06] border border-white/[0.08] text-slate-500 cursor-not-allowed'
                        : 'bg-[#C81E2B] hover:bg-[#DC2626] text-white shadow-lg shadow-red-900/30 cursor-pointer'
                    }`}
                  >
                    {isRevealing ? (
                      <>
                        <Lock className="w-4 h-4" />
                        <span>مقفل</span>
                      </>
                    ) : isTypingGracePhase ? (
                      <>
                        <Lock className="w-4 h-4" />
                        <span className="tabular-nums">إرسال ({typingRemainingSec})</span>
                      </>
                    ) : isSubmitting ? (
                      <>
                        <Clock className="w-4 h-4 animate-spin" />
                        <span>جاري الإرسال...</span>
                      </>
                    ) : isCooldownActive ? (
                      <>
                        <Clock className="w-4 h-4" />
                        <span>انتظر...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>إرسال</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Wrong attempt or live rival attempt feedback */}
                {feedbackError && (
                  <div className="rounded-xl bg-red-500/12 border border-red-500/35 px-3.5 py-2 text-xs sm:text-sm font-semibold text-red-200 flex items-center gap-2">
                    <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>{feedbackError}</span>
                  </div>
                )}

                {!feedbackError &&
                  wrongFeedbackPlayerAttempt &&
                  now - wrongFeedbackPlayerAttempt.at < 2600 && (
                    <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2 text-xs font-semibold text-red-200 flex items-center gap-2">
                      <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                      <span>محاولة غير صحيحة — واصل التخمين بسرعة!</span>
                    </div>
                  )}

                {recentWrongPlayerIds.length > 0 && isSubmitUnlocked && (
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span>محاولات سابقة:</span>
                    {recentWrongPlayerIds.map((attempt) => (
                      <span
                        key={`${attempt.playerId}-${attempt.at}`}
                        className="px-2 py-0.5 rounded-lg bg-[#0F1117] border border-white/[0.07] text-slate-300"
                      >
                        {playerMap[attempt.playerId]?.name ?? 'لاعب'}: ✗
                      </span>
                    ))}
                  </div>
                )}
              </form>

              {/* Host fallback reveal/skip control ONLY after reveal & 5s typing phase finish */}
              {isHost && isSubmitUnlocked && (
                <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-400">
                    {hasTimer
                      ? 'تُحسم الجولة تلقائياً لأول إجابة صحيحة أو عند انتهاء الوقت'
                      : 'الوقت مفتوح — يمكنك كشف الكلمة والانتقال إذا تعذر الحل'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void onRevealRound(false)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0F1117] hover:bg-white/[0.06] border border-white/10 text-xs font-bold text-slate-200 transition-colors cursor-pointer shrink-0"
                  >
                    كشف الكلمة وتخطي الجولة
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Round Results View */
            game.roundSummary && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: 'easeInOut' }}
                className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-5"
              >
                {game.roundSummary.winnerId ? (
                  <div className="rounded-2xl bg-emerald-500/12 border border-emerald-400/40 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/45 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-6 h-6 text-emerald-300" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-emerald-300">
                          حسم الجولة وخطف النقطة (+١)
                        </p>
                        <p className="font-display text-lg sm:text-xl font-black text-white truncate">
                          {game.roundSummary.winnerName ??
                            playerMap[game.roundSummary.winnerId]?.name ??
                            'لاعب'}
                        </p>
                      </div>
                    </div>

                    {typeof game.roundSummary.responseMs === 'number' && (
                      <div className="px-3.5 py-2 rounded-xl bg-[#0F1117]/80 border border-emerald-400/25 text-xs sm:text-sm font-black text-emerald-200 tabular-nums shrink-0">
                        السرعة: {(game.roundSummary.responseMs / 1000).toFixed(2)} ث
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl bg-amber-500/12 border border-amber-400/35 p-4 sm:p-5 flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                      <Clock className="w-6 h-6 text-amber-300" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-amber-300">
                        {game.roundSummary.timedOut
                          ? 'انتهى وقت الجولة دون حل صحيح'
                          : 'تم تخطي الجولة'}
                      </p>
                      <p className="text-sm font-bold text-white">
                        لم يحصل أي لاعب على نقاط في هذه الجولة
                      </p>
                    </div>
                  </div>
                )}

                {/* Reversed vs Original Answer Comparison */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-4 sm:p-5 flex flex-col items-center justify-center gap-2 text-center">
                    <span className="text-xs font-bold text-slate-400">
                      الكلمة المعكوسة
                    </span>
                    <p
                      dir="rtl"
                      className="font-display text-xl sm:text-2xl font-black text-amber-300 tracking-wide"
                    >
                      {game.roundSummary.reversedText}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-gradient-to-b from-[#C81E2B]/15 to-[#0F1117] border border-[#E12D39]/45 p-4 sm:p-5 flex flex-col items-center justify-center gap-2 text-center">
                    <span className="text-xs font-bold text-red-300">
                      الإجابة الصحيحة
                    </span>
                    <p
                      dir="rtl"
                      className="font-display text-2xl sm:text-3xl font-black text-white"
                    >
                      {game.roundSummary.originalWord}
                    </p>
                  </div>
                </div>

                {/* Next Round Footer Bar */}
                <div className="pt-4 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs sm:text-sm text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                    {game.roundSummary.winningGuess && (
                      <span>
                        الإجابة المسجّلة:{' '}
                        <strong className="text-slate-200">
                          {game.roundSummary.winningGuess}
                        </strong>
                      </span>
                    )}
                    {autoAdvanceSec > 0 && (
                      <span className="font-semibold text-amber-300 tabular-nums">
                        الانتقال التلقائي خلال {autoAdvanceRemainingSec} ث...
                      </span>
                    )}
                  </div>

                  {isHost ? (
                    <button
                      type="button"
                      onClick={() => void onNextRound()}
                      className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-bold text-base inline-flex items-center justify-center gap-2 shadow-lg shadow-red-900/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        {isLastRound ? 'عرض النتائج النهائية' : 'الجولة التالية'}
                      </span>
                      <ArrowLeft className="w-4 h-4 shrink-0" />
                    </button>
                  ) : (
                    <p className="text-xs sm:text-sm text-slate-400 font-semibold">
                      بانتظار صاحب الغرفة لبدء الجولة التالية...
                    </p>
                  )}
                </div>
              </motion.div>
            )
          )}
        </div>

        {/* Live Match Standings Sidebar */}
        <aside className="lg:col-span-4 rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-sm sm:text-base text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>ترتيب السباق</span>
            </h3>
            <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
              {players.length} لاعبين
            </span>
          </div>

          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
            {rankedPlayers.map((p, idx) => {
              const av = getAvatarById(p.avatarId);
              const score = game.matchScores?.[p.id] ?? 0;
              const isMe = p.id === currentPlayerId;
              const isRoundWinner =
                game.phase === 'round-results' &&
                game.roundSummary?.winnerId === p.id;
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl px-3 py-2.5 border flex items-center justify-between gap-2 transition-colors ${
                    isRoundWinner
                      ? 'bg-emerald-500/15 border-emerald-400/45'
                      : isMe
                        ? 'bg-[#C81E2B]/12 border-[#E12D39]/40'
                        : 'bg-[#0F1117] border-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xs font-bold text-slate-400 tabular-nums w-4 shrink-0">
                      {idx + 1}
                    </span>
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 ${av.bgClass}`}
                    >
                      {av.emoji}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-white truncate">
                        {p.name} {isMe ? '(أنت)' : ''}
                      </p>
                      {typeof game.fastestSolveMs?.[p.id] === 'number' && (
                        <p className="text-[10px] text-slate-400 tabular-nums">
                          أسرع حل {(game.fastestSolveMs[p.id] / 1000).toFixed(2)}ث
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="text-sm font-black text-amber-300 tabular-nums shrink-0">
                    {score}
                  </span>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
