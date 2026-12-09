import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  Clock,
  Crown,
  Eye,
  EyeOff,
  FileSearch,
  HeartPulse,
  Moon,
  Search,
  Shield,
  ShieldCheck,
  Skull,
  Sparkles,
  Sun,
  Trophy,
  UserCheck,
  Users,
  Vote,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import {
  checkMafiaWinCondition,
  getAliveConnectedPlayers,
  getMafiaRoleDescription,
  getMafiaRoleLabel,
  getMafiaTeammateIds,
  haveAllActiveNightRolesActed,
  haveAllAliveDayPlayersVoted,
} from '../../lib/mafiaEngine';
import { useCountdownSound } from '../../hooks/useCountdownSound';
import { sound } from '../../lib/sound';
import type { MafiaGameState, MafiaRole, Player, RoomState } from '../../types/game';
import { WinnerPodium, type PodiumEntry } from '../WinnerPodium';

interface MafiaGameProps {
  room: RoomState;
  game: MafiaGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onSubmitNightAction: (targetPlayerId: string) => Promise<void> | void;
  onResolveNight: () => Promise<void> | void;
  onCastDayVote: (targetOrSkip: string) => Promise<void> | void;
  onResolveDay: () => Promise<void> | void;
  onAdvanceToNextNight: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => void;
}

