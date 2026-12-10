import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Pause,
  Play,
  PlusCircle,
  Scale,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { getWyrCategoryLabel } from '../../data/wyrQuestions';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import { getBotDifficultyLabel } from '../../lib/botEngine';
import { sound } from '../../lib/sound';
import {
  haveAllActiveWyrPlayersVoted,
  WYR_MAJORITY_POINTS,
  WYR_TIE_POINTS,
} from '../../lib/wyrEngine';
import type { Player, RoomState, WyrChoice } from '../../types/game';
import { OptionVoterBadges } from '../OptionVoterBadges';
import { WinnerPodium } from '../WinnerPodium';
import { WyrCustomQuestionForm } from './WyrCustomQuestionForm';

interface WouldYouRatherGameProps {
  room: RoomState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onCastVote: (choice: WyrChoice) => void;
  onRevealRound: () => void;
  onNextRound: () => void;
  onRestartGame: () => void;
  onAddCustomQuestion: (optionA: string, optionB: string) => Promise<boolean>;
  onReturnToLobby: () => void;
}

export function WouldYouRatherGame({
  room,
  players,
  currentPlayerId,
  isHost,
  onCastVote,
  onRevealRound,
  onNextRound,
  onRestartGame,
  onAddCustomQuestion,
  onReturnToLobby,
}: WouldYouRatherGameProps) {
  const game = room.wyrGame;
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [isDiscussionPaused, setIsDiscussionPaused] = useState<boolean>(false);

  const autoRevealedRoundRef = useRef<string | null>(null);
  const roundResultsSoundRef = useRef<string | null>(null);

  const isResults = game?.phase === 'round-results' && Boolean(game?.roundResult);

  const {
    autoAdvanceSec,
    remainingSec: autoNextSec,
    cancelAutoAdvance,
  } = useAutoAdvance({
    active: isResults,
    isHost,
    roundKey: `${game?.roundNumber ?? 0}:${game?.currentQuestion?.id ?? ''}`,
    autoAdvanceSec: game?.autoAdvanceSec,
    paused: isDiscussionPaused,
    onAdvance: onNextRound,
  });

  // Reset per-round discussion pause state cleanly
  useEffect(() => {
    if (!game) return;
    if (game.phase === 'voting') {
      setIsDiscussionPaused(false);
    } else if (game.phase === 'round-results') {
      setIsDiscussionPaused(false);
      const key = `${game.roundNumber}:round-results`;
      if (roundResultsSoundRef.current !== key) {
        roundResultsSoundRef.current = key;
        sound.roundEnd();
      }
    }
  }, [game?.phase, game?.roundNumber]);

  // Smooth countdown ticker
  useEffect(() => {
    if (!game || game.phase !== 'voting' || !game.votingEndsAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [game?.phase, game?.votingEndsAt]);

  const hasTimer = Boolean(game?.votingEndsAt);
  const totalMs = Math.max(1000, (game?.votingDurationSec ?? 60) * 1000);
  const remainingMs =
    game?.phase === 'voting' && game.votingEndsAt
      ? Math.max(0, Math.min(totalMs, game.votingEndsAt - now))
      : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progressRatio =
    game?.phase === 'voting' && hasTimer
      ? Math.max(0, Math.min(1, remainingMs / totalMs))
      : 0;

  useCountdownSound(remainingSec, game?.phase === 'voting' && hasTimer);

  // Host disconnect-resilience: reveal immediately if all remaining players already voted
  useEffect(() => {
    if (!game || !isHost || game.phase !== 'voting') return;
    const key = `${game.roundNumber}:${game.votingEndsAt ?? 'nt'}`;
    if (autoRevealedRoundRef.current === key) return;
    if (haveAllActiveWyrPlayersVoted(room.players, game.votes)) {
      autoRevealedRoundRef.current = key;
      onRevealRound();
    }
  }, [
    game?.phase,
    game?.roundNumber,
    game?.votingEndsAt,
    game?.votes,
    isHost,
    onRevealRound,
    room.players,
  ]);

  // Host timer expiry auto-reveal
  useEffect(() => {
    if (!game || !isHost || game.phase !== 'voting' || !game.votingEndsAt) return;
    if (remainingMs > 0) return;
    const key = `${game.roundNumber}:${game.votingEndsAt}`;
    if (autoRevealedRoundRef.current === key) return;

    const timer = window.setTimeout(() => {
      if (autoRevealedRoundRef.current === key) return;
      autoRevealedRoundRef.current = key;
      onRevealRound();
    }, 300);
    return () => window.clearTimeout(timer);
  }, [game?.phase, game?.roundNumber, game?.votingEndsAt, isHost, onRevealRound, remainingMs]);

  const rankedPlayers = useMemo(() => {
    if (!game) return players;
    return [...players].sort((a, b) => {
      const scoreDiff = (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      const matchDiff =
        (game.majorityMatches[b.id] ?? 0) - (game.majorityMatches[a.id] ?? 0);
      if (matchDiff !== 0) return matchDiff;
      return a.joinedAt - b.joinedAt;
    });
  }, [game, players]);

  if (!game) return null;

  // =========================================================================
  // FINAL RESULTS VIEW
  // =========================================================================
  if (game.phase === 'final-results') {
    const champion = rankedPlayers[0];

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <WinnerPodium
          title={champion ? `بطل الأغلبية: ${champion.name}` : 'النتائج النهائية — لو خُيّرت'}
          subtitle={`لو خُيّرت · ${game.totalRounds} أسئلة`}
          entries={rankedPlayers.map((p) => {
            const pts = game.matchScores[p.id] ?? 0;
            const matches = game.majorityMatches[p.id] ?? 0;
            return {
              id: p.id,
              name: p.name,
              avatarId: p.avatarId,
              isBot: p.isBot,
              score: pts,
              subtitle: `وافق الأغلبية ${matches} من ${game.totalRounds}`,
            };
          })}
          currentPlayerId={currentPlayerId}
          isHost={isHost}
          playAgainLabel="العب مرة أخرى"
          lobbyLabel="رجوع للغرفة"
          waitingMessage="بانتظار صاحب الغرفة لبدء جولة جديدة أو العودة للغرفة"
          onPlayAgain={onRestartGame}
          onReturnToLobby={onReturnToLobby}
        />
      </div>
    );
  }

  // =========================================================================
  // VOTING & ROUND RESULTS VIEW (UNIFIED FLAGS 2-COLUMN LAYOUT)
  // =========================================================================
  const myVote = game.votes[currentPlayerId] ?? null;
  const activeVotedCount = players.filter(
    (p) => game.votes[p.id] === 'A' || game.votes[p.id] === 'B',
  ).length;
  const isUrgent = game.phase === 'voting' && hasTimer && remainingSec <= 5;
  const isLastRound = game.roundNumber >= game.totalRounds;
  const result = game.roundResult;

  const questionCategoryLabel =
    game.currentQuestion.category === 'custom' && game.currentQuestion.authorName
      ? `سؤال من ${game.currentQuestion.authorName}`
      : getWyrCategoryLabel(game.currentQuestion.category);

  const votersAPlayers = (result?.votersA ?? [])
    .map((id) => room.players[id])
    .filter((p): p is Player => Boolean(p));
  const votersBPlayers = (result?.votersB ?? [])
    .map((id) => room.players[id])
    .filter((p): p is Player => Boolean(p));

  const myPointsEarned = result?.pointsAwarded[currentPlayerId] ?? 0;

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
            <Scale className="w-4 h-4 text-amber-400" />
            <span>لو خُيّرت</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-amber-300 font-bold">
            السؤال {game.roundNumber} / {game.totalRounds}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>{questionCategoryLabel}</span>
        </div>

        <button
          type="button"
          onClick={() => {
            sound.click();
            setShowCustomForm((prev) => !prev);
          }}
          className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
            showCustomForm
              ? 'bg-amber-400/15 border border-amber-400 text-amber-200'
              : 'bg-[#15171E] border border-white/10 hover:border-amber-400/40 text-slate-200'
          }`}
        >
          {showCustomForm ? (
            <>
              <X className="w-3.5 h-3.5" />
              <span>إغلاق الإضافة</span>
            </>
          ) : (
            <>
              <PlusCircle className="w-3.5 h-3.5 text-amber-400" />
              <span>أضف سؤالاً</span>
            </>
          )}
        </button>
      </header>

      {/* Optional Mid-Session Custom Question Drawer */}
      <AnimatePresence initial={false}>
        {showCustomForm && (
          <motion.section
            key="mid-session-custom-wyr"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="rounded-3xl bg-[#15171E] border border-amber-400/30 p-4 sm:p-5"
          >
            <WyrCustomQuestionForm
              customQuestions={room.customWyrQuestions ?? []}
              onAddQuestion={onAddCustomQuestion}
              compact
            />
          </motion.section>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        {/* Main Dilemma & Options Showcase (Right column in RTL on desktop) */}
        <section
          className={`rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-4 ${
            isResults ? 'lg:col-span-6' : 'lg:col-span-7'
          }`}
        >
          {/* Timer & Vote Progress (Active Voting) */}
          {game.phase === 'voting' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs sm:text-sm tabular-nums">
                <span className="text-slate-400">
                  تم التصويت: <strong className="text-white">{activeVotedCount}</strong> / {players.length}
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

          {/* Prompt Banner */}
          <div className="p-4 rounded-2xl bg-[#0F1117] border border-white/[0.07] text-center space-y-1">
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white">
              {isResults && result
                ? result.majorityChoice === 'A'
                  ? 'الأغلبية اختارت: الخيار أ'
                  : result.majorityChoice === 'B'
                    ? 'الأغلبية اختارت: الخيار ب'
                    : result.majorityChoice === 'tie'
                      ? 'تعادل تام بين الخيارين! ٥٠ / ٥٠'
                      : 'لم يُسجّل أي تصويت في هذه الجولة'
                : 'لو خُيّرت بين...'}
            </h2>
            <p className="text-xs text-slate-400">
              {isResults && result
                ? result.majorityChoice === 'tie'
                  ? `حصل كل من صوّت على +${WYR_TIE_POINTS} نقطة للتعادل المتوازن.`
                  : result.majorityChoice
                    ? `حصل كل من وافق اختيار الأغلبية على +${WYR_MAJORITY_POINTS} نقطة.`
                    : 'استعدوا للسؤال التالي!'
                : 'صوّت سراً لأحد الخيارين — لن تُكشف النسب إلا بعد انتهاء التصويت.'}
            </p>
          </div>

          {/* Two Choice Cards (Interactive during voting, Revealed comparison on results) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Option A */}
            {game.phase === 'voting' ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => onCastVote('A')}
                aria-pressed={myVote === 'A'}
                className={`min-h-[168px] p-4 sm:p-5 rounded-2xl text-right flex flex-col justify-between gap-4 border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                  myVote === 'A'
                    ? 'bg-amber-400/15 border-amber-400 text-white'
                    : 'bg-[#0F1117] border-white/[0.09] hover:border-amber-400/50 hover:bg-[#171A23] text-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="font-display font-extrabold text-xs sm:text-sm text-amber-300">
                    الخيار أ
                  </span>
                  {myVote === 'A' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-200">
                      <Check className="w-4 h-4 stroke-[2.75]" />
                      <span>اختيارك</span>
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">اضغط للاختيار</span>
                  )}
                </div>
                <p className="font-display font-bold text-base sm:text-lg text-white leading-relaxed">
                  {game.currentQuestion.optionA}
                </p>
              </motion.button>
            ) : (
              <div
                className={`p-4 rounded-2xl border space-y-3 ${
                  result?.majorityChoice === 'A'
                    ? 'bg-amber-400/10 border-amber-400/50'
                    : 'bg-[#0F1117] border-white/[0.08]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display font-extrabold text-xs sm:text-sm text-amber-300">
                      الخيار أ
                    </span>
                    {result?.majorityChoice === 'A' && (
                      <Crown className="w-4 h-4 text-amber-400" />
                    )}
                  </div>
                  <span className="font-mono font-extrabold text-xl text-amber-300 tabular-nums">
                    {result?.percentA ?? 0}%
                  </span>
                </div>
                <p className="font-display font-bold text-sm sm:text-base text-white leading-relaxed">
                  {game.currentQuestion.optionA}
                </p>
                <div className="h-2.5 rounded-full bg-[#15171E] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${result?.percentA ?? 0}%` }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full bg-amber-400 rounded-full"
                  />
                </div>
                <OptionVoterBadges voters={votersAPlayers} compact />
              </div>
            )}

            {/* Option B */}
            {game.phase === 'voting' ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => onCastVote('B')}
                aria-pressed={myVote === 'B'}
                className={`min-h-[168px] p-4 sm:p-5 rounded-2xl text-right flex flex-col justify-between gap-4 border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                  myVote === 'B'
                    ? 'bg-sky-400/15 border-sky-400 text-white'
                    : 'bg-[#0F1117] border-white/[0.09] hover:border-sky-400/50 hover:bg-[#171A23] text-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="font-display font-extrabold text-xs sm:text-sm text-sky-300">
                    الخيار ب
                  </span>
                  {myVote === 'B' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-200">
                      <Check className="w-4 h-4 stroke-[2.75]" />
                      <span>اختيارك</span>
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">اضغط للاختيار</span>
                  )}
                </div>
                <p className="font-display font-bold text-base sm:text-lg text-white leading-relaxed">
                  {game.currentQuestion.optionB}
                </p>
              </motion.button>
            ) : (
              <div
                className={`p-4 rounded-2xl border space-y-3 ${
                  result?.majorityChoice === 'B'
                    ? 'bg-sky-400/10 border-sky-400/50'
                    : 'bg-[#0F1117] border-white/[0.08]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display font-extrabold text-xs sm:text-sm text-sky-300">
                      الخيار ب
                    </span>
                    {result?.majorityChoice === 'B' && (
                      <Crown className="w-4 h-4 text-sky-300" />
                    )}
                  </div>
                  <span className="font-mono font-extrabold text-xl text-sky-300 tabular-nums">
                    {result?.percentB ?? 0}%
                  </span>
                </div>
                <p className="font-display font-bold text-sm sm:text-base text-white leading-relaxed">
                  {game.currentQuestion.optionB}
                </p>
                <div className="h-2.5 rounded-full bg-[#15171E] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${result?.percentB ?? 0}%` }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full bg-sky-400 rounded-full"
                  />
                </div>
                <OptionVoterBadges voters={votersBPlayers} compact />
              </div>
            )}
          </div>

          {/* Waiting Footer (Active Voting) */}
          {game.phase === 'voting' && (
            <div className="pt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06]">
              <p className="text-xs sm:text-sm text-slate-300">
                {myVote
                  ? 'تم تسجيل صوتك! يمكنك تغييره قبل انتهاء الوقت.'
                  : hasTimer
                    ? 'تُكشف النتيجة تلقائياً فور تصويت الجميع أو انتهاء الوقت.'
                    : 'تُكشف النتيجة تلقائياً فور تصويت الجميع أو بقرار الهوست.'}
              </p>

              {isHost && !hasTimer && (
                <button
                  type="button"
                  onClick={onRevealRound}
                  className="min-h-[38px] px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-bold text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  كشف النتيجة الآن
                </button>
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
          {isResults && result && (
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
                    {myPointsEarned > 0
                      ? result.majorityChoice === 'tie'
                        ? 'تعادل متوازن! كسبت نقاط الجولة'
                        : 'أحسنت! اختيارك وافق الأغلبية'
                      : !myVote
                        ? 'انتهى الوقت قبل إرسال صوتك'
                        : 'اختيارك خالف الأغلبية — وقت النقاش!'}
                  </div>
                </div>
                <div className="font-display font-extrabold text-sm sm:text-base tabular-nums text-amber-300">
                  {myPointsEarned > 0 ? `+${myPointsEarned} نقطة` : '0 نقطة'}
                </div>
              </div>

              {/* Players Choices Breakdown */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
                  <span>نتائج اللاعبين في هذه الجولة</span>
                  <span>
                    {result.totalVotesCast} {result.totalVotesCast === 1 ? 'صوت' : 'أصوات'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 lg:max-h-[300px] lg:overflow-y-auto lg:pl-0.5">
                  {players.map((p) => {
                    const av = getAvatarById(p.avatarId);
                    const vote = game.votes[p.id];
                    const pts = result.pointsAwarded[p.id] ?? 0;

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
                            <div
                              className={`text-[11px] font-semibold ${
                                vote === 'A'
                                  ? 'text-amber-300'
                                  : vote === 'B'
                                    ? 'text-sky-300'
                                    : 'text-slate-500'
                              }`}
                            >
                              {vote === 'A'
                                ? 'اختار: الخيار أ'
                                : vote === 'B'
                                  ? 'اختار: الخيار ب'
                                  : 'لم يصوّت'}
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

              {/* Discussion Pause + Next Round CTA */}
              <div className="pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5">
                {autoAdvanceSec > 0 ? (
                  <span className="text-xs font-semibold text-amber-300 tabular-nums inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {isDiscussionPaused
                        ? 'العداد التلقائي متوقف للنقاش'
                        : isLastRound
                          ? `الانتقال للنتائج النهائية خلال ${autoNextSec} ث...`
                          : `الانتقال للسؤال التالي خلال ${autoNextSec} ث...`}
                    </span>
                  </span>
                ) : (
                  <span />
                )}

                {isHost ? (
                  <div className="flex items-center gap-2 flex-wrap">
                    {autoAdvanceSec > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          setIsDiscussionPaused((prev) => !prev);
                        }}
                        className="min-h-[42px] px-3.5 rounded-xl bg-[#0F1117] border border-white/10 hover:border-white/25 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {isDiscussionPaused ? (
                          <>
                            <Play className="w-3.5 h-3.5 text-amber-400" />
                            <span>تشغيل</span>
                          </>
                        ) : (
                          <>
                            <Pause className="w-3.5 h-3.5 text-amber-400" />
                            <span>إيقاف للنقاش</span>
                          </>
                        )}
                      </button>
                    )}

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => {
                        cancelAutoAdvance();
                        onNextRound();
                      }}
                      className="min-h-[46px] px-5 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-bold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>
                        {isLastRound
                          ? 'عرض النتائج النهائية'
                          : autoAdvanceSec > 0
                            ? 'السؤال التالي الآن'
                            : 'السؤال التالي'}
                      </span>
                      <ArrowLeft className="w-4 h-4" />
                    </motion.button>
                  </div>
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
              {rankedPlayers.map((p, index) => {
                const avatar = getAvatarById(p.avatarId);
                const score = game.matchScores[p.id] ?? 0;
                const voted = game.votes[p.id] === 'A' || game.votes[p.id] === 'B';
                const matches = game.majorityMatches[p.id] ?? 0;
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
                          {game.phase === 'voting' ? (
                            <span className={voted ? 'text-emerald-400' : 'text-slate-500'}>
                              {voted ? 'صوّت' : 'يفكر...'}
                            </span>
                          ) : (
                            <span className="tabular-nums">أغلبية ×{matches}</span>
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
