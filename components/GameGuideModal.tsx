import { useEffect } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Lightbulb,
  Trophy,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getGameById, GAMES } from '../data/games';
import { GAME_GUIDE_GROUPS, getGameGuide } from '../data/gameGuides';
import type { GameId } from '../types/game';

interface GameGuideModalProps {
  gameId: GameId | null;
  onSelectGuideGame: (gameId: GameId) => void;
  onClose: () => void;
}

export function GameGuideModal({
  gameId,
  onSelectGuideGame,
  onClose,
}: GameGuideModalProps) {
  useEffect(() => {
    if (!gameId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameId, onClose]);

  const game = gameId ? getGameById(gameId) : null;
  const guide = gameId ? getGameGuide(gameId) : null;

  return (
    <AnimatePresence>
      {gameId && game && guide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="game-guide-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#15171E] border border-white/10 p-5 sm:p-6 space-y-5 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-[#C81E2B]/18 border border-[#E12D39]/35 flex items-center justify-center text-red-300 shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div className="min-w-0 space-y-1">
                  <h2
                    id="game-guide-modal-title"
                    className="font-display font-extrabold text-xl text-white"
                  >
                    كيف تلعب: {game.title}
                  </h2>
                  <div className="flex items-center gap-2 text-xs text-zinc-400 flex-wrap tabular-nums">
                    <span className="text-red-300 font-semibold">
                      {guide.groupLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {game.minPlayers}–{game.maxPlayers} لاعبين
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{game.durationLabel}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق شرح اللعبة"
                className="min-h-[40px] min-w-[40px] rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Overview */}
            <p className="text-sm sm:text-base text-zinc-200 leading-relaxed bg-[#0F1117] border border-white/[0.07] rounded-2xl p-4">
              {guide.overview}
            </p>

            {/* Numbered Steps */}
            <div className="space-y-3">
              <h3 className="font-display font-bold text-sm text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-red-400" />
                <span>خطوات اللعب الأساسية</span>
              </h3>
              <ol className="space-y-2.5">
                {guide.steps.map((step, index) => (
                  <li
                    key={step}
                    className="flex items-baseline gap-3 rounded-2xl bg-[#0F1117]/80 border border-white/[0.06] px-4 py-3 text-sm text-zinc-200 leading-relaxed"
                  >
                    <span className="font-mono text-xs font-extrabold text-red-400 tabular-nums shrink-0">
                      0{index + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Win Condition */}
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/25 p-4 space-y-1.5">
              <h3 className="font-display font-bold text-sm text-emerald-300 flex items-center gap-2">
                <Trophy className="w-4 h-4" />
                <span>شروط الفوز</span>
              </h3>
              <p className="text-sm text-zinc-200 leading-relaxed">
                {guide.winCondition}
              </p>
            </div>

            {/* Beginner Tips */}
            <div className="rounded-2xl bg-amber-400/10 border border-amber-400/25 p-4 space-y-2">
              <h3 className="font-display font-bold text-sm text-amber-300 flex items-center gap-2">
                <Lightbulb className="w-4 h-4" />
                <span>ملاحظات مهمة للمبتدئين</span>
              </h3>
              <ul className="space-y-1.5 text-sm text-zinc-200 leading-relaxed">
                {guide.tips.map((tip) => (
                  <li key={tip} className="flex items-baseline gap-2">
                    <span className="text-amber-400 font-bold shrink-0">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Browse Other Games Reference */}
            <div className="pt-3 border-t border-white/[0.08] space-y-3">
              <p className="text-xs font-semibold text-zinc-400">
                دليل باقي الألعاب ({GAMES.length} لعبة)
              </p>
              <div className="space-y-2.5">
                {GAME_GUIDE_GROUPS.map((grp) => {
                  const groupGames = GAMES.filter(
                    (g) => getGameGuide(g.id).group === grp.id,
                  );
                  return (
                    <div key={grp.id} className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-zinc-400 block">
                        {grp.label}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {groupGames.map((g) => {
                          const active = g.id === gameId;
                          return (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => onSelectGuideGame(g.id)}
                              className={`min-h-[34px] px-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                active
                                  ? 'bg-[#C81E2B] text-white shadow-sm shadow-[#C81E2B]/30'
                                  : 'bg-[#0F1117] border border-white/[0.08] text-zinc-300 hover:border-red-500/40 hover:text-white'
                              }`}
                            >
                              {g.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer Close Button */}
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-extrabold text-sm cursor-pointer transition-colors shadow-lg shadow-[#C81E2B]/25"
              >
                فهمت، لنلعب!
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
