import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { getBaraCategoryLabel } from '../../data/baraWords';
import { sound } from '../../lib/sound';
import type { BaraGameState, Player } from '../../types/game';

interface BaraRoleRevealProps {
  game: BaraGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onMarkReady: () => void;
  onBeginDiscussion: () => void;
}

export function BaraRoleReveal({
  game,
  players,
  currentPlayerId,
  isHost,
  onMarkReady,
  onBeginDiscussion,
}: BaraRoleRevealProps) {
  const [isRevealed, setIsRevealed] = useState(false);
  const autoStartedRef = useRef(false);

  const isOutsider = currentPlayerId === game.outsiderId;
  const isReady = Boolean(game.readyPlayerIds[currentPlayerId]);
  const readyCount = players.filter((p) => game.readyPlayerIds[p.id]).length;
  const allReady = players.length > 0 && readyCount === players.length;
  const categoryLabel = getBaraCategoryLabel(game.categoryId);

  useEffect(() => {
    if (!isHost || !allReady || autoStartedRef.current) return;
    autoStartedRef.current = true;
    onBeginDiscussion();
  }, [allReady, isHost, onBeginDiscussion]);

  const handleToggleReveal = () => {
    sound.reveal();
    setIsRevealed((prev) => !prev);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
    >
      {/* Secret Role Card */}
      <section className="lg:col-span-7 rounded-3xl bg-[#15171E] border border-white/[0.08] p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <span>بطاقتك السرية</span>
            <span aria-hidden="true">·</span>
            <span>القسم: {categoryLabel}</span>
          </div>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
            اكشف دورك بسرّية
          </h2>
          <p className="text-sm text-slate-400">
            تأكد إن محدش بيبص على شاشتك قبل ما تضغط على زر الإظهار.
          </p>
        </div>

        {/* Private Card Area */}
        <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-6 sm:p-8 min-h-[220px] flex flex-col items-center justify-center text-center">
          <AnimatePresence mode="wait">
            {!isRevealed ? (
              <motion.div
                key="card-hidden"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.16 }}
                className="space-y-3 max-w-sm"
              >
                <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400/10 border border-amber-400/25 flex items-center justify-center text-amber-300">
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <p className="font-display font-bold text-lg text-white">
                  البطاقة مخفية حالياً
                </p>
                <p className="text-sm text-slate-400 leading-relaxed">
                  اضغط على الزر بالأسفل لمعرفة الكلمة السرية أو إذا كنت «برا السالفة».
                </p>
              </motion.div>
            ) : isOutsider ? (
              <motion.div
                key="card-outsider"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className="space-y-3.5 max-w-md"
              >
                <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center text-rose-400">
                  <AlertTriangle className="w-7 h-7" />
                </div>
                <p className="text-xs font-semibold text-slate-400">
                  القسم: <span className="text-slate-200">{categoryLabel}</span>
                </p>
                <h3 className="font-display font-extrabold text-3xl text-rose-300">
                  أنت برا السالفة!
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  مش معاك الكلمة السرية! مثّل إنك فاهم الموضوع، اسأل وجاوب بذكاء، وحاول تلقط الكلمة من كلام صحابك من غير ما تفضح نفسك.
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="card-insider"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className="space-y-3.5 max-w-md"
              >
                <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
                  <KeyRound className="w-7 h-7" />
                </div>
                <p className="text-xs font-semibold text-slate-400">
                  الكلمة السرية في قسم <span className="text-slate-200">{categoryLabel}</span>
                </p>
                <h3 className="font-display font-extrabold text-3xl sm:text-4xl text-amber-300">
                  {game.secretWord}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  أنت جوه السالفة! اسأل أصحابك أسئلة ذكية تكشف مين مش عارف الكلمة، بس احذر توضّحها زيادة!
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Toggle Show/Hide + Ready Button */}
        <div className="flex flex-col sm:flex-row items-stretch gap-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={handleToggleReveal}
            className="flex-1 min-h-[52px] px-5 rounded-2xl bg-[#0F1117] border border-white/15 hover:border-amber-400/50 text-white font-display font-bold text-base inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
          >
            {isRevealed ? (
              <>
                <EyeOff className="w-5 h-5 text-slate-300" />
                <span>إخفاء الكلمة</span>
              </>
            ) : (
              <>
                <Eye className="w-5 h-5 text-amber-400" />
                <span>إظهار الكلمة</span>
              </>
            )}
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={isReady}
            onClick={onMarkReady}
            className={`flex-1 min-h-[52px] px-5 rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-default ${
              isReady
                ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-300'
                : 'bg-slate-100 hover:bg-white text-[#0B0C10]'
            }`}
          >
            <Check className="w-5 h-5" />
            <span>{isReady ? 'أنت جاهز للنقاش' : 'شفت بطاقتي — جاهز'}</span>
          </motion.button>
        </div>
      </section>

      {/* Players Ready Panel + Host Start Discussion */}
      <section className="lg:col-span-5 rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display font-bold text-lg text-white">جاهزية اللاعبين</h3>
          <span className="text-sm text-amber-300 font-semibold tabular-nums">
            {readyCount} / {players.length} جاهز
          </span>
        </div>

        <ul className="divide-y divide-white/[0.06]">
          {players.map((player) => {
            const avatar = getAvatarById(player.avatarId);
            const playerReady = Boolean(game.readyPlayerIds[player.id]);
            return (
              <li
                key={player.id}
                className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl ${avatar.bgClass} flex items-center justify-center text-lg shrink-0`}
                    aria-hidden="true"
                  >
                    {avatar.emoji}
                  </div>
                  <span className="font-semibold text-white text-sm sm:text-base truncate">
                    {player.name}
                  </span>
                </div>

                {playerReady ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>جاهز</span>
                  </span>
                ) : (
                  <span className="text-xs text-slate-400 shrink-0">يكشف البطاقة...</span>
                )}
              </li>
            );
          })}
        </ul>

        <div className="pt-4 border-t border-white/[0.07] space-y-2">
          {isHost ? (
            <>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={!allReady}
                onClick={onBeginDiscussion}
                className="w-full min-h-[54px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:bg-zinc-800 disabled:text-slate-400 text-white font-display font-extrabold text-base inline-flex items-center justify-center gap-2.5 transition-colors shadow-lg shadow-[#C81E2B]/25 cursor-pointer disabled:cursor-not-allowed"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>
                  {allReady
                    ? 'ابدأ مرحلة النقاش'
                    : `بانتظار جاهزية الجميع (${readyCount}/${players.length})`}
                </span>
              </motion.button>
            </>
          ) : (
            <p className="text-sm text-slate-400 text-center">
              سينتقل اللعب للنقاش تلقائياً فور تأكيد الجميع...
            </p>
          )}
        </div>
      </section>
    </motion.div>
  );
}
