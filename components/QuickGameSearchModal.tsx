import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Info, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { GAMES } from '../data/games';
import { filterGamesByQuery } from '../lib/gameSearch';
import { sound } from '../lib/sound';
import type { GameId } from '../types/game';
import { GameArtwork } from './GameArtwork';

interface QuickGameSearchModalProps {
  open: boolean;
  canSelectGame: boolean;
  selectedGameId?: GameId | null;
  onClose: () => void;
  onSelectGame?: (gameId: GameId) => void;
  onOpenGameGuide: (gameId: GameId) => void;
}

export function QuickGameSearchModal({
  open,
  canSelectGame,
  selectedGameId,
  onClose,
  onSelectGame,
  onOpenGameGuide,
}: QuickGameSearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const results = useMemo(() => filterGamesByQuery(GAMES, query), [query]);

  const handlePickGame = (gameId: GameId) => {
    sound.click();
    if (canSelectGame && onSelectGame) {
      onSelectGame(gameId);
      onClose();
      return;
    }
    onClose();
    onOpenGameGuide(gameId);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="quick-game-search-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#050608]/82 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 pt-16 sm:pt-20 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="البحث السريع عن الألعاب"
        >
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-3xl bg-[#15171E] border border-white/[0.1] shadow-2xl shadow-black/60 overflow-hidden"
          >
            {/* Search Input Header */}
            <div className="p-3.5 sm:p-4 border-b border-white/[0.08] flex items-center gap-2.5 bg-[#101218]">
              <Search className="w-4 h-4 sm:w-5 sm:h-5 text-red-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث باسم اللعبة أو نوعها (مثلاً: أعلام، رسم، ورق، ذكاء)..."
                aria-label="ابحث عن لعبة"
                className="flex-1 min-w-0 bg-transparent text-white placeholder:text-zinc-400 text-sm sm:text-base font-medium outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="مسح البحث"
                  className="min-h-[32px] min-w-[32px] rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.08] inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق البحث"
                className="min-h-[34px] px-2.5 rounded-xl bg-[#0F1117] border border-white/10 hover:border-white/25 text-xs font-semibold text-zinc-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                إغلاق
              </button>
            </div>

            {/* Results Counter */}
            <div className="px-4 py-2 border-b border-white/[0.06] flex items-center justify-between gap-2 text-[11px] sm:text-xs text-zinc-400">
              <span className="tabular-nums">
                {results.length} {results.length === 1 ? 'لعبة' : 'ألعاب'} متاحة
              </span>
              <span className="truncate">
                {canSelectGame
                  ? 'اضغط على أي لعبة لتحديدها فوراً'
                  : 'اضغط على أي لعبة لعرض شرحها وقواعدها'}
              </span>
            </div>

            {/* Filtered Games List */}
            <div className="max-h-[60svh] overflow-y-auto p-2.5 sm:p-3 space-y-1.5">
              {results.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-2.5">
                  <p className="font-display font-bold text-sm sm:text-base text-zinc-200">
                    لم نجد لعبة مطابقة لـ «{query}»
                  </p>
                  <p className="text-xs text-zinc-400">
                    جرّب البحث بكلمة أخرى مثل: أعلام، رسم، ورق، مافيا، معلومات، لوح.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                    className="min-h-[36px] px-4 rounded-xl bg-[#C81E2B]/15 border border-[#E12D39]/40 text-red-200 hover:bg-[#C81E2B]/25 text-xs font-bold transition-colors cursor-pointer"
                  >
                    عرض كل الألعاب
                  </button>
                </div>
              ) : (
                results.map((game) => {
                  const isSelected = Boolean(selectedGameId && selectedGameId === game.id);
                  return (
                    <div
                      key={game.id}
                      className={`group rounded-2xl border p-2 sm:p-2.5 flex items-center justify-between gap-2.5 transition-colors ${
                        isSelected
                          ? 'bg-[#C81E2B]/14 border-[#E12D39]/50'
                          : 'bg-[#0F1117] border-white/[0.06] hover:border-white/20 hover:bg-[#1A1D27]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handlePickGame(game.id)}
                        className="flex-1 min-w-0 flex items-center gap-3 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 rounded-xl"
                      >
                        <div className="w-12 h-10 sm:w-14 sm:h-11 rounded-xl overflow-hidden bg-[#15171E] border border-white/10 shrink-0">
                          <GameArtwork
                            src={game.imageUrl}
                            alt={game.title}
                            title={game.title}
                          />
                        </div>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-display font-bold text-sm sm:text-[15px] text-white truncate">
                              {game.title}
                            </span>
                            {isSelected && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-300 whitespace-nowrap shrink-0">
                                <Check className="w-3.5 h-3.5" />
                                <span>مختارة</span>
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 tabular-nums truncate">
                            <span className="whitespace-nowrap">
                              {game.minPlayers}–{game.maxPlayers} لاعبين
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="whitespace-nowrap">{game.durationLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{game.categoryLabel}</span>
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          onClose();
                          onOpenGameGuide(game.id);
                        }}
                        aria-label={`تعليمات لعبة ${game.title}`}
                        title="شرح اللعبة"
                        className="min-h-[36px] min-w-[36px] px-2.5 rounded-xl bg-[#15171E] border border-white/10 hover:border-red-500/45 text-red-200 hover:text-white text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5 text-red-400 shrink-0" />
                        <span className="hidden sm:inline">الشرح</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
