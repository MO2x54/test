import { Paintbrush, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { getDrawConcreteCategoryLabel } from '../../data/drawWords';
import type { ConnectionMode, DrawGameState, Player } from '../../types/game';

interface DrawWordPickerProps {
  game: DrawGameState;
  drawer: Player | undefined;
  isDrawer: boolean;
  isHost: boolean;
  mode: ConnectionMode;
  onChooseWord: (word: string) => void;
  onSimulateDemoAction?: () => void;
}

export function DrawWordPicker({
  game,
  drawer,
  isDrawer,
  isHost: _isHost,
  mode: _mode,
  onChooseWord,
  onSimulateDemoAction: _onSimulateDemoAction,
}: DrawWordPickerProps) {
  const drawerAvatar = getAvatarById(drawer?.avatarId ?? 'fox');
  const canPick = isDrawer;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-3xl mx-auto rounded-3xl bg-[#15171E] border border-white/[0.08] p-6 sm:p-8 space-y-6 text-center"
    >
      {/* Drawer Header */}
      <div className="flex flex-col items-center gap-3">
        <div
          className={`w-16 h-16 rounded-2xl ${drawerAvatar.bgClass} border border-white/15 flex items-center justify-center text-3xl select-none`}
          aria-hidden="true"
        >
          {drawerAvatar.emoji}
        </div>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300">
            <Paintbrush className="w-4 h-4" />
            <span>دور الرسم الآن</span>
          </div>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
            {isDrawer
              ? 'دورك ترسم! اختر كلمة واحدة'
              : `بانتظار ${drawer?.name ?? 'الرسام'} يختار الكلمة...`}
          </h2>
          <p className="text-sm text-slate-400">
            {isDrawer
              ? 'اختر كلمة مناسبة من الخيارات الثلاثة، ولن يراها أحد غيرك!'
              : 'استعد للتخمين في الشات فور بداية الرسم.'}
          </p>
        </div>
      </div>

      {/* 3 Word Options (visible strictly to the active Drawer) */}
      {canPick ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {game.wordOptions.map((option) => (
              <motion.button
                key={option.word}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => onChooseWord(option.word)}
                className="min-h-[112px] p-5 rounded-2xl bg-[#0F1117] border border-white/10 hover:border-amber-400 hover:bg-amber-400/10 text-center flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
              >
                <span className="font-display font-extrabold text-xl text-white">
                  {option.word}
                </span>
                <span className="text-xs text-slate-400">
                  {getDrawConcreteCategoryLabel(option.category)} · {option.difficulty}
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#0F1117] border border-white/[0.06] px-5 py-6 inline-flex items-center gap-2.5 text-sm text-slate-300">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>يختار {drawer?.name ?? 'الرسام'} واحدة من ٣ كلمات سرية...</span>
        </div>
      )}
    </motion.section>
  );
}
