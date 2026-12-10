import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Lightbulb,
  Send,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import { getBotDifficultyLabel } from '../../lib/botEngine';
import {
  formatMeenElaqrabNumber,
  haveAllActiveMeenElaqrabPlayersGuessed,
  MEEN_ELAQRAB_EXACT_BONUS,
  MEEN_ELAQRAB_WIN_POINTS,
  parseMeenElaqrabInput,
} from '../../lib/meenElaqrabEngine';
import { getQuizDifficultyLabel } from '../../lib/quizDifficulty';
import { sound } from '../../lib/sound';
import type { MeenElaqrabGameState, Player, RoomState } from '../../types/game';
import { WinnerPodium } from '../WinnerPodium';

interface MeenElaqrabGameProps {
  room: RoomState;
  game: MeenElaqrabGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onSubmitGuess: (guess: number) => Promise<void>;
  onRevealRound: () => Promise<void> | void;
  onNextRound: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => void;
}

export function MeenElaqrabGame({
  room,
  game,
  players,
  currentPlayerId,
  isHost,
  onSubmitGuess,
  onRevealRound,
  onNextRound,
  onRestartGame,
  onReturnToLobby,
}: MeenElaqrabGameProps) {
  const [rawInput, setRawInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const autoRevealRoundRef = useRef<string | null>(null);
  const roundResultsSoundRef = useRef<string | null>(null);
  const myGuess = game.guesses[currentPlayerId];
  const hasSubmitted = typeof myGuess === 'number' && Number.isFinite(myGuess);

  const summary = game.roundSummary;
  const isResults = game.phase === 'round-results' && Boolean(summary);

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

  const playersMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  useEffect(() => {
    setLocalError(null);
    setIsSubmitting(false);
    if (game.phase === 'guessing') {
      setRawInput(
        typeof game.guesses[currentPlayerId] === 'number'
          ? String(game.guesses[currentPlayerId])
          : '',
      );
    }
  }, [game.phase, game.roundNumber, currentPlayerId]);

  useEffect(() => {
    if (!isResults || !summary) return;
    const key = `${game.roundNumber}:round-results`;
    if (roundResultsSoundRef.current === key) return;
    roundResultsSoundRef.current = key;
    if (summary.winnerIds.includes(currentPlayerId)) {
      sound.correct();
    } else {
      sound.roundEnd();
    }
  }, [isResults, summary, game.roundNumber, currentPlayerId]);

  // Smooth countdown ticker
  useEffect(() => {
    if (game.phase !== 'guessing' || !game.phaseEndsAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [game.phase, game.phaseEndsAt]);

  const hasTimer = Boolean(game.phaseEndsAt);
  const totalMs = Math.max(1000, (game.guessDurationSec ?? 60) * 1000);
  const remainingMs =
    game.phase === 'guessing' && game.phaseEndsAt
      ? Math.max(0, Math.min(totalMs, game.phaseEndsAt - now))
      : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progressRatio =
    game.phase === 'guessing' && hasTimer
      ? Math.max(0, Math.min(1, remainingMs / totalMs))
      : 0;
  const isUrgent = game.phase === 'guessing' && hasTimer && remainingSec <= 5;

  useCountdownSound(remainingSec, game.phase === 'guessing' && hasTimer);

  useEffect(() => {
    if (!isHost || game.phase !== 'guessing') return;
    const key = `${game.roundNumber}:${game.phaseEndsAt ?? 'nt'}`;
    if (autoRevealRoundRef.current === key) return;

    if (haveAllActiveMeenElaqrabPlayersGuessed(room.players ?? {}, game.guesses)) {
      autoRevealRoundRef.current = key;
      void onRevealRound();
    }
  }, [game.guesses, game.phase, game.phaseEndsAt, game.roundNumber, isHost, onRevealRound, room.players]);

  useEffect(() => {
    if (!isHost || game.phase !== 'guessing' || !game.phaseEndsAt) return;
    const key = `${game.roundNumber}:${game.phaseEndsAt}`;
    if (autoRevealRoundRef.current === key) return;

    const msLeft = game.phaseEndsAt - Date.now();
    if (msLeft <= 0) {
      autoRevealRoundRef.current = key;
      void onRevealRound();
      return;
    }

    const timer = window.setTimeout(() => {
      if (autoRevealRoundRef.current !== key) {
        autoRevealRoundRef.current = key;
        void onRevealRound();
      }
    }, msLeft + 250);

    return () => window.clearTimeout(timer);
  }, [game.phase, game.phaseEndsAt, game.roundNumber, isHost, onRevealRound]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (game.phase !== 'guessing' || isSubmitting) return;
    const parsed = parseMeenElaqrabInput(rawInput);
    if (parsed === null) {
      setLocalError('اكتب رقماً صحيحاً أولاً (مثال: ١٩٩٠ أو 12.5).');
      return;
    }
    setLocalError(null);
    setIsSubmitting(true);
    try {
      await onSubmitGuess(parsed);
      sound.vote();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'تعذر إرسال التخمين.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const leaderboard = useMemo(() => {
    return [...players].sort((a, b) => {
      const diff = (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
      if (diff !== 0) return diff;
      return a.joinedAt - b.joinedAt;
    });
  }, [players, game.matchScores]);

  const guessedCount = players.filter(
    (p) => typeof game.guesses[p.id] === 'number',
  ).length;

  const myEntry = summary?.entries.find((e) => e.playerId === currentPlayerId);
  const amIWinner = Boolean(summary?.winnerIds.includes(currentPlayerId));

  // =========================================================================
  // FINAL RESULTS VIEW
  // =========================================================================
  if (game.phase === 'final-results') {
    const champion = leaderboard[0];

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <WinnerPodium
          title={
            champion
              ? `بطل مين الأقرب: ${champion.name}`
              : 'الترتيب النهائي — مين الأقرب؟'
          }
          subtitle={`مين الأقرب؟ · ${game.totalRounds} أسئلة`}
          entries={leaderboard.map((p) => ({
            id: p.id,
            name: p.name,
            avatarId: p.avatarId,
            isBot: p.isBot,
            score: game.matchScores[p.id] ?? 0,
          }))}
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
  // ACTIVE GUESSING & ROUND RESULTS VIEW (UNIFIED FLAGS LAYOUT)
  // =========================================================================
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
            <Target className="w-4 h-4 text-amber-400" />
            <span>مين الأقرب؟</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-amber-300 font-bold">
            السؤال {game.roundNumber} / {game.totalRounds}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>{game.currentQuestion.category}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-400">
            {getQuizDifficultyLabel(game.difficulty)}
          </span>
        </div>

        <span className="text-xs text-slate-400">
          الوحدة: <strong className="text-slate-200">{game.currentQuestion.unit}</strong>
        </span>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        {/* Main Question & Estimation Showcase (Right column in RTL on desktop) */}
        <section
          className={`rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-4 ${
            isResults ? 'lg:col-span-6' : 'lg:col-span-7'
          }`}
        >
          {/* Timer & Answer Progress */}
          {game.phase === 'guessing' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs sm:text-sm tabular-nums">
                <span className="text-slate-400">
                  تم التخمين: <strong className="text-white">{guessedCount}</strong> / {players.length}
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

          {/* Question Display Showcase */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0F1117] border border-white/[0.07] text-center space-y-3">
            <div className="text-[11px] sm:text-xs font-semibold text-amber-300">
              {game.currentQuestion.category} · الوحدة: {game.currentQuestion.unit}
            </div>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white leading-snug">
              {game.currentQuestion.prompt}
            </h2>

            {isResults && summary && (
              <div className="pt-3 border-t border-white/[0.06] space-y-1">
                <p className="text-[11px] sm:text-xs font-semibold text-slate-400">
                  الإجابة الصحيحة
                </p>
                <div className="flex items-baseline justify-center gap-2 flex-wrap">
                  <span
                    dir="ltr"
                    className="font-mono font-extrabold text-3xl sm:text-4xl text-amber-300 tabular-nums"
                  >
                    {formatMeenElaqrabNumber(summary.correctAnswer)}
                  </span>
                  <span className="font-display font-bold text-base sm:text-lg text-white">
                    {summary.unit}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Numeric Guess Form (Active) OR Player's Own Summary (Results) */}
          {game.phase === 'guessing' ? (
            <form onSubmit={handleSubmit} autoComplete="off" className="space-y-3">
              <div className="space-y-2">
                <label
                  htmlFor="meen-elaqrab-input"
                  className="block text-xs sm:text-sm font-semibold text-slate-300"
                >
                  تخمينك الرقمي ({game.currentQuestion.unit})
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    id="meen-elaqrab-input"
                    name={`meen_elaqrab_guess_${game.roundNumber}_${game.startedAt ?? 0}`}
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    aria-autocomplete="none"
                    data-form-type="other"
                    data-lpignore="true"
                    enterKeyHint="send"
                    value={rawInput}
                    onChange={(e) => setRawInput(e.target.value)}
                    onFocus={(e) => {
                      const target = e.currentTarget;
                      window.setTimeout(() => {
                        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                      }, 240);
                    }}
                    placeholder="0"
                    className="flex-1 min-h-[50px] px-4 rounded-2xl bg-[#0F1117] border border-white/15 focus:border-red-500 text-white placeholder:text-slate-500 text-xl font-mono font-bold text-center outline-none"
                  />
                  <motion.button
                    type="submit"
                    disabled={isSubmitting}
                    whileTap={{ scale: 0.97 }}
                    className="min-h-[50px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:bg-zinc-800 disabled:text-slate-400 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Send className="w-4 h-4" />
                    <span>{hasSubmitted ? 'تحديث التخمين' : 'تأكيد التخمين'}</span>
                  </motion.button>
                </div>
              </div>

              {localError && (
                <p className="text-xs font-semibold text-rose-300">{localError}</p>
              )}

              {hasSubmitted && (
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/30 px-3.5 py-2.5 flex items-center gap-2.5 text-xs sm:text-sm text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    تم حفظ تخمينك:{' '}
                    <strong className="font-mono" dir="ltr">
                      {formatMeenElaqrabNumber(myGuess)}
                    </strong>{' '}
                    ({game.currentQuestion.unit}) — يمكنك تعديله قبل انتهاء الوقت.
                  </span>
                </div>
              )}

              <div className="pt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06]">
                <p className="text-xs sm:text-sm text-slate-400">
                  {hasTimer
                    ? 'الأقرب للإجابة الصحيحة يكسب نقاط الجولة (+١٠٠ إضافية للإصابة الدقيقة).'
                    : 'تُكشف الإجابة تلقائياً عند إجابة الجميع أو عند قرار الهوست.'}
                </p>

                {isHost && !hasTimer && (
                  <button
                    type="button"
                    onClick={() => void onRevealRound()}
                    className="min-h-[38px] px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-bold text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    كشف الإجابة الآن
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div className="p-3 sm:p-3.5 rounded-2xl bg-[#0F1117] border border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="text-slate-400">تخمينك في هذه الجولة:</span>
              {myEntry ? (
                <div className="flex items-center gap-2.5 tabular-nums">
                  <span dir="ltr" className="font-mono font-bold text-white">
                    {formatMeenElaqrabNumber(myEntry.guess)}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="text-xs text-slate-300">
                    الفارق:{' '}
                    <strong dir="ltr" className="font-mono text-amber-300">
                      {formatMeenElaqrabNumber(myEntry.diff)}
                    </strong>{' '}
                    {summary?.unit}
                  </span>
                </div>
              ) : (
                <span className="font-bold text-slate-300">لم تُرسل تخميناً</span>
              )}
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
                  amIWinner
                    ? 'bg-emerald-500/10 border-emerald-400/35'
                    : 'bg-rose-500/10 border-rose-400/30'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {amIWinner ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                  )}
                  <div className="text-xs sm:text-sm font-bold text-white">
                    {amIWinner
                      ? myEntry?.isExact
                        ? 'إصابة دقيقة! تخمينك مطابق تماماً'
                        : 'أحسنت! تخمينك كان الأقرب للإجابة'
                      : !myEntry
                        ? 'انتهى الوقت قبل إرسال تخمينك'
                        : 'لم تكن الأقرب هذه المرة — حظاً أوفر في السؤال القادم'}
                  </div>
                </div>
                <div className="font-display font-extrabold text-sm sm:text-base tabular-nums text-amber-300">
                  {myEntry?.pointsEarned ? `+${myEntry.pointsEarned} نقطة` : '0 نقطة'}
                </div>
              </div>

              {/* Brief Fact */}
              {summary.fact && (
                <div className="p-3 sm:p-3.5 rounded-2xl bg-[#0F1117] border border-white/[0.07] flex items-start gap-2.5">
                  <Lightbulb className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-amber-300">معلومة سريعة</div>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {summary.fact}
                    </p>
                  </div>
                </div>
              )}

              {/* Ranked Guesses Breakdown */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 tabular-nums">
                  <span>نتائج اللاعبين في هذه الجولة</span>
                  <span>
                    الأقرب: +{MEEN_ELAQRAB_WIN_POINTS} · دقيقة: +{MEEN_ELAQRAB_EXACT_BONUS}
                  </span>
                </div>

                {summary.entries.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-[#0F1117] border border-white/[0.06] text-xs text-slate-400 text-center">
                    لم يُرسل أي لاعب تخميناً في هذه الجولة.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 lg:max-h-[340px] lg:overflow-y-auto lg:pl-0.5">
                    {summary.entries.map((entry) => {
                      const p = playersMap[entry.playerId];
                      if (!p) return null;
                      const avatar = getAvatarById(p.avatarId);
                      const isWinner = summary.winnerIds.includes(entry.playerId);

                      return (
                        <div
                          key={entry.playerId}
                          className={`p-2.5 rounded-xl border space-y-2 ${
                            isWinner
                              ? 'bg-emerald-500/10 border-emerald-400/30'
                              : 'bg-[#0F1117] border-white/[0.06]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-6 h-6 rounded-lg font-mono text-[11px] font-extrabold flex items-center justify-center shrink-0 tabular-nums ${
                                  isWinner
                                    ? 'bg-emerald-400 text-[#0B0C10]'
                                    : 'bg-white/[0.07] text-slate-300'
                                }`}
                              >
                                {entry.rank}
                              </span>
                              <div
                                className={`w-7 h-7 rounded-lg ${avatar.bgClass} flex items-center justify-center text-xs shrink-0`}
                                aria-hidden="true"
                              >
                                {avatar.emoji}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">
                                  {p.name}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate tabular-nums">
                                  {entry.isExact
                                    ? 'إصابة دقيقة!'
                                    : `الفارق: ${formatMeenElaqrabNumber(entry.diff)}`}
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

                          <div
                            className={`rounded-lg px-2.5 py-1 text-xs flex items-center justify-between gap-2 border tabular-nums ${
                              isWinner
                                ? 'bg-emerald-500/10 border-emerald-400/25 text-emerald-200'
                                : 'bg-[#15171E] border-white/[0.06] text-slate-200'
                            }`}
                          >
                            <span className="text-[11px] text-slate-400">التخمين</span>
                            <span dir="ltr" className="font-mono font-bold">
                              {formatMeenElaqrabNumber(entry.guess)}
                            </span>
                          </div>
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
                const score = game.matchScores[p.id] ?? 0;
                const done = typeof game.guesses[p.id] === 'number';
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
                          {game.phase === 'guessing' ? (
                            <span className={done ? 'text-emerald-400' : 'text-slate-500'}>
                              {done ? 'خمّن' : 'يفكر...'}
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
