import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  SkipForward,
  Sparkles,
  UserX,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { getMeenConcreteCategoryLabel } from '../../data/meenQuestions';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import { MEEN_SKIP_VOTE_VALUE } from '../../lib/meenEngine';
import type { ConnectionMode, MeenGameState, Player } from '../../types/game';

interface MeenVotingProps {
  game: MeenGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  mode: ConnectionMode;
  onCastVote: (targetPlayerId: string) => void;
  onRevealRound: () => void;
  onSkipRound: () => Promise<void> | void;
  onSimulateDemoVotes?: () => void;
}

export function MeenVoting({
  game,
  players,
  currentPlayerId,
  isHost,
  mode: _mode,
  onCastVote,
  onRevealRound,
  onSkipRound,
  onSimulateDemoVotes: _onSimulateDemoVotes,
}: MeenVotingProps) {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    if (!game.votingEndsAt) return game.votingDurationSec;
    return Math.max(0, Math.ceil((game.votingEndsAt - Date.now()) / 1000));
  });
  const autoRevealedRef = useRef(false);

  useCountdownSound(remainingSeconds, Boolean(game.votingEndsAt));

  useEffect(() => {
    autoRevealedRef.current = false;

    const tick = () => {
      if (!game.votingEndsAt) {
        setRemainingSeconds(game.votingDurationSec);
        return;
      }
      const next = Math.max(0, Math.ceil((game.votingEndsAt - Date.now()) / 1000));
      setRemainingSeconds(next);

      if (next === 0 && isHost && !autoRevealedRef.current) {
        autoRevealedRef.current = true;
        onRevealRound();
      }
    };

    tick();
    const interval = window.setInterval(tick, 200);
    return () => window.clearInterval(interval);
  }, [
    game.roundNumber,
    game.currentQuestion.id,
    game.votingDurationSec,
    game.votingEndsAt,
    isHost,
    onRevealRound,
  ]);

  const myVoteTargetId = game.votes[currentPlayerId] ?? null;
  const isMyVoteSkipped = myVoteTargetId === MEEN_SKIP_VOTE_VALUE;
  const myVotedPlayer =
    myVoteTargetId && !isMyVoteSkipped
      ? players.find((p) => p.id === myVoteTargetId)
      : null;
  const playerIdSet = new Set(players.map((p) => p.id));
  const votedCount = players.filter((p) => {
    const v = game.votes[p.id];
    return Boolean(v && (v === MEEN_SKIP_VOTE_VALUE || playerIdSet.has(v)));
  }).length;
  const everyoneVoted = players.length > 0 && votedCount === players.length;

  useEffect(() => {
    if (!isHost || !everyoneVoted || autoRevealedRef.current) return;
    autoRevealedRef.current = true;
    onRevealRound();
  }, [everyoneVoted, isHost, onRevealRound]);

  const hasTimer = Boolean(game.votingEndsAt);
  const progressRatio =
    hasTimer && game.votingDurationSec > 0
      ? Math.min(1, remainingSeconds / game.votingDurationSec)
      : 0;
  const isUrgent = hasTimer && remainingSeconds <= 7;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* Question Spotlight Card */}
      <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-6 sm:p-8 space-y-5 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-amber-300 tabular-nums">
          <Sparkles className="w-4 h-4" />
          <span>
            الجولة {game.roundNumber} من {game.totalRounds}
          </span>
          <span aria-hidden="true">·</span>
          <span>{getMeenConcreteCategoryLabel(game.currentQuestion.category)}</span>
        </div>

        <h2 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-4xl text-white leading-[1.35] max-w-3xl mx-auto [text-wrap:balance]">
          {game.currentQuestion.text}
        </h2>

        {/* Synced Countdown Bar or Untimed Status */}
        {hasTimer ? (
          <div className="max-w-md mx-auto space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs sm:text-sm tabular-nums">
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  isUrgent ? 'text-rose-300' : 'text-slate-300'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>{isUrgent ? 'ثوانٍ أخيرة!' : 'وقت التصويت'}</span>
              </span>
              <span
                dir="ltr"
                className={`font-mono font-bold text-base ${
                  isUrgent ? 'text-rose-300' : 'text-amber-300'
                }`}
              >
                00:{String(remainingSeconds).padStart(2, '0')}
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-[#0F1117] overflow-hidden">
              <div
                className={`h-full rounded-full transition-transform duration-200 origin-right ${
                  isUrgent ? 'bg-rose-400' : 'bg-amber-400'
                }`}
                style={{ transform: `scaleX(${progressRatio})` }}
              />
            </div>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#0F1117] border border-white/[0.08] text-xs font-semibold text-amber-300">
            <Clock className="w-3.5 h-3.5" />
            <span>بدون مؤقت</span>
          </div>
        )}

        {isHost && (
          <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => void onSkipRound()}
              className="min-h-[38px] px-4 rounded-xl bg-[#0F1117] border border-white/10 hover:border-amber-400/50 text-xs font-bold text-slate-200 hover:text-amber-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5 text-amber-400" />
              <span>تخطي السؤال</span>
            </button>
          </div>
        )}
      </section>

      {/* Voting Area + Live Status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Player Selection Grid */}
        <section className="lg:col-span-8 rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
            <h3 className="font-display font-bold text-lg text-white">
              اختار أكتر واحد ينطبق عليه السؤال
            </h3>
            <span className="text-xs text-slate-400">
              {isMyVoteSkipped
                ? 'اخترت تخطي التصويت — يمكنك التراجع واختيار لاعب قبل كشف النتائج'
                : myVotedPlayer
                  ? `اخترت ${myVotedPlayer.name} — تقدر تغير اختيارك أو تختار تخطي قبل كشف النتائج`
                  : 'تقدر تصوّت لأي لاعب، لنفسك، أو تختار تخطي / لا أختار'}
            </span>
          </div>

          <div
            className="grid grid-cols-2 sm:grid-cols-3 gap-3"
            role="radiogroup"
            aria-label="اختيار اللاعب للتصويت"
          >
            {players.map((player) => {
              const avatar = getAvatarById(player.avatarId);
              const isSelected = myVoteTargetId === player.id;
              const isSelf = player.id === currentPlayerId;

              return (
                <motion.button
                  key={player.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onCastVote(player.id)}
                  className={`relative min-h-[108px] p-4 rounded-2xl flex flex-col items-center justify-center gap-2.5 text-center transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                    isSelected
                      ? 'bg-[#C81E2B]/18 border-2 border-[#E12D39] text-white shadow-md shadow-[#C81E2B]/20'
                      : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25 hover:bg-[#171A23]'
                  }`}
                >
                  {isSelected && (
                    <div className="absolute top-2.5 left-2.5 w-6 h-6 rounded-full bg-[#C81E2B] text-white flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  )}

                  <div
                    className={`w-12 h-12 rounded-2xl ${avatar.bgClass} border border-white/10 flex items-center justify-center text-2xl select-none`}
                    aria-hidden="true"
                  >
                    {avatar.emoji}
                  </div>

                  <div className="space-y-0.5 max-w-full">
                    <p className="font-display font-bold text-sm sm:text-base truncate px-1">
                      {player.name}
                    </p>
                    {isSelf && (
                      <p className="text-[11px] text-amber-300/90">أنت</p>
                    )}
                  </div>
                </motion.button>
              );
            })}

            {/* Individual Abstain / Skip Option */}
            <motion.button
              type="button"
              role="radio"
              aria-checked={isMyVoteSkipped}
              whileTap={{ scale: 0.96 }}
              onClick={() => onCastVote(MEEN_SKIP_VOTE_VALUE)}
              className={`relative min-h-[108px] p-4 rounded-2xl flex flex-col items-center justify-center gap-2.5 text-center transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                isMyVoteSkipped
                  ? 'bg-[#C81E2B]/18 border-2 border-[#E12D39] text-white shadow-md shadow-[#C81E2B]/20'
                  : 'bg-[#0F1117]/90 border border-dashed border-white/20 text-slate-300 hover:border-amber-400/45 hover:bg-[#171A23]'
              }`}
            >
              {isMyVoteSkipped && (
                <div className="absolute top-2.5 left-2.5 w-6 h-6 rounded-full bg-[#C81E2B] text-white flex items-center justify-center">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </div>
              )}

              <div
                className="w-12 h-12 rounded-2xl bg-slate-800/90 border border-white/10 flex items-center justify-center text-amber-300 select-none"
                aria-hidden="true"
              >
                <UserX className="w-5 h-5" />
              </div>

              <div className="space-y-0.5 max-w-full">
                <p className="font-display font-bold text-sm sm:text-base truncate px-1">
                  تخطي / لا أختار
                </p>
                <p className="text-[11px] text-slate-400">امتناع عن التصويت</p>
              </div>
            </motion.button>
          </div>
        </section>

        {/* Live Voting Progress (Secret Ballot — No Leaks) */}
        <section className="lg:col-span-4 rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display font-bold text-lg text-white">حالة التصويت</h3>
            <span className="text-sm text-amber-300 font-semibold tabular-nums">
              {votedCount} / {players.length} صوّت
            </span>
          </div>

          <ul className="divide-y divide-white/[0.06]">
            {players.map((player) => {
              const avatar = getAvatarById(player.avatarId);
              const voteTarget = game.votes[player.id];
              const skipped = voteTarget === MEEN_SKIP_VOTE_VALUE;
              const done = Boolean(voteTarget && !skipped && playerIdSet.has(voteTarget));
              return (
                <li
                  key={player.id}
                  className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl ${avatar.bgClass} flex items-center justify-center text-lg shrink-0`}
                      aria-hidden="true"
                    >
                      {avatar.emoji}
                    </div>
                    <span className="font-semibold text-white text-sm truncate">
                      {player.name}
                    </span>
                  </div>

                  {skipped ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 shrink-0">
                      <SkipForward className="w-3.5 h-3.5" />
                      <span>تخطى</span>
                    </span>
                  ) : done ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>صوّت</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-400 shrink-0">
                      <Clock className="w-3.5 h-3.5" />
                      <span>بيفكر...</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>

          <p className="text-xs text-slate-400 text-center pt-2 border-t border-white/[0.07]">
            تُكشف النتائج تلقائياً فور تصويت الجميع أو انتهاء الوقت.
          </p>
        </section>
      </div>
    </motion.div>
  );
}
