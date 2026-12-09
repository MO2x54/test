import { useMemo, useState } from 'react';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Laugh,
  Palette,
  PenLine,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { sound } from '../../lib/sound';
import type {
  ConnectionMode,
  Player,
  TelephoneChain,
  TelephoneGameState,
} from '../../types/game';
import { DrawCanvas } from '../draw/DrawCanvas';

interface TelephoneGalleryViewProps {
  game: TelephoneGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  mode: ConnectionMode;
  onSetGalleryChain: (chainIndex: number) => void;
  onVoteAward: (awardType: 'funny' | 'drawing', targetKey: string) => void;
  onRevealAwards: () => void;
  onSimulateDemoStep?: () => void;
}

export function TelephoneGalleryView({
  game,
  players: _players,
  currentPlayerId,
  isHost,
  mode: _mode,
  onSetGalleryChain: _onSetGalleryChain,
  onVoteAward,
  onRevealAwards,
  onSimulateDemoStep: _onSimulateDemoStep,
}: TelephoneGalleryViewProps) {
  const orderedChains = useMemo<TelephoneChain[]>(() => {
    const list: TelephoneChain[] = [];
    for (const ownerId of game.seatOrder) {
      const chain = game.chains[ownerId];
      if (chain) list.push(chain);
    }
    if (list.length === 0) {
      return Object.values(game.chains);
    }
    return list;
  }, [game.chains, game.seatOrder]);

  const [localIndex, setLocalIndex] = useState(0);

  const activeIndex = Math.max(
    0,
    Math.min(localIndex, Math.max(0, orderedChains.length - 1)),
  );
  const activeChain = orderedChains[activeIndex] ?? null;

  const myFunnyVote = game.funnyChainVotes[currentPlayerId] ?? null;
  const myDrawingVote = game.bestDrawingVotes[currentPlayerId] ?? null;

  const funnyVoteCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const target of Object.values(game.funnyChainVotes)) {
      counts[target] = (counts[target] ?? 0) + 1;
    }
    return counts;
  }, [game.funnyChainVotes]);

  const drawingVoteCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const target of Object.values(game.bestDrawingVotes)) {
      counts[target] = (counts[target] ?? 0) + 1;
    }
    return counts;
  }, [game.bestDrawingVotes]);

  const totalFunnyVotes = Object.keys(game.funnyChainVotes).length;
  const totalDrawingVotes = Object.keys(game.bestDrawingVotes).length;

  const handleSelectChain = (idx: number) => {
    const bounded = Math.max(0, Math.min(idx, orderedChains.length - 1));
    sound.click();
    setLocalIndex(bounded);
  };

  if (!activeChain) {
    return null;
  }

  const ownerAvatar = getAvatarById(activeChain.ownerAvatarId);
  const isVotedFunny = myFunnyVote === activeChain.ownerId;
  const currentChainFunnyVotes = funnyVoteCounts[activeChain.ownerId] ?? 0;

  return (
    <div className="space-y-6">
      {/* Gallery Header + Chain Switcher */}
      <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-amber-300 tabular-nums">
              معرض السلاسل · السلسلة {activeIndex + 1} من {orderedChains.length}
            </p>
            <div className="flex items-center gap-2.5">
              <div
                className={`w-10 h-10 rounded-xl ${ownerAvatar.bgClass} border border-white/10 flex items-center justify-center text-lg shrink-0`}
                aria-hidden="true"
              >
                {ownerAvatar.emoji}
              </div>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white">
                سلسلة {activeChain.ownerName}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectChain(activeIndex - 1)}
              disabled={activeIndex <= 0}
              aria-label="السلسلة السابقة"
              className="min-h-[44px] px-3.5 rounded-2xl bg-[#0F1117] border border-white/10 hover:border-amber-400/40 disabled:opacity-40 text-slate-200 text-sm font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
              <span>السابقة</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectChain(activeIndex + 1)}
              disabled={activeIndex >= orderedChains.length - 1}
              aria-label="السلسلة التالية"
              className="min-h-[44px] px-3.5 rounded-2xl bg-[#0F1117] border border-white/10 hover:border-amber-400/40 disabled:opacity-40 text-slate-200 text-sm font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <span>التالية</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Chain Selector Tabs */}
        <div className="flex items-center gap-2 flex-wrap pt-3 border-t border-white/[0.07]">
          {orderedChains.map((chain, idx) => {
            const av = getAvatarById(chain.ownerAvatarId);
            const isCurrent = idx === activeIndex;
            const votedThis = myFunnyVote === chain.ownerId;
            return (
              <button
                key={chain.ownerId}
                type="button"
                onClick={() => handleSelectChain(idx)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-[#C81E2B] text-white font-bold'
                    : 'bg-[#0F1117] border border-white/[0.08] text-slate-300 hover:border-white/20'
                }`}
              >
                <span aria-hidden="true">{av.emoji}</span>
                <span>{chain.ownerName}</span>
                {votedThis && (
                  <Laugh
                    className={`w-3.5 h-3.5 ${isCurrent ? 'text-[#0B0C10]' : 'text-amber-300'}`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Chronological Timeline for Active Chain */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeChain.ownerId}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className="space-y-4"
        >
          {activeChain.entries.map((entry, idx) => {
            const authorAvatar = getAvatarById(entry.authorAvatarId);
            const isOriginal = entry.type === 'write';
            const isDraw = entry.type === 'draw';
            const drawingKey = `${activeChain.ownerId}:${entry.stepIndex}`;
            const isVotedBestDrawing = myDrawingVote === drawingKey;
            const thisDrawingVotes = drawingVoteCounts[drawingKey] ?? 0;

            const stepLabel = isOriginal
              ? 'الجملة الأصلية'
              : isDraw
                ? 'الرسمة'
                : 'التخمين';

            const StepIcon = isOriginal ? PenLine : isDraw ? Palette : Sparkles;

            return (
              <div
                key={`${activeChain.ownerId}-${entry.stepIndex}`}
                className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl ${authorAvatar.bgClass} border border-white/10 flex items-center justify-center text-lg shrink-0`}
                      aria-hidden="true"
                    >
                      {authorAvatar.emoji}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
                        <StepIcon className="w-3.5 h-3.5" />
                        <span>
                          {idx + 1}. {stepLabel}
                        </span>
                        {entry.autoFilled && (
                          <span className="text-slate-400 font-normal">
                            · تم الإكمال تلقائياً
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-white">{entry.authorName}</p>
                    </div>
                  </div>

                  {isDraw && entry.strokes && entry.strokes.length > 0 && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => onVoteAward('drawing', drawingKey)}
                      className={`min-h-[42px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                        isVotedBestDrawing
                          ? 'bg-emerald-400 text-[#0B0C10]'
                          : 'bg-[#0F1117] border border-white/15 hover:border-emerald-400/50 text-slate-200'
                      }`}
                    >
                      {isVotedBestDrawing ? (
                        <Check className="w-4 h-4 stroke-[2.75]" />
                      ) : (
                        <Award className="w-4 h-4 text-emerald-400" />
                      )}
                      <span>
                        {isVotedBestDrawing ? 'صوّتّ لها كأدق رسمة' : 'تصويت: أدق رسمة'}
                      </span>
                      {thisDrawingVotes > 0 && (
                        <span className="font-mono tabular-nums opacity-85">
                          ({thisDrawingVotes})
                        </span>
                      )}
                    </motion.button>
                  )}
                </div>

                {isDraw ? (
                  entry.strokes && entry.strokes.length > 0 ? (
                    <DrawCanvas strokes={entry.strokes} canDraw={false} compact />
                  ) : (
                    <div className="max-w-lg mx-auto rounded-2xl bg-[#0F1117] border border-white/[0.06] py-8 px-4 text-center text-sm text-slate-400">
                      لم تُرسم لوحة في هذه الخطوة.
                    </div>
                  )
                ) : (
                  <div
                    className={`rounded-2xl p-4 sm:p-5 border ${
                      isOriginal
                        ? 'bg-amber-400/10 border-amber-400/30'
                        : 'bg-[#0F1117] border-white/[0.07]'
                    }`}
                  >
                    <p className="font-display font-bold text-xl sm:text-2xl text-white leading-snug">
                      «{entry.text}»
                    </p>
                  </div>
                )}
              </div>
            );
          })}

          {/* Funny Chain Vote Bar for Current Chain */}
          <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="font-display font-bold text-base text-white">
                هل كانت سلسلة {activeChain.ownerName} هي الأضحك؟
              </p>
              <p className="text-xs text-slate-400">
                يمكنك اختيار سلسلة واحدة كـ «أضحك سلسلة» ورسمة واحدة كـ «أدق رسمة» في كل جولة.
              </p>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onVoteAward('funny', activeChain.ownerId)}
              className={`min-h-[46px] px-5 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isVotedFunny
                  ? 'bg-[#C81E2B] text-white'
                  : 'bg-amber-400/15 border border-amber-400/40 hover:bg-amber-400/25 text-amber-200'
              }`}
            >
              {isVotedFunny ? (
                <Check className="w-4 h-4 stroke-[2.75]" />
              ) : (
                <Laugh className="w-4 h-4" />
              )}
              <span>{isVotedFunny ? 'اخترتها كأضحك سلسلة' : 'تصويت: أضحك سلسلة'}</span>
              {currentChainFunnyVotes > 0 && (
                <span className="font-mono tabular-nums">({currentChainFunnyVotes})</span>
              )}
            </motion.button>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Footer Reveal Controls */}
      <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-300 tabular-nums">
          <span>
            أصوات أضحك سلسلة:{' '}
            <strong className="text-amber-300">{totalFunnyVotes}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>
            أصوات أدق رسمة:{' '}
            <strong className="text-emerald-300">{totalDrawingVotes}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">

          {isHost ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onRevealAwards}
              className="min-h-[50px] px-7 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#C81E2B]/25 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trophy className="w-4 h-4" />
              <span>كشف جوائز الجولة</span>
            </motion.button>
          ) : (
            <span className="text-xs text-slate-400">
              سيقوم صاحب الغرفة بكشف الجوائز بعد استعراض السلاسل
            </span>
          )}
        </div>
      </section>
    </div>
  );
}
