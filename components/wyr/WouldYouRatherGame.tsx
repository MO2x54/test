import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Pause,
  Play,
  PlusCircle,
  Scale,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { getWyrCategoryLabel } from '../../data/wyrQuestions';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import { sound } from '../../lib/sound';
import {
  haveAllActiveWyrPlayersVoted,
  WYR_MAJORITY_POINTS,
  WYR_TIE_POINTS,
} from '../../lib/wyrEngine';
import type { Player, RoomState, WyrChoice } from '../../types/game';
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

function formatSec(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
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
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [isDiscussionPaused, setIsDiscussionPaused] = useState<boolean>(false);

  const autoRevealedRoundRef = useRef<number | null>(null);

  const {
    autoAdvanceSec,
    remainingSec: autoNextSec,
    cancelAutoAdvance,
  } = useAutoAdvance({
    active: game?.phase === 'round-results',
    isHost,
    roundKey: game?.roundNumber ?? 0,
    autoAdvanceSec: game?.autoAdvanceSec,
    paused: isDiscussionPaused,
    onAdvance: onNextRound,
  });

  // Reset per-round refs & discussion pause state cleanly
  useEffect(() => {
    if (!game) return;
    if (game.phase === 'voting') {
      autoRevealedRoundRef.current = null;
      setIsDiscussionPaused(false);
    } else if (game.phase === 'round-results') {
      sound.roundEnd();
      setIsDiscussionPaused(false);
    }
  }, [game?.phase, game?.roundNumber]);

  useCountdownSound(remainingSec, game?.phase === 'voting' && Boolean(game?.votingEndsAt));

  // Synced voting timer
  useEffect(() => {
    if (!game || game.phase !== 'voting' || !game.votingEndsAt) {
      setRemainingSec(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.ceil((game.votingEndsAt! - Date.now()) / 1000));
      setRemainingSec(diff);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [game?.phase, game?.votingEndsAt]);

  // Host disconnect-resilience: if a player leaves mid-voting and all remaining players already voted -> reveal immediately
  useEffect(() => {
    if (!game || !isHost || game.phase !== 'voting') return;
    if (autoRevealedRoundRef.current === game.roundNumber) return;
    if (haveAllActiveWyrPlayersVoted(room.players, game.votes)) {
      autoRevealedRoundRef.current = game.roundNumber;
      onRevealRound();
    }
  }, [game, isHost, onRevealRound, players.length, room.players]);

  // Host timer expiry auto-reveal
  useEffect(() => {
    if (!game || !isHost || game.phase !== 'voting' || !game.votingEndsAt) return;
    if (remainingSec > 0) return;
    if (autoRevealedRoundRef.current === game.roundNumber) return;

    const timer = window.setTimeout(() => {
      if (autoRevealedRoundRef.current === game.roundNumber) return;
      autoRevealedRoundRef.current = game.roundNumber;
      onRevealRound();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [game, isHost, onRevealRound, remainingSec]);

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

  const myVote = game.votes[currentPlayerId] ?? null;
  const activeVotedCount = players.filter(
    (p) => game.votes[p.id] === 'A' || game.votes[p.id] === 'B',
  ).length;
  const hasTimer = Boolean(game.votingEndsAt);
  const isUrgent = hasTimer && remainingSec <= 5 && remainingSec > 0;
  const isLastRound = game.roundNumber >= game.totalRounds;
  const result = game.roundResult;

  const questionCategoryLabel =
    game.currentQuestion.category === 'custom' && game.currentQuestion.authorName
      ? `سؤال من ${game.currentQuestion.authorName}`
      : getWyrCategoryLabel(game.currentQuestion.category);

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
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display font-extrabold text-lg sm:text-xl text-white">
              لو خُيّرت
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums flex-wrap">
              <span>غرفة {room.code}</span>
              <span aria-hidden="true">·</span>
              <span>
                الجولة {game.roundNumber} من {game.totalRounds}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300 font-semibold">{questionCategoryLabel}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {game.phase !== 'final-results' && (
            <button
              type="button"
              onClick={() => {
                sound.click();
                setShowCustomForm((prev) => !prev);
              }}
              className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                showCustomForm
                  ? 'bg-amber-400/15 border border-amber-400 text-amber-200'
                  : 'bg-[#0F1117] border border-white/10 hover:border-amber-400/40 text-slate-200'
              }`}
            >
              {showCustomForm ? (
                <>
                  <X className="w-4 h-4" />
                  <span>إغلاق الإضافة</span>
                </>
              ) : (
                <>
                  <PlusCircle className="w-4 h-4 text-amber-400" />
                  <span>أضف سؤالاً</span>
                </>
              )}
            </button>
          )}
        </div>
      </header>

      {/* Optional Mid-Session Custom Question Drawer */}
      <AnimatePresence initial={false}>
        {showCustomForm && game.phase !== 'final-results' && (
          <motion.section
            key="mid-session-custom-wyr"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="rounded-3xl bg-[#15171E] border border-amber-400/30 p-5"
          >
            <WyrCustomQuestionForm
              customQuestions={room.customWyrQuestions ?? []}
              onAddQuestion={onAddCustomQuestion}
              compact
            />
          </motion.section>
        )}
      </AnimatePresence>

      {/* Active Phase Content */}
      <AnimatePresence mode="wait">
        {/* ==================== PHASE 1: VOTING ==================== */}
        {game.phase === 'voting' && (
          <motion.div
            key={`wyr-vote-${game.roundNumber}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            {/* Question Lead + Countdown */}
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-amber-300 tabular-nums">
                  السؤال {game.roundNumber} من {game.totalRounds} · صوّت سراً
                </p>
                <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
                  لو خُيّرت بين...
                </h2>
                <p className="text-xs sm:text-sm text-slate-400">
                  لن تُكشف النسب أو اختيارات أصحابك إلا بعد انتهاء التصويت.
                </p>
              </div>

              {hasTimer ? (
                <div
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl border self-start sm:self-center shrink-0 tabular-nums transition-colors ${
                    isUrgent
                      ? 'bg-rose-500/15 border-rose-400/45 text-rose-200'
                      : 'bg-[#0F1117] border-white/[0.08] text-amber-300'
                  }`}
                >
                  <Clock className="w-4 h-4 shrink-0" />
                  <span dir="ltr" className="font-mono font-bold text-lg">
                    {formatSec(remainingSec)}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl border bg-[#0F1117] border-white/[0.08] text-amber-300 self-start sm:self-center shrink-0">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-bold">بدون مؤقت</span>
                </div>
              )}
            </section>

            {/* Two Distinct Choice Cards (A vs B) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 relative">
              {/* Option A */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={() => onCastVote('A')}
                aria-pressed={myVote === 'A'}
                className={`min-h-[190px] sm:min-h-[220px] p-6 sm:p-8 rounded-3xl text-right flex flex-col justify-between gap-5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                  myVote === 'A'
                    ? 'bg-amber-400/15 border-2 border-amber-400 shadow-lg shadow-amber-500/15'
                    : 'bg-[#15171E] border border-white/[0.09] hover:border-amber-400/50'
                }`}
              >
                <div className="flex items-center justify-between gap-3 w-full">
                  <span className="font-display font-extrabold text-sm text-amber-300">
                    الخيار أ
                  </span>
                  {myVote === 'A' ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
                      <Check className="w-4 h-4 stroke-[2.75]" />
                      <span>تم اختيارك</span>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">اضغط للاختيار</span>
                  )}
                </div>

                <p className="font-display font-bold text-xl sm:text-2xl text-white leading-relaxed text-balance">
                  {game.currentQuestion.optionA}
                </p>
              </motion.button>

              {/* Option B */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={() => onCastVote('B')}
                aria-pressed={myVote === 'B'}
                className={`min-h-[190px] sm:min-h-[220px] p-6 sm:p-8 rounded-3xl text-right flex flex-col justify-between gap-5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                  myVote === 'B'
                    ? 'bg-sky-400/15 border-2 border-sky-400 shadow-lg shadow-sky-500/15'
                    : 'bg-[#15171E] border border-white/[0.09] hover:border-sky-400/50'
                }`}
              >
                <div className="flex items-center justify-between gap-3 w-full">
                  <span className="font-display font-extrabold text-sm text-sky-300">
                    الخيار ب
                  </span>
                  {myVote === 'B' ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-200">
                      <Check className="w-4 h-4 stroke-[2.75]" />
                      <span>تم اختيارك</span>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">اضغط للاختيار</span>
                  )}
                </div>

                <p className="font-display font-bold text-xl sm:text-2xl text-white leading-relaxed text-balance">
                  {game.currentQuestion.optionB}
                </p>
              </motion.button>
            </div>

            {/* Live Participation Strip (WITHOUT spoiling A vs B!) */}
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-sm font-semibold text-slate-200 tabular-nums">
                  حالة التصويت:{' '}
                  <span className="text-amber-300">
                    {activeVotedCount} من {players.length}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs text-slate-400">
                    {hasTimer
                      ? 'تُكشف النتيجة تلقائياً فور تصويت الجميع أو انتهاء الوقت.'
                      : 'تُكشف النتيجة فور تصويت الجميع أو بأمر صاحب الغرفة.'}
                  </span>
                  {isHost && !hasTimer && (
                    <button
                      type="button"
                      onClick={onRevealRound}
                      className="min-h-[36px] px-3.5 rounded-xl bg-amber-400/15 border border-amber-400/35 hover:bg-amber-400/25 text-xs font-bold text-amber-200 transition-colors cursor-pointer"
                    >
                      كشف النتيجة الآن
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {players.map((p) => {
                  const av = getAvatarById(p.avatarId);
                  const voted = game.votes[p.id] === 'A' || game.votes[p.id] === 'B';
                  return (
                    <div
                      key={p.id}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium ${
                        voted
                          ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-200'
                          : 'bg-[#0F1117] border-white/[0.06] text-slate-400'
                      }`}
                    >
                      <span aria-hidden="true">{av.emoji}</span>
                      <span>{p.name}</span>
                      {p.isBot && (
                        <Bot className="w-3 h-3 text-amber-300 shrink-0" aria-label="بوت" />
                      )}
                      {voted ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Clock className="w-3 h-3 text-slate-500 shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </motion.div>
        )}

        {/* ==================== PHASE 2: ROUND RESULTS ==================== */}
        {game.phase === 'round-results' && result && (
          <motion.div
            key={`wyr-results-${game.roundNumber}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="space-y-6"
          >
            {/* Majority Summary Banner */}
            <section className="rounded-3xl bg-[#15171E] border border-amber-400/30 p-5 sm:p-6 text-center space-y-2">
              <p className="text-xs font-semibold text-amber-300 tabular-nums">
                نتائج الجولة {game.roundNumber} من {game.totalRounds} · {result.totalVotesCast}{' '}
                {result.totalVotesCast === 1 ? 'صوت' : 'أصوات'}
              </p>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
                {result.majorityChoice === 'A'
                  ? 'الأغلبية اختارت: الخيار أ!'
                  : result.majorityChoice === 'B'
                    ? 'الأغلبية اختارت: الخيار ب!'
                    : result.majorityChoice === 'tie'
                      ? 'تعادل تام بين الخيارين! ٥٠ / ٥٠'
                      : 'لم يُسجل أي تصويت في هذه الجولة'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                {result.majorityChoice === 'tie'
                  ? `حصل كل من صوّت على +${WYR_TIE_POINTS} نقطة للتعادل المتوازن.`
                  : result.majorityChoice
                    ? `حصل كل من وافق اختيار الأغلبية على +${WYR_MAJORITY_POINTS} نقطة.`
                    : 'استعدوا للتصويت في السؤال التالي!'}
              </p>
            </section>

            {/* Split Results Comparison */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {/* Option A Breakdown */}
              <section
                className={`rounded-3xl p-5 sm:p-6 space-y-4 border ${
                  result.majorityChoice === 'A'
                    ? 'bg-amber-400/10 border-amber-400/50'
                    : 'bg-[#15171E] border-white/[0.08]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-extrabold text-sm text-amber-300">
                      الخيار أ
                    </span>
                    {result.majorityChoice === 'A' && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-200">
                        <Crown className="w-4 h-4 text-amber-400" />
                        <span>الأغلبية</span>
                      </span>
                    )}
                  </div>
                  <span className="font-mono font-extrabold text-2xl text-amber-300 tabular-nums">
                    {result.percentA}%
                  </span>
                </div>

                <p className="font-display font-bold text-lg text-white leading-relaxed">
                  {game.currentQuestion.optionA}
                </p>

                {/* Percentage Bar */}
                <div className="h-3 rounded-full bg-[#0F1117] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${result.percentA}%` }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full bg-amber-400 rounded-full"
                  />
                </div>

                <div className="space-y-2 pt-2 border-t border-white/[0.07]">
                  <p className="text-xs text-slate-400 tabular-nums">
                    اختاره {result.countA} {result.countA === 1 ? 'لاعب' : 'لاعبين'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {result.votersA.length === 0 ? (
                      <span className="text-xs text-slate-500">لا أحد اختار هذا الخيار</span>
                    ) : (
                      result.votersA.map((id) => {
                        const p = room.players[id];
                        if (!p) return null;
                        const av = getAvatarById(p.avatarId);
                        const pts = result.pointsAwarded[id] ?? 0;
                        return (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#0F1117] border border-white/[0.07] text-xs text-slate-100 font-medium"
                          >
                            <span aria-hidden="true">{av.emoji}</span>
                            <span>{p.name}</span>
                            {pts > 0 && (
                              <span className="text-emerald-300 font-mono font-bold tabular-nums">
                                +{pts}
                              </span>
                            )}
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
              </section>

              {/* Option B Breakdown */}
              <section
                className={`rounded-3xl p-5 sm:p-6 space-y-4 border ${
                  result.majorityChoice === 'B'
                    ? 'bg-sky-400/10 border-sky-400/50'
                    : 'bg-[#15171E] border-white/[0.08]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-extrabold text-sm text-sky-300">
                      الخيار ب
                    </span>
                    {result.majorityChoice === 'B' && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-200">
                        <Crown className="w-4 h-4 text-sky-300" />
                        <span>الأغلبية</span>
                      </span>
                    )}
                  </div>
                  <span className="font-mono font-extrabold text-2xl text-sky-300 tabular-nums">
                    {result.percentB}%
                  </span>
                </div>

                <p className="font-display font-bold text-lg text-white leading-relaxed">
                  {game.currentQuestion.optionB}
                </p>

                {/* Percentage Bar */}
                <div className="h-3 rounded-full bg-[#0F1117] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${result.percentB}%` }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full bg-sky-400 rounded-full"
                  />
                </div>

                <div className="space-y-2 pt-2 border-t border-white/[0.07]">
                  <p className="text-xs text-slate-400 tabular-nums">
                    اختاره {result.countB} {result.countB === 1 ? 'لاعب' : 'لاعبين'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {result.votersB.length === 0 ? (
                      <span className="text-xs text-slate-500">لا أحد اختار هذا الخيار</span>
                    ) : (
                      result.votersB.map((id) => {
                        const p = room.players[id];
                        if (!p) return null;
                        const av = getAvatarById(p.avatarId);
                        const pts = result.pointsAwarded[id] ?? 0;
                        return (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#0F1117] border border-white/[0.07] text-xs text-slate-100 font-medium"
                          >
                            <span aria-hidden="true">{av.emoji}</span>
                            <span>{p.name}</span>
                            {pts > 0 && (
                              <span className="text-emerald-300 font-mono font-bold tabular-nums">
                                +{pts}
                              </span>
                            )}
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
              </section>
            </div>

            {/* Discussion & Next Round Controls */}
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-white">وقت النقاش والضحك!</p>
                <p className="text-xs text-slate-400 tabular-nums">
                  {autoAdvanceSec > 0 ? (
                    isDiscussionPaused ? (
                      'العداد التلقائي متوقف — اضغط للمتابعة وقتما تشاء.'
                    ) : (
                      `الانتقال تلقائياً خلال ${autoNextSec} ثوانٍ${isHost ? ' (يمكنك الإيقاف أو المتابعة الآن)' : '...'}`
                    )
                  ) : isHost ? (
                    'الانتقال يدوي — اضغط للسؤال التالي عندما تكونوا جاهزين.'
                  ) : (
                    'ينتقل صاحب الغرفة للسؤال التالي فور انتهاء النقاش...'
                  )}
                </p>
              </div>

              {isHost && (
                <div className="flex items-center gap-2.5 flex-wrap">
                  {autoAdvanceSec > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        sound.click();
                        setIsDiscussionPaused((prev) => !prev);
                      }}
                      className="min-h-[46px] px-4 rounded-2xl bg-[#0F1117] border border-white/10 hover:border-white/25 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {isDiscussionPaused ? (
                        <>
                          <Play className="w-3.5 h-3.5 text-amber-400" />
                          <span>تشغيل العداد</span>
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
                    className="min-h-[48px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#C81E2B]/25 whitespace-nowrap shrink-0 cursor-pointer"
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
              )}
            </section>
          </motion.div>
        )}

        {/* ==================== PHASE 3: FINAL RESULTS ==================== */}
        {game.phase === 'final-results' && (
          <WinnerPodium
            key="wyr-final-results"
            title={
              rankedPlayers[0]
                ? `بطل الأغلبية: ${rankedPlayers[0].name}`
                : 'النتائج النهائية'
            }
            subtitle={`انتهت جميع الأسئلة (${game.totalRounds} جولات)`}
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
            lobbyLabel="الرجوع للوبي"
            waitingMessage="بانتظار صاحب الغرفة لبدء جولة جديدة أو الرجوع للوبي..."
            onPlayAgain={onRestartGame}
            onReturnToLobby={onReturnToLobby}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
