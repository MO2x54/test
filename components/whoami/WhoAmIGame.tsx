import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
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
import { getBotDifficultyLabel } from '../../lib/botEngine';
import { getQuizDifficultyLabel } from '../../lib/quizDifficulty';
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
  const [activeSideTab, setActiveSideTab] = useState<'guesses' | 'chat'>('guesses');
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
  const isSummary = game.phase === 'turn-summary' && Boolean(game.turnSummary);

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

  const totalRoundMs = Math.max(1000, (game.turnDurationSec || 60) * 1000);
  const remainingRoundMs = useMemo(() => {
    if (game.phase !== 'playing-turn' || isUntimed || !game.turnEndsAt) return 0;
    return Math.max(0, Math.min(totalRoundMs, game.turnEndsAt - nowMs));
  }, [game.phase, isUntimed, game.turnEndsAt, nowMs, totalRoundMs]);

  const remainingRoundSec = Math.ceil(remainingRoundMs / 1000);
  const progressRatio =
    game.phase === 'playing-turn' && !isUntimed
      ? Math.max(0, Math.min(1, remainingRoundMs / totalRoundMs))
      : 0;
  const isUrgent = game.phase === 'playing-turn' && !isUntimed && remainingRoundSec <= 10;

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
      const solvedDiff =
        (game.solvedCountByPlayer[b.id] ?? 0) - (game.solvedCountByPlayer[a.id] ?? 0);
      if (solvedDiff !== 0) return solvedDiff;
      return a.joinedAt - b.joinedAt;
    });
  }, [players, game.matchScores, game.solvedCountByPlayer]);

  const chatMessages = game.chatMessages ?? [];

  const {
    autoAdvanceSec,
    remainingSec: autoAdvanceRemainingSec,
    cancelAutoAdvance,
  } = useAutoAdvance({
    active: isSummary,
    isHost,
    roundKey: `${game.turnIndex}:${game.currentCharacter.id}`,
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
        setChatWarning('ممنوع كتابة الإجابة السرية أو تلميح يكشفها في الدردشة!');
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

  // =========================================================================
  // FINAL RESULTS VIEW
  // =========================================================================
  if (game.phase === 'final-results') {
    const champion = standings[0];
    const podiumEntries = standings.map((p) => ({
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      isBot: p.isBot,
      score: game.matchScores[p.id] ?? 0,
      subtitle: `عرف ${game.solvedCountByPlayer[p.id] ?? 0} إجابة`,
    }));

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <WinnerPodium
          title={champion ? `بطل من أنا: ${champion.name}` : 'النتائج النهائية — من أنا؟'}
          subtitle={`من أنا؟ · ${totalRounds} جولات من سباق التلميحات`}
          entries={podiumEntries}
          currentPlayerId={currentPlayerId}
          isHost={isHost}
          playAgainLabel="العب مرة أخرى"
          lobbyLabel="رجوع للغرفة"
          waitingMessage="بانتظار صاحب الغرفة لبدء جولة جديدة أو العودة للغرفة"
          onPlayAgain={() => void onRestartGame()}
          onReturnToLobby={() => void onReturnToLobby()}
        />
      </div>
    );
  }

  // =========================================================================
  // PLAYING TURN & TURN SUMMARY (UNIFIED FLAGS 2-COLUMN LAYOUT)
  // =========================================================================
  const summary = game.turnSummary;
  const winner = summary?.winnerId ? playerMap[summary.winnerId] : null;
  const winnerAvatar = winner ? getAvatarById(winner.avatarId) : null;
  const categoryLabel = getWhoAmICategoryLabel(
    isSummary && summary ? summary.category : game.currentCharacter.category,
  );
  const difficultyLabel = getQuizDifficultyLabel(
    game.currentCharacter.difficulty ?? game.difficulty,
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
            <HelpCircle className="w-4 h-4 text-amber-400" />
            <span>من أنا؟</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-amber-300 font-bold">
            الجولة {roundNumber} / {totalRounds}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>{categoryLabel}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-400">{difficultyLabel}</span>
        </div>

        {!isSummary && (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 tabular-nums">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span>جائزة الآن: {currentPointsValue} نقطة</span>
          </span>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        {/* Main Hints & Guess Showcase (Right column in RTL on desktop) */}
        <section
          className={`rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-4 ${
            isSummary ? 'lg:col-span-6' : 'lg:col-span-7'
          }`}
        >
          {/* Timer & Progressive Hint Ladder (Active Only) */}
          {!isSummary && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm tabular-nums">
                <div className="flex flex-wrap items-center gap-2 text-slate-400">
                  <span>
                    التلميحات: <strong className="text-white">{revealedCount}</strong> / {WHO_AM_I_MAX_HINTS}
                  </span>
                  {revealedCount < WHO_AM_I_MAX_HINTS && nextHintRemainingSec !== null && (
                    <>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-amber-300 inline-flex items-center gap-1">
                        <Lightbulb className="w-3.5 h-3.5" />
                        <span>التالي خلال {nextHintRemainingSec} ث</span>
                      </span>
                    </>
                  )}
                </div>

                {!isUntimed ? (
                  <span
                    className={`inline-flex items-center gap-1.5 font-mono font-bold ${
                      isUrgent ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    <span>{remainingRoundSec} ثانية</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                    <Clock className="w-4 h-4" />
                    <span>بدون مؤقت</span>
                  </span>
                )}
              </div>

              {!isUntimed && (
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

          {/* Header / Revealed Identity Showcase */}
          {isSummary && summary ? (
            <div className="p-4 sm:p-5 rounded-2xl bg-[#0F1117] border border-white/[0.07] text-center space-y-1.5">
              <p className="text-xs font-semibold text-slate-400">الإجابة السرية كانت</p>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-amber-300">
                {summary.characterName}
              </h2>
              <p className="text-xs text-slate-400">
                التصنيف: <strong className="text-slate-200">{categoryLabel}</strong>
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <h2 className="font-display font-extrabold text-base sm:text-lg text-white">
                  خمن الهوية السرية من التلميحات
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-400">
                  أول من يكتب الإجابة الصحيحة يكسب نقاط التلميح الحالي.
                </p>
              </div>

              {/* Descending Points Tiers (400 -> 300 -> 200 -> 100) */}
              <div
                className="flex items-center gap-1 bg-[#0F1117] border border-white/[0.06] rounded-xl px-2 py-1 tabular-nums"
                aria-label="سلم النقاط التنازلي حسب التلميح"
              >
                {WHO_AM_I_HINT_POINTS.map((pts, idx) => {
                  const tierNum = idx + 1;
                  const isCurrent = tierNum === revealedCount;
                  const isPassed = tierNum < revealedCount;
                  return (
                    <span
                      key={pts}
                      className={`px-1.5 py-0.5 rounded-lg text-[11px] font-bold transition-colors ${
                        isCurrent
                          ? 'bg-amber-400 text-[#0B0C10]'
                          : isPassed
                            ? 'text-slate-500 line-through'
                            : 'text-slate-400'
                      }`}
                    >
                      {pts}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4 Progressive Hints */}
          <div className="space-y-2">
            {isSummary && (
              <div className="text-xs font-semibold text-slate-400">تلميحات الجولة</div>
            )}
            {Array.from({ length: WHO_AM_I_MAX_HINTS }, (_, idx) => {
              const hintNum = idx + 1;
              const hintText = game.currentCharacter.hints[idx];
              const isRevealed = isSummary || (hintNum <= revealedCount && Boolean(hintText));
              const tierPts = WHO_AM_I_HINT_POINTS[idx];

              return (
                <motion.div
                  key={hintNum}
                  initial={false}
                  animate={{ opacity: isRevealed ? 1 : 0.45 }}
                  className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                    isRevealed
                      ? !isSummary && hintNum === revealedCount
                        ? 'bg-[#0F1117] border-amber-400/45'
                        : 'bg-[#0F1117] border-white/[0.07]'
                      : 'bg-[#0F1117]/50 border-white/[0.04]'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`w-6 h-6 sm:w-7 sm:h-7 rounded-xl text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums ${
                        isRevealed
                          ? 'bg-amber-400/20 text-amber-300 border border-amber-400/35'
                          : 'bg-white/[0.04] text-slate-500'
                      }`}
                    >
                      {hintNum}
                    </span>
                    <p
                      className={`text-xs sm:text-sm leading-relaxed ${
                        isRevealed ? 'text-white font-medium' : 'text-slate-500 italic'
                      }`}
                    >
                      {isRevealed ? hintText : `تلميح #${hintNum} سيظهر لاحقاً...`}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg shrink-0 tabular-nums ${
                      isRevealed
                        ? 'bg-white/[0.05] text-amber-300'
                        : 'bg-white/[0.03] text-slate-500'
                    }`}
                  >
                    {tierPts}
                  </span>
                </motion.div>
              );
            })}
          </div>

          {/* Guess Input Form (Active Play Only) */}
          {!isSummary && (
            <div className="pt-2.5 border-t border-white/[0.06] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="whoami-guess-input"
                  className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5"
                >
                  <Target className="w-4 h-4 text-amber-400" />
                  <span>اكتب تخمينك هنا</span>
                </label>

                <div className="flex items-center gap-1.5 tabular-nums">
                  <span className="text-[11px] sm:text-xs text-slate-400">المحاولات:</span>
                  <div className="flex items-center gap-1">
                    {[0, 1, 2].map((slotIdx) => {
                      const usedGuess = myGuesses[slotIdx];
                      return (
                        <span
                          key={slotIdx}
                          className={`w-2.5 h-2.5 rounded-full border ${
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
                  <span className="text-xs font-bold text-amber-300">
                    {myRemainingGuesses}/{WHO_AM_I_MAX_GUESSES}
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
                      ? 'اكتب الإجابة السرية...'
                      : 'استنفدت تخميناتك الثلاثة لهذه الجولة'
                  }
                  className="flex-1 min-h-[50px] px-4 rounded-2xl bg-[#0F1117] border border-white/15 focus:border-red-500 focus:outline-none text-white placeholder:text-slate-500 text-base font-semibold disabled:opacity-50"
                />
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.97 }}
                  disabled={isBusy || myRemainingGuesses <= 0 || !guessInput.trim()}
                  className="min-h-[50px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:bg-zinc-800 disabled:text-slate-400 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Send className="w-4 h-4" />
                  <span>إرسال التخمين</span>
                </motion.button>
              </form>

              <AnimatePresence mode="wait">
                {guessFeedback && (
                  <motion.div
                    key={guessFeedback.type + guessFeedback.message}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className={`rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm font-bold flex items-center gap-2 border ${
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

              {/* Host Untimed Controls */}
              {isHost && isUntimed && (
                <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-end gap-2">
                  {revealedCount < WHO_AM_I_MAX_HINTS && (
                    <button
                      type="button"
                      onClick={() => void onRevealHint(true)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      <span>
                        كشف التلميح التالي ({revealedCount + 1}/{WHO_AM_I_MAX_HINTS})
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onEndTurn()}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>إنهاء وكشف الإجابة</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Left Column in RTL on desktop: Results / Live Feed + Leaderboard */}
        <div
          className={`space-y-4 ${
            isSummary ? 'lg:col-span-6' : 'lg:col-span-5'
          }`}
        >
          {/* Round Results Card (Summary Phase) */}
          {isSummary && summary && (
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-3.5">
              {/* Outcome Banner */}
              {summary.solved && winner ? (
                <div className="p-3 sm:p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/35 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 ${
                        winnerAvatar?.bgClass ?? 'bg-slate-800'
                      }`}
                      aria-hidden="true"
                    >
                      {winnerAvatar?.emoji ?? '🏆'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-white truncate">
                        {winner.id === currentPlayerId
                          ? 'أحسنت! كنت الأسرع في المعرفة'
                          : `الأسرع في المعرفة: ${winner.name}`}
                      </div>
                      <div className="text-[11px] text-emerald-200/90 tabular-nums">
                        من التلميح رقم {summary.hintsUsed} خلال {summary.elapsedSec} ثانية
                      </div>
                    </div>
                  </div>
                  <div className="font-display font-extrabold text-sm sm:text-base tabular-nums text-amber-300 shrink-0">
                    +{summary.pointsEarned} نقطة
                  </div>
                </div>
              ) : (
                <div className="p-3 sm:p-3.5 rounded-2xl bg-rose-500/10 border border-rose-400/30 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    <div className="text-xs sm:text-sm font-bold text-white">
                      {summary.reason === 'out-of-guesses'
                        ? 'نفدت محاولات جميع اللاعبين دون معرفة الإجابة'
                        : summary.reason === 'timeout'
                          ? 'انتهى الوقت ولم يتمكن أحد من معرفة الإجابة'
                          : 'تم تخطي هذه الجولة وكشف الإجابة'}
                    </div>
                  </div>
                  <div className="font-display font-extrabold text-sm tabular-nums text-slate-400">
                    0 نقطة
                  </div>
                </div>
              )}

              {/* Host-only post-round guesses review (strictly after round ends) */}
              {isHost && game.guesses.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400 tabular-nums">
                    <span className="text-amber-300 font-bold">
                      مراجعة تخمينات اللاعبين (للهوست بعد انتهاء الجولة)
                    </span>
                    <span>{game.guesses.length} محاولة</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 lg:max-h-[300px] lg:overflow-y-auto lg:pl-0.5">
                    {game.guesses.map((g, idx) => {
                      const p = playerMap[g.playerId];
                      const avatar = p ? getAvatarById(p.avatarId) : null;
                      return (
                        <div
                          key={g.id}
                          className={`rounded-xl px-2.5 py-2 border flex items-center justify-between gap-2 text-xs ${
                            g.isCorrect
                              ? 'bg-emerald-500/12 border-emerald-400/35'
                              : g.isClose
                                ? 'bg-amber-400/10 border-amber-400/30'
                                : 'bg-[#0F1117] border-white/[0.06]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[10px] text-slate-500 tabular-nums shrink-0">
                              #{idx + 1}
                            </span>
                            <span
                              className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs shrink-0 ${
                                avatar?.bgClass ?? 'bg-slate-800'
                              }`}
                            >
                              {avatar?.emoji ?? '😀'}
                            </span>
                            <div className="min-w-0">
                              <span className="font-bold text-white block truncate">
                                {p?.name ?? 'لاعب'}
                              </span>
                              <span className="text-[11px] text-slate-300 block truncate">
                                «{g.text}»
                              </span>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                              g.isCorrect
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : g.isClose
                                  ? 'bg-amber-400/20 text-amber-200'
                                  : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {g.isCorrect ? 'صحيحة' : g.isClose ? 'قريب جداً' : 'خطأ'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Non-host clean summary note */}
              {!isHost && game.guesses.length > 0 && (
                <div className="p-3 rounded-2xl bg-[#0F1117] border border-white/[0.06] flex items-center justify-between text-xs text-slate-300 tabular-nums">
                  <span>إجمالي محاولات الجولة</span>
                  <strong className="text-white">{game.guesses.length} محاولة</strong>
                </div>
              )}

              {/* Host Next Button / Auto-Advance Countdown */}
              <div className="pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5">
                {autoAdvanceSec > 0 ? (
                  <span className="text-xs font-semibold text-amber-300 tabular-nums inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {roundNumber >= totalRounds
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
                      void onNextTurn();
                    }}
                    className="min-h-[46px] px-5 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-bold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>
                      {roundNumber >= totalRounds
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

          {/* Active Side Panel: Tabbed Live Guesses & Anti-Spoiler Chat */}
          {!isSummary && (
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-3">
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#0F1117] border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setActiveSideTab('guesses')}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    activeSideTab === 'guesses'
                      ? 'bg-[#C81E2B] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>المحاولات ({game.guesses.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSideTab('chat')}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    activeSideTab === 'chat'
                      ? 'bg-[#C81E2B] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>الدردشة ({chatMessages.length})</span>
                </button>
              </div>

              {activeSideTab === 'guesses' ? (
                <div className="space-y-2 max-h-[210px] overflow-y-auto pl-0.5">
                  {game.guesses.length === 0 ? (
                    <p className="text-xs text-slate-400 py-5 text-center">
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
                          className={`rounded-2xl px-3 py-2 border flex items-center justify-between gap-2 ${
                            g.isClose
                              ? 'bg-amber-400/10 border-amber-400/35'
                              : 'bg-[#0F1117] border-white/[0.06]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs shrink-0 ${
                                avatar?.bgClass ?? 'bg-slate-800'
                              }`}
                            >
                              {avatar?.emoji ?? '😀'}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">
                                {p?.name ?? 'لاعب'}
                                <span className="text-slate-400 font-normal mr-1 tabular-nums">
                                  ({g.attemptNumber}/{WHO_AM_I_MAX_GUESSES})
                                </span>
                              </p>
                              {isMine && (
                                <p className="text-[11px] text-slate-300 truncate">
                                  تخمينك: {g.text}
                                </p>
                              )}
                            </div>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${
                              g.isClose
                                ? 'bg-amber-400/20 text-amber-300'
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
              ) : (
                <div className="space-y-2.5">
                  <div className="space-y-2 max-h-[165px] overflow-y-auto pl-0.5">
                    {chatMessages.length === 0 ? (
                      <p className="text-xs text-slate-400 py-5 text-center">
                        تفاعل مع أصدقائك هنا — الدردشة محمية تلقائياً ضد كشف الإجابة.
                      </p>
                    ) : (
                      chatMessages.map((m) => {
                        const p = playerMap[m.playerId];
                        const avatar = p ? getAvatarById(p.avatarId) : null;
                        return (
                          <div
                            key={m.id}
                            className="rounded-xl bg-[#0F1117] border border-white/[0.06] px-2.5 py-2 flex items-start gap-2"
                          >
                            <span
                              className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs shrink-0 mt-0.5 ${
                                avatar?.bgClass ?? 'bg-slate-800'
                              }`}
                            >
                              {avatar?.emoji ?? '😀'}
                            </span>
                            <div className="min-w-0">
                              <span className="text-[11px] font-bold text-amber-300 ml-1">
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

                  {chatWarning && (
                    <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-[11px] text-rose-200 font-semibold flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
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
                      placeholder="رسالة سريعة (ممنوع كشف الإجابة)..."
                      className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#0F1117] border border-white/10 focus:border-red-500 focus:outline-none text-white placeholder:text-slate-500 text-xs sm:text-sm"
                    />
                    <button
                      type="submit"
                      disabled={isChatBusy || !chatInput.trim()}
                      className="min-h-[40px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-white font-semibold text-xs inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>إرسال</span>
                    </button>
                  </form>
                </div>
              )}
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
                isSummary
                  ? 'grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[260px] lg:max-h-[230px]'
                  : 'space-y-2 max-h-[260px]'
              } overflow-y-auto pl-0.5`}
            >
              {standings.map((p, index) => {
                const avatar = getAvatarById(p.avatarId);
                const score = game.matchScores[p.id] ?? 0;
                const solved = game.solvedCountByPlayer[p.id] ?? 0;
                const usedCount = game.guesses.filter((g) => g.playerId === p.id).length;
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
                        <div className="text-[11px] text-slate-400 flex items-center gap-1.5 tabular-nums">
                          {p.isBot && <span>{getBotDifficultyLabel(p.botDifficulty)}</span>}
                          {!isSummary ? (
                            <span>
                              محاولات: {usedCount}/{WHO_AM_I_MAX_GUESSES}
                            </span>
                          ) : (
                            <span>عرف {solved}</span>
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
