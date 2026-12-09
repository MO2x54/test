import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Bot,
  CheckCircle2,
  Clock,
  Palette,
  PenLine,
  Send,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { pickRandomTelephonePrompt } from '../../data/telephonePrompts';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import {
  getAssignedChainOwnerId,
  getTelephoneStepType,
  haveAllActivePlayersSubmitted,
} from '../../lib/telephoneEngine';
import { sound } from '../../lib/sound';
import type {
  ConnectionMode,
  DrawStroke,
  Player,
  RoomState,
  TelephoneGameState,
} from '../../types/game';
import { DrawCanvas } from '../draw/DrawCanvas';

interface TelephoneStepViewProps {
  room: RoomState;
  game: TelephoneGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  mode: ConnectionMode;
  onSubmitText: (text: string) => void;
  onSubmitDrawing: (strokes: DrawStroke[]) => void;
  onAdvanceStep: () => void;
  onSimulateDemoStep?: () => void;
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function TelephoneStepView({
  room,
  game,
  players,
  currentPlayerId,
  isHost,
  mode: _mode,
  onSubmitText,
  onSubmitDrawing,
  onAdvanceStep,
  onSimulateDemoStep: _onSimulateDemoStep,
}: TelephoneStepViewProps) {
  const stepIndex = game.currentStepIndex;
  const stepType = getTelephoneStepType(stepIndex);

  const [draftText, setDraftText] = useState('');
  const [localStrokes, setLocalStrokes] = useState<DrawStroke[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number>(() => {
    if (!game.stepEndsAt) return 0;
    return Math.max(0, Math.ceil((game.stepEndsAt - Date.now()) / 1000));
  });

  const autoSubmittedStepRef = useRef<number | null>(null);
  const hostAdvancedStepRef = useRef<number | null>(null);

  // Reset local editor buffers cleanly on every new step or round
  useEffect(() => {
    setDraftText('');
    setLocalStrokes([]);
    setIsSubmitting(false);
    autoSubmittedStepRef.current = null;
    hostAdvancedStepRef.current = null;
  }, [game.roundNumber, stepIndex]);

  // Synced countdown ticker
  useEffect(() => {
    if (!game.stepEndsAt) {
      setRemainingSec(0);
      return;
    }
    const updateRemaining = () => {
      const diff = Math.max(0, Math.ceil((game.stepEndsAt! - Date.now()) / 1000));
      setRemainingSec(diff);
    };
    updateRemaining();
    const interval = window.setInterval(updateRemaining, 250);
    return () => window.clearInterval(interval);
  }, [game.stepEndsAt]);

  useCountdownSound(remainingSec, game.phase === 'playing-step' && Boolean(game.stepEndsAt));

  const assignedChainOwnerId = useMemo(
    () => getAssignedChainOwnerId(game.seatOrder, currentPlayerId, stepIndex),
    [game.seatOrder, currentPlayerId, stepIndex],
  );

  const assignedChain = assignedChainOwnerId
    ? game.chains[assignedChainOwnerId] ?? null
    : null;

  // STRICT ISOLATION: only read the immediate previous step (stepIndex - 1)
  const previousEntry = useMemo(() => {
    if (!assignedChain || stepIndex === 0) return null;
    return assignedChain.entries.find((e) => e.stepIndex === stepIndex - 1) ?? null;
  }, [assignedChain, stepIndex]);

  const hasSubmitted = Boolean(game.stepSubmissions[currentPlayerId]);
  const isParticipant = Boolean(assignedChainOwnerId && assignedChain);

  const activeSeatPlayers = useMemo(
    () =>
      game.seatOrder
        .map((id) => room.players[id])
        .filter((p): p is Player => Boolean(p)),
    [game.seatOrder, room.players],
  );

  const submittedCount = useMemo(
    () => activeSeatPlayers.filter((p) => Boolean(game.stepSubmissions[p.id])).length,
    [activeSeatPlayers, game.stepSubmissions],
  );

  // Keep latest draft values accessible to timeout auto-submit effect without resetting timers
  const latestDraftRef = useRef({ draftText, localStrokes });
  latestDraftRef.current = { draftText, localStrokes };

  // Auto-submit non-empty local draft right as timer hits 0 so work is never lost
  useEffect(() => {
    if (
      game.phase !== 'playing-step' ||
      !isParticipant ||
      hasSubmitted ||
      !game.stepEndsAt ||
      remainingSec > 0
    ) {
      return;
    }
    if (autoSubmittedStepRef.current === stepIndex) return;
    autoSubmittedStepRef.current = stepIndex;

    if (stepType === 'draw') {
      if (latestDraftRef.current.localStrokes.length > 0) {
        onSubmitDrawing(latestDraftRef.current.localStrokes);
      }
    } else {
      const cleaned = latestDraftRef.current.draftText.trim();
      if (cleaned) {
        onSubmitText(cleaned);
      }
    }
  }, [
    game.phase,
    game.stepEndsAt,
    hasSubmitted,
    isParticipant,
    onSubmitDrawing,
    onSubmitText,
    remainingSec,
    stepIndex,
    stepType,
  ]);

  // Host disconnect-resilience: if a player leaves mid-step and all remaining active players
  // have already submitted, advance immediately without blocking!
  useEffect(() => {
    if (!isHost || game.phase !== 'playing-step') return;
    if (hostAdvancedStepRef.current === stepIndex) return;
    if (haveAllActivePlayersSubmitted(room.players, game)) {
      hostAdvancedStepRef.current = stepIndex;
      onAdvanceStep();
    }
  }, [game, isHost, onAdvanceStep, players.length, room.players, stepIndex]);

  // Host timer auto-advance: after a short grace window at 0s so client auto-submits arrive
  useEffect(() => {
    if (!isHost || game.phase !== 'playing-step' || !game.stepEndsAt) return;
    if (remainingSec > 0) return;
    if (hostAdvancedStepRef.current === stepIndex) return;

    const timer = window.setTimeout(() => {
      if (hostAdvancedStepRef.current === stepIndex) return;
      hostAdvancedStepRef.current = stepIndex;
      onAdvanceStep();
    }, 950);

    return () => window.clearTimeout(timer);
  }, [game.phase, game.stepEndsAt, isHost, onAdvanceStep, remainingSec, stepIndex]);

  const handleSuggestPrompt = () => {
    sound.click();
    const exclude = [...(room.usedTelephonePrompts ?? []), draftText.trim()].filter(Boolean);
    setDraftText(pickRandomTelephonePrompt(exclude));
  };

  const handleTextFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draftText.trim();
    if (!trimmed || isSubmitting || hasSubmitted) return;
    setIsSubmitting(true);
    onSubmitText(trimmed);
  };

  const handleDrawingSubmit = () => {
    if (isSubmitting || hasSubmitted) return;
    setIsSubmitting(true);
    onSubmitDrawing(localStrokes);
  };

  const hasTimer = Boolean(game.stepEndsAt);
  const isUrgent = hasTimer && remainingSec <= 10 && remainingSec > 0;
  const stepTitle =
    stepType === 'write'
      ? 'اكتب جملتك السرية'
      : stepType === 'draw'
        ? 'ارسم الجملة التي وصلتك'
        : 'خمّن ماذا تمثّل هذه الرسمة';

  const stepSubtitle =
    stepType === 'write'
      ? 'اكتب موقفاً طريفاً أو جملة واضحة ليستطيع اللاعب التالي رسمها.'
      : stepType === 'draw'
        ? 'ارسم الجملة التالية بأبسط شكل واضح — لا يرى أحد غيرك هذه الجملة الآن.'
        : 'انظر إلى الرسمة التالية واكتب أقرب جملة تصفها.';

  const StepIcon =
    stepType === 'write' ? PenLine : stepType === 'draw' ? Palette : Sparkles;

  return (
    <div className="space-y-5">
      {/* Step Banner & Live Countdown */}
      <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
            <StepIcon className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs text-slate-400 font-medium tabular-nums">
              <span>
                المرحلة {stepIndex + 1} من {game.totalSteps}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                أنهى {submittedCount} من {activeSeatPlayers.length}
              </span>
            </div>
            <h2 className="font-display font-bold text-lg sm:text-xl text-white">
              {stepTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              {stepSubtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
          {hasTimer ? (
            <div
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl border tabular-nums transition-colors ${
                isUrgent
                  ? 'bg-rose-500/15 border-rose-400/45 text-rose-200'
                  : 'bg-[#0F1117] border-white/[0.08] text-amber-300'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span dir="ltr" className="font-mono font-bold text-lg">
                {formatTimer(remainingSec)}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl border bg-[#0F1117] border-white/[0.08] text-amber-300">
              <Clock className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold">بدون مؤقت</span>
            </div>
          )}

          {isHost && !hasTimer && (
            <button
              type="button"
              onClick={onAdvanceStep}
              className="min-h-[40px] px-3.5 rounded-xl bg-amber-400/15 border border-amber-400/35 hover:bg-amber-400/25 text-xs font-bold text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              الانتقال للمرحلة التالية
            </button>
          )}
        </div>
      </div>

      {/* Main Task Area */}
      {!isParticipant ? (
        <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-6 sm:p-8 text-center space-y-3">
          <h3 className="font-display font-bold text-xl text-white">
            الجولة جارية حالياً
          </h3>
          <p className="text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
            انضممت بعد بدء هذه الجولة — يمكنك مشاهدة السلاسل والتصويت في المعرض فور انتهاء الخطوات، والمشاركة الكاملة في الجولة التالية.
          </p>
        </section>
      ) : hasSubmitted ? (
        <motion.section
          key="waiting-card"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-6 sm:p-8 space-y-6"
        >
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="font-display font-bold text-xl text-white">
              تم إرسال دورك بنجاح!
            </h3>
            <p className="text-sm text-slate-400">
              بانتظار انتهاء باقي اللاعبين للانتقال تلقائياً إلى المرحلة التالية...
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {activeSeatPlayers.map((player) => {
              const avatar = getAvatarById(player.avatarId);
              const done = Boolean(game.stepSubmissions[player.id]);
              return (
                <div
                  key={player.id}
                  className={`flex items-center justify-between gap-2.5 p-3 rounded-2xl border ${
                    done
                      ? 'bg-emerald-500/10 border-emerald-400/30'
                      : 'bg-[#0F1117] border-white/[0.07]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl ${avatar.bgClass} flex items-center justify-center text-lg shrink-0`}
                      aria-hidden="true"
                    >
                      {avatar.emoji}
                    </div>
                    <span className="text-sm font-semibold text-white truncate">
                      {player.name}
                    </span>
                    {player.isBot && (
                      <Bot className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-label="بوت" />
                    )}
                  </div>
                  {done ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>أنهى</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400 shrink-0">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{stepType === 'draw' ? 'يرسم' : 'يكتب'}</span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <p className="text-xs text-slate-400 text-center pt-2 border-t border-white/[0.07]">
            ينتقل الجميع تلقائياً للمرحلة التالية فور انتهاء الكل أو انتهاء الوقت.
          </p>
        </motion.section>
      ) : stepType === 'write' ? (
        /* STEP 0: Write initial secret sentence */
        <motion.form
          key="write-step-form"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleTextFormSubmit}
          className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-7 space-y-5"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <label
                htmlFor="telephone-start-sentence"
                className="text-sm font-semibold text-slate-200"
              >
                جملتك لبدء السلسلة
              </label>
              <button
                type="button"
                onClick={handleSuggestPrompt}
                className="min-h-[40px] px-3.5 rounded-xl bg-amber-400/15 border border-amber-400/35 hover:bg-amber-400/25 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>اقتراح جملة مضحكة</span>
              </button>
            </div>

            <input
              id="telephone-start-sentence"
              type="text"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              maxLength={90}
              autoFocus
              placeholder="مثال: قطة بتشرب شاي في البلكونة..."
              className="w-full min-h-[56px] px-4 rounded-2xl bg-[#0F1117] border border-white/12 focus:border-red-500 focus:outline-none text-white text-base sm:text-lg placeholder:text-slate-500 transition-colors"
            />
            <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
              <span>تلميح: الجمل القصيرة والواضحة تُنتج رسمات أضحك!</span>
              <span>{draftText.trim().length} / 90</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={!draftText.trim() || isSubmitting}
              className="w-full sm:w-auto min-h-[52px] px-8 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:bg-zinc-800 disabled:text-slate-400 text-white font-display font-extrabold text-base inline-flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#C81E2B]/25 cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
              <span>إرسال الجملة</span>
            </motion.button>
          </div>
        </motion.form>
      ) : stepType === 'draw' ? (
        /* ODD STEPS: Draw ONLY the previous sentence */
        <motion.section
          key="draw-step-section"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          <div className="rounded-3xl bg-[#15171E] border border-amber-400/35 p-5 sm:p-6 text-center space-y-1.5">
            <p className="text-xs font-semibold text-amber-300">الجملة المطلوب رسمها</p>
            <p className="font-display font-extrabold text-2xl sm:text-3xl text-white leading-snug">
              «{previousEntry?.text || 'مفاجأة سريعة من خيالك!'}»
            </p>
          </div>

          <DrawCanvas
            strokes={localStrokes}
            canDraw={true}
            onSyncStrokes={setLocalStrokes}
          />

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl bg-[#15171E] border border-white/[0.08] p-4">
            <p className="text-xs sm:text-sm text-slate-400 text-center sm:text-right">
              {localStrokes.length === 0
                ? 'ارسم خطاً واحداً على الأقل ثم اضغط إرسال.'
                : 'ممتاز! اضغط إرسال فور الانتهاء أو ستُرسل رسمتك تلقائياً عند انتهاء الوقت.'}
            </p>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={localStrokes.length === 0 || isSubmitting}
              onClick={handleDrawingSubmit}
              className="w-full sm:w-auto min-h-[50px] px-7 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:bg-zinc-800 disabled:text-slate-400 text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#C81E2B]/25 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
              <span>إرسال الرسمة</span>
            </motion.button>
          </div>
        </motion.section>
      ) : (
        /* EVEN STEPS >= 2: Guess ONLY the previous drawing */
        <motion.form
          key="guess-step-form"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleTextFormSubmit}
          className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-5"
        >
          <div className="space-y-3">
            <p className="text-xs font-semibold text-amber-300 text-center">
              الرسمة التي وصلتك — خمّن الجملة الأصلية!
            </p>

            {previousEntry?.strokes && previousEntry.strokes.length > 0 ? (
              <DrawCanvas strokes={previousEntry.strokes} canDraw={false} compact />
            ) : (
              <div className="max-w-lg mx-auto rounded-2xl bg-[#0F1117] border border-white/[0.08] p-8 text-center space-y-1.5">
                <p className="font-display font-bold text-base text-slate-200">
                  الرسام لم يُكمل رسمته في الوقت المحدد!
                </p>
                <p className="text-xs text-slate-400">
                  أطلق خيالك واكتب أي جملة مضحكة لتكمل السلسلة.
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-2 border-t border-white/[0.07]">
            <label
              htmlFor="telephone-guess-input"
              className="text-sm font-semibold text-slate-200 block"
            >
              تخمينك للرسمة
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="telephone-guess-input"
                type="text"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                maxLength={90}
                autoFocus
                placeholder="اكتب ماذا ترى في الرسمة..."
                className="flex-1 min-h-[52px] px-4 rounded-2xl bg-[#0F1117] border border-white/12 focus:border-red-500 focus:outline-none text-white text-base placeholder:text-slate-500 transition-colors"
              />
              <motion.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                disabled={!draftText.trim() || isSubmitting}
                className="min-h-[52px] px-7 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:bg-zinc-800 disabled:text-slate-400 text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
                <span>إرسال التخمين</span>
              </motion.button>
            </div>
          </div>
        </motion.form>
      )}

      {/* Compact Live Player Status Strip (shown while player is working) */}
      {!hasSubmitted && (
        <div className="rounded-2xl bg-[#15171E] border border-white/[0.07] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            {activeSeatPlayers.map((player) => {
              const avatar = getAvatarById(player.avatarId);
              const done = Boolean(game.stepSubmissions[player.id]);
              return (
                <span
                  key={player.id}
                  className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-xl border ${
                    done
                      ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-200'
                      : 'bg-[#0F1117] border-white/[0.06] text-slate-400'
                  }`}
                >
                  <span aria-hidden="true">{avatar.emoji}</span>
                  <span>{player.name}</span>
                  {player.isBot && (
                    <Bot className="w-3 h-3 text-amber-300 shrink-0" aria-label="بوت" />
                  )}
                  {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
