import { useMemo } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Crown,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import { getBotDifficultyLabel } from '../../lib/botEngine';
import { MEEN_POINTS_PER_VOTE, MEEN_SKIP_VOTE_VALUE } from '../../lib/meenEngine';
import type { MeenGameState, Player } from '../../types/game';
import { OptionVoterBadges } from '../OptionVoterBadges';

interface MeenRoundResultsProps {
  roomCode: string;
  game: MeenGameState;
  players: Player[];
  currentPlayerId: string;
  hostId: string;
  isHost: boolean;
  onNextRound: () => void;
}

export function MeenRoundResults({
  roomCode,
  game,
  players,
  currentPlayerId,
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
    roundKey: `${game.roundNumber}:${game.currentQuestion.id}`,
    autoAdvanceSec: game.autoAdvanceSec,
    onAdvance: onNextRound,
  });

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const leaderboard = useMemo(() => {
    return [...players].sort((a, b) => {
      const diff = (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
      if (diff !== 0) return diff;
      return a.joinedAt - b.joinedAt;
    });
  }, [players, game.matchScores]);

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

  const rankedByVotes = [...players].sort((a, b) => {
    const diff = (result.voteCounts[b.id] ?? 0) - (result.voteCounts[a.id] ?? 0);
    if (diff !== 0) return diff;
    return (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
  });

  const winnerPercent =
    totalVotes > 0 ? Math.round((result.maxVotes / totalVotes) * 100) : 0;

  const myPoints = result.pointsAwarded[currentPlayerId] ?? 0;
  const amIWinner = winnerSet.has(currentPlayerId) && result.maxVotes > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start"
    >
      {/* Main Question, Winner & Distribution Showcase (Right column in RTL on desktop) */}
      <section className="lg:col-span-6 rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-4">
        {/* Question + Winner Spotlight */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#0F1117] border border-white/[0.07] text-center space-y-3">
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            «{game.currentQuestion.text}»
          </p>

          {winners.length > 0 ? (
            <div className="space-y-3 pt-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {winners.length > 1
                    ? 'تعادل في أعلى الأصوات!'
                    : 'صاحب أعلى أصوات في الجولة'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-4">
                {winners.map((winner) => {
                  const avatar = getAvatarById(winner.avatarId);
                  return (
                    <div key={winner.id} className="flex flex-col items-center gap-1.5">
                      <div
                        className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl ${avatar.bgClass} border-2 border-amber-400 flex items-center justify-center text-3xl`}
                        aria-hidden="true"
                      >
                        {avatar.emoji}
                      </div>
                      <h2 className="font-display font-extrabold text-xl sm:text-2xl text-amber-300">
                        {winner.name}
                      </h2>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-center gap-2 text-xs sm:text-sm text-slate-300 tabular-nums">
                <span className="font-bold text-white">
                  {result.maxVotes} {result.maxVotes === 1 ? 'صوت' : 'أصوات'} ({winnerPercent}٪)
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-emerald-300 font-semibold">
                  +{result.maxVotes * MEEN_POINTS_PER_VOTE} نقطة
                </span>
              </div>
            </div>
          ) : (
            <div className="py-2 space-y-1">
              <h2 className="font-display font-bold text-lg text-white">
                لم تُسجّل أصوات في هذه الجولة
              </h2>
              <p className="text-xs text-slate-400">
                يمكنكم الانتقال مباشرة إلى الجولة التالية.
              </p>
            </div>
          )}
        </div>

        {/* Full Vote Distribution Bars */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
            <span>توزيع الأصوات والنقاط</span>
            <span>+{MEEN_POINTS_PER_VOTE} نقطة لكل صوت</span>
          </div>

          <div className="space-y-2.5 lg:max-h-[340px] lg:overflow-y-auto lg:pl-0.5">
            {rankedByVotes.map((player) => {
              const avatar = getAvatarById(player.avatarId);
              const votes = result.voteCounts[player.id] ?? 0;
              const percent =
                totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
              const gained = result.pointsAwarded[player.id] ?? 0;
              const isTop = winnerSet.has(player.id) && votes > 0;
              const voters = votersByTarget.get(player.id) ?? [];

              return (
                <div
                  key={player.id}
                  className={`p-3 rounded-2xl border space-y-2 ${
                    isTop
                      ? 'bg-amber-400/10 border-amber-400/35'
                      : 'bg-[#0F1117] border-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl ${avatar.bgClass} flex items-center justify-center text-base shrink-0`}
                        aria-hidden="true"
                      >
                        {avatar.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`font-display font-bold text-sm truncate ${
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
                          <div className="mt-1">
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
                      <p className="font-mono text-xs font-bold text-white">
                        {votes} ({percent}٪)
                      </p>
                      {gained > 0 && (
                        <p className="text-[11px] font-semibold text-emerald-300">
                          +{gained}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="h-2 w-full rounded-full bg-[#15171E] overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: percent / 100 }}
                      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                      className={`h-full rounded-full origin-right ${
                        isTop ? 'bg-amber-400' : 'bg-slate-500/70'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {skippedVoters.length > 0 && (
            <p className="text-xs text-slate-400 pt-1">
              تخطى التصويت: {skippedVoters.map((p) => p.name).join('، ')}
            </p>
          )}
        </div>
      </section>

      {/* Left Column in RTL on desktop: Round Results Card + Live Leaderboard */}
      <div className="lg:col-span-6 space-y-4">
        {/* Round Results Card */}
        <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-3.5">
          {/* Personal Outcome Banner */}
          <div
            className={`p-3 sm:p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2.5 ${
              amIWinner
                ? 'bg-emerald-500/10 border-emerald-400/35'
                : 'bg-[#0F1117] border-white/[0.08]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {amIWinner ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              ) : (
                <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
              )}
              <div className="text-xs sm:text-sm font-bold text-white">
                {amIWinner
                  ? 'أغلبية اللاعبين اختاروك في هذه الجولة!'
                  : myPoints > 0
                    ? `حصلت على ${result.voteCounts[currentPlayerId] ?? 0} صوت في هذه الجولة`
                    : 'نتيجة الجولة جاهزة — استعد للجولة القادمة'}
              </div>
            </div>
            <div className="font-display font-extrabold text-sm sm:text-base tabular-nums text-amber-300">
              {myPoints > 0 ? `+${myPoints} نقطة` : '0 نقطة'}
            </div>
          </div>

          {/* Players Votes Summary */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
              <span>اختيارات اللاعبين في هذه الجولة</span>
              <span>{totalVotes} أصوات</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 lg:max-h-[260px] lg:overflow-y-auto lg:pl-0.5">
              {players.map((p) => {
                const avatar = getAvatarById(p.avatarId);
                const votedTargetId = game.votes[p.id];
                const targetPlayer =
                  votedTargetId && votedTargetId !== MEEN_SKIP_VOTE_VALUE
                    ? playerMap[votedTargetId]
                    : null;
                const pts = result.pointsAwarded[p.id] ?? 0;

                return (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-xl bg-[#0F1117] border border-white/[0.06] flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg ${avatar.bgClass} flex items-center justify-center text-xs sm:text-sm shrink-0`}
                        aria-hidden="true"
                      >
                        {avatar.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {votedTargetId === MEEN_SKIP_VOTE_VALUE
                            ? 'تخطى التصويت'
                            : targetPlayer
                              ? `صوّت لـ ${targetPlayer.name}`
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

          {/* Host Next Button / Auto-Advance Countdown */}
          <div className="pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5">
            {autoAdvanceSec > 0 ? (
              <span className="text-xs font-semibold text-amber-300 tabular-nums inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {isLastRound
                    ? `الانتقال للنتيجة النهائية تلقائياً خلال ${autoAdvanceRemainingSec} ث...`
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
                  onNextRound();
                }}
                className="min-h-[46px] px-5 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-bold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>
                  {isLastRound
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

        {/* Live Leaderboard Sidebar */}
        <aside className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>لوحة الترتيب</span>
            </h3>
            <span className="text-xs text-slate-400 tabular-nums">
              غرفة {roomCode}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[260px] lg:max-h-[230px] overflow-y-auto pl-0.5">
            {leaderboard.map((p, index) => {
              const avatar = getAvatarById(p.avatarId);
              const score = game.matchScores[p.id] ?? 0;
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
                        <span className="tabular-nums">{score} نقطة</span>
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
    </motion.div>
  );
}
