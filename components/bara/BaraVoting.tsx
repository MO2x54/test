import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Lock,
  Vote,
  WifiOff,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { isPlayerOffline } from '../../lib/playerPresence';
import { sound } from '../../lib/sound';
import type { BaraGameState, ConnectionMode, Player } from '../../types/game';

interface BaraVotingProps {
  game: BaraGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  mode: ConnectionMode;
  onCastVote: (targetPlayerId: string) => void;
  onFinalizeVoting: () => void;
  onSimulateDemoVotes?: () => void;
}

export function BaraVoting({
  game,
  players,
  currentPlayerId,
  isHost,
  mode: _mode,
  onCastVote,
  onFinalizeVoting,
  onSimulateDemoVotes: _onSimulateDemoVotes,
}: BaraVotingProps) {
  const [draftTargetId, setDraftTargetId] = useState<string | null>(null);
  const autoFinalizedRef = useRef(false);

  const myVoteTargetId = game.votes[currentPlayerId] ?? null;
  const hasVoted = Boolean(myVoteTargetId);
  const activeVoters = useMemo(() => {
    const connected = players.filter((p) => p.isBot || !isPlayerOffline(p));
    return connected.length > 0 ? connected : players;
  }, [players]);
  const voteCount = activeVoters.filter((p) => Boolean(game.votes[p.id])).length;
  const everyoneVoted = activeVoters.length > 0 && voteCount === activeVoters.length;
  const candidates = players.filter((p) => p.id !== currentPlayerId);

  useEffect(() => {
    if (!isHost || !everyoneVoted || autoFinalizedRef.current) return;
    autoFinalizedRef.current = true;
    onFinalizeVoting();
  }, [everyoneVoted, isHost, onFinalizeVoting]);

  const handleConfirmVote = () => {
    if (!draftTargetId || hasVoted) return;
    onCastVote(draftTargetId);
  };

  const myVotedPlayer = myVoteTargetId
    ? players.find((p) => p.id === myVoteTargetId)
    : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
    >
      {/* Secret Ballot Column */}
      <section className="lg:col-span-7 rounded-3xl bg-[#15171E] border border-white/[0.08] p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <Vote className="w-4 h-4" />
            <span>التصويت السري</span>
          </div>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
            في رأيك، مين برا السالفة؟
          </h2>
          <p className="text-sm text-slate-400">
            صوتك سري ولن يظهر لأي لاعب إلا بعد انتهاء التصويت.
          </p>
        </div>

        {hasVoted ? (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-6 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="font-display font-bold text-xl text-white">
              تم تسجيل صوتك بسرّية
            </h3>
            {myVotedPlayer && (
              <p className="text-sm text-slate-300">
                اخترت:{' '}
                <strong className="text-emerald-300">{myVotedPlayer.name}</strong>
              </p>
            )}
            <p className="text-xs text-slate-400">
              بانتظار بقية اللاعبين لإكمال التصويت...
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
              role="radiogroup"
              aria-label="اختيار اللاعب المشتبه به"
            >
              {candidates.map((player) => {
                const avatar = getAvatarById(player.avatarId);
                const selected = draftTargetId === player.id;
                return (
                  <motion.button
                    key={player.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      sound.click();
                      setDraftTargetId(player.id);
                    }}
                    className={`min-h-[64px] p-3.5 rounded-2xl flex items-center justify-between gap-3 text-right transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                      selected
                        ? 'bg-[#C81E2B]/18 border-2 border-[#E12D39] text-white'
                        : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl ${avatar.bgClass} flex items-center justify-center text-xl shrink-0`}
                        aria-hidden="true"
                      >
                        {avatar.emoji}
                      </div>
                      <span className="font-display font-bold text-base truncate">
                        {player.name}
                      </span>
                    </div>

                    {selected && (
                      <div className="w-7 h-7 rounded-full bg-[#C81E2B] text-white flex items-center justify-center shrink-0">
                        <Check className="w-4 h-4 stroke-[2.75]" />
                      </div>
                    )}
                  </motion.button>
                );
              })}
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={!draftTargetId}
              onClick={handleConfirmVote}
              className="w-full min-h-[54px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:bg-zinc-800 disabled:text-slate-400 text-white font-display font-extrabold text-base inline-flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#C81E2B]/25 cursor-pointer disabled:cursor-not-allowed"
            >
              <Check className="w-5 h-5" />
              <span>تأكيد التصويت</span>
            </motion.button>
          </div>
        )}
      </section>

      {/* Live Voting Status Column (No Vote Leakage!) */}
      <section className="lg:col-span-5 rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display font-bold text-lg text-white">حالة التصويت</h3>
          <span className="text-sm text-amber-300 font-semibold tabular-nums">
            {voteCount} / {activeVoters.length} صوّت
          </span>
        </div>

        <ul className="divide-y divide-white/[0.06]">
          {players.map((player) => {
            const avatar = getAvatarById(player.avatarId);
            const playerVoted = Boolean(game.votes[player.id]);
            const playerOffline = !player.isBot && isPlayerOffline(player);
            return (
              <li
                key={player.id}
                className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl ${avatar.bgClass} flex items-center justify-center text-lg shrink-0 ${
                      playerOffline ? 'opacity-65 grayscale-[35%]' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {avatar.emoji}
                  </div>
                  <span className="font-semibold text-white text-sm sm:text-base truncate">
                    {player.name}
                  </span>
                </div>

                {playerVoted ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>صوّت</span>
                  </span>
                ) : playerOffline ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300 shrink-0">
                    <WifiOff className="w-3.5 h-3.5" />
                    <span>غير متصل</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-400 shrink-0">
                    <Clock className="w-3.5 h-3.5" />
                    <span>لسه بيختار</span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        <div className="pt-4 border-t border-white/[0.07]">
          <p className="text-xs text-slate-400 text-center">
            تُكشف نتائج التصويت تلقائياً فور تصويت جميع اللاعبين.
          </p>
        </div>
      </section>
    </motion.div>
  );
}