function formatSec(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getRoleTheme(role: MafiaRole): {
  label: string;
  cardClass: string;
  badgeClass: string;
  textClass: string;
  icon: typeof Skull;
} {
  switch (role) {
    case 'mafia':
      return {
        label: 'مافيا',
        cardClass: 'bg-rose-950/35 border-rose-500/40',
        badgeClass: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
        textClass: 'text-rose-300',
        icon: Skull,
      };
    case 'doctor':
      return {
        label: 'طبيب',
        cardClass: 'bg-emerald-950/30 border-emerald-500/40',
        badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
        textClass: 'text-emerald-300',
        icon: HeartPulse,
      };
    case 'detective':
      return {
        label: 'محقق',
        cardClass: 'bg-sky-950/35 border-sky-500/40',
        badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
        textClass: 'text-sky-300',
        icon: Search,
      };
    case 'villager':
    default:
      return {
        label: 'مواطن',
        cardClass: 'bg-amber-950/25 border-amber-400/35',
        badgeClass: 'bg-amber-400/15 text-amber-200 border-amber-400/35',
        textClass: 'text-amber-300',
        icon: UserCheck,
      };
  }
}

export function MafiaGame({
  room,
  game,
  players,
  currentPlayerId,
  isHost,
  onSubmitNightAction,
  onResolveNight,
  onCastDayVote,
  onResolveDay,
  onAdvanceToNextNight,
  onRestartGame,
  onReturnToLobby,
}: MafiaGameProps) {
  const [isRoleHidden, setIsRoleHidden] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [remainingSec, setRemainingSec] = useState(0);

  const autoResolvedNightKeyRef = useRef<string | null>(null);
  const autoResolvedDayKeyRef = useRef<string | null>(null);
  const prevPhaseRef = useRef<string>(`${game.phase}:${game.cycleNumber}`);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = { ...room.players };
    for (const p of players) {
      map[p.id] = p;
    }
    return map;
  }, [players, room.players]);

  const myRole: MafiaRole = game.roles[currentPlayerId] ?? 'villager';
  const isParticipant = game.turnOrder.includes(currentPlayerId);
  const isAlive = Boolean(game.aliveIds[currentPlayerId]);
  const myTeammateIds = useMemo(
    () => getMafiaTeammateIds(game, currentPlayerId),
    [game, currentPlayerId],
  );
  const myDetectiveLog = game.detectiveInspections[currentPlayerId] ?? {};

  const aliveConnectedIds = useMemo(
    () => getAliveConnectedPlayers(room.players ?? {}, game),
    [room.players, game],
  );

  // Subtle sound cues on phase transitions (WinnerPodium plays victory SFX)
  useEffect(() => {
    const key = `${game.phase}:${game.cycleNumber}`;
    if (prevPhaseRef.current !== key) {
      prevPhaseRef.current = key;
      if (game.phase === 'day' || game.phase === 'day-results') {
        sound.reveal();
      } else if (game.phase === 'night') {
        sound.startGame();
      }
    }
  }, [game.phase, game.cycleNumber]);

  // Reset per-phase guards
  useEffect(() => {
    setIsSubmitting(false);
    if (game.phase === 'night') {
      autoResolvedDayKeyRef.current = null;
    } else if (game.phase === 'day') {
      autoResolvedNightKeyRef.current = null;
    }
  }, [game.phase, game.cycleNumber]);

  // Synced countdown timer
  useEffect(() => {
    if (!game.phaseEndsAt || (game.phase !== 'night' && game.phase !== 'day')) {
      setRemainingSec(0);
      return;
    }
    const updateTimer = () => {
      const diff = Math.max(0, Math.ceil((game.phaseEndsAt! - Date.now()) / 1000));
      setRemainingSec(diff);
    };
    updateTimer();
    const id = window.setInterval(updateTimer, 500);
    return () => window.clearInterval(id);
  }, [game.phase, game.phaseEndsAt]);

  // Host auto-resolution on timeout, all-ready (including disconnects), or disconnect win condition
  useEffect(() => {
    if (!isHost) return;

    if (game.phase === 'night') {
      const key = `night:${game.cycleNumber}`;
      if (autoResolvedNightKeyRef.current === key) return;

      const timedOut =
        Boolean(game.phaseEndsAt) && Date.now() >= (game.phaseEndsAt ?? Infinity);
      const allActed = haveAllActiveNightRolesActed(room.players ?? {}, game);
      const winnerByDisconnect =
        checkMafiaWinCondition(room.players ?? {}, game) !== null;

      if (timedOut || allActed || winnerByDisconnect) {
        autoResolvedNightKeyRef.current = key;
        void onResolveNight();
      }
    } else if (game.phase === 'day') {
      const key = `day:${game.cycleNumber}`;
      if (autoResolvedDayKeyRef.current === key) return;

      const timedOut =
        Boolean(game.phaseEndsAt) && Date.now() >= (game.phaseEndsAt ?? Infinity);
      const allVoted = haveAllAliveDayPlayersVoted(room.players ?? {}, game);
      const winnerByDisconnect =
        checkMafiaWinCondition(room.players ?? {}, game) !== null;

      if (timedOut || allVoted || winnerByDisconnect) {
        autoResolvedDayKeyRef.current = key;
        void onResolveDay();
      }
    }
  }, [
    isHost,
    game,
    room.players,
    remainingSec,
    onResolveNight,
    onResolveDay,
  ]);

  const roleTheme = getRoleTheme(myRole);
  const RoleIcon = roleTheme.icon;

  // Night readiness stats (without leaking who holds which role!)
  const nightReadiness = useMemo(() => {
    const alive = aliveConnectedIds;
    const mafiaCount = alive.filter((id) => game.roles[id] === 'mafia').length;
    const mafiaActed = alive.filter(
      (id) => game.roles[id] === 'mafia' && Boolean(game.mafiaVotes[id]),
    ).length;
    const hasDoctor = alive.some((id) => game.roles[id] === 'doctor');
    const doctorActed = !hasDoctor || Boolean(game.doctorTargetId);
    const hasDetective = alive.some((id) => game.roles[id] === 'detective');
    const detectiveActed = !hasDetective || Boolean(game.detectiveTargetId);

    const totalTasks = mafiaCount + (hasDoctor ? 1 : 0) + (hasDetective ? 1 : 0);
    const doneTasks =
      mafiaActed + (hasDoctor && doctorActed ? 1 : 0) + (hasDetective && detectiveActed ? 1 : 0);

    return {
      totalTasks,
      doneTasks,
      mafiaCount,
      mafiaActed,
      doctorActed,
      detectiveActed,
    };
  }, [aliveConnectedIds, game.roles, game.mafiaVotes, game.doctorTargetId, game.detectiveTargetId]);

  // Day voting stats
  const dayVoteCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    let skipCount = 0;
    let totalVoted = 0;
    for (const vid of aliveConnectedIds) {
      const choice = game.dayVotes[vid];
      if (!choice) continue;
      totalVoted += 1;
      if (choice === 'skip') skipCount += 1;
      else counts[choice] = (counts[choice] ?? 0) + 1;
    }
    return { counts, skipCount, totalVoted };
  }, [aliveConnectedIds, game.dayVotes]);

  const handleNightPick = async (targetId: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onSubmitNightAction(targetId);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDayVotePick = async (targetOrSkip: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onCastDayVote(targetOrSkip);
    } finally {
      setIsSubmitting(false);
    }
  };

  const myMafiaVote = game.mafiaVotes[currentPlayerId] ?? null;
  const myDayVote = game.dayVotes[currentPlayerId] ?? null;
  const isNight = game.phase === 'night';
  const isDay = game.phase === 'day';
  const isDayResults = game.phase === 'day-results';
  const isFinished = game.phase === 'finished';

  useCountdownSound(remainingSec, (isNight || isDay) && Boolean(game.phaseEndsAt));

  const mafiaPodiumEntries: PodiumEntry[] = useMemo(() => {
    const entries: PodiumEntry[] = [];
    for (const pid of game.turnOrder) {
      const p = playerMap[pid];
      if (!p) continue;
      const role = game.roles[pid] ?? 'villager';
      const isWinningFaction =
        game.winnerTeam === 'mafia' ? role === 'mafia' : role !== 'mafia';
      const aliveAtEnd = Boolean(game.aliveIds[pid]);
      const pts = game.pointsAwarded[pid] ?? 0;
      const theme = getRoleTheme(role);
      entries.push({
        id: pid,
        name: p.name,
        avatarId: p.avatarId,
        isBot: p.isBot,
        score: (isWinningFaction ? 1000 : 0) + pts + (aliveAtEnd ? 10 : 0),
        scoreText: pts > 0 ? `+${pts} نقطة` : aliveAtEnd ? 'ناجٍ' : 'مُقصى',
        subtitle: `${theme.label} · ${aliveAtEnd ? 'ناجٍ' : 'مُقصى'}`,
      });
    }
    return entries;
  }, [game.turnOrder, game.roles, game.winnerTeam, game.aliveIds, game.pointsAwarded, playerMap]);

  const latestDetectiveTargetId =
    myRole === 'detective' ? game.detectiveTargetId : null;
  const latestDetectiveVerdict =
    latestDetectiveTargetId && myDetectiveLog[latestDetectiveTargetId]
      ? myDetectiveLog[latestDetectiveTargetId]
      : null;

  const phaseTitle = isNight
    ? `الليلة ${game.cycleNumber}`
    : isDay
      ? `النهار ${game.cycleNumber} — النقاش والتصويت`
      : isDayResults
        ? `نتيجة التصويت — اليوم ${game.cycleNumber}`
        : 'نهاية اللعبة';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6"
    >
      {/* Top Bar */}
      <header className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
              isNight
                ? 'bg-indigo-500/15 border-indigo-400/35 text-indigo-300'
                : isDay || isDayResults
                  ? 'bg-amber-400/15 border-amber-400/35 text-amber-300'
                  : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
            }`}
          >
            {isNight ? (
              <Moon className="w-6 h-6" />
            ) : isDay || isDayResults ? (
              <Sun className="w-6 h-6" />
            ) : (
              <Trophy className="w-6 h-6" />
            )}
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs text-slate-400 font-semibold tabular-nums">
              <span className="text-amber-300">مافيا</span>
              <span aria-hidden="true">·</span>
              <span>غرفة {room.code}</span>
              <span aria-hidden="true">·</span>
              <span>{aliveConnectedIds.length} أحياء</span>
            </div>
            <h1 className="font-display font-extrabold text-xl sm:text-2xl text-white">
              {phaseTitle}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-center">
          {(isNight || isDay) &&
            (game.phaseEndsAt ? (
              <div
                dir="ltr"
                className={`min-h-[42px] px-3.5 rounded-2xl border flex items-center gap-2 font-mono text-sm font-bold tabular-nums ${
                  remainingSec <= 10
                    ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                    : 'bg-[#0F1117] border-white/10 text-amber-300'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>{formatSec(remainingSec)}</span>
              </div>
            ) : (
              <div className="min-h-[42px] px-3.5 rounded-2xl border bg-[#0F1117] border-white/10 text-slate-300 flex items-center gap-2 text-xs font-bold">
                <Clock className="w-4 h-4 text-slate-400" />
                <span>بدون مؤقت</span>
              </div>
            ))}
        </div>
      </header>

      {/* Private Secret Role Card (Hidden until toggled by player; never reveals other players except Mafia teammates) */}
      {isParticipant && !isFinished && (
        <section
          aria-label="بطاقة دورك السرية"
          className={`rounded-3xl border p-4 sm:p-5 transition-colors ${
            isRoleHidden
              ? 'bg-[#15171E] border-white/[0.08]'
              : roleTheme.cardClass
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
                  isRoleHidden
                    ? 'bg-[#0F1117] border-white/10 text-slate-400'
                    : roleTheme.badgeClass
                }`}
              >
                {isRoleHidden ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  <RoleIcon className="w-6 h-6" />
                )}
              </div>

              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs text-slate-400 font-semibold">
                    بطاقتك السرية (تظهر لك فقط):
                  </span>
                  {!isRoleHidden ? (
                    <span
                      className={`font-display font-extrabold text-base ${roleTheme.textClass}`}
                    >
                      {roleTheme.label}
                    </span>
                  ) : (
                    <span className="font-display font-bold text-sm text-slate-400">
                      مخفية للحماية
                    </span>
                  )}
                  {!isAlive && (
                    <span className="text-xs font-bold text-rose-300">
                      · خارج اللعبة (مُقصى)
                    </span>
                  )}
                </div>

                {!isRoleHidden && (
                  <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
                    {getMafiaRoleDescription(myRole, game.doctorCanSelfHeal)}
                  </p>
                )}

                {!isRoleHidden && myRole === 'mafia' && myTeammateIds.length > 1 && (
                  <p className="text-xs text-rose-200/90 pt-0.5">
                    فريق المافيا:{' '}
                    <span className="font-bold">
                      {myTeammateIds
                        .map((id) => playerMap[id]?.name ?? 'لاعب')
                        .join(' · ')}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                sound.click();
                setIsRoleHidden((prev) => !prev);
              }}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#0F1117]/90 border border-white/10 hover:border-amber-400/40 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
            >
              {isRoleHidden ? (
                <>
                  <Eye className="w-4 h-4 text-amber-400" />
                  <span>إظهار دوري</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-4 h-4 text-slate-400" />
                  <span>إخفاء دوري</span>
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Spectator / Eliminated Banner */}
      {(!isParticipant || (!isAlive && !isFinished)) && (
        <div className="rounded-2xl bg-slate-900/70 border border-white/[0.08] px-4 py-3 flex items-center gap-2.5 text-sm text-slate-300">
          <Eye className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            {!isParticipant
              ? 'أنت تتابع هذه الجولة كمشاهد فقط.'
              : 'تم إقصاؤك من المدينة — يمكنك متابعة بقية الأحداث والتصويت كمشاهد حتى نهاية الجولة.'}
          </span>
        </div>
      )}

      {/* Detective Persistent Private Investigation Notebook */}
      {isParticipant && myRole === 'detective' && !isFinished && (
        <section
          aria-label="سجل تحقيقاتك السرية"
          className="rounded-3xl bg-sky-950/25 border border-sky-400/30 p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-bold text-base text-sky-200 flex items-center gap-2">
              <FileSearch className="w-5 h-5 text-sky-300" />
              <span>ملف تحقيقاتك السرية</span>
            </h2>
            <span className="text-xs text-sky-300/80">مرئي لك وحدك</span>
          </div>

          {Object.keys(myDetectiveLog).length === 0 ? (
            <p className="text-xs text-slate-400">
              لم تفحص أي لاعب بعد — اختر لاعباً في الليل لكشف إن كان مافيا أم بريئاً.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {Object.entries(myDetectiveLog).map(([targetId, verdict]) => {
                const target = playerMap[targetId];
                if (!target) return null;
                const isMafiaResult = verdict === 'mafia';
                return (
                  <div
                    key={targetId}
                    className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                      isMafiaResult
                        ? 'bg-rose-500/15 border-rose-400/40 text-rose-100'
                        : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                    }`}
                  >
                    <span className="text-sm font-bold truncate">{target.name}</span>
                    <span className="text-xs font-extrabold whitespace-nowrap">
                      {isMafiaResult ? 'مافيا!' : 'بريء'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <AnimatePresence mode="wait">
        {/* ================= PHASE 1: NIGHT ================= */}
        {isNight && (
          <motion.section
            key={`night-${game.cycleNumber}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-6"
          >
            <div className="rounded-3xl bg-[#15171E] border border-indigo-400/20 p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-indigo-300 text-xs font-bold">
                    <Moon className="w-4 h-4" />
                    <span>الليل يحلّ على المدينة</span>
                  </div>
                  <h2 className="font-display font-bold text-xl text-white">
                    {!isAlive
                      ? 'المدينة نائمة... تتحرك الأدوار السرية الآن'
                      : myRole === 'mafia'
                        ? 'اختر ضحية الليلة مع فريق المافيا'
                        : myRole === 'doctor'
                          ? 'اختر لاعباً لحمايته من هجوم المافيا الليلة'
                          : myRole === 'detective'
                            ? 'اختر لاعباً للتحقيق في هويته السرية'
                            : 'استرح بهدوء بينما تتحرك الأدوار السرية'}
                  </h2>
                </div>

                <div className="text-xs text-slate-300 bg-[#0F1117] border border-white/[0.08] rounded-2xl px-3.5 py-2 tabular-nums whitespace-nowrap self-start">
                  اكتمال تحركات الليل: {nightReadiness.doneTasks} / {nightReadiness.totalTasks}
                </div>
              </div>

              {/* Action Selection UI for Active Night Roles */}
              {isAlive && myRole === 'mafia' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-300 leading-relaxed">
                    اضغط على أحد المواطنين أدناه لاختيار هدف الليلة (يمكنك تغيير اختيارك قبل انتهاء الليل):
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {aliveConnectedIds
                      .filter((id) => game.roles[id] !== 'mafia')
                      .map((targetId) => {
                        const p = playerMap[targetId];
                        if (!p) return null;
                        const avatar = getAvatarById(p.avatarId);
                        const isMyPick = myMafiaVote === targetId;
                        const votersForThis = myTeammateIds.filter(
                          (mid) => game.aliveIds[mid] && game.mafiaVotes[mid] === targetId,
                        );
                        return (
                          <button
                            key={targetId}
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => handleNightPick(targetId)}
                            className={`p-3.5 rounded-2xl border text-right transition-all flex items-center justify-between gap-3 cursor-pointer ${
                              isMyPick
                                ? 'bg-rose-500/20 border-rose-400 text-white shadow-md shadow-rose-500/10'
                                : 'bg-[#0F1117] border-white/[0.08] hover:border-rose-400/50 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-10 h-10 rounded-xl ${avatar.bgClass} flex items-center justify-center text-lg shrink-0`}
                              >
                                {avatar.emoji}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-sm truncate">{p.name}</p>
                                {votersForThis.length > 0 && (
                                  <p className="text-[11px] text-rose-300 truncate">
                                    اختاره: {votersForThis.map((vid) => playerMap[vid]?.name).join('، ')}
                                  </p>
                                )}
                              </div>
                            </div>
                            {isMyPick && <Skull className="w-4 h-4 text-rose-300 shrink-0" />}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              {isAlive && myRole === 'doctor' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {game.doctorCanSelfHeal
                      ? 'اختر لاعباً (بما في ذلك نفسك) لحمايته الليلة — إذا استهدفته المافيا سينجو دون أن تنكشف هويتك:'
                      : 'اختر لاعباً آخر لحمايته الليلة (الحماية الذاتية معطّلة في إعدادات الغرفة):'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {aliveConnectedIds
                      .filter((id) => game.doctorCanSelfHeal || id !== currentPlayerId)
                      .map((targetId) => {
                        const p = playerMap[targetId];
                        if (!p) return null;
                        const avatar = getAvatarById(p.avatarId);
                        const isPicked = game.doctorTargetId === targetId;
                        return (
                          <button
                            key={targetId}
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => handleNightPick(targetId)}
                            className={`p-3.5 rounded-2xl border text-right transition-all flex items-center justify-between gap-3 cursor-pointer ${
                              isPicked
                                ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-md shadow-emerald-500/10'
                                : 'bg-[#0F1117] border-white/[0.08] hover:border-emerald-400/50 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-10 h-10 rounded-xl ${avatar.bgClass} flex items-center justify-center text-lg shrink-0`}
                              >
                                {avatar.emoji}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-sm truncate">
                                  {p.name} {targetId === currentPlayerId ? '(أنت)' : ''}
                                </p>
                              </div>
                            </div>
                            {isPicked && (
                              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              {isAlive && myRole === 'detective' && (
                <div className="space-y-3">
                  {latestDetectiveTargetId && latestDetectiveVerdict ? (
                    <div
                      className={`rounded-2xl border p-4 flex items-center gap-3 ${
                        latestDetectiveVerdict === 'mafia'
                          ? 'bg-rose-500/15 border-rose-400/45 text-rose-100'
                          : 'bg-emerald-500/15 border-emerald-400/45 text-emerald-100'
                      }`}
                    >
                      <Search className="w-5 h-5 shrink-0" />
                      <div className="text-sm">
                        نتيجة فحص الليلة:{' '}
                        <span className="font-extrabold">
                          {playerMap[latestDetectiveTargetId]?.name}
                        </span>{' '}
                        ←{' '}
                        <span className="font-extrabold">
                          {latestDetectiveVerdict === 'mafia'
                            ? 'ينتمي للمافيا!'
                            : 'مواطن بريء (ليس مافيا)'}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        اختر لاعباً واحداً الليلة لكشف هويته السرية (مافيا أم بريء):
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {aliveConnectedIds
                          .filter((id) => id !== currentPlayerId)
                          .map((targetId) => {
                            const p = playerMap[targetId];
                            if (!p) return null;
                            const avatar = getAvatarById(p.avatarId);
                            const pastVerdict = myDetectiveLog[targetId];
                            return (
                              <button
                                key={targetId}
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => handleNightPick(targetId)}
                                className="p-3.5 rounded-2xl border bg-[#0F1117] border-white/[0.08] hover:border-sky-400/50 text-slate-200 text-right transition-all flex items-center justify-between gap-3 cursor-pointer"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div
                                    className={`w-10 h-10 rounded-xl ${avatar.bgClass} flex items-center justify-center text-lg shrink-0`}
                                  >
                                    {avatar.emoji}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-bold text-sm truncate">{p.name}</p>
                                    {pastVerdict && (
                                      <p className="text-[11px] text-sky-300">
                                        فُحص مسبقاً: {pastVerdict === 'mafia' ? 'مافيا' : 'بريء'}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <Search className="w-4 h-4 text-sky-300 shrink-0" />
                              </button>
                            );
                          })}
                      </div>
                    </>
                  )}
                </div>
              )}

              {(!isAlive || myRole === 'villager') && (
                <div className="rounded-2xl bg-[#0F1117] border border-white/[0.07] p-5 text-center space-y-2">
                  <Moon className="w-8 h-8 text-indigo-300 mx-auto" />
                  <p className="font-display font-bold text-base text-white">
                    المدينة غارقة في النوم...
                  </p>
                  <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                    انتظر بصمت حتى تنهي المافيا والطبيب والمحقق تحركاتهم السرية قبل بزوغ الفجر.
                  </p>
                </div>
              )}

              {/* Automatic / Host Night Progression Info */}
              <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between gap-3 flex-wrap">
                <p className="text-xs text-slate-400">
                  {game.phaseEndsAt
                    ? 'ينتقل اللعب للنهار تلقائياً فور اكتمال تحركات الليل أو انتهاء العداد.'
                    : 'ينتقل اللعب للنهار تلقائياً فور اكتمال تحركات الليل.'}
                </p>
                {isHost && !game.phaseEndsAt && (
                  <button
                    type="button"
                    onClick={() => void onResolveNight()}
                    className="min-h-[40px] px-4 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Sun className="w-4 h-4" />
                    <span>إنهاء الليل وكشف الفجر</span>
                  </button>
                )}
              </div>
            </div>
          </motion.section>
        )}

        {/* ================= PHASE 2: DAY DISCUSSION & VOTING ================= */}
        {isDay && (
          <motion.section
            key={`day-${game.cycleNumber}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-6"
          >
            {/* Dawn Night Result Announcement */}
            {game.lastNightSummary && (
              <div
                role="status"
                className={`rounded-3xl border p-5 flex items-start gap-4 ${
                  game.lastNightSummary.killedPlayerId
                    ? 'bg-rose-950/35 border-rose-500/40 text-rose-100'
                    : game.lastNightSummary.savedByDoctor
                      ? 'bg-emerald-950/35 border-emerald-400/40 text-emerald-100'
                      : 'bg-[#15171E] border-white/[0.08] text-slate-100'
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
                    game.lastNightSummary.killedPlayerId
                      ? 'bg-rose-500/20 border-rose-400/40 text-rose-300'
                      : game.lastNightSummary.savedByDoctor
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                        : 'bg-amber-400/15 border-amber-400/35 text-amber-300'
                  }`}
                >
                  {game.lastNightSummary.killedPlayerId ? (
                    <Skull className="w-6 h-6" />
                  ) : game.lastNightSummary.savedByDoctor ? (
                    <Shield className="w-6 h-6" />
                  ) : (
                    <Sun className="w-6 h-6" />
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-bold opacity-80">
                    أخبار فجر اليوم {game.lastNightSummary.cycleNumber}
                  </p>
                  <p className="font-display font-bold text-lg leading-snug">
                    {game.lastNightSummary.message}
                  </p>
                </div>
              </div>
            )}

            {/* Day Suspect Voting Grid */}
            <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-display font-bold text-xl text-white flex items-center gap-2">
                    <Vote className="w-5 h-5 text-amber-400" />
                    <span>نقاش المدينة وتصويت الطرد</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    ناقشوا الأحداث وصوّتوا على الشخص المشتبه أنه من المافيا، أو اختاروا تخطي الإعدام.
                  </p>
                </div>

                <div className="text-xs text-slate-300 bg-[#0F1117] border border-white/[0.08] rounded-2xl px-3.5 py-2 tabular-nums whitespace-nowrap self-start">
                  صوّت {dayVoteCounts.totalVoted} / {aliveConnectedIds.length} أحياء
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {aliveConnectedIds.map((candidateId) => {
                  const p = playerMap[candidateId];
                  if (!p) return null;
                  const avatar = getAvatarById(p.avatarId);
                  const isSelf = candidateId === currentPlayerId;
                  const isMyPick = myDayVote === candidateId;
                  const votesForCandidate = dayVoteCounts.counts[candidateId] ?? 0;

                  return (
                    <button
                      key={candidateId}
                      type="button"
                      disabled={!isAlive || isSelf || isSubmitting}
                      onClick={() => handleDayVotePick(candidateId)}
                      className={`p-3.5 rounded-2xl border text-right transition-all flex items-center justify-between gap-3 ${
                        !isAlive || isSelf
                          ? 'bg-[#0F1117]/70 border-white/[0.05] text-slate-400 cursor-not-allowed'
                          : isMyPick
                            ? 'bg-amber-400/20 border-amber-400 text-white shadow-md shadow-amber-500/10 cursor-pointer'
                            : 'bg-[#0F1117] border-white/[0.08] hover:border-amber-400/50 text-slate-200 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`relative w-10 h-10 rounded-xl ${avatar.bgClass} flex items-center justify-center text-lg shrink-0`}
                        >
                          {avatar.emoji}
                          {p.isBot && (
                            <span className="absolute -bottom-1 -left-1 w-4 h-4 rounded-md bg-[#0B0C10] border border-amber-400/50 flex items-center justify-center text-amber-300">
                              <Bot className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm truncate">
                            {p.name} {isSelf ? '(أنت)' : ''}
                          </p>
                          <p className="text-[11px] text-slate-400 tabular-nums">
                            {votesForCandidate > 0
                              ? `${votesForCandidate} صوت ضده`
                              : 'لا توجد أصوات'}
                          </p>
                        </div>
                      </div>

                      {isMyPick && <Check className="w-4 h-4 text-amber-300 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* Skip Execution Option & Host Untimed Advance */}
              {(isAlive || (isHost && !game.phaseEndsAt)) && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                  {isAlive ? (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleDayVotePick('skip')}
                      className={`min-h-[46px] px-5 rounded-2xl border text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                        myDayVote === 'skip'
                          ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                          : 'bg-[#0F1117] border-white/10 hover:border-sky-400/40 text-slate-200'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 text-sky-300" />
                      <span>تخطي التصويت (عدم طرد أحد اليوم)</span>
                      {dayVoteCounts.skipCount > 0 && (
                        <span className="text-xs text-sky-300 tabular-nums">
                          · {dayVoteCounts.skipCount}
                        </span>
                      )}
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">
                      التصويت جارٍ بين الأحياء...
                    </span>
                  )}

                  {isHost && !game.phaseEndsAt ? (
                    <button
                      type="button"
                      onClick={() => void onResolveDay()}
                      className="min-h-[42px] px-4 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>إنهاء التصويت الآن</span>
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">
                      {game.phaseEndsAt
                        ? 'يُحسم التصويت تلقائياً عند تصويت الجميع أو انتهاء الوقت.'
                        : 'يُحسم التصويت تلقائياً عند تصويت الجميع.'}
                    </span>
                  )}
                </div>
              )}
            </div>
          </motion.section>
        )}

        {/* ================= PHASE 3: DAY RESULTS (LYNCH REVEAL) ================= */}
        {isDayResults && game.lastDaySummary && (
          <motion.section
            key={`day-results-${game.cycleNumber}`}
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-6 sm:p-8 text-center space-y-6"
          >
            <div className="space-y-3 max-w-xl mx-auto">
              <div
                className={`w-16 h-16 rounded-3xl border flex items-center justify-center mx-auto ${
                  game.lastDaySummary.outcome === 'eliminated'
                    ? 'bg-rose-500/20 border-rose-400/45 text-rose-300'
                    : 'bg-amber-400/15 border-amber-400/35 text-amber-300'
                }`}
              >
                {game.lastDaySummary.outcome === 'eliminated' ? (
                  <AlertTriangle className="w-8 h-8" />
                ) : (
                  <Shield className="w-8 h-8" />
                )}
              </div>

              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
                {game.lastDaySummary.outcome === 'eliminated'
                  ? 'قرار المدينة الحاسم!'
                  : 'لم يُطرد أحد اليوم'}
              </h2>

              <p className="text-base text-slate-200 leading-relaxed">
                {game.lastDaySummary.message}
              </p>

              {game.lastDaySummary.eliminatedPlayerId && game.lastDaySummary.revealedRole && (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#0F1117] border border-white/10 text-sm">
                  <span className="text-slate-400">الدور المكشوف:</span>
                  <span
                    className={`font-display font-extrabold ${
                      getRoleTheme(game.lastDaySummary.revealedRole).textClass
                    }`}
                  >
                    {getMafiaRoleLabel(game.lastDaySummary.revealedRole)}
                  </span>
                </div>
              )}
            </div>

            {isHost ? (
              <button
                type="button"
                onClick={() => onAdvanceToNextNight()}
                className="min-h-[50px] px-7 rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white font-display font-extrabold text-base inline-flex items-center gap-2 transition-colors shadow-lg shadow-indigo-500/20 cursor-pointer"
              >
                <Moon className="w-5 h-5" />
                <span>بدء الليلة {game.cycleNumber + 1}</span>
              </button>
            ) : (
              <p className="text-xs text-slate-400">
                بانتظار صاحب الغرفة للانتقال إلى الليلة التالية...
              </p>
            )}
          </motion.section>
        )}

        {/* ================= PHASE 4: FINISHED (VICTORY + FULL ROLE REVEAL) ================= */}
        {isFinished && (
          <motion.section
            key="mafia-finished"
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-6"
          >
            <WinnerPodium
              title={
                game.winnerTeam === 'mafia'
                  ? 'سيطرت المافيا على المدينة!'
                  : 'انتصرت المدينة وطردت المافيا!'
              }
              subtitle={
                game.winnerTeam === 'mafia'
                  ? 'وصل عدد المافيا إلى معادلة أو التفوق على بقية المواطنين الأحياء — +١٠٠ نقطة لأفراد المافيا.'
                  : 'تم القضاء على آخر عضو مافيا بنجاح — +١٠٠ نقطة لجميع أهل المدينة!'
              }
              entries={mafiaPodiumEntries}
              currentPlayerId={currentPlayerId}
              isHost={isHost}
              playAgainLabel="جولة جديدة بأدوار عشوائية"
              lobbyLabel="العودة للّوبي"
              onPlayAgain={() => onRestartGame()}
              onReturnToLobby={onReturnToLobby}
              extraContent={
                game.lastDaySummary || game.lastNightSummary ? (
                  <p className="text-xs text-slate-300 text-center">
                    آخر حدث:{' '}
                    {game.lastDaySummary?.cycleNumber === game.cycleNumber
                      ? game.lastDaySummary.message
                      : game.lastNightSummary?.message}
                  </p>
                ) : undefined
              }
            />

            {/* Full Roles Reveal Grid */}
            <div className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-4">
              <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                <span>كشف جميع الأدوار السرية</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {game.turnOrder.map((pid) => {
                  const p = playerMap[pid];
                  if (!p) return null;
                  const avatar = getAvatarById(p.avatarId);
                  const role = game.roles[pid] ?? 'villager';
                  const theme = getRoleTheme(role);
                  const RIcon = theme.icon;
                  const aliveAtEnd = Boolean(game.aliveIds[pid]);
                  const pts = game.pointsAwarded[pid] ?? 0;

                  return (
                    <div
                      key={pid}
                      className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${theme.cardClass}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl ${avatar.bgClass} flex items-center justify-center text-lg shrink-0`}
                        >
                          {avatar.emoji}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-white truncate">
                            {p.name} {pid === currentPlayerId ? '(أنت)' : ''}
                          </p>
                          <p className="text-xs text-slate-300 flex items-center gap-1.5">
                            <span className={`font-bold ${theme.textClass}`}>
                              {theme.label}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{aliveAtEnd ? 'ناجٍ' : 'مُقصى'}</span>
                          </p>
                        </div>
                      </div>

                      <div className="text-left shrink-0 flex flex-col items-end gap-1">
                        <RIcon className={`w-4 h-4 ${theme.textClass}`} />
                        {pts > 0 && (
                          <span className="text-xs font-extrabold text-amber-300 tabular-nums">
                            +{pts}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Citizens & Status Strip (Always visible during active play; NEVER leaks hidden roles) */}
      {!isFinished && (
        <section
          aria-label="سكان المدينة وحالتهم"
          className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" />
              <span>سكان المدينة</span>
            </h3>
            <span className="text-xs text-slate-400 tabular-nums">
              {aliveConnectedIds.length} أحياء من أصل {game.turnOrder.length}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
            {game.turnOrder.map((pid) => {
              const p = playerMap[pid];
              const avatar = p ? getAvatarById(p.avatarId) : null;
              const playerAlive = Boolean(game.aliveIds[pid]) && Boolean(room.players[pid]);
              const elimReason = game.eliminatedBy[pid];
              const isSelf = pid === currentPlayerId;
              const isFellowMafia =
                myRole === 'mafia' && game.roles[pid] === 'mafia';
              const revealedLynchRole =
                elimReason === 'day' ? game.roles[pid] : null;

              return (
                <div
                  key={pid}
                  className={`rounded-2xl border p-2.5 flex items-center gap-2.5 transition-opacity ${
                    playerAlive
                      ? 'bg-[#0F1117] border-white/[0.07]'
                      : 'bg-[#0F1117]/45 border-white/[0.04] opacity-60'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl ${
                      avatar?.bgClass ?? 'bg-slate-800'
                    } flex items-center justify-center text-base shrink-0`}
                  >
                    {playerAlive ? avatar?.emoji ?? '👤' : '💀'}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-bold text-white truncate">
                        {p?.name ?? 'غادر الغرفة'}
                      </span>
                      {pid === room.hostId && (
                        <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">
                      {!room.players[pid]
                        ? 'غادر الغرفة'
                        : playerAlive
                          ? isSelf
                            ? 'أنت · حي'
                            : isFellowMafia
                              ? 'شريك مافيا'
                              : 'على قيد الحياة'
                          : revealedLynchRole
                            ? `طُرد · ${getMafiaRoleLabel(revealedLynchRole)}`
                            : elimReason === 'night'
                              ? 'قُتل ليلاً'
                              : 'خارج اللعب'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </motion.div>
  );
}
