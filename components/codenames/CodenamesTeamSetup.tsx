import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  Check,
  Clock,
  Crown,
  Eye,
  HelpCircle,
  KeyRound,
  Lock,
  Play,
  Shuffle,
  Sparkles,
  Unlock,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { CODENAMES_WORD_PACKS } from '../../data/codenamesWords';
import {
  CODENAMES_TIMER_DURATION_OPTIONS,
  normalizeCodenamesSettings,
} from '../../lib/codenamesEngine';
import { sound } from '../../lib/sound';
import type {
  CodenamesGameState,
  CodenamesRole,
  CodenamesSettings,
  CodenamesTeam,
  Player,
} from '../../types/game';

interface CodenamesTeamSetupProps {
  game: CodenamesGameState;
  players: Player[];
  hostId: string;
  currentPlayerId: string;
  isHost: boolean;
  error: string | null;
  onAssignPlayer: (
    targetPlayerId: string,
    team: CodenamesTeam | null,
    role: CodenamesRole | 'spectator',
  ) => void;
  onUpdateSettings: (patch: Partial<CodenamesSettings>) => void;
  onShuffleTeams: () => void;
  onResetTeams: () => void;
  onLaunchBoard: () => void;
  onOpenRules?: () => void;
}

export function CodenamesTeamSetup({
  game,
  players,
  hostId,
  currentPlayerId,
  isHost,
  error,
  onAssignPlayer,
  onUpdateSettings,
  onShuffleTeams,
  onResetTeams,
  onLaunchBoard,
  onOpenRules,
}: CodenamesTeamSetupProps) {
  const [showQuickGuide, setShowQuickGuide] = useState(true);
  const settings = normalizeCodenamesSettings(game.settings);
  const myAssignment = game.assignments[currentPlayerId];
  const canJoinRoles = !settings.teamsLocked || isHost;

  const spectators = players.filter((p) => !game.assignments[p.id]);
  const blueOperatives = players.filter(
    (p) =>
      game.assignments[p.id]?.team === 'blue' &&
      game.assignments[p.id]?.role === 'operative',
  );
  const blueSpymasters = players.filter(
    (p) =>
      game.assignments[p.id]?.team === 'blue' &&
      game.assignments[p.id]?.role === 'spymaster',
  );
  const redOperatives = players.filter(
    (p) =>
      game.assignments[p.id]?.team === 'red' &&
      game.assignments[p.id]?.role === 'operative',
  );
  const redSpymasters = players.filter(
    (p) =>
      game.assignments[p.id]?.team === 'red' &&
      game.assignments[p.id]?.role === 'spymaster',
  );

  const blueTotalCount = blueOperatives.length + blueSpymasters.length;
  const redTotalCount = redOperatives.length + redSpymasters.length;
  const totalAssigned = blueTotalCount + redTotalCount;

  // Engine auto-balances if 0 players picked teams yet, otherwise both teams need >= 1 player
  const hasOneEmptyTeam = totalAssigned > 0 && (blueTotalCount === 0 || redTotalCount === 0);
  const canLaunch = players.length >= 2 && !hasOneEmptyTeam;

  const handleJoin = (team: CodenamesTeam, role: CodenamesRole) => {
    if (!canJoinRoles) return;
    sound.click();
    onAssignPlayer(currentPlayerId, team, role);
  };

  const renderRoleCard = (
    team: CodenamesTeam,
    role: CodenamesRole,
    members: Player[],
  ) => {
    const isBlue = team === 'blue';
    const isSpymaster = role === 'spymaster';
    const isMyRole = myAssignment?.team === team && myAssignment?.role === role;

    const cardSurface = isBlue
      ? isSpymaster
        ? 'bg-gradient-to-b from-sky-600/85 to-sky-800/90 border-sky-300/35'
        : 'bg-gradient-to-b from-sky-500/85 to-sky-700/90 border-sky-300/40'
      : isSpymaster
        ? 'bg-gradient-to-b from-rose-600/85 to-rose-800/90 border-rose-300/35'
        : 'bg-gradient-to-b from-rose-500/85 to-rose-700/90 border-rose-300/40';

    return (
      <div
        className={`relative rounded-2xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-h-[158px] shadow-lg overflow-hidden ${cardSurface} ${
          isMyRole ? 'ring-2 ring-amber-300/90 ring-offset-2 ring-offset-[#0D1321]' : ''
        }`}
      >
        {/* Decorative subtle silhouette icon */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-3 -left-2 opacity-[0.11] text-white"
        >
          {isSpymaster ? (
            <KeyRound className="w-24 h-24" />
          ) : (
            <Users className="w-24 h-24" />
          )}
        </div>

        <div className="relative z-10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display font-extrabold text-xs sm:text-sm tracking-wide text-white flex items-center gap-1.5">
              {isSpymaster ? (
                <KeyRound className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              ) : (
                <Users className="w-3.5 h-3.5 text-white/90 shrink-0" />
              )}
              <span>{isSpymaster ? 'قادة التجسس' : 'العملاء'}</span>
            </span>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-black/25 text-white/95 tabular-nums">
              {members.length}
            </span>
          </div>

          {members.length === 0 ? (
            <p className="text-xs text-white/75 py-2 text-center">
              {isSpymaster ? 'بانتظار قائد تجسس...' : 'بانتظار انضمام عملاء...'}
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {members.map((player) => {
                const av = getAvatarById(player.avatarId);
                return (
                  <div
                    key={player.id}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl bg-black/30 border border-white/15 backdrop-blur-xs max-w-full"
                  >
                    <span
                      className={`w-6 h-6 rounded-full ${av.bgClass} flex items-center justify-center text-xs shrink-0`}
                      aria-hidden="true"
                    >
                      {av.emoji}
                    </span>
                    <span className="text-xs font-bold text-white truncate max-w-[100px]">
                      {player.name}
                    </span>
                    {player.id === hostId && (
                      <Crown className="w-3 h-3 text-amber-300 shrink-0" />
                    )}
                    {player.isBot && (
                      <Bot className="w-3 h-3 text-sky-200 shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="relative z-10">
          {isMyRole ? (
            <div className="w-full min-h-[38px] px-3 rounded-xl bg-black/35 border border-amber-300/50 text-amber-200 font-display font-bold text-xs inline-flex items-center justify-center gap-1.5">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>دورك الحالي</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={!canJoinRoles}
              onClick={() => handleJoin(team, role)}
              className="w-full min-h-[38px] px-3 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 disabled:from-slate-700 disabled:to-slate-800 disabled:text-slate-400 text-white font-display font-extrabold text-xs shadow-md shadow-black/30 inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              <span>{isSpymaster ? 'انضم كقائد تجسس' : 'انضم كعميل'}</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-4 sm:space-y-5"
    >
      {/* Top Spectators Strip */}
      <section
        aria-label="المشاهدون"
        className="rounded-2xl bg-[#15171E]/85 border border-white/[0.08] px-4 py-3 flex flex-col items-center gap-2.5"
      >
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="font-display font-bold text-sm text-white">
              المشاهدون
            </h2>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#0F1117] border border-white/10 text-slate-300 tabular-nums">
              {spectators.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {myAssignment && canJoinRoles && (
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  onAssignPlayer(currentPlayerId, null, 'spectator');
                }}
                className="min-h-[32px] px-3 rounded-xl bg-[#0F1117] border border-white/15 hover:border-amber-400/50 text-slate-200 hover:text-white text-[11px] font-display font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-slate-300" />
                <span>انتقل للمشاهدة</span>
              </button>
            )}
          </div>
        </div>

        {spectators.length > 0 ? (
          <div className="w-full flex flex-wrap items-center justify-center gap-2.5 pt-0.5">
            {spectators.map((player) => {
              const av = getAvatarById(player.avatarId);
              const isMe = player.id === currentPlayerId;
              return (
                <div
                  key={player.id}
                  className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-2xl border ${
                    isMe
                      ? 'bg-amber-400/12 border-amber-400/45'
                      : 'bg-[#0F1117] border-white/[0.08]'
                  }`}
                >
                  <div className="relative">
                    <span
                      className={`w-7 h-7 rounded-full ${av.bgClass} flex items-center justify-center text-sm`}
                      aria-hidden="true"
                    >
                      {av.emoji}
                    </span>
                    {player.id === hostId && (
                      <Crown className="w-3 h-3 text-amber-400 absolute -top-1.5 -right-1" />
                    )}
                  </div>
                  <span className="text-xs font-bold text-white max-w-[100px] truncate">
                    {player.name}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            جميع اللاعبين منضمّون حالياً إلى الفرق — يمكن لأي لاعب الانتقال للمشاهدة قبل البدء.
          </p>
        )}
      </section>

      {/* Main 3-Column Pre-Game Setup Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Blue Team Sidebar */}
        <section
          aria-label="الفريق الأزرق"
          className="lg:col-span-3 space-y-3 order-2 lg:order-1 min-w-0"
        >
          <div className="rounded-2xl bg-gradient-to-b from-[#1E293B] to-[#0F172A] border border-sky-400/35 px-4 py-2.5 flex items-center justify-between shadow-sm">
            <span className="font-display font-extrabold text-sm text-sky-300">
              الفريق الأزرق
            </span>
            <span className="text-xs font-mono font-bold text-sky-200 tabular-nums">
              {blueTotalCount} لاعب
            </span>
          </div>

          {renderRoleCard('blue', 'operative', blueOperatives)}
          {renderRoleCard('blue', 'spymaster', blueSpymasters)}
        </section>

        {/* Center Flexible Game Settings Panel */}
        <section
          aria-label="إعدادات اللعبة"
          className="lg:col-span-6 order-1 lg:order-2 min-w-0 rounded-3xl bg-[#15171E] border border-white/[0.09] p-4 sm:p-5 space-y-4 shadow-xl shadow-black/25"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
            <div>
              <h2 className="font-display font-extrabold text-base sm:text-lg text-white">
                إعدادات اللعبة
              </h2>
              <p className="text-xs text-slate-400">
                اضبط النمط وحزمة الكلمات والمؤقت قبل إطلاق اللوحة
              </p>
            </div>

            {isHost && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    onShuffleTeams();
                  }}
                  className="min-h-[34px] px-2.5 rounded-xl bg-[#0F1117] border border-white/12 hover:border-amber-400/50 text-slate-200 hover:text-white text-[11px] font-display font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5 text-amber-400" />
                  <span>توزيع عشوائي</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    onResetTeams();
                  }}
                  className="min-h-[34px] px-2.5 rounded-xl bg-[#0F1117] border border-white/12 hover:border-rose-400/45 text-slate-300 hover:text-white text-[11px] font-display font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>تصفير الفرق</span>
                </button>
              </div>
            )}
          </div>

          {/* 1. Game Mode */}
          <div className="space-y-2">
            <span className="block text-xs font-display font-bold text-slate-300">
              نمط اللعب
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!isHost}
                onClick={() => {
                  if (!isHost) return;
                  sound.click();
                  onUpdateSettings({ mode: 'classic', timerEnabled: false });
                }}
                className={`p-3 rounded-2xl border text-right transition-all ${
                  settings.mode === 'classic'
                    ? 'bg-sky-500/18 border-sky-400/70 shadow-sm'
                    : 'bg-[#0F1117] border-white/[0.08] hover:border-white/20'
                } ${isHost ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-extrabold text-sm text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>كلاسيكي</span>
                  </span>
                  {settings.mode === 'classic' && (
                    <Check className="w-4 h-4 text-sky-300 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  اللعب الأصلي بهدوء وتركيز (٤+ لاعبين)
                </p>
              </button>

              <button
                type="button"
                disabled={!isHost}
                onClick={() => {
                  if (!isHost) return;
                  sound.click();
                  onUpdateSettings({
                    mode: 'blitz',
                    timerEnabled: true,
                    turnDurationSec: 60,
                  });
                }}
                className={`p-3 rounded-2xl border text-right transition-all ${
                  settings.mode === 'blitz'
                    ? 'bg-amber-500/18 border-amber-400/70 shadow-sm'
                    : 'bg-[#0F1117] border-white/[0.08] hover:border-white/20'
                } ${isHost ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-extrabold text-sm text-white flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>سريع (بليتز)</span>
                  </span>
                  {settings.mode === 'blitz' && (
                    <Check className="w-4 h-4 text-amber-300 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  إيقاع حماسي مع مؤقت ٦٠ ثانية لكل دور
                </p>
              </button>
            </div>
          </div>

          {/* 2. Word Packs */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-display font-bold text-slate-300 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                <span>حزم الكلمات العربية</span>
              </span>
              <span className="text-[11px] text-slate-400">العربية</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CODENAMES_WORD_PACKS.map((pack) => {
                const selected = settings.wordPack === pack.id;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      if (!isHost) return;
                      sound.click();
                      onUpdateSettings({ wordPack: pack.id });
                    }}
                    className={`p-2.5 rounded-2xl border text-right flex items-center gap-2.5 transition-all ${
                      selected
                        ? 'bg-amber-400/14 border-amber-400/65'
                        : 'bg-[#0F1117] border-white/[0.08] hover:border-white/20'
                    } ${isHost ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
                  >
                    {/* Tactile mini Codenames card icon */}
                    <div
                      aria-hidden="true"
                      className="w-10 h-9 rounded-lg bg-[#F0D2AC] p-1 flex flex-col justify-end shrink-0 border border-black/20 shadow-xs"
                    >
                      <div className="w-full h-3.5 rounded-xs bg-[#6B5139] flex items-center justify-center">
                        <span className="text-[7px] font-bold text-white leading-none">
                          عربي
                        </span>
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display font-bold text-xs text-white truncate">
                          {pack.label}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 tabular-nums shrink-0">
                          {pack.count}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 truncate mt-0.5">
                        {pack.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Optional Timer */}
          <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm text-white">
                    مؤقت الدور
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {settings.timerEnabled
                      ? `مفعّل — ${settings.turnDurationSec} ثانية لكل دور`
                      : 'معطّل — وقت مفتوح للتفكير والنقاش'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.timerEnabled}
                disabled={!isHost}
                onClick={() => {
                  if (!isHost) return;
                  sound.click();
                  onUpdateSettings({ timerEnabled: !settings.timerEnabled });
                }}
                className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                  settings.timerEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                } ${isHost ? 'cursor-pointer' : 'opacity-55 cursor-not-allowed'}`}
              >
                <span
                  className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${
                    settings.timerEnabled ? 'left-1' : 'left-6'
                  }`}
                />
              </button>
            </div>

            {settings.timerEnabled && (
              <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-white/[0.06]">
                {CODENAMES_TIMER_DURATION_OPTIONS.map((sec) => {
                  const active = settings.turnDurationSec === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      disabled={!isHost}
                      onClick={() => {
                        if (!isHost) return;
                        sound.click();
                        onUpdateSettings({ turnDurationSec: sec });
                      }}
                      className={`min-h-[34px] rounded-xl text-xs font-mono font-bold tabular-nums transition-all ${
                        active
                          ? 'bg-[#C81E2B] text-white'
                          : 'bg-[#15171E] text-slate-300 border border-white/[0.08] hover:border-white/25'
                      } ${isHost ? 'cursor-pointer' : 'cursor-default opacity-80'}`}
                    >
                      {sec} ث
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. Extra Flexible Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!isHost}
              onClick={() => {
                if (!isHost) return;
                sound.click();
                onUpdateSettings({ allowBonusGuess: !settings.allowBonusGuess });
              }}
              className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-right transition-all ${
                settings.allowBonusGuess
                  ? 'bg-emerald-500/12 border-emerald-400/40'
                  : 'bg-[#0F1117] border-white/[0.08]'
              } ${isHost ? 'cursor-pointer' : 'cursor-default opacity-80'}`}
            >
              <div className="min-w-0">
                <span className="block text-xs font-display font-bold text-white">
                  تخمين إضافي (+١)
                </span>
                <span className="block text-[10px] text-slate-400">
                  السماح بتخمين كلمة إضافية بعد رقم التلميح
                </span>
              </div>
              <span
                className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                  settings.allowBonusGuess
                    ? 'bg-emerald-500 border-emerald-400 text-white'
                    : 'bg-transparent border-white/25 text-transparent'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              disabled={!isHost}
              onClick={() => {
                if (!isHost) return;
                sound.click();
                onUpdateSettings({ teamsLocked: !settings.teamsLocked });
              }}
              className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-right transition-all ${
                settings.teamsLocked
                  ? 'bg-amber-500/12 border-amber-400/45'
                  : 'bg-[#0F1117] border-white/[0.08]'
              } ${isHost ? 'cursor-pointer' : 'cursor-default opacity-80'}`}
            >
              <div className="min-w-0">
                <span className="block text-xs font-display font-bold text-white">
                  قفل الفرق
                </span>
                <span className="block text-[10px] text-slate-400">
                  تثبيت التشكيلة ومنع التبديل العشوائي
                </span>
              </div>
              {settings.teamsLocked ? (
                <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <Unlock className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>
          </div>

          {/* Compact Dismissible Quick Guide */}
          {showQuickGuide && (
            <div className="rounded-2xl bg-emerald-950/35 border border-emerald-400/35 p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 text-emerald-300 font-display font-bold text-xs">
                  <HelpCircle className="w-4 h-4 shrink-0" />
                  <span>دليل سريع للتحضير</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQuickGuide(false)}
                  aria-label="إخفاء الدليل"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                ينضم كل لاعب إلى <strong className="text-white">العملاء</strong> أو{' '}
                <strong className="text-white">قادة التجسس</strong> في أحد الفريقين، أو يبقى
                كمشاهد. إذا لم يختر أحد فريقه، سيتم توزيع اللاعبين تلقائياً عند الضغط على «ابدأ
                اللعبة».
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => setShowQuickGuide(false)}
                  className="min-h-[30px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-display font-bold cursor-pointer transition-colors"
                >
                  فهمت
                </button>
                {onOpenRules && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.click();
                      onOpenRules();
                    }}
                    className="min-h-[30px] px-3 rounded-lg border border-white/20 hover:bg-white/[0.06] text-slate-200 text-[11px] font-display font-bold cursor-pointer transition-colors"
                  >
                    القوانين الكاملة
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Red Team Sidebar */}
        <section
          aria-label="الفريق الأحمر"
          className="lg:col-span-3 space-y-3 order-3 min-w-0"
        >
          <div className="rounded-2xl bg-gradient-to-b from-[#1E293B] to-[#0F172A] border border-rose-400/35 px-4 py-2.5 flex items-center justify-between shadow-sm">
            <span className="font-display font-extrabold text-sm text-rose-300">
              الفريق الأحمر
            </span>
            <span className="text-xs font-mono font-bold text-rose-200 tabular-nums">
              {redTotalCount} لاعب
            </span>
          </div>

          {renderRoleCard('red', 'operative', redOperatives)}
          {renderRoleCard('red', 'spymaster', redSpymasters)}
        </section>
      </div>

      {/* Validation & Error Banner */}
      {(error || hasOneEmptyTeam) && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-500/12 border border-rose-500/35 px-4 py-3 text-rose-200 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {error ??
                'يحتاج كل من الفريق الأحمر والفريق الأزرق إلى لاعب واحد على الأقل قبل بدء اللعبة.'}
            </span>
          </div>
          {isHost && hasOneEmptyTeam && (
            <button
              type="button"
              onClick={() => {
                sound.click();
                onShuffleTeams();
              }}
              className="min-h-[32px] px-3 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-bold text-xs cursor-pointer transition-colors"
            >
              توزيع تلقائي الآن
            </button>
          )}
        </div>
      )}

      {/* Prominent Bottom Launch CTA */}
      <div className="flex flex-col items-center gap-2 pt-1">
        {isHost ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.985 }}
            disabled={!canLaunch}
            onClick={() => {
              sound.click();
              onLaunchBoard();
            }}
            className="w-full max-w-lg min-h-[54px] px-8 rounded-2xl bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 disabled:from-slate-700 disabled:to-slate-800 disabled:text-slate-400 text-white font-display font-extrabold text-base sm:text-lg shadow-xl shadow-emerald-950/50 border border-emerald-300/35 inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:cursor-not-allowed"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>ابدأ اللعبة</span>
          </motion.button>
        ) : (
          <div className="w-full max-w-lg min-h-[50px] px-6 rounded-2xl bg-[#15171E] border border-white/10 text-amber-300 text-sm font-display font-bold flex items-center justify-center text-center">
            بانتظار صاحب الغرفة لضبط الإعدادات والضغط على «ابدأ اللعبة»...
          </div>
        )}
      </div>
    </motion.div>
  );
}
