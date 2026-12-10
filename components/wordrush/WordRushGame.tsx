import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  Gavel,
  Infinity as InfinityIcon,
  Lock,
  Plus,
  Shuffle,
  Sparkles,
  Trophy,
  Type,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import {
  ARABIC_LETTERS_ALL,
  getWordRushTieRuleLabel,
} from '../../data/wordRushData';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import { sound } from '../../lib/sound';
import { validateWordRushSubmission } from '../../lib/wordRushEngine';
import type {
  Player,
  RoomState,
  WordRushGameState,
  WordRushWordItem,
} from '../../types/game';
import { WinnerPodium } from '../WinnerPodium';

interface WordRushGameProps {
  room: RoomState;
  game: WordRushGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onStartLetterRound: (letter: string, durationSec?: number) => Promise<void> | void;
  onAddWord: (text: string) => Promise<void> | void;
  onRemoveWord: (wordId: string) => Promise<void> | void;
  onEndWriting: () => Promise<void> | void;
  onToggleWordApproval: (
    targetPlayerId: string,
    wordId: string,
    approved?: boolean,
  ) => Promise<void> | void;
  onBulkSetPlayerWords: (
    targetPlayerId: string,
    mode: 'approve-all' | 'reject-flagged',
  ) => Promise<void> | void;
  onFinalizeRound: () => Promise<void> | void;
  onNextRound: (options?: {
    nextDurationSec?: number;
    nextLetter?: string;
  }) => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => void;
}

const DURATION_PRESETS = [20, 30, 45, 60, 90] as const;

