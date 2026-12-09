import {
  Check,
  Shield,
  Skull,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getTeamLabel } from '../../lib/codenamesEngine';
import type { CodenamesCard, CodenamesGameState, Player } from '../../types/game';
import { WinnerPodium, type PodiumEntry } from '../WinnerPodium';

interface CodenamesResultsProps {
  game: CodenamesGameState;
  players: Player[];
  isHost: boolean;
  onNewRound: () => void;
  onEditTeams: () => void;
  onReturnToLobby: () => void;
}

function getCardLabel(color: CodenamesCard['color']): string {
  switch (color) {
    case 'red':
      return 'أحمر';
    case 'blue':
      return 'أزرق';
    case 'neutral':
      return 'محايد';
    case 'assassin':
      return 'قاتلة';
  }
}

export function CodenamesResults({
  game,
  players,
  isHost,
  onNewRound,
  onEditTeams,
  onReturnToLobby,
}: CodenamesResultsProps) {
  const winnerLabel = game.winnerTeam ? getTeamLabel(game.winnerTeam) : 'الفريق الفائز';

  const redFound = game.redTotal - game.redRemaining;
  const blueFound = game.blueTotal - game.blueRemaining;

  const podiumEntries: PodiumEntry[] = players
    .filter((p) => Boolean(game.assignments[p.id]))
    .map((p) => {
      const assignment = game.assignments[p.id]!;
      const isWinnerTeam = assignment.team === game.winnerTeam;
      const found = assignment.team === 'red' ? redFound : blueFound;
      const total = assignment.team === 'red' ? game.redTotal : game.blueTotal;
      return {
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        isBot: p.isBot,
        score: (isWinnerTeam ? 1000 : 0) + found,
        scoreText: isWinnerTeam ? 'الفريق الفائز' : `${found} / ${total}`,
        subtitle: `${getTeamLabel(assignment.team)} · ${
          assignment.role === 'spymaster' ? 'قائد الفريق' : 'مخمّن'
        }`,
      };
    });

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6 sm:space-y-8"
    >
      {/* Celebratory Podium */}
      <WinnerPodium
        title={`فاز ${winnerLabel}!`}
        subtitle={
          game.winReason === 'assassin'
            ? `تم كشف الكلمة القاتلة «${game.assassinWord ?? ''}» من قِبل الفريق المنافس، مما منح الفوز الفوري لـ ${winnerLabel}.`
            : `نجح ${winnerLabel} في كشف جميع كلماته السرية على اللوحة أولاً (الجولة ${game.roundNumber}).`
        }
        entries={podiumEntries}
        isHost={isHost}
        playAgainLabel="جولة جديدة"
        lobbyLabel="العودة للّوبي"
        onPlayAgain={onNewRound}
        onReturnToLobby={onReturnToLobby}
        extraContent={
          <div className="space-y-4">
            {/* Match Stats Strip */}
            <div className="grid grid-cols-3 divide-x divide-x-reverse divide-white/[0.08] rounded-2xl bg-[#0F1117] border border-white/[0.07] max-w-xl mx-auto tabular-nums text-center">
              <div className="p-3.5">
                <p className="text-xs text-rose-300 font-semibold">الفريق الأحمر</p>
                <p className="font-mono text-xl font-bold text-white mt-0.5">
                  {redFound} / {game.redTotal}
                </p>
              </div>
              <div className="p-3.5">
                <p className="text-xs text-sky-300 font-semibold">الفريق الأزرق</p>
                <p className="font-mono text-xl font-bold text-white mt-0.5">
                  {blueFound} / {game.blueTotal}
                </p>
              </div>
              <div className="p-3.5">
                <p className="text-xs text-amber-300 font-semibold">التلميحات</p>
                <p className="font-mono text-xl font-bold text-white mt-0.5">
                  {game.clueHistory.length}
                </p>
              </div>
            </div>

            {isHost && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onEditTeams}
                  className="min-h-[42px] px-4 rounded-xl bg-[#0F1117] border border-white/15 hover:border-amber-400/45 text-slate-200 font-display font-bold text-xs inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Users className="w-4 h-4 text-amber-400" />
                  <span>تعديل توزيع الفرق</span>
                </button>
              </div>
            )}
          </div>
        }
      />

      {/* Full Revealed 5x5 Board Recap */}
      <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-400" />
            <span>الخريطة الكاملة للوحة</span>
          </h3>
          <span className="text-xs text-slate-400">جميع البطاقات الـ ٢٥</span>
        </div>

        <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
          {game.board.map((card) => {
            let style = 'bg-stone-600/60 border border-stone-400/35 text-stone-100';
            if (card.color === 'red') {
              style = 'bg-rose-600/80 border border-rose-300/60 text-white';
            } else if (card.color === 'blue') {
              style = 'bg-sky-600/80 border border-sky-300/60 text-white';
            } else if (card.color === 'assassin') {
              style = 'bg-zinc-950 border-2 border-zinc-400 text-white';
            }

            return (
              <div
                key={card.index}
                className={`min-h-[58px] sm:min-h-[72px] p-1.5 sm:p-2.5 rounded-xl flex flex-col items-center justify-center text-center ${style} ${
                  card.revealed ? '' : 'opacity-65'
                }`}
              >
                <span className="font-display font-bold text-[11px] sm:text-sm leading-tight">
                  {card.word}
                </span>
                <span className="mt-0.5 inline-flex items-center gap-0.5 text-[9px] sm:text-[10px] opacity-90">
                  {card.color === 'assassin' ? (
                    <Skull className="w-3 h-3" />
                  ) : card.revealed ? (
                    <Check className="w-3 h-3" />
                  ) : null}
                  <span>{getCardLabel(card.color)}</span>
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </motion.div>
  );
}
