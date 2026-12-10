import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Keyboard,
  Lightbulb,
  ScrollText,
  Send,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { getProverbsCategoryLabel } from '../../data/proverbsData';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import { getBotDifficultyLabel } from '../../lib/botEngine';
import { getQuizDifficultyLabel } from '../../lib/quizDifficulty';
import { stripParentheticalExtras } from '../../lib/quizOptionSanitizer';
import { sound } from '../../lib/sound';
import type {
  Player,
  ProverbsGameState,
  RoomState,
} from '../../types/game';
import { OptionVoterBadges } from '../OptionVoterBadges';
import { WinnerPodium } from '../WinnerPodium';

interface ProverbsGameProps {
  room: RoomState;
  game: ProverbsGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onSubmitAnswer: (payload: {
    optionIndex?: number | null;
    text?: string;
  }) => Promise<void> | void;
  onRevealRound: () => Promise<void> | void;
  onAdjustScore: (
    targetPlayerId: string,
    action: 'toggle-correct' | 'add-10' | 'sub-10',
  ) => Promise<void> | void;
  onNextRound: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => void;
}

const OPTION_LETTERS = ['أ', 'ب', 'ج', 'د'] as const;

export function ProverbsGame({
  room,
  game,
  players,
  currentPlayerId,
  isHost,
  onSubmitAnswer,
  onRevealRound,
  onAdjustScore,
  onNextRound,
  onRestartGame,
  onReturnToLobby,
}: ProverbsGameProps) {
  const [now, setNow] = useState(() => Date.now());
  const [typedCompletion, setTypedCompletion] = useState('');
  const autoRevealRoundRef = useRef<string | null>(null);
  const roundResultsSoundRef = useRef<string | null>(null);
  const typingInputRef = useRef<HTMLInputElement | null>(null);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const myAnswer = game.answers?.[currentPlayerId];
  const hasAnswered = Boolean(myAnswer);
  const question = game.currentQuestion;
  const isTypingRound = question.roundMode === 'typing';

  const answeredCount = useMemo(
    () => players.filter((p) => Boolean(game.answers?.[p.id])).length,
    [players, game.answers],
  );

  useEffect(() => {
    setTypedCompletion('');
    if (
      game.phase === 'question' &&
      isTypingRound &&
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: fine)').matches
    ) {
      const id = window.setTimeout(() => typingInputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [game.roundNumber, game.phase, isTypingRound]);

  // Live countdown ticker
  useEffect(() => {
    if (game.phase !== 'question' || !game.questionEndsAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [game.phase, game.questionEndsAt]);

  const hasTimer = Boolean(game.questionEndsAt);
  const totalMs = Math.max(1000, game.questionDurationSec * 1000);
  const remainingMs =
    game.phase === 'question' && game.questionEndsAt
      ? Math.max(0, Math.min(totalMs, game.questionEndsAt - now))
      : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progressRatio =
    game.phase === 'question' && hasTimer
      ? Math.max(0, Math.min(1, remainingMs / totalMs))
      : 0;

  // Auto-reveal when countdown reaches zero (driven by Host)
  useEffect(() => {
    if (!isHost || game.phase !== 'question' || !game.questionEndsAt) return;
    if (remainingMs > 0) return;
    const key = `${game.roundNumber}:${game.questionEndsAt}`;
    if (autoRevealRoundRef.current === key) return;
    autoRevealRoundRef.current = key;
    void onRevealRound();
  }, [isHost, game.phase, game.questionEndsAt, game.roundNumber, remainingMs, onRevealRound]);

  // Keyboard shortcuts 1..4 in choices mode
  useEffect(() => {
    if (game.phase !== 'question' || hasAnswered || isTypingRound) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key >= '1' && e.key <= '4') {
        const idx = Number(e.key) - 1;
        void onSubmitAnswer({ optionIndex: idx });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [game.phase, hasAnswered, isTypingRound, onSubmitAnswer]);

  const handleTypingSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = typedCompletion.trim();
    if (!trimmed || game.phase !== 'question' || hasAnswered) return;
    void onSubmitAnswer({ text: trimmed });
  };

  const leaderboard = useMemo(() => {
    return [...players].sort((a, b) => {
      const sa = game.matchScores?.[a.id] ?? 0;
      const sb = game.matchScores?.[b.id] ?? 0;
      if (sb !== sa) return sb - sa;
      const ca = game.correctCounts?.[a.id] ?? 0;
      const cb = game.correctCounts?.[b.id] ?? 0;
      if (cb !== ca) return cb - ca;
      return a.joinedAt - b.joinedAt;
    });
  }, [players, game.matchScores, game.correctCounts]);

  const myStreak = game.streaks?.[currentPlayerId] ?? 0;
  const isUrgent = game.phase === 'question' && hasTimer && remainingSec <= 5;

  useCountdownSound(remainingSec, game.phase === 'question' && hasTimer);

  const summary = game.roundSummary;
  const isResults = game.phase === 'round-results' && Boolean(summary);
  const myEntry = summary?.entries.find((e) => e.playerId === currentPlayerId);

  const votersByOption = useMemo(() => {
    const buckets: Player[][] = [[], [], [], []];
    if (!isResults || !summary || isTypingRound) return buckets;
    for (const entry of summary.entries) {
      if (
        typeof entry.optionIndex === 'number' &&
        entry.optionIndex >= 0 &&
        entry.optionIndex < 4
      ) {
        const voter = playerMap[entry.playerId];
        if (voter) {
          buckets[entry.optionIndex].push(voter);
        }
      }
    }
    return buckets;
  }, [isResults, summary, isTypingRound, playerMap]);

  const {
    autoAdvanceSec,
    remainingSec: autoAdvanceRemainingSec,
    cancelAutoAdvance,
  } = useAutoAdvance({
    active: isResults,
    isHost,
    roundKey: `${game.roundNumber}:${game.currentQuestion.id}`,
    autoAdvanceSec: game.autoAdvanceSec,
    onAdvance: onNextRound,
  });

  useEffect(() => {
    if (!isResults) return;
    const key = `${game.roundNumber}:round-results`;
    if (roundResultsSoundRef.current === key) return;
    roundResultsSoundRef.current = key;
    if (myEntry?.isCorrect) {
      sound.correct();
    } else if (myEntry) {
      sound.wrong();
    } else {
      sound.roundEnd();
    }
  }, [isResults, game.roundNumber, myEntry]);

  // =========================================================================
  // FINAL RESULTS VIEW
  // =========================================================================
  if (game.phase === 'final-results') {
    const champion = leaderboard[0];

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <WinnerPodium
          title={champion ? `حكيم القعدة: ${champion.name}` : 'منصة تتويج الأمثال'}
          subtitle={`أكمل المثل · ${getProverbsCategoryLabel(game.category)} · ${game.totalRounds} أمثال`}
          entries={leaderboard.map((p) => {
            const correct = game.correctCounts?.[p.id] ?? 0;
            const bestStreak = game.bestStreaks?.[p.id] ?? 0;
            return {
              id: p.id,
              name: p.name,
              avatarId: p.avatarId,
              isBot: p.isBot,
              score: game.matchScores?.[p.id] ?? 0,
              subtitle: `${correct}/${game.totalRounds} صحيحة${bestStreak >= 2 ? ` · أفضل سلسلة ×${bestStreak}` : ''}`,
            };
          })}
          currentPlayerId={currentPlayerId}
          isHost={isHost}
          playAgainLabel="العب مرة أخرى"
          lobbyLabel="رجوع للغرفة"
          waitingMessage="بانتظار صاحب الغرفة لبدء مسابقة جديدة أو العودة للغرفة"
          onPlayAgain={() => void onRestartGame()}
          onReturnToLobby={onReturnToLobby}
        />
      </div>
    );
  }

  // =========================================================================
  // ACTIVE PROVERB ROUND & ROUND RESULTS VIEW
  // =========================================================================
  const cleanPrefix = question.promptPart.replace(/\.\.\.\s*$/, '').trim();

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
            <ScrollText className="w-4 h-4 text-amber-400" />
            <span>أكمل المثل</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-amber-300 font-bold">
            المثل {game.roundNumber} / {game.totalRounds}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>{question.category}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-400">{getQuizDifficultyLabel(game.difficulty)}</span>
        </div>

        {myStreak >= 2 && (
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 tabular-nums">
              <Flame className="w-4 h-4 text-orange-400" />
              <span>سلسلة ×{myStreak}</span>
            </span>
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        {/* Main Proverb & Choices Showcase (Right column in RTL on desktop) */}
        <section
          className={`rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-4 ${
            isResults ? 'lg:col-span-6' : 'lg:col-span-7'
          }`}
        >
          {/* Timer & Answer Progress */}
          {game.phase === 'question' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs sm:text-sm tabular-nums">
                <span className="text-slate-400">
                  تمت الإجابة: <strong className="text-white">{answeredCount}</strong> / {players.length}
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

          {/* Proverb Showcase Card */}
          <div className="space-y-3 text-center">
            <div className="space-y-1">
              <div className="flex items-center justify-center gap-2 text-xs sm:text-sm text-slate-400">
                {isTypingRound ? (
                  <>
                    <Keyboard className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>جولة كتابة سريعة — أكمل الجزء الناقص من المثل</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      {game.phase === 'question'
                        ? 'اختر التكملة الصحيحة للمثل أو استخدم المفاتيح ١ إلى ٤'
                        : 'المثل الكامل'}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="p-4 sm:p-6 rounded-2xl bg-[#0F1117] border border-white/[0.07] text-center space-y-2">
              <p className="font-display font-extrabold text-lg sm:text-2xl text-white leading-relaxed text-balance">
                <span>{cleanPrefix} </span>
                {isResults && summary ? (
                  <span className="inline-block px-3 py-0.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 mx-1">
                    {summary.missingPart}
                  </span>
                ) : (
                  <span className="inline-block px-4 py-0.5 rounded-xl bg-amber-400/15 border border-dashed border-amber-400/60 text-amber-300 mx-1">
                    ......
                  </span>
                )}
              </p>
            </div>

            {isResults && summary && (
              <div className="space-y-0.5 pt-0.5">
                <div className="text-[11px] font-semibold text-slate-400">التكملة الصحيحة</div>
                <div className="font-display font-extrabold text-xl sm:text-2xl text-amber-300">
                  {summary.missingPart}
                </div>
              </div>
            )}
          </div>

          {/* Interaction Area: Typing OR 4 Choices */}
          {isTypingRound ? (
            <div className="space-y-3">
              {game.phase === 'question' ? (
                <form onSubmit={handleTypingSubmit} className="flex flex-col sm:flex-row gap-3">
                  <input
                    ref={typingInputRef}
                    name={`proverbs_input_${game.roundNumber}`}
                    type="text"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    enterKeyHint="send"
                    value={typedCompletion}
                    onChange={(e) => setTypedCompletion(e.target.value)}
                    onFocus={(e) => {
                      const target = e.currentTarget;
                      window.setTimeout(() => {
                        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                      }, 240);
                    }}
                    disabled={hasAnswered}
                    placeholder={
                      hasAnswered
                        ? `تكملتك المسجلة: ${myAnswer?.text ?? ''}`
                        : 'اكتب التكملة الناقصة للمثل هنا...'
                    }
                    maxLength={80}
                    className="flex-1 min-h-[50px] px-4 rounded-2xl bg-[#0F1117] border border-white/15 focus:border-red-500 text-white placeholder:text-slate-500 text-base font-semibold outline-none disabled:opacity-70"
                  />
                  <motion.button
                    type="submit"
                    disabled={hasAnswered || !typedCompletion.trim()}
                    whileTap={{ scale: 0.97 }}
                    className="min-h-[50px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:bg-zinc-800 disabled:text-slate-400 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Send className="w-4 h-4" />
                    <span>{hasAnswered ? 'تم الإرسال' : 'إرسال التكملة'}</span>
                  </motion.button>
                </form>
              ) : (
                <div className="p-3 rounded-2xl bg-[#0F1117] border border-white/[0.07] flex items-center justify-between text-sm">
                  <span className="text-slate-400">تكملتك المكتوبة:</span>
                  <span className="font-bold text-white">
                    {myAnswer?.text ?? 'لم يتم إرسال إجابة'}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              {question.options.map((optionText, idx) => {
                const isSelectedByMe = myAnswer?.optionIndex === idx;
                const isCorrectOption = isResults && summary?.correctIndex === idx;
                const isMyWrongPick = isResults && isSelectedByMe && !isCorrectOption;

                let cardStyle =
                  'bg-[#0F1117] border-white/[0.09] hover:border-amber-400/50 hover:bg-[#171A23] text-white';

                if (isResults) {
                  if (isCorrectOption) {
                    cardStyle = 'bg-emerald-500/15 border-emerald-400 text-white';
                  } else if (isMyWrongPick) {
                    cardStyle = 'bg-rose-500/15 border-rose-400 text-rose-100';
                  } else {
                    cardStyle = 'bg-[#0F1117]/70 border-white/[0.05] text-slate-400';
                  }
                } else if (isSelectedByMe) {
                  cardStyle = 'bg-[#C81E2B]/18 border-[#E12D39] text-white';
                } else if (hasAnswered) {
                  cardStyle = 'bg-[#0F1117]/60 border-white/[0.05] text-slate-400';
                }

                const voters = votersByOption[idx] ?? [];
                const disabled = game.phase !== 'question' || hasAnswered;

                return (
                  <motion.button
                    key={`${question.id}_opt_${idx}`}
                    type="button"
                    disabled={disabled}
                    whileTap={disabled ? undefined : { scale: 0.98 }}
                    onClick={() => void onSubmitAnswer({ optionIndex: idx })}
                    className={`min-h-[54px] sm:min-h-[58px] p-3 sm:p-3.5 rounded-2xl border text-right flex flex-col justify-center gap-2 transition-colors ${cardStyle} ${
                      disabled ? 'cursor-default' : 'cursor-pointer'
                    } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400`}
                  >
                    <div className="w-full flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl font-display font-bold text-xs sm:text-sm flex items-center justify-center shrink-0 ${
                            isCorrectOption
                              ? 'bg-emerald-400 text-[#0B0C10]'
                              : isMyWrongPick
                                ? 'bg-rose-400 text-[#0B0C10]'
                                : isSelectedByMe
                                  ? 'bg-[#C81E2B] text-white'
                                  : 'bg-white/[0.07] text-slate-300'
                          }`}
                        >
                          {OPTION_LETTERS[idx]}
                        </span>
                        <span className="font-semibold text-sm sm:text-base leading-snug">
                          {stripParentheticalExtras(optionText)}
                        </span>
                      </div>

                      {isCorrectOption && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      )}
                      {isMyWrongPick && (
                        <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                      )}
                    </div>

                    {isResults && <OptionVoterBadges voters={voters} />}
                  </motion.button>
                );
              })}
            </div>
          )}

          {/* Post-selection waiting feedback */}
          {game.phase === 'question' && (
            <div className="pt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06]">
              <p className="text-xs sm:text-sm text-slate-300">
                {hasAnswered
                  ? 'تم تسجيل إجابتك! بانتظار بقية اللاعبين أو انتهاء الوقت...'
                  : isTypingRound
                    ? 'اكتب التكملة الشائعة للمثل بسرعة؛ يُراعى تقارب الهمزات والتاء المربوطة تلقائياً.'
                    : game.speedBonus !== false
                      ? 'اختر التكملة الصحيحة بسرعة لكسب مكافأة السرعة (+٥٠ نقطة إضافية).'
                      : 'اختر التكملة الصحيحة قبل انتهاء المؤقت.'}
              </p>

              {isHost && !hasTimer && (
                <button
                  type="button"
                  onClick={() => void onRevealRound()}
                  className="min-h-[38px] px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-bold text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  كشف المثل الآن
                </button>
              )}
            </div>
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
              {/* Personal Outcome Banner */}
              <div
                className={`p-3 sm:p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2.5 ${
                  myEntry?.isCorrect
                    ? 'bg-emerald-500/10 border-emerald-400/35'
                    : 'bg-rose-500/10 border-rose-400/30'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {myEntry?.isCorrect ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                  )}
                  <div className="text-xs sm:text-sm font-bold text-white">
                    {myEntry?.isCorrect
                      ? 'إكمال صحيح! أحسنت'
                      : myEntry?.optionIndex === null && !myEntry?.text
                        ? 'انتهى الوقت قبل إرسال إجابتك'
                        : 'إجابة غير موفقة — حظاً أوفر في المثل القادم'}
                  </div>
                </div>
                <div className="font-display font-extrabold text-sm sm:text-base tabular-nums text-amber-300">
                  {myEntry?.pointsEarned ? `+${myEntry.pointsEarned} نقطة` : '0 نقطة'}
                </div>
              </div>

              {/* Proverb Meaning */}
              {summary.meaning && (
                <div className="p-3 sm:p-3.5 rounded-2xl bg-[#0F1117] border border-white/[0.07] flex items-start gap-2.5">
                  <Lightbulb className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-amber-300">
                      معنى المثل ومناسبته
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {summary.meaning}
                    </p>
                  </div>
                </div>
              )}

              {/* Round Answers Breakdown */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
                  <span>نتائج اللاعبين في هذه الجولة</span>
                  <span>
                    أجاب صح: {summary.correctCount} / {summary.entries.length}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 lg:max-h-[340px] lg:overflow-y-auto lg:pl-0.5">
                  {summary.entries.map((entry) => {
                    const p = playerMap[entry.playerId];
                    if (!p) return null;
                    const avatar = getAvatarById(p.avatarId);
                    const isFastest = summary.fastestCorrectId === entry.playerId;
                    const isTypingSummary = summary.roundMode === 'typing';
                    const optionLetter =
                      !isTypingSummary &&
                      entry.optionIndex !== null &&
                      entry.optionIndex >= 0
                        ? OPTION_LETTERS[entry.optionIndex]
                        : null;
                    const playerAnswerDisplay = isTypingSummary
                      ? entry.text?.trim() || null
                      : entry.optionIndex !== null &&
                          entry.optionIndex >= 0 &&
                          question.options[entry.optionIndex]
                        ? stripParentheticalExtras(question.options[entry.optionIndex])
                        : null;
                    return (
                      <div
                        key={entry.playerId}
                        className="p-2.5 rounded-xl bg-[#0F1117] border border-white/[0.06] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg ${avatar.bgClass} flex items-center justify-center text-xs sm:text-sm shrink-0`}
                              aria-hidden="true"
                            >
                              {avatar.emoji}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                                <span>{p.name}</span>
                                {isFastest && (
                                  <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate tabular-nums">
                                {entry.isCorrect
                                  ? `إجابة صحيحة · ${((entry.responseMs ?? 0) / 1000).toFixed(1)} ث`
                                  : playerAnswerDisplay
                                    ? 'إجابة غير صحيحة'
                                    : 'لم يُجب'}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                              entry.pointsEarned > 0 ? 'text-emerald-400' : 'text-slate-500'
                            }`}
                          >
                            {entry.pointsEarned > 0 ? `+${entry.pointsEarned}` : '0'}
                          </span>
                        </div>

                        {/* Multiple-choice: show player's chosen option clearly for everyone */}
                        {!isTypingSummary && (
                          <div
                            className={`rounded-lg px-2 py-1 text-[11px] sm:text-xs flex items-center gap-1.5 border ${
                              entry.isCorrect
                                ? 'bg-emerald-500/10 border-emerald-400/25 text-emerald-200'
                                : playerAnswerDisplay
                                  ? 'bg-rose-500/10 border-rose-400/20 text-rose-200'
                                  : 'bg-[#15171E] border-white/[0.06] text-slate-400'
                            }`}
                          >
                            {optionLetter && (
                              <span className="w-5 h-5 rounded-md bg-white/[0.08] font-display font-extrabold text-[11px] flex items-center justify-center shrink-0">
                                {optionLetter}
                              </span>
                            )}
                            <span className="font-semibold break-words leading-snug">
                              {playerAnswerDisplay ?? 'لم يُجب'}
                            </span>
                          </div>
                        )}

                        {/* Typing round: Non-hosts see their own typed answer or clean outcome status; full answers appear to host for review */}
                        {isTypingSummary && !isHost && (
                          <div
                            className={`rounded-lg px-2 py-1 text-[11px] sm:text-xs border ${
                              entry.isCorrect
                                ? 'bg-emerald-500/10 border-emerald-400/25 text-emerald-200'
                                : playerAnswerDisplay
                                  ? 'bg-[#15171E] border-white/[0.06] text-slate-300'
                                  : 'bg-[#15171E] border-white/[0.06] text-slate-400'
                            }`}
                          >
                            <span className="font-semibold break-words">
                              {entry.playerId === currentPlayerId
                                ? playerAnswerDisplay
                                  ? `إجابتك: «${playerAnswerDisplay}»`
                                  : 'لم تُجب'
                                : entry.isCorrect
                                  ? 'أكمل المثل بشكل صحيح'
                                  : playerAnswerDisplay
                                    ? 'أرسل إجابة (تُراجع بواسطة الهوست)'
                                    : 'لم يُجب'}
                            </span>
                          </div>
                        )}

                        {/* Typing round + Host ONLY: direct side-by-side comparison & review */}
                        {isTypingSummary && isHost && (
                          <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                              <div className="rounded-lg bg-[#15171E] border border-white/[0.06] px-2 py-1">
                                <span className="text-[10px] text-slate-400 block">
                                  إجابة اللاعب
                                </span>
                                <span className="font-bold text-white break-words">
                                  {playerAnswerDisplay ?? 'لم يُجب'}
                                </span>
                              </div>
                              <div className="rounded-lg bg-emerald-500/10 border border-emerald-400/25 px-2 py-1">
                                <span className="text-[10px] text-emerald-300 block">
                                  الإجابة الصحيحة
                                </span>
                                <span className="font-bold text-emerald-200 break-words">
                                  {summary.missingPart}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1 border-t border-white/[0.05]">
                              <button
                                type="button"
                                onClick={() =>
                                  void onAdjustScore(entry.playerId, 'toggle-correct')
                                }
                                className={`px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                  entry.isCorrect
                                    ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-400/30'
                                    : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/35'
                                }`}
                              >
                                {entry.isCorrect ? (
                                  <>
                                    <XCircle className="w-3 h-3" />
                                    <span>رفض الإجابة</span>
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>قبول الإجابة</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => void onAdjustScore(entry.playerId, 'add-10')}
                                className="px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 border border-amber-400/25 transition-colors cursor-pointer"
                              >
                                +١٠
                              </button>
                              <button
                                type="button"
                                disabled={entry.pointsEarned < 10}
                                onClick={() => void onAdjustScore(entry.playerId, 'sub-10')}
                                className="px-2 py-1 rounded-lg text-[11px] font-bold bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-40 text-slate-300 border border-white/10 transition-colors cursor-pointer disabled:cursor-not-allowed"
                              >
                                -١٠
                              </button>
                            </div>
                          </>
                        )}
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
                      {game.roundNumber >= game.totalRounds
                        ? `الانتقال للنتائج النهائية تلقائياً خلال ${autoAdvanceRemainingSec} ث...`
                        : `الانتقال للمثل التالي تلقائياً خلال ${autoAdvanceRemainingSec} ث...`}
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
                          ? 'المثل التالي الآن'
                          : 'المثل التالي'}
                    </span>
                    <ArrowLeft className="w-4 h-4" />
                  </motion.button>
                ) : autoAdvanceSec <= 0 ? (
                  <span className="text-xs text-slate-400">
                    بانتظار صاحب الغرفة للانتقال للمثل التالي...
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
                const streak = game.streaks?.[p.id] ?? 0;
                const answered = Boolean(game.answers?.[p.id]);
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
                          {game.phase === 'question' ? (
                            <span className={answered ? 'text-emerald-400' : 'text-slate-500'}>
                              {answered ? 'أجاب' : 'يفكر...'}
                            </span>
                          ) : streak >= 2 ? (
                            <span className="text-orange-300 tabular-nums">سلسلة ×{streak}</span>
                          ) : (
                            <span className="tabular-nums">
                              {game.correctCounts?.[p.id] ?? 0} صح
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
