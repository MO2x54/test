import { useState } from 'react';
import { Sparkles, Target } from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { getBaraCategoryLabel } from '../../data/baraWords';
import { sound } from '../../lib/sound';
import type { BaraGameState, Player } from '../../types/game';

interface BaraOutsiderGuessProps {
  game: BaraGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onSubmitGuess: (word: string) => void;
}

export function BaraOutsiderGuess({
  game,
  players,
  currentPlayerId,
  isHost: _isHost,
  onSubmitGuess,
}: BaraOutsiderGuessProps) {
  const [selectedWord, setSelectedWord] = useState<string | null>(null);

  const outsider = players.find((p) => p.id === game.outsiderId);
  const outsiderAvatar = outsider ? getAvatarById(outsider.avatarId) : null;
  const isOutsider = currentPlayerId === game.outsiderId;
  const canPickGuess = isOutsider;
  const categoryLabel = getBaraCategoryLabel(game.categoryId);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-3xl mx-auto rounded-3xl bg-[#15171E] border border-white/[0.08] p-6 sm:p-8 space-y-6"
    >
      {/* Caught Announcement */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300">
          <Target className="w-4 h-4" />
          <span>الفرصة الأخيرة · +١٥٠ نقطة إضافية</span>
        </div>

        {outsider && outsiderAvatar && (
          <div className="flex items-center justify-center gap-3 pt-1">
            <div
              className={`w-14 h-14 rounded-2xl ${outsiderAvatar.bgClass} border border-amber-400/35 flex items-center justify-center text-3xl`}
              aria-hidden="true"
            >
              {outsiderAvatar.emoji}
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-400">الأغلبية كشفت إن</p>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
                {outsider.name} هو اللي برا السالفة!
              </h2>
            </div>
          </div>
        )}

        <p className="text-sm sm:text-base text-slate-300 max-w-xl mx-auto leading-relaxed">
          {isOutsider
            ? `اتكشفت يا ${outsider?.name}! بس لسه عندك فرصة تخمن الكلمة السرية من قسم «${categoryLabel}» وتكسب ١٥٠ نقطة إضافية.`
            : `بانتظار ${outsider?.name ?? 'اللاعب'} يخمن الكلمة السرية من قسم «${categoryLabel}» قبل إعلان النقاط النهائية...`}
        </p>
      </div>

      {/* 8 Word Options Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
        {game.guessOptions.map((word) => {
          const isSelected = selectedWord === word;
          return (
            <motion.button
              key={word}
              type="button"
              disabled={!canPickGuess}
              whileTap={canPickGuess ? { scale: 0.96 } : undefined}
              onClick={() => {
                if (!canPickGuess) return;
                sound.click();
                setSelectedWord(word);
              }}
              className={`min-h-[54px] px-3 py-3 rounded-2xl font-display font-bold text-sm sm:text-base text-center transition-all ${
                isSelected
                  ? 'bg-[#C81E2B] text-white border-2 border-[#E12D39] shadow-md'
                  : canPickGuess
                    ? 'bg-[#0F1117] border border-white/10 text-slate-100 hover:border-amber-400/50 cursor-pointer'
                    : 'bg-[#0F1117]/70 border border-white/[0.06] text-slate-300 cursor-default'
              }`}
            >
              {word}
            </motion.button>
          );
        })}
      </div>

      {/* Action Footer */}
      {canPickGuess ? (
        <div className="flex flex-col sm:flex-row items-stretch justify-center gap-3 pt-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={!selectedWord}
            onClick={() => selectedWord && onSubmitGuess(selectedWord)}
            className="flex-1 min-h-[54px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:bg-zinc-800 disabled:text-slate-400 text-white font-display font-extrabold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Sparkles className="w-5 h-5" />
            <span>تأكيد التخمين النهائي</span>
          </motion.button>
        </div>
      ) : (
        <p className="text-xs text-slate-400 text-center pt-1">
          سيتم عرض النتيجة وجدول الترتيب تلقائياً فور اختيار الكلمة.
        </p>
      )}
    </motion.div>
  );
}
