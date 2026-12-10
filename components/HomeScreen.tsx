import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Dices,
  DoorOpen,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AVATARS, getAvatarById } from '../data/avatars';
import { GAMES } from '../data/games';
import { filterGamesByQuery } from '../lib/gameSearch';
import { pickRandomArabicPlayerName } from '../lib/playerName';
import { sound } from '../lib/sound';
import { normalizeRoomCode } from '../services/roomService';
import type { PlayerProfile } from '../types/game';
import { BrandLogo } from './BrandLogo';
import { GameArtwork } from './GameArtwork';

interface HomeScreenProps {
  profile: PlayerProfile;
  inviteCode: string;
  isBusy: boolean;
  error: string | null;
  onNameChange: (name: string) => void;
  onAvatarChange: (avatarId: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
}

export function HomeScreen({
  profile,
  inviteCode,
  isBusy,
  error,
  onNameChange,
  onAvatarChange,
  onCreateRoom,
  onJoinRoom,
}: HomeScreenProps) {
  const [showJoinInput, setShowJoinInput] = useState(Boolean(inviteCode));
  const [roomCode, setRoomCode] = useState(inviteCode);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const nameInputRef = useRef<HTMLInputElement>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedAvatar = getAvatarById(profile.avatarId);
  const visibleGames = useMemo(
    () => filterGamesByQuery(GAMES, searchQuery),
    [searchQuery],
  );

  useEffect(() => {
    if (inviteCode.length === 4) {
      setRoomCode(inviteCode);
      setShowJoinInput(true);
      if (profile.name.trim().length < 2) {
        nameInputRef.current?.focus();
      }
    }
  }, [inviteCode, profile.name]);

  useEffect(() => {
    if (showJoinInput && !inviteCode) {
      if (profile.name.trim().length >= 2) {
        codeInputRef.current?.focus();
      }
    }
  }, [showJoinInput, inviteCode, profile.name]);

  const handleRandomName = () => {
    onNameChange(pickRandomArabicPlayerName(profile.name));
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onJoinRoom(roomCode);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-[1360px] mx-auto px-3.5 sm:px-6 py-6 sm:py-9 lg:py-10"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 xl:gap-10 items-start">
        {/* Primary Column: Welcome + Player Setup + Create / Join */}
        <div className="lg:col-span-5 space-y-5 sm:space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-3.5">
              <BrandLogo size="lg" showWordmark={false} />
              <div className="min-w-0 space-y-1">
                <h1 className="font-display font-extrabold text-[clamp(1.55rem,3.4vw,2.45rem)] leading-[1.2] text-white [text-wrap:balance]">
                  اجمع صحابك وابدأ السهرة في ثوانٍ
                </h1>
              </div>
            </div>
            <p className="text-zinc-300 text-sm sm:text-base lg:text-lg leading-relaxed max-w-xl">
              اختار اسمك وشخصيتك، افتح غرفة خاصة وشارك الكود مع أصحابك عشان تلعبوا سوا من الموبايل أو الكمبيوتر.
            </p>
          </div>

          <section
            aria-label="إعداد اللاعب ودخول الغرفة"
            className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-6 lg:p-7 space-y-5 sm:space-y-6 shadow-xl shadow-black/25"
          >
            {inviteCode.length === 4 && (
              <div className="rounded-2xl bg-[#C81E2B]/14 border border-[#E12D39]/35 px-4 py-3 flex items-center justify-between gap-3 text-sm">
                <div className="space-y-0.5">
                  <p className="font-display font-bold text-red-200">
                    تمت دعوتك للانضمام إلى غرفة!
                  </p>
                  <p className="text-xs text-zinc-300">
                    أدخل اسمك المستقل واختر شخصيتك ثم اضغط للانضمام للغرفة.
                  </p>
                </div>
                <span
                  dir="ltr"
                  className="font-mono font-extrabold text-lg tracking-[0.2em] text-white tabular-nums shrink-0"
                >
                  {inviteCode}
                </span>
              </div>
            )}
            {/* Player Name + Live Avatar Preview */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="player-name-input"
                  className="block text-sm font-semibold text-zinc-200"
                >
                  اسمك في اللعبة
                </label>
                <button
                  type="button"
                  onClick={handleRandomName}
                  className="min-h-[32px] px-2.5 rounded-xl bg-[#0F1117] border border-white/10 hover:border-red-500/45 text-xs font-semibold text-red-300 hover:text-red-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5" />
                  <span>اسم عشوائي</span>
                </button>
              </div>
              <div className="flex items-center gap-3">
                <div
                  className={`w-13 h-13 rounded-2xl ${selectedAvatar.bgClass} border border-white/12 flex items-center justify-center text-2xl shrink-0 select-none`}
                  title={selectedAvatar.label}
                  aria-label={`الشخصية المختارة: ${selectedAvatar.label}`}
                >
                  {selectedAvatar.emoji}
                </div>
                <input
                  ref={nameInputRef}
                  id="player-name-input"
                  type="text"
                  value={profile.name}
                  onChange={(e) => onNameChange(e.target.value)}
                  placeholder="اكتب اسمك هنا (مثلاً: مازن)"
                  maxLength={18}
                  autoComplete="nickname"
                  className="w-full h-13 px-4 rounded-2xl bg-[#0F1117] border border-white/10 text-white placeholder:text-zinc-500 text-base font-medium focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20 transition-all"
                />
              </div>
            </div>

            {/* Avatar Grid */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-zinc-200">اختار شخصيتك</span>
                <span className="text-zinc-400 text-xs">{selectedAvatar.label}</span>
              </div>
              <div
                className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-6 xl:grid-cols-7 gap-2"
                role="radiogroup"
                aria-label="اختيار الأفاتار"
              >
                {AVATARS.map((avatar) => {
                  const isSelected = avatar.id === profile.avatarId;
                  return (
                    <motion.button
                      key={avatar.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      aria-label={avatar.label}
                      whileTap={{ scale: 0.92 }}
                      onClick={() => onAvatarChange(avatar.id)}
                      className={`min-h-[58px] py-1.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                        isSelected
                          ? 'bg-[#C81E2B]/20 border-2 border-[#E12D39] shadow-sm shadow-[#C81E2B]/25 scale-[1.03]'
                          : 'bg-[#0F1117] border border-white/[0.07] hover:border-white/20 hover:bg-[#1C1F2A]'
                      }`}
                    >
                      <span className="text-2xl leading-none" aria-hidden="true">
                        {avatar.emoji}
                      </span>
                      <span className="text-[10px] font-semibold text-zinc-300 leading-tight truncate max-w-full px-0.5">
                        {avatar.label}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Error Banner */}
            <AnimatePresence mode="wait">
              {error && (
                <motion.div
                  key="home-error"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  role="alert"
                  className="flex items-start gap-2.5 rounded-2xl bg-rose-500/12 border border-rose-500/30 px-4 py-3 text-sm text-rose-200"
                >
                  <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="border-t border-white/[0.07] pt-5 space-y-3">
              {/* Primary CTA: Direct Join when arriving via Invite Link, else Create Room */}
              {inviteCode.length === 4 && roomCode === inviteCode ? (
                <>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    disabled={isBusy}
                    onClick={() => onJoinRoom(roomCode)}
                    className="w-full min-h-[54px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] active:bg-[#B01723] disabled:opacity-60 text-white font-display font-extrabold text-base inline-flex items-center justify-center gap-2.5 transition-colors shadow-lg shadow-[#C81E2B]/25 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
                  >
                    <DoorOpen className="w-5 h-5 stroke-[2.5]" />
                    <span>
                      {isBusy ? 'جارٍ الدخول للغرفة...' : `انضمام للغرفة ${roomCode}`}
                    </span>
                  </motion.button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    disabled={isBusy}
                    onClick={onCreateRoom}
                    className="w-full min-h-[52px] px-6 rounded-2xl bg-[#0F1117] border border-white/10 hover:bg-[#1C1F2A] hover:border-white/20 disabled:opacity-60 text-zinc-100 font-display font-bold text-base inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
                  >
                    <Plus className="w-5 h-5" />
                    <span>أو إنشاء غرفة جديدة</span>
                  </motion.button>
                </>
              ) : (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  disabled={isBusy}
                  onClick={onCreateRoom}
                  className="w-full min-h-[54px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] active:bg-[#B01723] disabled:opacity-60 text-white font-display font-bold text-base inline-flex items-center justify-center gap-2.5 transition-colors shadow-lg shadow-[#C81E2B]/25 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
                >
                  <Plus className="w-5 h-5 stroke-[2.5]" />
                  <span>{isBusy ? 'جارٍ إنشاء الغرفة...' : 'إنشاء غرفة جديدة'}</span>
                </motion.button>
              )}

              {/* Secondary Action: Toggle Join Room */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => setShowJoinInput((prev) => !prev)}
                aria-expanded={showJoinInput}
                className={`w-full min-h-[52px] px-6 rounded-2xl border font-display font-bold text-base inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                  showJoinInput
                    ? 'bg-[#C81E2B]/14 border-[#E12D39]/45 text-red-200'
                    : 'bg-[#0F1117] border-white/10 text-zinc-100 hover:bg-[#1C1F2A] hover:border-white/20'
                }`}
              >
                <DoorOpen className="w-5 h-5" />
                <span>انضمام لغرفة</span>
              </motion.button>

              {/* Expandable 4-Character Room Code Form */}
              <AnimatePresence initial={false}>
                {showJoinInput && (
                  <motion.form
                    key="join-room-form"
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    onSubmit={handleJoinSubmit}
                    className="pt-2 space-y-3"
                  >
                    <label
                      htmlFor="room-code-input"
                      className="block text-xs font-medium text-zinc-400"
                    >
                      أدخل كود الغرفة المكون من ٤ حروف أو أرقام
                    </label>
                    <div className="flex flex-col sm:flex-row items-stretch gap-2.5">
                      <input
                        ref={codeInputRef}
                        id="room-code-input"
                        type="text"
                        dir="ltr"
                        inputMode="text"
                        autoCapitalize="characters"
                        autoComplete="off"
                        spellCheck={false}
                        maxLength={4}
                        value={roomCode}
                        onChange={(e) => setRoomCode(normalizeRoomCode(e.target.value))}
                        placeholder="A7K9"
                        className="flex-1 h-13 px-4 rounded-2xl bg-[#0F1117] border border-white/15 text-center font-mono text-2xl font-bold tracking-[0.4em] text-white placeholder:text-zinc-600 placeholder:tracking-[0.3em] uppercase focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20 tabular-nums"
                      />
                      <motion.button
                        type="submit"
                        whileTap={{ scale: 0.97 }}
                        disabled={isBusy || roomCode.length < 4}
                        className="min-h-[52px] px-6 rounded-2xl bg-white hover:bg-zinc-100 disabled:bg-zinc-800 disabled:text-zinc-500 text-[#0B0C10] font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span>دخول</span>
                        <ArrowLeft className="w-4 h-4" />
                      </motion.button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </section>
        </div>

        {/* Secondary Column: Available Party Games Preview */}
        <div className="lg:col-span-7 space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-5 h-5 text-red-400 shrink-0" />
              <h2 className="font-display font-bold text-lg sm:text-xl text-white whitespace-nowrap">
                الألعاب المتاحة في لمّتنا
              </h2>
              <span className="text-xs text-zinc-400 tabular-nums whitespace-nowrap">
                ({visibleGames.length})
              </span>
            </div>

            {searchOpen || searchQuery ? (
              <div className="flex items-center gap-2 w-full sm:w-56 min-h-[38px] px-3 rounded-xl bg-[#0F1117] border border-red-500/50 transition-colors">
                <Search className="w-4 h-4 text-red-400 shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن لعبة..."
                  aria-label="ابحث عن لعبة"
                  className="flex-1 min-w-0 bg-transparent text-white placeholder:text-zinc-500 text-xs sm:text-sm font-medium outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                  aria-label="إغلاق البحث"
                  className="min-h-[28px] min-w-[28px] rounded-lg text-zinc-400 hover:text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setSearchOpen(true);
                  window.setTimeout(() => searchInputRef.current?.focus(), 40);
                }}
                aria-label="بحث سريع في الألعاب"
                title="بحث سريع في الألعاب"
                className="min-h-[36px] px-3 rounded-xl bg-[#15171E] border border-white/[0.1] hover:border-red-500/45 text-zinc-300 hover:text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
              >
                <Search className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span>بحث</span>
              </button>
            )}
          </div>

          {visibleGames.length === 0 ? (
            <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-6 text-center space-y-3">
              <p className="font-display font-bold text-sm sm:text-base text-zinc-200">
                لا توجد لعبة مطابقة لـ «{searchQuery}»
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchOpen(false);
                }}
                className="min-h-[36px] px-4 rounded-xl bg-[#C81E2B]/15 border border-[#E12D39]/40 text-red-200 hover:bg-[#C81E2B]/25 text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
              >
                عرض كل الألعاب
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
              {visibleGames.map((game) => (
                <article
                  key={game.id}
                  className="group rounded-3xl bg-[#15171E] border border-white/[0.08] hover:border-red-500/30 overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0F1117]">
                    <GameArtwork
                      src={game.imageUrl}
                      alt={`صورة لعبة ${game.title}`}
                      title={game.title}
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#15171E] via-transparent to-transparent opacity-80" />
                  </div>

                  <div className="p-3.5 sm:p-4 pt-3 flex-1 flex flex-col justify-between gap-2.5">
                    <div className="space-y-1">
                      <h3 className="font-display font-bold text-base sm:text-lg text-white leading-snug">
                        {game.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed line-clamp-2">
                        {game.tagline}
                      </p>
                    </div>

                    {/* Clean zero-pill metadata */}
                    <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-zinc-400 pt-2 border-t border-white/[0.06] tabular-nums">
                      <span className="whitespace-nowrap">
                        {game.minPlayers}–{game.maxPlayers} لاعبين
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="whitespace-nowrap">{game.durationLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{game.categoryLabel}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
