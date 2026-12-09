import { ArrowLeft, Clock, Crown, Sparkles, Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import { MEEN_POINTS_PER_VOTE, MEEN_SKIP_VOTE_VALUE } from '../../lib/meenEngine';
import type { MeenGameState, Player } from '../../types/game';
import { OptionVoterBadges } from '../OptionVoterBadges';

interface MeenRoundResultsProps {
  game: MeenGameState;
  players: Player[];
  hostId: string;
  isHost: boolean;
  onNextRound: () => void;
}

export function MeenRoundResults({
  game,
  players,
  hostId,
  isHost,
  onNextRound,
}: MeenRoundResultsProps) {
  const {
    autoAdvanceSec,
    remainingSec: autoAdvanceRemainingSec,
    cancelAutoAdvance,
  } = useAutoAdvance({
    active: game.phase === 'round-results' && Boolean(game.roundResult),
    isHost,
    roundKey: game.roundNumber,
    autoAdvanceSec: game.autoAdvanceSec,
    onAdvance: onNextRound,
  });

  const result = game.roundResult;
  if (!result) return null;

  const isLastRound = game.roundNumber >= game.totalRounds;
  const totalVotes = result.totalVotesCast;
  const winnerSet = new Set(result.winnerIds);
  const winners = players.filter((p) => winnerSet.has(p.id));

  // Map who voted for each target player and track abstain/skip voters
  const votersByTarget = new Map<string, Player[]>();
  const skippedVoters: Player[] = [];
  for (const player of players) {
    const targetId = game.votes[player.id];
    if (!targetId) continue;
    if (targetId === MEEN_SKIP_VOTE_VALUE) {
      skippedVoters.push(player);
      continue;
    }
    const list = votersByTarget.get(targetId) ?? [];
    list.push(player);
    votersByTarget.set(targetId, list);
  }

  const rankedPlayers = [...players].sort((a, b) => {
    const diff = (result.voteCounts[b.id] ?? 0) - (result.voteCounts[a.id] ?? 0);
    if (diff !== 0) return diff;
    return (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
  });

  const winnerPercent =
    totalVotes > 0 ? Math.round((result.maxVotes / totalVotes) * 100) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* Winner Spotlight Card */}
      <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-6 sm:p-8 text-center space-y-5">
        <p className="text-sm text-slate-400 max-w-2xl mx-auto">
          «{game.currentQuestion.text}»
        </p>

        {winners.length > 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            className="space-y-4"
          >
            <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-300">
              <Sparkles className="w-4 h-4" />
              <span>
                {winners.length > 1
                  ? 'تعادل في أعلى الأصوات!'
                  : 'صاحب أعلى أصوات في الجولة'}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-6">
              {winners.map((winner) => {
                const avatar = getAvatarById(winner.avatarId);
                return (
                  <div key={winner.id} className="flex flex-col items-center gap-2.5">
                    <div
                      className={`w-20 h-20 rounded-3xl ${avatar.bgClass} border-2 border-amber-400 flex items-center justify-center text-4xl shadow-lg shadow-amber-500/15`}
                      aria-hidden="true"
                    >
                      {avatar.emoji}
                    </div>
                    <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
                      {winner.name}
                    </h2>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-center gap-2.5 text-sm text-slate-300 tabular-nums">
              <span className="font-bold text-amber-300">
                {result.maxVotes} {result.maxVotes === 1 ? 'صوت' : 'أصوات'} ({winnerPercent}٪)
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-300 font-semibold">
                +{result.maxVotes * MEEN_POINTS_PER_VOTE} نقطة
              </span>
            </div>
          </motion.div>
        ) : (
          <div className="py-4 space-y-2">
            <h2 className="font-display font-bold text-2xl text-white">
              لم تُسجّل أصوات في هذه الجولة
            </h2>
            <p className="text-sm text-slate-400">
              يمكنكم الانتقال مباشرة إلى الجولة التالية.
            </p>
          </div>
        )}
      </section>

      {/* Full Vote Breakdown with Animated Percentage Bars */}
      <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display font-bold text-lg text-white">
            توزيع الأصوات والنقاط
          </h3>
          <span className="text-xs text-slate-400 tabular-nums">
            +{MEEN_POINTS_PER_VOTE} نقطة لكل صوت
          </span>
        </div>

        <ul className="divide-y divide-white/[0.06]">
          {rankedPlayers.map((player) => {
            const avatar = getAvatarById(player.avatarId);
            const votes = result.voteCounts[player.id] ?? 0;
            const percent =
              totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
            const gained = result.pointsAwarded[player.id] ?? 0;
            const isTop = winnerSet.has(player.id) && votes > 0;
            const voters = votersByTarget.get(player.id) ?? [];

            return (
              <li key={player.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl ${avatar.bgClass} border ${
                        isTop ? 'border-amber-400/60' : 'border-white/10'
                      } flex items-center justify-center text-xl shrink-0`}
                      aria-hidden="true"
                    >
                      {avatar.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`font-display font-bold text-base truncate ${
                            isTop ? 'text-amber-200' : 'text-white'
                          }`}
                        >
                          {player.name}
                        </span>
                        {player.id === hostId && (
                          <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                      </div>
                      {voters.length > 0 && (
                        <div className="mt-1.5">
                          <OptionVoterBadges
                            voters={voters}
                            bordered={false}
                            compact
                            prefixLabel="صوّت له:"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-left shrink-0 tabular-nums">
                    <p className="font-mono text-sm font-bold text-white">
                      {votes} {votes === 1 ? 'صوت' : 'أصوات'}{' '}
                      <span className="text-slate-400 font-normal">({percent}٪)</span>
                    </p>
                    {gained > 0 && (
                      <p className="text-xs font-semibold text-emerald-300">
                        +{gained} نقطة
                      </p>
                    )}
                  </div>
                </div>

                {/* Animated Percentage Bar */}
                <div className="h-2.5 w-full rounded-full bg-[#0F1117] overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: percent / 100 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className={`h-full rounded-full origin-right ${
                      isTop ? 'bg-amber-400' : 'bg-slate-500/70'
                    }`}
                  />
                </div>
              </li>
            );
          })}
        </ul>

        {skippedVoters.length > 0 && (
          <p className="pt-3 border-t border-white/[0.06] text-xs text-slate-400">
            تخطى التصويت: {skippedVoters.map((p) => p.name).join('، ')}
          </p>
        )}
      </section>

      {/* Bottom Advance Bar */}
      <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        {isHost ? (
          <>
            <p className="text-sm text-slate-300 tabular-nums">
              {autoAdvanceSec > 0 ? (
                <span className="text-amber-300 font-semibold inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4" />
                  <span>
                    {isLastRound
                      ? `الانتقال للنتيجة النهائية تلقائياً خلال ${autoAdvanceRemainingSec} ث...`
                      : `الانتقال للجولة التالية تلقائياً خلال ${autoAdvanceRemainingSec} ث...`}
                  </span>
                </span>
              ) : isLastRound ? (
                'انتهت جميع الجولات — جاهز لإعلان الترتيب النهائي!'
              ) : (
                `تبقّى ${game.totalRounds - game.roundNumber} ${
                  game.totalRounds - game.roundNumber === 1 ? 'جولة' : 'جولات'
                } في اللعبة`
              )}
            </p>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                cancelAutoAdvance();
                onNextRound();
              }}
              className="w-full sm:w-auto min-h-[52px] px-8 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-extrabold text-base inline-flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#C81E2B]/25 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isLastRound ? (
                <>
                  <Trophy className="w-5 h-5" />
                  <span>عرض النتيجة النهائية</span>
                </>
              ) : (
                <>
                  <span>
                    {autoAdvanceSec > 0 ? 'الجولة التالية الآن' : 'الجولة التالية'}
                  </span>
                  <ArrowLeft className="w-5 h-5" />
                </>
              )}
            </motion.button>
          </>
        ) : (
          <p className="text-sm text-slate-400 text-center w-full tabular-nums">
            {autoAdvanceSec > 0 ? (
              <span className="text-amber-300 font-semibold inline-flex items-center justify-center gap-1.5">
                <Clock className="w-4 h-4" />
                <span>
                  {isLastRound
                    ? `الانتقال للنتيجة النهائية تلقائياً خلال ${autoAdvanceRemainingSec} ث...`
                    : `الانتقال للجولة التالية تلقائياً خلال ${autoAdvanceRemainingSec} ث...`}
                </span>
              </span>
            ) : isLastRound ? (
              'بانتظار صاحب الغرفة لعرض النتيجة النهائية...'
            ) : (
              'بانتظار صاحب الغرفة للانتقال إلى الجولة التالية...'
            )}
          </p>
        )}
      </section>
    </motion.div>
  );
}
