import { useEffect } from 'react';
import { ArrowLeft, CheckCircle2, Paintbrush, Sparkles, Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { getDrawConcreteCategoryLabel } from '../../data/drawWords';
import { sound } from '../../lib/sound';
import type { DrawGameState, Player } from '../../types/game';
import { DrawCanvas } from './DrawCanvas';

interface DrawTurnSummaryProps {
  game: DrawGameState;
  players: Player[];
  isHost: boolean;
  onNextTurn: () => void;
}

export function DrawTurnSummary({
  game,
  players,
  isHost,
  onNextTurn,
}: DrawTurnSummaryProps) {
  useEffect(() => {
    sound.roundEnd();
  }, []);

  const drawer = players.find((p) => p.id === game.drawerId);
  const secretWord = game.currentWord?.word ?? '—';
  const categoryLabel = game.currentWord
    ? getDrawConcreteCategoryLabel(game.currentWord.category)
    : '';
  const guessedCount = Object.keys(game.guessedPlayerIds).length;
  const guessersTotal = players.filter((p) => p.id !== game.drawerId).length;

  // Check if there are any remaining active players in turnOrder
  const activeIds = new Set(players.map((p) => p.id));
  const hasMoreTurns = game.turnOrder
    .slice(game.turnIndex + 1)
    .some((id) => activeIds.has(id));

  const rankedByTurnPoints = [...players].sort((a, b) => {
    const diff = (game.turnPointsAwarded[b.id] ?? 0) - (game.turnPointsAwarded[a.id] ?? 0);
    if (diff !== 0) return diff;
    return (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
  });

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-4xl mx-auto rounded-3xl bg-[#15171E] border border-white/[0.08] p-6 sm:p-8 space-y-6"
    >
      {/* Revealed Word Banner */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300">
          <Sparkles className="w-4 h-4" />
          <span>انتهى دور {drawer?.name ?? 'الرسام'}</span>
        </div>

        <p className="text-sm text-slate-400">
          الكلمة السرية كانت{categoryLabel ? ` · ${categoryLabel}` : ''}
        </p>

        <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-amber-300">
          {secretWord}
        </h2>

        <p className="text-sm text-slate-300 tabular-nums">
          {guessedCount === 0
            ? 'لم يخمّن أحد الكلمة في هذا الدور!'
            : guessedCount >= guessersTotal && guessersTotal > 0
              ? 'رائع! خمّن جميع اللاعبين الكلمة بنجاح!'
              : `خمّن الكلمة ${guessedCount} من ${guessersTotal} لاعبين.`}
        </p>
      </div>

      {/* Finished Artwork + Turn Points Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start pt-2">
        <div className="md:col-span-6 space-y-2">
          <p className="text-xs text-slate-400 font-medium text-center md:text-right">
            لوحة {drawer?.name ?? 'الرسام'}
          </p>
          <DrawCanvas strokes={game.strokes} canDraw={false} compact />
        </div>

        <div className="md:col-span-6 space-y-3">
          <h3 className="font-display font-bold text-base text-white">نقاط هذا الدور</h3>
          <ul className="divide-y divide-white/[0.06]">
            {rankedByTurnPoints.map((player) => {
              const avatar = getAvatarById(player.avatarId);
              const gained = game.turnPointsAwarded[player.id] ?? 0;
              const total = game.matchScores[player.id] ?? 0;
              const playerIsDrawer = player.id === game.drawerId;
              const playerGuessed = Boolean(game.guessedPlayerIds[player.id]);

              return (
                <li
                  key={player.id}
                  className="py-2.5 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl ${avatar.bgClass} border border-white/10 flex items-center justify-center text-lg shrink-0 select-none`}
                      aria-hidden="true"
                    >
                      {avatar.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-sm text-white truncate">
                          {player.name}
                        </span>
                        {playerIsDrawer && (
                          <Paintbrush
                            className="w-3.5 h-3.5 text-amber-400 shrink-0"
                            aria-label="الرسام"
                          />
                        )}
                        {playerGuessed && (
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-400 shrink-0"
                            aria-label="خمّن الكلمة صح"
                          />
                        )}
                      </div>
                      <p className="text-xs text-slate-400 tabular-nums">
                        الإجمالي: {total} نقطة
                      </p>
                    </div>
                  </div>

                  <span
                    className={`font-mono font-bold text-sm tabular-nums shrink-0 ${
                      gained > 0 ? 'text-emerald-300' : 'text-slate-500'
                    }`}
                  >
                    {gained > 0 ? `+${gained}` : '0'}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Host Advance Button */}
      <div className="pt-4 border-t border-white/[0.07] flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-xs sm:text-sm text-slate-400">
          {hasMoreTurns
            ? 'جاهزون للرسام التالي في القائمة؟'
            : 'انتهت جميع أدوار الرسم — حان وقت التتويج!'}
        </p>

        {isHost ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onNextTurn}
            className="w-full sm:w-auto min-h-[50px] px-7 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#C81E2B]/25 whitespace-nowrap cursor-pointer"
          >
            {hasMoreTurns ? (
              <>
                <span>الدور التالي</span>
                <ArrowLeft className="w-4 h-4" />
              </>
            ) : (
              <>
                <Trophy className="w-4 h-4" />
                <span>عرض النتيجة النهائية</span>
              </>
            )}
          </motion.button>
        ) : (
          <span className="text-xs text-amber-300/90 font-medium">
            بانتظار صاحب الغرفة للانتقال {hasMoreTurns ? 'للدور التالي' : 'للنتيجة النهائية'}...
          </span>
        )}
      </div>
    </motion.section>
  );
}
