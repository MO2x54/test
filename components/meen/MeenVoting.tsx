import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  Clock,
  SkipForward,
  Trophy,
  UserX,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import { getBotDifficultyLabel } from '../../lib/botEngine';
import { MEEN_SKIP_VOTE_VALUE } from '../../lib/meenEngine';
import { isPlayerOffline } from '../../lib/playerPresence';
import type { ConnectionMode, MeenGameState, Player } from '../../types/game';

interface MeenVotingProps {
  roomCode: string;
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
  roomCode,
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
  const [now, setNow] = useState(() => Date.now());
  const autoRevealedRef = useRef(false);

  const hasTimer = Boolean(game.votingEndsAt);
  const totalMs = Math.max(1000, (game.votingDurationSec || 30) * 1000);
  const remainingMs =
    hasTimer && game.votingEndsAt
      ? Math.max(0, Math.min(totalMs, game.votingEndsAt - now))
      : 0;
  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const progressRatio = hasTimer ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
  const isUrgent = hasTimer && remainingSeconds <= 5;

  useCountdownSound(remainingSeconds, hasTimer);

  useEffect(() => {
    autoRevealedRef.current = false;
    if (!game.votingEndsAt) return;

    const tick = () => {
      const currentNow = Date.now();
      setNow(currentNow);
      const left = Math.max(0, game.votingEndsAt! - currentNow);
      if (left === 0 && isHost && !autoRevealedRef.current) {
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

  const playerIdSet = useMemo(() => new Set(players.map((p) => p.id)), [players]);
  const activeVoters = useMemo(() => {
    const connected = players.filter((p) => p.isBot || !isPlayerOffline(p));
    return connected.length > 0 ? connected : players;
  }, [players]);
  const votedCount = activeVoters.filter((p) => {
    const v = game.votes[p.id];
    return Boolean(v && (v === MEEN_SKIP_VOTE_VALUE || playerIdSet.has(v)));
  }).length;
  const everyoneVoted = activeVoters.length > 0 && votedCount === activeVoters.length;

  useEffect(() => {
    if (!isHost || !everyoneVoted || autoRevealedRef.current) return;
    autoRevealedRef.current = true;
    onRevealRound();
  }, [everyoneVoted, isHost, onRevealRound]);

  const leaderboard = useMemo(() => {
    return [...players].sort((a, b) => {
      const diff = (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
      if (diff !== 0) return diff;
      return a.joinedAt - b.joinedAt;
    });
  }, [players, game.matchScores]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start"
    >
      {/* Main Question & Player Ballot (Right column in RTL on desktop) */}
      <section className="lg:col-span-7 rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-4">
        {/* Timer & Vote Progress */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs sm:text-sm tabular-nums">
            <span className="text-slate-400">
              تم التصويت: <strong className="text-white">{votedCount}</strong> / {activeVoters.length}
            </span>
            {hasTimer ? (
              <span
                className={`inline-flex items-center gap-1.5 font-mono font-bold ${
                  isUrgent ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>{remainingSeconds} ثانية</span>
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

        {/* Question Display Showcase */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#0F1117] border border-white/[0.07] text-center space-y-1.5">
          <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white leading-snug [text-wrap:balance]">
            {game.currentQuestion.text}
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-400">
            {isMyVoteSkipped
              ? 'اخترت تخطي التصويت — يمكنك التراجع واختيار لاعب قبل كشف النتائج.'
              : myVotedPlayer
                ? `اخترت ${myVotedPlayer.name} — يمكنك تغيير اختيارك قبل كشف النتائج.`
                : 'اختر أكثر لاعب ينطبق عليه السؤال (التصويت سري حتى انتهاء الوقت).'}
          </p>
        </div>

        {/* Player Selection Grid */}
        <div
          className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3"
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
                whileTap={{ scale: 0.97 }}
                onClick={() => onCastVote(player.id)}
                className={`relative min-h-[96px] p-3.5 rounded-2xl flex flex-col items-center justify-center gap-2 text-center border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                  isSelected
                    ? 'bg-[#C81E2B]/18 border-[#E12D39] text-white'
                    : 'bg-[#0F1117] border-white/[0.08] text-slate-200 hover:border-amber-400/50 hover:bg-[#171A23]'
                }`}
              >
                {isSelected && (
                  <div className="absolute top-2 left-2 w-5 h-5 rounded-full bg-[#C81E2B] text-white flex items-center justify-center">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                )}

                <div
                  className={`w-10 h-10 rounded-xl ${avatar.bgClass} border border-white/10 flex items-center justify-center text-xl select-none`}
                  aria-hidden="true"
                >
                  {avatar.emoji}
                </div>

                <div className="space-y-0.5 max-w-full">
                  <p className="font-display font-bold text-xs sm:text-sm truncate px-1">
                    {player.name}
                  </p>
                  {isSelf && (
                    <p className="text-[10px] text-amber-300/90">أنت</p>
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
            whileTap={{ scale: 0.97 }}
            onClick={() => onCastVote(MEEN_SKIP_VOTE_VALUE)}
            className={`relative min-h-[96px] p-3.5 rounded-2xl flex flex-col items-center justify-center gap-2 text-center border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
              isMyVoteSkipped
                ? 'bg-[#C81E2B]/18 border-[#E12D39] text-white'
                : 'bg-[#0F1117]/90 border-dashed border-white/20 text-slate-300 hover:border-amber-400/45 hover:bg-[#171A23]'
            }`}
          >
            {isMyVoteSkipped && (
              <div className="absolute top-2 left-2 w-5 h-5 rounded-full bg-[#C81E2B] text-white flex items-center justify-center">
                <Check className="w-3 h-3 stroke-[3]" />
              </div>
            )}

            <div
              className="w-10 h-10 rounded-xl bg-slate-800/90 border border-white/10 flex items-center justify-center text-amber-300 select-none"
              aria-hidden="true"
            >
              <UserX className="w-5 h-5" />
            </div>

            <div className="space-y-0.5 max-w-full">
              <p className="font-display font-bold text-xs sm:text-sm truncate px-1">
                تخطي / لا أختار
              </p>
              <p className="text-[10px] text-slate-400">امتناع عن التصويت</p>
            </div>
          </motion.button>
        </div>

        {/* Footer Controls */}
        <div className="pt-2.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.06]">
          <p className="text-xs text-slate-400">
            تُكشف النتائج تلقائياً فور تصويت الجميع أو انتهاء الوقت.
          </p>

          {isHost && (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => void onSkipRound()}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#0F1117] border border-white/10 hover:border-amber-400/40 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5 text-amber-400" />
                <span>تخطي السؤال</span>
              </button>
              {!hasTimer && (
                <button
                  type="button"
                  onClick={onRevealRound}
                  className="min-h-[38px] px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-bold text-amber-300 transition-colors cursor-pointer"
                >
                  كشف النتيجة الآن
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Live Leaderboard & Secret Voting Status (Left column in RTL on desktop) */}
      <aside className="lg:col-span-5 rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>لوحة الترتيب</span>
          </h3>
          <span className="text-xs text-slate-400 tabular-nums">
            غرفة {roomCode}
          </span>
        </div>

        <div className="space-y-2 max-h-[440px] overflow-y-auto pl-0.5">
          {leaderboard.map((p, index) => {
            const avatar = getAvatarById(p.avatarId);
            const score = game.matchScores[p.id] ?? 0;
            const voteTarget = game.votes[p.id];
            const skipped = voteTarget === MEEN_SKIP_VOTE_VALUE;
            const done = Boolean(voteTarget && !skipped && playerIdSet.has(voteTarget));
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
                      <span
                        className={
                          skipped
                            ? 'text-amber-300'
                            : done
                              ? 'text-emerald-400'
                              : 'text-slate-500'
                        }
                      >
                        {skipped ? 'تخطى' : done ? 'صوّت' : 'يفكر...'}
                      </span>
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
    </motion.div>
  );
}
