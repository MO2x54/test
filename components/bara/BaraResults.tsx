import {
  ArrowLeft,
  CheckCircle2,
  Crown,
  KeyRound,
  Trophy,
  XCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { getBaraCategoryLabel } from '../../data/baraWords';
import type { BaraGameState, Player } from '../../types/game';
import { WinnerPodium, type PodiumEntry } from '../WinnerPodium';

interface BaraResultsProps {
  game: BaraGameState;
  players: Player[];
  hostId: string;
  scores: Record<string, number>;
  isHost: boolean;
  onNextRound: () => void;
  onReturnToLobby: () => void;
}

export function BaraResults({
  game,
  players,
  hostId,
  scores,
  isHost,
  onNextRound,
  onReturnToLobby,
}: BaraResultsProps) {
  const result = game.result;
  const outsider = players.find((p) => p.id === game.outsiderId);
  const outsiderAvatar = outsider ? getAvatarById(outsider.avatarId) : null;
  const categoryLabel = getBaraCategoryLabel(game.categoryId);

  const playerMap = new Map(players.map((p) => [p.id, p]));

  const leaderboard = [...players].sort((a, b) => {
    const scoreDiff = (scores[b.id] ?? 0) - (scores[a.id] ?? 0);
    if (scoreDiff !== 0) return scoreDiff;
    return (result?.pointsAwarded[b.id] ?? 0) - (result?.pointsAwarded[a.id] ?? 0);
  });

  const outsiderCaught = Boolean(result?.outsiderCaught);
  const outsiderGuessedCorrectly = Boolean(result?.outsiderGuessedCorrectly);

  const podiumEntries: PodiumEntry[] = leaderboard.map((player) => {
    const total = scores[player.id] ?? 0;
    const gained = result?.pointsAwarded[player.id] ?? 0;
    const isOut = player.id === game.outsiderId;
    return {
      id: player.id,
      name: player.name,
      avatarId: player.avatarId,
      isBot: player.isBot,
      score: total,
      scoreText: `${total} نقطة`,
      subtitle:
        gained > 0
          ? `+${gained} هذه الجولة`
          : isOut
            ? 'برا السالفة'
            : undefined,
    };
  });

  const outcomeTitle = outsiderCaught
    ? 'كشفتم اللي برا السالفة!'
    : `${outsider?.name ?? 'اللاعب'} نجح يهرب ومحدش كشفه!`;

  const outcomeSubtitle = outsiderCaught
    ? outsiderGuessedCorrectly
      ? `الجولة ${game.roundNumber} (${categoryLabel}) · ${outsider?.name} خمّن الكلمة السرية صح وخطف +١٥٠ نقطة إضافية!`
      : `الجولة ${game.roundNumber} (${categoryLabel}) · كل من صوّت صح كسب +١٠٠ نقطة.${
          game.outsiderGuess
            ? ` (${outsider?.name} خمّن «${game.outsiderGuess}»).`
            : ''
        }`
    : `الجولة ${game.roundNumber} (${categoryLabel}) · برا السالفة خدع المجموعة وكسب +٢٠٠ نقطة!`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6 sm:space-y-8"
    >
      {/* Winner Podium + Outsider & Secret Word Reveal */}
      <WinnerPodium
        title={outcomeTitle}
        subtitle={outcomeSubtitle}
        entries={podiumEntries}
        isHost={isHost}
        playAgainLabel="جولة جديدة"
        lobbyLabel="العودة للّوبي"
        onPlayAgain={onNextRound}
        onReturnToLobby={onReturnToLobby}
        extraContent={
          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-white/[0.08] rounded-2xl bg-[#0F1117] border border-white/[0.07]">
            <div className="p-5 flex items-center gap-4">
              {outsiderAvatar && (
                <div
                  className={`w-14 h-14 rounded-2xl ${outsiderAvatar.bgClass} border border-rose-400/30 flex items-center justify-center text-3xl shrink-0`}
                  aria-hidden="true"
                >
                  {outsiderAvatar.emoji}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs text-slate-400">اللي كان برا السالفة</p>
                <p className="font-display font-extrabold text-xl sm:text-2xl text-rose-300 truncate">
                  {outsider?.name ?? '—'}
                </p>
              </div>
            </div>

            <div className="p-5 flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
                <KeyRound className="w-7 h-7" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">الكلمة السرية الصحيحة</p>
                <p className="font-display font-extrabold text-xl sm:text-2xl text-amber-300 truncate">
                  {game.secretWord}
                </p>
              </div>
            </div>
          </div>
        }
      />

      {/* Two-Column Breakdown: Votes + Cumulative Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Vote Breakdown */}
        <section className="lg:col-span-6 rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-4">
          <h3 className="font-display font-bold text-lg text-white">تفاصيل التصويت</h3>

          <ul className="divide-y divide-white/[0.06]">
            {players.map((voter) => {
              const voterAvatar = getAvatarById(voter.avatarId);
              const targetId = game.votes[voter.id];
              const target = targetId ? playerMap.get(targetId) : undefined;
              const isVoterOutsider = voter.id === game.outsiderId;
              const votedCorrectly =
                !isVoterOutsider && targetId === game.outsiderId;
              const earned = result?.pointsAwarded[voter.id] ?? 0;

              return (
                <li
                  key={voter.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl ${voterAvatar.bgClass} flex items-center justify-center text-base shrink-0`}
                      aria-hidden="true"
                    >
                      {voterAvatar.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm">
                        <span className="font-semibold text-white truncate">
                          {voter.name}
                        </span>
                        <ArrowLeft className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="text-slate-300 truncate">
                          {target ? target.name : 'لم يصوّت'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-1.5 text-xs font-semibold tabular-nums">
                    {isVoterOutsider ? (
                      <span
                        className={
                          earned > 0 ? 'text-amber-300' : 'text-rose-300'
                        }
                      >
                        {earned > 0 ? `+${earned} نقطة` : 'برا السالفة'}
                      </span>
                    ) : votedCorrectly ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{earned > 0 ? `+${earned}` : 'صوّت صح'}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <XCircle className="w-4 h-4 text-slate-500" />
                        <span>٠</span>
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Cumulative Leaderboard */}
        <section className="lg:col-span-6 rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <span>جدول الترتيب</span>
            </h3>
            <span className="text-xs text-slate-400">إجمالي النقاط</span>
          </div>

          <ol className="divide-y divide-white/[0.06]">
            {leaderboard.map((player, index) => {
              const avatar = getAvatarById(player.avatarId);
              const total = scores[player.id] ?? 0;
              const gained = result?.pointsAwarded[player.id] ?? 0;
              const playerIsHost = player.id === hostId;
              const rankColor =
                index === 0
                  ? 'text-amber-300'
                  : index === 1
                    ? 'text-slate-200'
                    : index === 2
                      ? 'text-orange-300'
                      : 'text-slate-500';

              return (
                <li
                  key={player.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`font-mono text-sm font-bold w-6 text-center tabular-nums shrink-0 ${rankColor}`}
                    >
                      #{index + 1}
                    </span>
                    <div
                      className={`w-10 h-10 rounded-xl ${avatar.bgClass} flex items-center justify-center text-lg shrink-0`}
                      aria-hidden="true"
                    >
                      {avatar.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-white text-sm sm:text-base truncate">
                          {player.name}
                        </span>
                        {playerIsHost && (
                          <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                      </div>
                      {gained > 0 && (
                        <span className="text-xs text-emerald-300 font-medium tabular-nums">
                          +{gained} في هذه الجولة
                        </span>
                      )}
                    </div>
                  </div>

                  <span className="font-mono text-lg font-bold text-amber-300 tabular-nums shrink-0">
                    {total}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </motion.div>
  );
}