export function WordRushGame({
  room,
  game,
  players,
  currentPlayerId,
  isHost,
  onStartLetterRound,
  onAddWord,
  onRemoveWord,
  onEndWriting,
  onToggleWordApproval,
  onBulkSetPlayerWords,
  onFinalizeRound,
  onNextRound,
  onRestartGame,
  onReturnToLobby,
}: WordRushGameProps) {
  const [now, setNow] = useState(() => Date.now());
  const [wordInput, setWordInput] = useState('');
  const [inputFeedback, setInputFeedback] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [isSubmittingWord, setIsSubmittingWord] = useState(false);

  // Host setup / between-rounds controls
  const [selectedSetupLetter, setSelectedSetupLetter] = useState<string>('م');
  const [durationDraft, setDurationDraft] = useState<number>(game.roundDurationSec);
  const [showNextLetterPicker, setShowNextLetterPicker] = useState(false);
  const [overrideNextLetter, setOverrideNextLetter] = useState<string>('');

  const inputRef = useRef<HTMLInputElement | null>(null);
  const usedLettersRef = useRef<string[]>(game.usedLetters ?? []);
  usedLettersRef.current = game.usedLetters ?? [];
  const lastWritingRoundKeyRef = useRef<string | null>(null);
  const autoEndRoundKeyRef = useRef<string | null>(null);
  const phaseSoundRef = useRef<string>('');

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const usedLettersKey = (game.usedLetters ?? []).join(',');
  const usedLettersSet = useMemo(
    () => new Set(usedLettersKey ? usedLettersKey.split(',') : []),
    [usedLettersKey],
  );

  // Keep duration draft synced only on round / setting change
  useEffect(() => {
    setDurationDraft(game.roundDurationSec);
  }, [game.roundDurationSec, game.roundNumber, game.startedAt]);

  // Reset local round UI ONLY on explicit round/phase transitions — never on Firebase word/timer updates
  useEffect(() => {
    setInputFeedback(null);
    setShowNextLetterPicker(false);
    setOverrideNextLetter('');

    if (game.phase === 'letter-setup') {
      const usedSet = new Set(usedLettersRef.current);
      const fresh = ARABIC_LETTERS_ALL.filter((l) => !usedSet.has(l));
      const pool = fresh.length > 0 ? fresh : ARABIC_LETTERS_ALL;
      setSelectedSetupLetter(pool[Math.floor(Math.random() * pool.length)] ?? 'م');
    }

    if (game.phase === 'writing') {
      const writingRoundKey = `${game.startedAt}:${game.roundNumber}`;
      if (lastWritingRoundKeyRef.current !== writingRoundKey) {
        lastWritingRoundKeyRef.current = writingRoundKey;
        setWordInput('');
      }
      const focusTimer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
      return () => window.clearTimeout(focusTimer);
    }

    // Leaving writing phase (review / results / finished / letter-setup): clear draft for next round
    lastWritingRoundKeyRef.current = null;
    setWordInput('');
  }, [game.phase, game.roundNumber, game.startedAt]);

  // Clear brief shake state after animation finishes (without remounting input)
  useEffect(() => {
    if (!isShaking) return;
    const t = window.setTimeout(() => setIsShaking(false), 300);
    return () => window.clearTimeout(t);
  }, [isShaking]);

  // Sound cues on major phase changes
  useEffect(() => {
    const key = `${game.startedAt}:${game.roundNumber}:${game.phase}`;
    if (phaseSoundRef.current === key) return;
    phaseSoundRef.current = key;
    if (game.phase === 'review') {
      sound.reveal();
    } else if (game.phase === 'round-results') {
      const summary = game.roundSummary;
      if (summary?.winnerIds.includes(currentPlayerId)) {
        sound.correct();
      } else {
        sound.roundEnd();
      }
    } else if (game.phase === 'finished') {
      sound.victory();
    }
  }, [game.phase, game.roundNumber, game.startedAt, game.roundSummary, currentPlayerId]);

  // Live countdown ticker during writing phase
  useEffect(() => {
    if (game.phase !== 'writing' || !game.writingEndsAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [game.phase, game.writingEndsAt]);

  const remainingMs =
    game.phase === 'writing' && game.writingEndsAt
      ? Math.max(0, game.writingEndsAt - now)
      : null;
  const remainingSec =
    remainingMs !== null ? Math.ceil(remainingMs / 1000) : null;
  const timerProgressPct =
    remainingMs !== null && game.roundDurationSec > 0
      ? Math.max(
          0,
          Math.min(100, (remainingMs / (game.roundDurationSec * 1000)) * 100),
        )
      : 100;

  useCountdownSound(
    remainingSec,
    game.phase === 'writing' && remainingSec !== null,
  );

  // Auto-end writing phase when timer hits 0 (host-authoritative)
  useEffect(() => {
    if (
      !isHost ||
      game.phase !== 'writing' ||
      remainingMs === null ||
      remainingMs > 0
    ) {
      return;
    }
    const roundKey = `${game.startedAt}:${game.roundNumber}`;
    if (autoEndRoundKeyRef.current === roundKey) return;
    autoEndRoundKeyRef.current = roundKey;
    void onEndWriting();
  }, [isHost, game.phase, game.roundNumber, game.startedAt, remainingMs, onEndWriting]);

  // Auto-clear gentle validation feedback after 3s
  useEffect(() => {
    if (!inputFeedback) return;
    const t = window.setTimeout(() => setInputFeedback(null), 3200);
    return () => window.clearTimeout(t);
  }, [inputFeedback]);

  const myWords: WordRushWordItem[] = useMemo(
    () =>
      Array.isArray(game.wordsByPlayer?.[currentPlayerId])
        ? game.wordsByPlayer[currentPlayerId]
        : [],
    [game.wordsByPlayer, currentPlayerId],
  );

  const handleWordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (game.phase !== 'writing' || isSubmittingWord) return;
    const raw = wordInput.trim();
    const check = validateWordRushSubmission(raw, game.currentLetter, myWords);
    if (!check.ok) {
      setInputFeedback(check.reason ?? 'كلمة غير صالحة لهذه الجولة.');
      setIsShaking(false);
      window.requestAnimationFrame(() => setIsShaking(true));
      sound.wrong();
      inputRef.current?.focus();
      return;
    }
    setInputFeedback(null);
    setWordInput('');
    setIsSubmittingWord(true);
    try {
      await onAddWord(raw);
    } finally {
      setIsSubmittingWord(false);
      inputRef.current?.focus();
    }
  };

  // Projected review standings (recalculates live as host toggles words)
  const reviewProjection = useMemo(() => {
    const rows = players.map((p) => {
      const list = Array.isArray(game.wordsByPlayer?.[p.id])
        ? game.wordsByPlayer[p.id]
        : [];
      const approvedCount = list.filter((w) => w.approved).length;
      const flaggedCount = list.filter((w) => Boolean(w.autoFlagReason)).length;
      return {
        player: p,
        words: list,
        approvedCount,
        totalCount: list.length,
        flaggedCount,
      };
    });
    rows.sort((a, b) => {
      if (b.approvedCount !== a.approvedCount) {
        return b.approvedCount - a.approvedCount;
      }
      return b.totalCount - a.totalCount;
    });
    const topApproved = rows.reduce((m, r) => Math.max(m, r.approvedCount), 0);
    const leaders =
      topApproved > 0
        ? rows.filter((r) => r.approvedCount === topApproved)
        : [];
    const isTie = leaders.length > 1;
    const tieNoPoints = isTie && game.tieRule === 'none';
    return { rows, topApproved, leaders, isTie, tieNoPoints };
  }, [players, game.wordsByPlayer, game.tieRule]);

  const sortedStandings = useMemo(() => {
    return [...players].sort((a, b) => {
      const scoreDiff =
        (game.matchScores?.[b.id] ?? 0) - (game.matchScores?.[a.id] ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      return (
        (game.totalAcceptedWords?.[b.id] ?? 0) -
        (game.totalAcceptedWords?.[a.id] ?? 0)
      );
    });
  }, [players, game.matchScores, game.totalAcceptedWords]);

  // ---------- FINISHED PHASE ----------
  if (game.phase === 'finished') {
    const podiumEntries = sortedStandings.map((p) => ({
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      isBot: p.isBot,
      score: game.matchScores?.[p.id] ?? 0,
      subtitle: `${game.totalAcceptedWords?.[p.id] ?? 0} كلمة مقبولة`,
    }));

    return (
      <div className="max-w-3xl mx-auto px-3 sm:px-4 py-4">
        <WinnerPodium
          title="نتائج لعبة الكلمات"
          subtitle={`انتهت ${game.totalRounds} جولات من سباق الكلمات العربية`}
          entries={podiumEntries}
          scoreUnit="نقطة"
          currentPlayerId={currentPlayerId}
          isHost={isHost}
          onPlayAgain={() => void onRestartGame()}
          onReturnToLobby={onReturnToLobby}
        />
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="max-w-5xl mx-auto px-3 sm:px-4 py-3 sm:py-5 space-y-4"
    >
      {/* Top Match Progress Bar */}
      <div className="rounded-2xl bg-[#131B2E] border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
            <Type className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm sm:text-base font-black text-white">
                لعبة الكلمات
              </span>
              <span className="text-xs font-bold text-amber-300 bg-amber-400/10 border border-amber-400/25 px-2 py-0.5 rounded-lg tabular-nums">
                الجولة {game.roundNumber} / {game.totalRounds}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {getWordRushTieRuleLabel(game.tieRule)}
            </p>
          </div>
        </div>

        {/* Mini live standings top 3 */}
        <div className="flex items-center gap-2 overflow-x-auto max-w-full">
          {sortedStandings.slice(0, 4).map((p, idx) => {
            const avatar = getAvatarById(p.avatarId);
            const pts = game.matchScores?.[p.id] ?? 0;
            const isMe = p.id === currentPlayerId;
            return (
              <div
                key={p.id}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs shrink-0 ${
                  isMe
                    ? 'bg-amber-400/12 border-amber-400/35 text-amber-100'
                    : 'bg-[#0F1117] border-white/10 text-slate-200'
                }`}
              >
                {idx === 0 && pts > 0 && (
                  <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                )}
                <span className="text-sm leading-none">{avatar.emoji}</span>
                <span className="font-bold max-w-[70px] truncate">{p.name}</span>
                <span className="font-black text-amber-300 tabular-nums">
                  {pts}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ---------- PHASE 1: LETTER SETUP (HOST PICK) ---------- */}
      {game.phase === 'letter-setup' && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl bg-[#131B2E] border border-white/10 p-5 sm:p-6 space-y-5"
        >
          {isHost ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-amber-400" />
                    <span>اختر حرف الجولة {game.roundNumber}</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 mt-1">
                    اختر أي حرف عربي بنفسك أو اضغط «حرف عشوائي»، واضبط مدة الجولة قبل الانطلاق.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    const fresh = ARABIC_LETTERS_ALL.filter(
                      (l) => !usedLettersSet.has(l) && l !== selectedSetupLetter,
                    );
                    const pool = fresh.length > 0 ? fresh : ARABIC_LETTERS_ALL;
                    const picked =
                      pool[Math.floor(Math.random() * pool.length)] ?? 'م';
                    setSelectedSetupLetter(picked);
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Shuffle className="w-4 h-4 text-amber-300" />
                  <span>حرف عشوائي</span>
                </button>
              </div>

              {/* Giant Selected Letter Preview */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-5 p-4 rounded-2xl bg-[#0F1117] border border-amber-400/25">
                <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-amber-400/25 to-orange-500/20 border-2 border-amber-400/60 flex items-center justify-center shadow-[0_0_30px_rgba(251,191,36,0.2)]">
                  <span className="text-5xl font-black text-amber-300">
                    {selectedSetupLetter}
                  </span>
                </div>
                <div className="text-center sm:text-right space-y-2.5 flex-1">
                  <div className="text-sm font-bold text-slate-300">
                    مدة الجولة المختارة
                  </div>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    {DURATION_PRESETS.map((sec) => {
                      const active = durationDraft === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            sound.click();
                            setDurationDraft(sec);
                          }}
                          className={`min-h-[36px] px-3 rounded-xl text-xs font-extrabold tabular-nums transition-all cursor-pointer ${
                            active
                              ? 'bg-[#C81E2B] text-white shadow-sm'
                              : 'bg-[#131B2E] border border-white/10 text-slate-300 hover:border-amber-400/40'
                          }`}
                        >
                          {sec} ثانية
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 28 Arabic Letters Grid */}
              <div className="grid grid-cols-7 sm:grid-cols-14 gap-2">
                {ARABIC_LETTERS_ALL.map((letter) => {
                  const isSelected = selectedSetupLetter === letter;
                  const wasUsed = usedLettersSet.has(letter);
                  return (
                    <button
                      key={letter}
                      type="button"
                      onClick={() => {
                        sound.click();
                        setSelectedSetupLetter(letter);
                      }}
                      className={`h-11 rounded-xl text-lg font-black transition-all cursor-pointer relative flex items-center justify-center ${
                        isSelected
                          ? 'bg-[#C81E2B] text-white scale-105 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
                          : wasUsed
                            ? 'bg-[#0F1117]/60 border border-white/5 text-slate-500 hover:text-slate-300 hover:border-white/20'
                            : 'bg-[#0F1117] border border-white/10 text-white hover:border-amber-400/50 hover:bg-amber-400/10'
                      }`}
                      title={wasUsed ? 'تم لعب هذا الحرف من قبل' : `حرف ${letter}`}
                    >
                      {letter}
                      {wasUsed && !isSelected && (
                        <span className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-slate-600" />
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() =>
                  void onStartLetterRound(selectedSetupLetter, durationDraft)
                }
                className="w-full min-h-[52px] rounded-2xl bg-gradient-to-l from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-[#0B0C10] font-black text-base inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(251,191,36,0.25)] transition-all cursor-pointer"
              >
                <Flame className="w-5 h-5" />
                <span>ابدأ الجولة بحرف «{selectedSetupLetter}»</span>
              </button>
            </>
          ) : (
            <div className="py-10 text-center space-y-3">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
                <Type className="w-8 h-8 animate-pulse" />
              </div>
              <h2 className="text-xl font-black text-white">
                الهوست يختار حرف الجولة {game.roundNumber}...
              </h2>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                جهّز نفسك للكتابة السريعة! بمجرد اختيار الحرف سيبدأ العدّاد فوراً للجميع.
              </p>
            </div>
          )}
        </motion.div>
      )}

      {/* ---------- PHASE 2: WRITING ---------- */}
      {game.phase === 'writing' && (
        <div className="space-y-4">
          {/* Hero Arena Header: Giant Required Letter + Timer + Host Stop */}
          <div className="rounded-3xl bg-gradient-to-br from-[#162038] via-[#131B2E] to-[#0F172A] border border-amber-400/25 p-4 sm:p-5 space-y-3.5 shadow-xl">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3.5">
                <motion.div
                  key={game.currentLetter}
                  initial={{ scale: 0.75, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-[#0B0C10] flex items-center justify-center shadow-[0_0_28px_rgba(251,191,36,0.35)] shrink-0"
                >
                  <span className="text-4xl sm:text-5xl font-black leading-none">
                    {game.currentLetter}
                  </span>
                </motion.div>
                <div>
                  <p className="text-xs font-bold text-amber-300/90">
                    الحرف المطلوب لهذه الجولة
                  </p>
                  <h2 className="text-lg sm:text-2xl font-black text-white leading-tight">
                    اكتب كلمات تبدأ بحرف «{game.currentLetter}»
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    أكبر عدد كلمات صحيحة يفوز بنقطة الجولة (+1)
                  </p>
                </div>
              </div>

              {/* Timer + Host Stop */}
              <div className="flex items-center gap-2.5 mr-auto sm:mr-0">
                {room.timerEnabled === false || remainingSec === null ? (
                  <div className="px-3.5 py-2 rounded-2xl bg-[#0F1117] border border-white/10 text-slate-200 inline-flex items-center gap-2 text-sm font-extrabold">
                    <InfinityIcon className="w-4 h-4 text-amber-300" />
                    <span>وقت مفتوح</span>
                  </div>
                ) : (
                  <div
                    className={`px-4 py-2 rounded-2xl border inline-flex items-center gap-2 text-lg sm:text-xl font-black tabular-nums transition-colors ${
                      remainingSec <= 5
                        ? 'bg-rose-500/20 border-rose-400/60 text-rose-200 animate-pulse'
                        : remainingSec <= 12
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                          : 'bg-[#0F1117] border-white/15 text-white'
                    }`}
                  >
                    <Clock className="w-5 h-5 shrink-0" />
                    <span>{remainingSec} ث</span>
                  </div>
                )}

                {isHost && (room.timerEnabled === false || remainingSec === null) && (
                  <button
                    type="button"
                    onClick={() => void onEndWriting()}
                    className="min-h-[42px] px-3.5 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Gavel className="w-4 h-4" />
                    <span>إنهاء للمراجعة</span>
                  </button>
                )}
              </div>
            </div>

            {/* Smooth Timer Progress Bar */}
            {room.timerEnabled !== false && remainingSec !== null && (
              <div className="h-2 rounded-full bg-[#0A0F1D] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    remainingSec <= 5
                      ? 'bg-rose-500'
                      : remainingSec <= 12
                        ? 'bg-amber-400'
                        : 'bg-emerald-400'
                  }`}
                  style={{ width: `${timerProgressPct}%` }}
                />
              </div>
            )}

            {/* Fast Word Entry Form — placed directly inside the hero panel so it stays visible above mobile keyboard */}
            <form onSubmit={handleWordSubmit} className="space-y-2 pt-1">
              <motion.div
                animate={
                  isShaking
                    ? { x: [0, -7, 7, -5, 5, 0] }
                    : { x: 0 }
                }
                transition={{ duration: 0.28 }}
                className="flex items-stretch gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  dir="rtl"
                  autoComplete="off"
                  autoCorrect="off"
                  enterKeyHint="send"
                  maxLength={36}
                  value={wordInput}
                  onChange={(e) => {
                    setWordInput(e.target.value);
                    if (inputFeedback) setInputFeedback(null);
                  }}
                  placeholder={`اكتب كلمة تبدأ بحرف «${game.currentLetter}» واضغط Enter...`}
                  className="flex-1 min-h-[50px] px-4 rounded-2xl bg-[#0A0F1D] border border-white/15 focus:border-red-500/70 focus:outline-none text-white placeholder:text-slate-500 text-base font-bold"
                />
                <button
                  type="submit"
                  disabled={isSubmittingWord || !wordInput.trim()}
                  className="min-h-[50px] px-5 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:opacity-45 disabled:hover:bg-[#C81E2B] text-white font-black text-sm sm:text-base inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-5 h-5" />
                  <span>إضافة</span>
                </button>
              </motion.div>

              <AnimatePresence>
                {inputFeedback && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs font-bold"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300" />
                    <span>{inputFeedback}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </form>
          </div>

          {/* Two-column body: My Private Word List + Live Player Counts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* My Submitted Words */}
            <div className="lg:col-span-2 rounded-3xl bg-[#131B2E] border border-white/10 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-black text-white">
                    كلماتك في هذه الجولة
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-black tabular-nums">
                    {myWords.length}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                  <span>مخفية عن الآخرين حتى المراجعة</span>
                </span>
              </div>

              {myWords.length === 0 ? (
                <div className="rounded-2xl bg-[#0F1117] border border-dashed border-white/10 py-10 px-4 text-center space-y-1.5">
                  <p className="text-sm font-bold text-slate-300">
                    لم تضف أي كلمة بعد!
                  </p>
                  <p className="text-xs text-slate-500">
                    اكتب بسرعة أي كلمة تبدأ بحرف «{game.currentLetter}» — يمكنك حذف أي كلمة قبل انتهاء الوقت.
                  </p>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <AnimatePresence initial={false}>
                    {[...myWords].reverse().map((item) => (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        className="inline-flex items-center gap-2 pl-2 pr-3 py-2 rounded-xl bg-[#0F1117] border border-white/12 text-white text-sm font-extrabold"
                      >
                        <span>{item.text}</span>
                        <button
                          type="button"
                          onClick={() => void onRemoveWord(item.id)}
                          aria-label={`حذف ${item.text}`}
                          className="w-6 h-6 rounded-lg bg-white/5 hover:bg-rose-500/25 text-slate-400 hover:text-rose-200 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* Live Player Word Counts (words stay secret!) */}
            <div className="rounded-3xl bg-[#131B2E] border border-white/10 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-white inline-flex items-center gap-2">
                  <Users className="w-4 h-4 text-sky-300" />
                  <span>عدّاد اللاعبين</span>
                </h3>
                <span className="text-[11px] font-semibold text-slate-400">
                  مباشر
                </span>
              </div>

              <div className="space-y-2">
                {players.map((p) => {
                  const avatar = getAvatarById(p.avatarId);
                  const count = game.wordsByPlayer?.[p.id]?.length ?? 0;
                  const isMe = p.id === currentPlayerId;
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${
                        isMe
                          ? 'bg-amber-400/10 border-amber-400/30'
                          : 'bg-[#0F1117] border-white/8'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl ${avatar.bgClass} flex items-center justify-center text-base shrink-0`}
                        >
                          {avatar.emoji}
                        </div>
                        <span className="text-xs sm:text-sm font-bold text-white truncate">
                          {p.name}
                          {isMe && (
                            <span className="text-[11px] text-amber-300 mr-1">
                              (أنت)
                            </span>
                          )}
                        </span>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-[#131B2E] border border-white/10 text-xs font-black text-emerald-300 tabular-nums shrink-0">
                        {count} {count === 1 ? 'كلمة' : 'كلمات'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- PHASE 3: HOST REVIEW & APPROVAL ---------- */}
      {game.phase === 'review' && (
        <div className="space-y-4">
          {/* Review Header & Live Projected Outcome */}
          <div className="rounded-3xl bg-[#131B2E] border border-amber-400/25 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-amber-400/20 border border-amber-400/50 text-amber-300 flex items-center justify-center text-3xl font-black shrink-0">
                  {game.currentLetter}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <Gavel className="w-4 h-4 text-amber-300" />
                    <h2 className="text-lg sm:text-xl font-black text-white">
                      مراجعة كلمات حرف «{game.currentLetter}»
                    </h2>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                    {isHost
                      ? 'اضغط على أي كلمة لقبولها أو رفضها فوراً — قرارك النهائي يحدد فائز الجولة.'
                      : 'الهوست يراجع الكلمات الآن... يمكنك متابعة القبول والرفض لحظياً.'}
                  </p>
                </div>
              </div>

              {isHost && (
                <button
                  type="button"
                  onClick={() => void onFinalizeRound()}
                  className="min-h-[46px] px-5 rounded-2xl bg-gradient-to-l from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-[#071510] font-black text-sm inline-flex items-center gap-2 shadow-[0_6px_20px_rgba(16,185,129,0.28)] cursor-pointer transition-all"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>اعتماد النتائج واحتساب النقطة</span>
                </button>
              )}
            </div>

            {/* Live Projected Leader Strip */}
            <div className="rounded-2xl bg-[#0F1117] border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <div className="flex items-center gap-2 text-slate-300 font-bold">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                <span>النتيجة المتوقعة حالياً:</span>
              </div>
              {reviewProjection.topApproved === 0 ? (
                <span className="font-bold text-slate-400">
                  لا توجد كلمات مقبولة حتى الآن (0 نقطة)
                </span>
              ) : reviewProjection.isTie ? (
                <span className="font-extrabold text-amber-300">
                  تعادل عند {reviewProjection.topApproved} كلمات (
                  {reviewProjection.leaders.map((l) => l.player.name).join(' و ')}) —{' '}
                  {reviewProjection.tieNoPoints
                    ? 'بدون نقاط حسب الإعدادات'
                    : '+1 نقطة لكل متصدر'}
                </span>
              ) : (
                <span className="font-extrabold text-emerald-300">
                  {reviewProjection.leaders[0]?.player.name} في الصدارة بـ{' '}
                  {reviewProjection.topApproved} كلمات (+1 نقطة)
                </span>
              )}
            </div>
          </div>

          {/* Player Word Review Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviewProjection.rows.map(
              ({ player, words, approvedCount, totalCount, flaggedCount }) => {
                const avatar = getAvatarById(player.avatarId);
                const isMe = player.id === currentPlayerId;
                const isLeading =
                  reviewProjection.topApproved > 0 &&
                  approvedCount === reviewProjection.topApproved;

                return (
                  <div
                    key={player.id}
                    className={`rounded-3xl bg-[#131B2E] border p-4 space-y-3.5 transition-colors ${
                      isLeading
                        ? 'border-emerald-400/45 shadow-[0_0_24px_rgba(16,185,129,0.1)]'
                        : 'border-white/10'
                    }`}
                  >
                    {/* Card Header */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl ${avatar.bgClass} flex items-center justify-center text-xl shrink-0`}
                        >
                          {avatar.emoji}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm sm:text-base font-black text-white truncate">
                              {player.name}
                            </span>
                            {isMe && (
                              <span className="text-[11px] font-bold text-amber-300">
                                (أنت)
                              </span>
                            )}
                            {isLeading && (
                              <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-slate-400 tabular-nums">
                            مقبولة:{' '}
                            <span className="text-emerald-300 font-black">
                              {approvedCount}
                            </span>{' '}
                            من {totalCount}
                          </p>
                        </div>
                      </div>

                      {isHost && totalCount > 0 && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void onBulkSetPlayerWords(player.id, 'approve-all')
                            }
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-400/30 text-emerald-200 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            <span>قبول الكل</span>
                          </button>
                          {flaggedCount > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                void onBulkSetPlayerWords(
                                  player.id,
                                  'reject-flagged',
                                )
                              }
                              className="px-2.5 py-1.5 rounded-xl bg-rose-500/12 hover:bg-rose-500/22 border border-rose-400/30 text-rose-200 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>رفض المشبوهة</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Word Chips */}
                    {words.length === 0 ? (
                      <div className="rounded-2xl bg-[#0F1117] border border-white/5 py-6 text-center text-xs font-semibold text-slate-500">
                        لم يكتب أي كلمة في هذه الجولة
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {words.map((w) => {
                          const approved = w.approved;
                          const subComment = w.autoFlagReason;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              disabled={!isHost}
                              onClick={() =>
                                isHost &&
                                void onToggleWordApproval(player.id, w.id)
                              }
                              className={`px-3 py-2 rounded-xl border text-right transition-all inline-flex items-center gap-2 ${
                                approved
                                  ? 'bg-emerald-500/12 border-emerald-400/40 text-white hover:bg-emerald-500/20'
                                  : 'bg-rose-500/10 border-rose-400/35 text-slate-400 hover:bg-rose-500/18'
                              } ${isHost ? 'cursor-pointer active:scale-95' : 'cursor-default'}`}
                            >
                              {approved ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : (
                                <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                              )}
                              <div className="flex flex-col items-start leading-tight">
                                <span
                                  className={`text-sm font-extrabold ${
                                    approved ? 'text-white' : 'line-through text-rose-200/75'
                                  }`}
                                >
                                  {w.text}
                                </span>
                                {subComment && (
                                  <span
                                    className={`text-[10px] font-bold mt-0.5 ${
                                      approved
                                        ? 'text-amber-300/90'
                                        : 'text-rose-300/90'
                                    }`}
                                  >
                                    {subComment}
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              },
            )}
          </div>

          {/* Bottom Host Confirm CTA for long mobile review lists */}
          {isHost && (
            <button
              type="button"
              onClick={() => void onFinalizeRound()}
              className="w-full min-h-[52px] rounded-2xl bg-gradient-to-l from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-[#071510] font-black text-base inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(16,185,129,0.28)] cursor-pointer transition-all"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>اعتماد نتائج الجولة {game.roundNumber} واحتساب النقطة</span>
            </button>
          )}
        </div>
      )}

      {/* ---------- PHASE 4: ROUND RESULTS ---------- */}
      {game.phase === 'round-results' && game.roundSummary && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          {/* Round Winner Celebration Banner */}
          <div className="rounded-3xl bg-gradient-to-br from-amber-500/15 via-[#131B2E] to-emerald-500/10 border border-amber-400/35 p-5 sm:p-6 text-center space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-300 text-xs font-black">
              <span>ملخص الجولة {game.roundSummary.roundNumber}</span>
              <span>·</span>
              <span>حرف «{game.roundSummary.letter}»</span>
            </div>

            {game.roundSummary.topAcceptedCount === 0 ? (
              <h2 className="text-xl sm:text-2xl font-black text-white">
                لم تُعتمد أي كلمات في هذه الجولة
              </h2>
            ) : game.roundSummary.tieNoPoints ? (
              <>
                <h2 className="text-xl sm:text-2xl font-black text-amber-300">
                  تعادل في الصدارة عند {game.roundSummary.topAcceptedCount} كلمات!
                </h2>
                <p className="text-sm text-slate-300">
                  حسب إعدادات الغرفة، لا تُحتسب نقطة عند التعادل.
                </p>
              </>
            ) : game.roundSummary.winnerIds.length > 1 ? (
              <>
                <h2 className="text-xl sm:text-2xl font-black text-emerald-300">
                  تعادل في الصدارة! +1 نقطة لكل متصدر
                </h2>
                <p className="text-sm font-bold text-white">
                  {game.roundSummary.winnerIds
                    .map((id) => playerMap[id]?.name ?? 'لاعب')
                    .join(' و ')}{' '}
                  بـ {game.roundSummary.topAcceptedCount} كلمات مقبولة
                </p>
              </>
            ) : (
              <>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  فائز الجولة:{' '}
                  <span className="text-amber-300">
                    {playerMap[game.roundSummary.winnerIds[0]]?.name ?? 'لاعب'}
                  </span>{' '}
                  (+1 نقطة)
                </h2>
                <p className="text-sm text-emerald-300 font-bold tabular-nums">
                  بـ {game.roundSummary.topAcceptedCount} كلمات مقبولة لحرف «
                  {game.roundSummary.letter}»
                </p>
              </>
            )}
          </div>

          {/* Detailed Round Breakdown & Overall Leaderboard */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* This Round Breakdown */}
            <div className="rounded-3xl bg-[#131B2E] border border-white/10 p-4 sm:p-5 space-y-3">
              <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>ترتيب هذه الجولة</span>
              </h3>
              <div className="space-y-2">
                {game.roundSummary.entries.map((entry, idx) => {
                  const p = playerMap[entry.playerId];
                  if (!p) return null;
                  const avatar = getAvatarById(p.avatarId);
                  return (
                    <div
                      key={entry.playerId}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl border ${
                        entry.isRoundWinner
                          ? 'bg-emerald-500/12 border-emerald-400/40'
                          : 'bg-[#0F1117] border-white/8'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 text-xs font-black text-slate-400 tabular-nums">
                          #{idx + 1}
                        </span>
                        <div
                          className={`w-8 h-8 rounded-xl ${avatar.bgClass} flex items-center justify-center text-base shrink-0`}
                        >
                          {avatar.emoji}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-white truncate">
                            {p.name}
                          </p>
                          <p className="text-[11px] text-slate-400 tabular-nums">
                            {entry.acceptedCount} مقبولة من {entry.totalSubmitted}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-black tabular-nums shrink-0 ${
                          entry.pointsEarned > 0
                            ? 'text-emerald-300'
                            : 'text-slate-500'
                        }`}
                      >
                        {entry.pointsEarned > 0 ? '+1 نقطة' : '0'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cumulative Match Standings */}
            <div className="rounded-3xl bg-[#131B2E] border border-white/10 p-4 sm:p-5 space-y-3">
              <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>الترتيب العام</span>
              </h3>
              <div className="space-y-2">
                {sortedStandings.map((p, idx) => {
                  const avatar = getAvatarById(p.avatarId);
                  const pts = game.matchScores?.[p.id] ?? 0;
                  const totalWords = game.totalAcceptedWords?.[p.id] ?? 0;
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl border ${
                        idx === 0 && pts > 0
                          ? 'bg-amber-400/12 border-amber-400/35'
                          : 'bg-[#0F1117] border-white/8'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 text-xs font-black text-slate-400 tabular-nums">
                          #{idx + 1}
                        </span>
                        <div
                          className={`w-8 h-8 rounded-xl ${avatar.bgClass} flex items-center justify-center text-base shrink-0`}
                        >
                          {avatar.emoji}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-white truncate">
                            {p.name}
                          </p>
                          <p className="text-[11px] text-slate-400 tabular-nums">
                            إجمالي الكلمات المقبولة: {totalWords}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-black text-amber-300 tabular-nums shrink-0">
                        {pts} {pts === 1 ? 'نقطة' : 'نقاط'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Between-Rounds Host Controls */}
          {isHost ? (
            <div className="rounded-3xl bg-[#131B2E] border border-white/10 p-4 sm:p-5 space-y-4">
              {game.roundNumber < game.totalRounds && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-300">
                      ضبط سريع للجولة القادمة (اختياري):
                    </span>
                    {game.letterMode !== 'host-pick' && (
                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          setShowNextLetterPicker((v) => !v);
                        }}
                        className="text-xs font-bold text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer"
                      >
                        {overrideNextLetter
                          ? `الحرف القادم: «${overrideNextLetter}» (تغيير)`
                          : showNextLetterPicker
                            ? 'إخفاء اختيار الحرف اليدوي'
                            : 'تحديد حرف معين للجولة القادمة'}
                      </button>
                    )}
                  </div>

                  {/* Quick duration adjust */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-400 font-bold ml-1">
                      الوقت:
                    </span>
                    {DURATION_PRESETS.map((sec) => {
                      const active = durationDraft === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            sound.click();
                            setDurationDraft(sec);
                          }}
                          className={`min-h-[34px] px-3 rounded-xl text-xs font-extrabold tabular-nums transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#C81E2B] text-white'
                              : 'bg-[#0F1117] border border-white/10 text-slate-300 hover:border-amber-400/40'
                          }`}
                        >
                          {sec} ث
                        </button>
                      );
                    })}
                  </div>

                  {/* Optional Next Letter Picker */}
                  {showNextLetterPicker && game.letterMode !== 'host-pick' && (
                    <div className="p-3 rounded-2xl bg-[#0F1117] border border-white/10 space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>اختر حرفاً للجولة القادمة أو اتركه عشوائياً</span>
                        {overrideNextLetter && (
                          <button
                            type="button"
                            onClick={() => setOverrideNextLetter('')}
                            className="text-rose-300 hover:text-rose-200 font-bold cursor-pointer"
                          >
                            إلغاء التحديد (عشوائي)
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
                        {ARABIC_LETTERS_ALL.map((letter) => {
                          const isSelected = overrideNextLetter === letter;
                          const wasUsed = usedLettersSet.has(letter);
                          return (
                            <button
                              key={letter}
                              type="button"
                              onClick={() => {
                                sound.click();
                                setOverrideNextLetter(isSelected ? '' : letter);
                              }}
                              className={`h-9 rounded-lg text-sm font-black transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-[#C81E2B] text-white'
                                  : wasUsed
                                    ? 'bg-[#131B2E]/60 text-slate-500 border border-white/5'
                                    : 'bg-[#131B2E] text-white border border-white/10 hover:border-amber-400/45'
                              }`}
                            >
                              {letter}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() =>
                  void onNextRound({
                    nextDurationSec: durationDraft,
                    nextLetter: overrideNextLetter || undefined,
                  })
                }
                className="w-full min-h-[52px] rounded-2xl bg-gradient-to-l from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-[#0B0C10] font-black text-base inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(251,191,36,0.25)] cursor-pointer transition-all"
              >
                <span>
                  {game.roundNumber >= game.totalRounds
                    ? 'عرض النتائج النهائية ومنصة التتويج'
                    : overrideNextLetter
                      ? `بدء الجولة ${game.roundNumber + 1} بحرف «${overrideNextLetter}»`
                      : `الانتقال للجولة ${game.roundNumber + 1}`}
                </span>
                <ArrowLeft className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#131B2E] border border-white/10 px-4 py-3.5 text-center text-sm font-bold text-slate-300">
              {game.roundNumber >= game.totalRounds
                ? 'في انتظار الهوست لعرض النتائج النهائية...'
                : 'في انتظار الهوست لبدء الجولة التالية...'}
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
