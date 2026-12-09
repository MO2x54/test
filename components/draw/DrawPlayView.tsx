import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Flame,
  Lock,
  Paintbrush,
  SendHorizontal,
  SkipForward,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { getDrawConcreteCategoryLabel } from '../../data/drawWords';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import { buildMaskedWordHint, countWordLetters } from '../../lib/drawEngine';
import { sound } from '../../lib/sound';
import type {
  ConnectionMode,
  DrawGameState,
  DrawStroke,
  Player,
} from '../../types/game';
import { DrawCanvas } from './DrawCanvas';

interface DrawPlayViewProps {
  game: DrawGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  mode: ConnectionMode;
  onSyncStrokes: (strokes: DrawStroke[]) => void;
  onSubmitGuess: (text: string) => Promise<'correct' | 'close' | 'guess' | 'ignored'>;
  onEndTurn: () => void;
  onSimulateDemoAction?: () => void;
}

interface ViewportMetrics {
  isMobile: boolean;
  height: number;
  offsetTop: number;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function readViewportMetrics(): ViewportMetrics {
  if (typeof window === 'undefined') {
    return { isMobile: false, height: 800, offsetTop: 0 };
  }
  const vv = window.visualViewport;
  return {
    isMobile: window.innerWidth < 1024,
    height: Math.round(vv ? vv.height : window.innerHeight),
    offsetTop: Math.max(0, Math.round(vv ? vv.offsetTop : 0)),
  };
}

export function DrawPlayView({
  game,
  players,
  currentPlayerId,
  isHost,
  mode: _mode,
  onSyncStrokes,
  onSubmitGuess,
  onEndTurn,
  onSimulateDemoAction: _onSimulateDemoAction,
}: DrawPlayViewProps) {
  const [guessInput, setGuessInput] = useState('');
  const [isGuessInputFocused, setIsGuessInputFocused] = useState(false);
  const [viewport, setViewport] = useState<ViewportMetrics>(() => readViewportMetrics());
  const [privateCloseMessages, setPrivateCloseMessages] = useState<
    Array<{ id: string; text: string; createdAt: number }>
  >([]);
  const [remainingSec, setRemainingSec] = useState<number>(() =>
    game.turnEndsAt
      ? Math.max(0, Math.ceil((game.turnEndsAt - Date.now()) / 1000))
      : game.drawDurationSec,
  );
  const autoEndedTurnRef = useRef<number | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const guessInputRef = useRef<HTMLInputElement | null>(null);
  const blurTimeoutRef = useRef<number | null>(null);

  const drawer = players.find((p) => p.id === game.drawerId);
  const drawerAvatar = getAvatarById(drawer?.avatarId ?? 'fox');
  const isDrawer = currentPlayerId === game.drawerId;
  const canDraw = isDrawer;
  const hasGuessedCorrectly = Boolean(game.guessedPlayerIds[currentPlayerId]);
  const secretWord = game.currentWord?.word ?? '';
  const wordCategory = game.currentWord
    ? getDrawConcreteCategoryLabel(game.currentWord.category)
    : '';
  const letterCount = countWordLetters(secretWord);
  const hasTimer = Boolean(game.turnEndsAt);
  const revealFirstLetter =
    hasTimer && remainingSec <= Math.floor(game.drawDurationSec / 2);

  const guessersTotal = players.filter((p) => p.id !== game.drawerId).length;
  const guessedCount = Object.keys(game.guessedPlayerIds).length;
  const isUrgent = hasTimer && remainingSec <= 15;

  // Keep canvas pinned above the chat inside the live visual viewport when a mobile guesser opens the keyboard
  const isMobileKeyboardDock = !isDrawer && viewport.isMobile && isGuessInputFocused;

  useCountdownSound(remainingSec, hasTimer);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncViewport = () => {
      setViewport(readViewportMetrics());
    };
    syncViewport();
    const vv = window.visualViewport;
    window.addEventListener('resize', syncViewport);
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (blurTimeoutRef.current !== null) {
        window.clearTimeout(blurTimeoutRef.current);
      }
    };
  }, []);

  // Reset mobile keyboard dock cleanly if player becomes drawer or turn changes
  useEffect(() => {
    if (isDrawer) {
      setIsGuessInputFocused(false);
    }
  }, [isDrawer, game.turnIndex]);

  // Synced countdown ticker
  useEffect(() => {
    if (!game.turnEndsAt) {
      setRemainingSec(0);
      return;
    }

    const tick = () => {
      const left = Math.max(0, Math.ceil((game.turnEndsAt! - Date.now()) / 1000));
      setRemainingSec(left);

      if (left === 0 && isHost && autoEndedTurnRef.current !== game.turnIndex) {
        autoEndedTurnRef.current = game.turnIndex;
        onEndTurn();
      }
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [game.turnEndsAt, game.turnIndex, isHost, onEndTurn]);

  // Clear private close-guess hints whenever turn changes or player solves the word
  useEffect(() => {
    setPrivateCloseMessages([]);
  }, [game.turnIndex, game.drawerId, hasGuessedCorrectly]);

  // Merge public room messages with strictly local private close-guess notices
  const visibleMessages = useMemo(() => {
    const publicSafe = game.messages.filter(
      (m) => m.kind !== 'close' || m.playerId === currentPlayerId,
    );
    const localPrivate = privateCloseMessages.map((pm) => ({
      id: pm.id,
      playerId: currentPlayerId,
      playerName: 'أنت',
      text: pm.text,
      kind: 'close' as const,
      createdAt: pm.createdAt,
    }));
    return [...publicSafe, ...localPrivate].sort((a, b) => a.createdAt - b.createdAt);
  }, [game.messages, privateCloseMessages, currentPlayerId]);

  // Keep chat scrolled to latest message (including immediately after entering keyboard dock mode)
  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [visibleMessages.length, isMobileKeyboardDock, viewport.height]);

  const handleGuessInputFocus = () => {
    if (blurTimeoutRef.current !== null) {
      window.clearTimeout(blurTimeoutRef.current);
      blurTimeoutRef.current = null;
    }
    setViewport(readViewportMetrics());
    setIsGuessInputFocused(true);
  };

  const handleGuessInputBlur = () => {
    // Brief debounce prevents flicker when tapping the Send button
    blurTimeoutRef.current = window.setTimeout(() => {
      if (document.activeElement !== guessInputRef.current) {
        setIsGuessInputFocused(false);
      }
    }, 120);
  };

  const handleDismissKeyboard = () => {
    sound.click();
    guessInputRef.current?.blur();
    setIsGuessInputFocused(false);
  };

  const handleGuessSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = guessInput.trim();
    if (!trimmed || isDrawer) return;
    setGuessInput('');
    const result = await onSubmitGuess(trimmed);
    if (result === 'correct') {
      sound.correct();
    } else if (result === 'close') {
      sound.reveal();
      const now = Date.now();
      setPrivateCloseMessages((prev) => [
        ...prev.slice(-9),
        {
          id: `priv_close_${now}_${Math.random().toString(36).slice(2, 6)}`,
          text: trimmed,
          createdAt: now,
        },
      ]);
    }
  };

  const sortedPlayers = [...players].sort(
    (a, b) => (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0),
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      style={
        isMobileKeyboardDock
          ? {
              top: viewport.offsetTop,
              height: viewport.height,
            }
          : undefined
      }
      className={
        isMobileKeyboardDock
          ? 'fixed inset-x-0 z-50 bg-[#0B0C10] flex flex-col px-2.5 pt-2 pb-2 gap-2 overflow-hidden'
          : 'space-y-3 sm:space-y-5'
      }
    >
      {/* Top Turn HUD: compacts seamlessly into a single tight bar when mobile keyboard is open */}
      {isMobileKeyboardDock ? (
        <section className="shrink-0 rounded-2xl bg-[#15171E] border border-white/[0.08] px-3 py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {hasGuessedCorrectly ? (
              <span className="font-display font-extrabold text-sm text-amber-300 truncate">
                {secretWord}
              </span>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <span
                  dir="rtl"
                  className="font-display font-extrabold text-sm text-white tracking-[0.16em] truncate select-none"
                >
                  {buildMaskedWordHint(secretWord, revealFirstLetter)}
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                  ({letterCount})
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] text-slate-400 tabular-nums">
              {guessedCount}/{guessersTotal}
            </span>
            {hasTimer && (
              <div
                className={`flex items-center gap-1 px-2 py-1 rounded-xl border tabular-nums ${
                  isUrgent
                    ? 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                    : 'bg-[#0F1117] border-white/10 text-amber-300'
                }`}
              >
                <Clock className="w-3 h-3 shrink-0" />
                <span dir="ltr" className="font-mono font-bold text-xs">
                  {formatTimer(remainingSec)}
                </span>
              </div>
            )}
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleDismissKeyboard}
              aria-label="إغلاق لوحة المفاتيح"
              title="إغلاق لوحة المفاتيح"
              className="w-7 h-7 rounded-xl bg-[#0F1117] border border-white/10 hover:border-white/25 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </section>
      ) : (
        <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] px-3.5 py-3 sm:px-6 sm:py-4 flex flex-col md:flex-row items-center justify-between gap-2.5 sm:gap-4">
          {/* Mobile Row 1: Drawer + Timer side-by-side on narrow screens */}
          <div className="w-full md:w-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div
                className={`w-9 h-9 sm:w-11 sm:h-11 rounded-2xl ${drawerAvatar.bgClass} border border-white/10 flex items-center justify-center text-lg sm:text-xl shrink-0 select-none`}
                aria-hidden="true"
              >
                {drawerAvatar.emoji}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-amber-300 font-semibold">
                  <Paintbrush className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  <span>الرسام الآن</span>
                </div>
                <p className="font-display font-bold text-sm sm:text-base text-white truncate">
                  {drawer?.name ?? 'الرسام'}
                  {isDrawer && <span className="text-slate-400 font-normal"> (أنت)</span>}
                </p>
              </div>
            </div>

            {/* Mobile-only compact timer aligned with drawer identity */}
            <div className="md:hidden shrink-0">
              {hasTimer ? (
                <div
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border tabular-nums ${
                    isUrgent
                      ? 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                      : 'bg-[#0F1117] border-white/10 text-amber-300'
                  }`}
                  aria-live="off"
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span dir="ltr" className="font-mono font-bold text-base">
                    {formatTimer(remainingSec)}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border bg-[#0F1117] border-white/10 text-slate-300">
                  <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                  <span className="font-display font-bold text-xs">بدون مؤقت</span>
                </div>
              )}
            </div>
          </div>

          {/* Secret Word (Drawer / Guessed) OR Masked Hint (Guessers) */}
          <div className="text-center space-y-0.5 sm:space-y-1">
            {isDrawer || hasGuessedCorrectly ? (
              <>
                <p className="text-[11px] sm:text-xs text-slate-400">
                  {isDrawer ? 'الكلمة السرية المطلوب رسمها' : 'أحسنت! خمّنت الكلمة صح'}
                  {wordCategory && ` · ${wordCategory}`}
                </p>
                <p className="font-display font-extrabold text-xl sm:text-3xl text-amber-300 tracking-wide">
                  {secretWord}
                </p>
              </>
            ) : (
              <>
                <p className="text-[11px] sm:text-xs text-slate-400 tabular-nums">
                  {wordCategory} · {letterCount} حروف
                  {revealFirstLetter && ' · تلميح الحرف الأول'}
                </p>
                <p
                  dir="rtl"
                  className="font-display font-extrabold text-xl sm:text-3xl text-white tracking-[0.22em] select-none"
                >
                  {buildMaskedWordHint(secretWord, revealFirstLetter)}
                </p>
              </>
            )}
          </div>

          {/* Desktop Countdown Timer / Untimed Badge */}
          <div className="hidden md:block shrink-0">
            {hasTimer ? (
              <div
                className={`flex items-center gap-2 px-4 py-2 rounded-2xl border tabular-nums ${
                  isUrgent
                    ? 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                    : 'bg-[#0F1117] border-white/10 text-amber-300'
                }`}
                aria-live="off"
              >
                <Clock className="w-4 h-4 shrink-0" />
                <span dir="ltr" className="font-mono font-bold text-xl">
                  {formatTimer(remainingSec)}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-4 py-2 rounded-2xl border bg-[#0F1117] border-white/10 text-slate-300">
                <Clock className="w-4 h-4 shrink-0 text-slate-400" />
                <span className="font-display font-bold text-xs">بدون مؤقت</span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Main Stage: preserves exact DOM tree for canvas & guess input across normal and mobile-keyboard modes */}
      <div
        className={
          isMobileKeyboardDock
            ? 'flex-1 min-h-0 flex flex-col gap-2 overflow-hidden'
            : 'grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5 items-start'
        }
      >
        {/* Canvas Column */}
        <div
          className={
            isMobileKeyboardDock
              ? 'shrink-0 h-[44%] min-h-[136px] max-h-[225px] w-full'
              : 'lg:col-span-8 space-y-2.5 sm:space-y-3'
          }
        >
          <DrawCanvas
            strokes={game.strokes}
            canDraw={canDraw}
            onSyncStrokes={onSyncStrokes}
            fitContainer={isMobileKeyboardDock}
          />

          {/* Compact Turn Controls Strip (hidden while mobile keyboard dock is active) */}
          {!isMobileKeyboardDock && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
              <span className="text-xs sm:text-sm text-slate-400 tabular-nums">
                خمّن بشكل صحيح: <strong className="text-white">{guessedCount}</strong> من{' '}
                {guessersTotal}
              </span>

              <div className="flex items-center gap-2 flex-wrap">
                {(isDrawer || (isHost && !hasTimer)) && (
                  <button
                    type="button"
                    onClick={onEndTurn}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#15171E] border border-white/10 hover:border-white/25 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4 text-amber-400" />
                    <span>إنهاء الدور الآن</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Live Chat & Scores Column */}
        <div
          className={
            isMobileKeyboardDock
              ? 'flex-1 min-h-0 flex flex-col overflow-hidden'
              : 'lg:col-span-4 space-y-4'
          }
        >
          {/* Guessing Chat Panel */}
          <section
            aria-label="شات التخمين المباشر"
            className={
              isMobileKeyboardDock
                ? 'rounded-2xl bg-[#15171E] border border-white/[0.08] flex-1 min-h-0 flex flex-col overflow-hidden'
                : 'rounded-3xl bg-[#15171E] border border-white/[0.08] flex flex-col h-[280px] sm:h-[360px] lg:h-[450px] overflow-hidden'
            }
          >
            {!isMobileKeyboardDock && (
              <div className="px-4 py-2.5 sm:py-3 border-b border-white/[0.07] flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-white">شات التخمين</h3>
                <span className="text-xs text-slate-400">
                  {isDrawer ? 'تخمينات أصحابك لحظياً' : 'اكتب تخمينك بسرعة'}
                </span>
              </div>
            )}

            {/* Messages Feed */}
            <div
              ref={chatScrollRef}
              className={`flex-1 min-h-0 overflow-y-auto ${
                isMobileKeyboardDock ? 'px-2.5 py-2 space-y-1.5' : 'px-3.5 py-3 space-y-2'
              }`}
            >
              {visibleMessages.length === 0 ? (
                <p
                  className={`text-xs text-slate-500 text-center ${
                    isMobileKeyboardDock ? 'py-3' : 'py-8'
                  }`}
                >
                  لم يكتب أحد تخميناً بعد...
                </p>
              ) : (
                visibleMessages.map((msg) => {
                  if (msg.kind === 'system') {
                    return (
                      <p
                        key={msg.id}
                        className="text-xs text-slate-400 text-center py-0.5"
                      >
                        {msg.text}
                      </p>
                    );
                  }

                  if (msg.kind === 'correct') {
                    return (
                      <div
                        key={msg.id}
                        className={`rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-between gap-2 text-xs ${
                          isMobileKeyboardDock ? 'px-2.5 py-1.5' : 'px-3 py-2'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-emerald-200 font-bold min-w-0">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span className="truncate">{msg.text}</span>
                        </div>
                        {typeof msg.pointsEarned === 'number' && (
                          <span className="font-mono font-bold text-emerald-300 tabular-nums shrink-0">
                            +{msg.pointsEarned}
                          </span>
                        )}
                      </div>
                    );
                  }

                  if (msg.kind === 'close') {
                    return (
                      <div
                        key={msg.id}
                        className={`rounded-2xl bg-amber-400/12 border border-amber-400/35 space-y-1 text-xs ${
                          isMobileKeyboardDock ? 'px-2.5 py-1.5' : 'px-3 py-2'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                            <Flame className="w-3.5 h-3.5 shrink-0" />
                            <span>قريب جداً!</span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] text-amber-200/80 font-semibold shrink-0">
                            <Lock className="w-3 h-3 shrink-0" />
                            <span>يظهر لك وحدك</span>
                          </span>
                        </div>
                        <p className="text-slate-100 break-words">
                          تخمينك «{msg.text}» قريب جداً من الكلمة الصحيحة!
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`rounded-2xl bg-[#0F1117] text-xs leading-relaxed ${
                        isMobileKeyboardDock ? 'px-2.5 py-1.5' : 'px-3 py-2'
                      }`}
                    >
                      <span className="font-bold text-slate-200 ml-1.5">
                        {msg.playerName}:
                      </span>
                      <span className="text-slate-300 break-words">{msg.text}</span>
                    </div>
                  );
                })
              )}
            </div>

            {/* Guess Input Form */}
            <div
              className={`border-t border-white/[0.07] bg-[#0F1117]/70 shrink-0 ${
                isMobileKeyboardDock ? 'p-2' : 'p-3'
              }`}
            >
              {isDrawer ? (
                <p className="text-xs text-slate-400 text-center py-2">
                  أنت الرسام في هذا الدور — ارسم الكلمة بدون كتابة حروف
                </p>
              ) : (
                <form onSubmit={handleGuessSubmit} className="flex items-center gap-2">
                  <input
                    ref={guessInputRef}
                    type="text"
                    value={guessInput}
                    onChange={(e) => setGuessInput(e.target.value)}
                    onFocus={handleGuessInputFocus}
                    onBlur={handleGuessInputBlur}
                    enterKeyHint="send"
                    autoComplete="off"
                    maxLength={60}
                    placeholder={
                      hasGuessedCorrectly
                        ? 'أحسنت! يمكنك الدردشة بدون كشف الكلمة...'
                        : 'اكتب تخمينك هنا...'
                    }
                    className={`flex-1 min-w-0 px-3.5 rounded-xl bg-[#15171E] border border-white/10 focus:border-red-500 focus:outline-none text-base text-white placeholder:text-slate-500 ${
                      isMobileKeyboardDock ? 'min-h-[42px]' : 'min-h-[44px]'
                    }`}
                  />
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.95 }}
                    onMouseDown={(e) => e.preventDefault()}
                    onPointerDown={(e) => e.preventDefault()}
                    disabled={!guessInput.trim()}
                    aria-label="إرسال التخمين"
                    className={`rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:bg-zinc-800 disabled:text-slate-500 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed ${
                      isMobileKeyboardDock
                        ? 'min-h-[42px] min-w-[42px]'
                        : 'min-h-[44px] min-w-[44px]'
                    }`}
                  >
                    <SendHorizontal className="w-4 h-4 rotate-180" />
                  </motion.button>
                </form>
              )}
            </div>
          </section>

          {/* Compact Match Scoreboard (temporarily hidden only while mobile keyboard dock is open) */}
          {!isMobileKeyboardDock && (
            <section
              aria-label="نقاط اللاعبين الحالية"
              className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-white">الترتيب المباشر</h3>
                <span className="text-xs text-slate-400 tabular-nums">
                  {players.length} لاعبين
                </span>
              </div>

              <ul className="divide-y divide-white/[0.06]">
                {sortedPlayers.map((player) => {
                  const avatar = getAvatarById(player.avatarId);
                  const playerIsDrawer = player.id === game.drawerId;
                  const playerGuessed = Boolean(game.guessedPlayerIds[player.id]);
                  const score = game.matchScores[player.id] ?? 0;

                  return (
                    <li
                      key={player.id}
                      className="py-2 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl ${avatar.bgClass} flex items-center justify-center text-base shrink-0 select-none`}
                          aria-hidden="true"
                        >
                          {avatar.emoji}
                        </div>
                        <span className="text-sm font-semibold text-white truncate">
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

                      <span className="font-mono text-sm font-bold text-amber-300 tabular-nums shrink-0">
                        {score}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </div>
    </motion.div>
  );
}
