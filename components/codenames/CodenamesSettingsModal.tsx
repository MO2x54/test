import { useEffect, useState } from 'react';
import {
  Check,
  Crown,
  Eye,
  Image as ImageIcon,
  Lock,
  LogOut,
  RotateCcw,
  Shield,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Unlock,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AVATARS, getAvatarById, getUsedAvatarIds } from '../../data/avatars';
import { getCodenamesWordPackLabel } from '../../data/codenamesWords';
import { normalizeCodenamesSettings } from '../../lib/codenamesEngine';
import { sound } from '../../lib/sound';
import type {
  CodenamesGameState,
  CodenamesRole,
  CodenamesSettings,
  CodenamesTeam,
  Player,
} from '../../types/game';

export type CodenamesSettingsTab = 'admin' | 'player' | 'preferences';

interface CodenamesSettingsModalProps {
  open: boolean;
  initialTab: CodenamesSettingsTab;
  game: CodenamesGameState;
  players: Player[];
  playersMap: Record<string, Player>;
  hostId: string;
  currentPlayerId: string;
  isHost: boolean;
  colorblindMode: boolean;
  onToggleColorblindMode: () => void;
  onClose: () => void;
  onAssignPlayer: (
    targetPlayerId: string,
    team: CodenamesTeam | null,
    role: CodenamesRole | 'spectator',
  ) => void;
  onUpdateSettings: (patch: Partial<CodenamesSettings>) => void;
  onShuffleTeams: () => void;
  onResetTeams: () => void;
  onResetTable: () => void;
  onUpdatePlayerAvatar?: (avatarId: string) => void;
  onUpdatePlayerName?: (name: string) => void;
  onReturnToLobby: () => void;
  onLeaveRoom?: () => void;
}

function getRoleShortBadge(
  team: CodenamesTeam | undefined,
  role: CodenamesRole | undefined,
): { label: string; cls: string } {
  if (!team || !role) {
    return {
      label: 'مشاهد',
      cls: 'bg-slate-700/70 text-slate-200 border-white/10',
    };
  }
  if (team === 'blue') {
    return {
      label: role === 'spymaster' ? 'قائد أزرق' : 'عميل أزرق',
      cls: 'bg-sky-500/20 text-sky-200 border-sky-400/35',
    };
  }
  return {
    label: role === 'spymaster' ? 'قائد أحمر' : 'عميل أحمر',
    cls: 'bg-rose-500/20 text-rose-200 border-rose-400/35',
  };
}

export function CodenamesSettingsModal({
  open,
  initialTab,
  game,
  players,
  playersMap,
  hostId,
  currentPlayerId,
  isHost,
  colorblindMode,
  onToggleColorblindMode,
  onClose,
  onAssignPlayer,
  onUpdateSettings,
  onShuffleTeams,
  onResetTeams,
  onResetTable,
  onUpdatePlayerAvatar,
  onUpdatePlayerName,
  onReturnToLobby,
  onLeaveRoom,
}: CodenamesSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<CodenamesSettingsTab>(initialTab);
  const [selectedAdminTargetId, setSelectedAdminTargetId] = useState<string | null>(null);
  const [confirmResetTable, setConfirmResetTable] = useState(false);
  const [confirmLeaveMatch, setConfirmLeaveMatch] = useState(false);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(() => sound.isMuted());

  const currentPlayer = playersMap[currentPlayerId];
  const [nickname, setNickname] = useState(currentPlayer?.name ?? '');
  const [nameSaved, setNameSaved] = useState(false);

  const settings = normalizeCodenamesSettings(game.settings);
  const myAssignment = game.assignments[currentPlayerId];
  const canSwitchOwnRole = !settings.teamsLocked || isHost;

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setConfirmResetTable(false);
      setConfirmLeaveMatch(false);
      setAvatarPickerOpen(false);
      setSelectedAdminTargetId(null);
      setNickname(currentPlayer?.name ?? '');
      setNameSaved(false);
      setIsMuted(sound.isMuted());
    }
  }, [open, initialTab, currentPlayer?.name]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const usedAvatars = getUsedAvatarIds(playersMap, currentPlayerId);
  const myAvatar = getAvatarById(currentPlayer?.avatarId ?? 'fox');

  const handleSaveNickname = () => {
    const trimmed = nickname.trim();
    if (!trimmed || !onUpdatePlayerName) return;
    sound.click();
    onUpdatePlayerName(trimmed);
    setNameSaved(true);
    window.setTimeout(() => setNameSaved(false), 1800);
  };

  const handleRoleAssign = (
    targetId: string,
    team: CodenamesTeam | null,
    role: CodenamesRole | 'spectator',
  ) => {
    sound.click();
    onAssignPlayer(targetId, team, role);
  };

  const handleToggleSound = () => {
    const nextMuted = sound.toggleMute();
    setIsMuted(nextMuted);
    if (!nextMuted) sound.click();
  };

  const selectedAdminPlayer = selectedAdminTargetId
    ? playersMap[selectedAdminTargetId]
    : null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="إعدادات كود نيمز"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88svh] overflow-y-auto rounded-3xl bg-[#15171E] border border-white/15 shadow-2xl shadow-black/60 p-4 sm:p-5 space-y-4"
          >
            {/* Header + Segmented Tabs */}
            <div className="flex items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label="أقسام الإعدادات"
                className="flex-1 grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#0F1117] border border-white/[0.08]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'admin'}
                  onClick={() => {
                    sound.click();
                    setActiveTab('admin');
                  }}
                  className={`min-h-[36px] px-2 rounded-xl text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'admin'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span>الأدمن</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'player'}
                  onClick={() => {
                    sound.click();
                    setActiveTab('player');
                  }}
                  className={`min-h-[36px] px-2 rounded-xl text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'player'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <User className="w-3.5 h-3.5 shrink-0" />
                  <span>اللاعب</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'preferences'}
                  onClick={() => {
                    sound.click();
                    setActiveTab('preferences');
                  }}
                  className={`min-h-[36px] px-2 rounded-xl text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'preferences'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span>التفضيلات</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl bg-[#0F1117] border border-white/10 hover:border-white/25 text-slate-300 hover:text-white inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* ADMIN TAB */}
            {activeTab === 'admin' && (
              <div className="space-y-4">
                {/* Players in the room box */}
                <div className="rounded-2xl bg-[#090A0E] border border-white/[0.08] p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-sm text-white flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-amber-400" />
                      <span>اللاعبون في الغرفة ({players.length})</span>
                    </h3>
                    {isHost && (
                      <span className="text-[11px] text-slate-400">
                        اضغط على لاعب لتغيير دوره
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    {players.map((p) => {
                      const av = getAvatarById(p.avatarId);
                      const assignment = game.assignments[p.id];
                      const badge = getRoleShortBadge(assignment?.team, assignment?.role);
                      const isSelected = selectedAdminTargetId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={!isHost}
                          onClick={() => {
                            if (!isHost) return;
                            sound.click();
                            setSelectedAdminTargetId(isSelected ? null : p.id);
                          }}
                          className={`group flex flex-col items-center gap-1 p-2 rounded-2xl border transition-all min-w-[72px] ${
                            isSelected
                              ? 'bg-amber-400/15 border-amber-400/60'
                              : 'bg-[#15171E]/80 border-white/[0.07] hover:border-white/20'
                          } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                        >
                          <div className="relative">
                            <div
                              className={`w-11 h-11 rounded-full ${av.bgClass} border-2 border-white/15 flex items-center justify-center text-xl`}
                            >
                              {av.emoji}
                            </div>
                            {p.id === hostId && (
                              <span
                                title="صاحب الغرفة"
                                className="absolute -top-1.5 -right-1 w-5 h-5 rounded-full bg-[#C81E2B] text-white flex items-center justify-center shadow"
                              >
                                <Crown className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-bold text-white max-w-[68px] truncate">
                            {p.name}
                          </span>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick role assigner for selected player (Host only) */}
                  {isHost && selectedAdminPlayer && (
                    <div className="pt-2.5 border-t border-white/[0.08] space-y-2">
                      <p className="text-[11px] text-amber-300 font-semibold">
                        تعيين دور لـ {selectedAdminPlayer.name}:
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleRoleAssign(selectedAdminPlayer.id, 'blue', 'operative')
                          }
                          className="min-h-[34px] px-2 rounded-xl bg-sky-600/85 hover:bg-sky-500 text-white text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          عملاء الأزرق
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleRoleAssign(selectedAdminPlayer.id, 'red', 'operative')
                          }
                          className="min-h-[34px] px-2 rounded-xl bg-rose-600/85 hover:bg-rose-500 text-white text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          عملاء الأحمر
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleRoleAssign(selectedAdminPlayer.id, 'blue', 'spymaster')
                          }
                          className="min-h-[34px] px-2 rounded-xl bg-sky-700/85 hover:bg-sky-600 text-white text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          قائد الأزرق
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleRoleAssign(selectedAdminPlayer.id, 'red', 'spymaster')
                          }
                          className="min-h-[34px] px-2 rounded-xl bg-rose-700/85 hover:bg-rose-600 text-white text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          قائد الأحمر
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleRoleAssign(selectedAdminPlayer.id, null, 'spectator')
                        }
                        className="w-full min-h-[32px] rounded-xl border border-white/20 hover:bg-white/[0.06] text-slate-200 text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        نقل إلى المشاهدين
                      </button>
                    </div>
                  )}
                </div>

                {/* Lock teams switch */}
                <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-[#0F1117] border border-white/[0.08]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {settings.teamsLocked ? (
                      <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : (
                      <Unlock className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-display font-bold text-white">
                        قفل الفرق والأدوار
                      </p>
                      <p className="text-[11px] text-slate-400">
                        يمنع اللاعبين من تبديل فرقهم أو أدوارهم أثناء اللعب
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.teamsLocked}
                    disabled={!isHost}
                    onClick={() => {
                      if (!isHost) return;
                      sound.click();
                      onUpdateSettings({ teamsLocked: !settings.teamsLocked });
                    }}
                    className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                      settings.teamsLocked ? 'bg-emerald-500' : 'bg-slate-700'
                    } ${isHost ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'}`}
                  >
                    <span
                      className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${
                        settings.teamsLocked ? 'left-1' : 'left-6'
                      }`}
                    />
                  </button>
                </div>

                {/* Reset Teams + Randomize Teams */}
                {isHost ? (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          onResetTeams();
                        }}
                        className="min-h-[42px] px-3 rounded-2xl bg-[#0F1117] border border-white/20 hover:border-amber-400/50 text-white font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-300" />
                        <span>تصفير الفرق</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          onShuffleTeams();
                        }}
                        className="min-h-[42px] px-3 rounded-2xl bg-[#0F1117] border border-white/20 hover:border-amber-400/50 text-white font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Shuffle className="w-3.5 h-3.5 text-amber-400" />
                        <span>توزيع عشوائي</span>
                      </button>
                    </div>

                    {/* Confirm Table Reset */}
                    {confirmResetTable ? (
                      <div className="rounded-2xl bg-rose-950/50 border border-rose-400/45 p-3 space-y-2.5 text-center">
                        <p className="text-xs font-semibold text-rose-100">
                          هل تريد إعادة ضبط الطاولة والعودة لإعدادات الجولة الجديدة؟
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              sound.click();
                              onResetTable();
                              setConfirmResetTable(false);
                              onClose();
                            }}
                            className="min-h-[38px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-display font-bold text-xs cursor-pointer transition-colors"
                          >
                            نعم، أعد الضبط
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmResetTable(false)}
                            className="min-h-[38px] rounded-xl bg-[#0F1117] border border-white/15 text-slate-200 font-display font-bold text-xs cursor-pointer hover:bg-white/[0.06] transition-colors"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          setConfirmResetTable(true);
                        }}
                        className="w-full min-h-[44px] rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-rose-950/40 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>إعادة ضبط الطاولة</span>
                      </button>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-slate-400 text-center bg-[#0F1117] border border-white/[0.07] rounded-2xl py-3 px-4">
                    إجراءات إدارة الطاولة وتوزيع الفرق متاحة لصاحب الغرفة فقط.
                  </p>
                )}
              </div>
            )}

            {/* PLAYER TAB */}
            {activeTab === 'player' && (
              <div className="space-y-4">
                {/* Avatar + Nickname Row */}
                <div className="flex items-start gap-3.5">
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <div className="relative">
                      <div
                        className={`w-16 h-16 rounded-full ${myAvatar.bgClass} border-2 border-amber-400/60 flex items-center justify-center text-3xl shadow-md`}
                      >
                        {myAvatar.emoji}
                      </div>
                      {isHost && (
                        <span
                          title="صاحب الغرفة"
                          className="absolute -top-1.5 -right-1 w-6 h-6 rounded-full bg-[#C81E2B] text-white flex items-center justify-center shadow"
                        >
                          <Crown className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {onUpdatePlayerAvatar && (
                        <button
                          type="button"
                          onClick={() => {
                            sound.click();
                            setAvatarPickerOpen((prev) => !prev);
                          }}
                          title="تغيير الشخصية"
                          aria-label="تغيير الشخصية"
                          className="absolute -bottom-1 -left-1 w-7 h-7 rounded-full bg-[#0F1117] border border-white/25 hover:border-amber-400 text-white flex items-center justify-center shadow cursor-pointer transition-colors"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-rose-900/70 border border-rose-400/25 text-[11px] font-bold text-white max-w-[78px] truncate">
                      {currentPlayer?.name ?? 'لاعب'}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <label
                      htmlFor="codenames-nickname-input"
                      className="block text-xs font-display font-bold text-slate-200"
                    >
                      الاسم المستعار
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="codenames-nickname-input"
                        type="text"
                        maxLength={18}
                        value={nickname}
                        onChange={(e) => setNickname(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveNickname();
                        }}
                        placeholder="اكتب اسمك..."
                        className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl bg-[#0F1117] border border-white/15 focus:border-red-500 text-white text-sm font-semibold outline-none transition-colors"
                      />
                      {onUpdatePlayerName && (
                        <button
                          type="button"
                          disabled={
                            !nickname.trim() ||
                            nickname.trim() === (currentPlayer?.name ?? '')
                          }
                          onClick={handleSaveNickname}
                          className="min-h-[42px] px-3 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:opacity-40 text-white font-display font-bold text-xs shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed"
                        >
                          {nameSaved ? <Check className="w-4 h-4" /> : 'حفظ'}
                        </button>
                      )}
                    </div>
                    {nameSaved && (
                      <p className="text-[11px] text-emerald-300 font-semibold">
                        تم تحديث الاسم في الغرفة.
                      </p>
                    )}
                  </div>
                </div>

                {/* Inline Avatar Picker */}
                {avatarPickerOpen && onUpdatePlayerAvatar && (
                  <div className="rounded-2xl bg-[#090A0E] border border-white/[0.08] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-300">اختر شخصيتك</span>
                      <button
                        type="button"
                        onClick={() => setAvatarPickerOpen(false)}
                        className="text-[11px] text-amber-300 hover:text-amber-200 cursor-pointer"
                      >
                        إغلاق
                      </button>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5 max-h-[150px] overflow-y-auto p-0.5">
                      {AVATARS.map((av) => {
                        const taken = usedAvatars.has(av.id);
                        const selected = currentPlayer?.avatarId === av.id;
                        return (
                          <button
                            key={av.id}
                            type="button"
                            disabled={taken}
                            title={taken ? 'مستخدمة من لاعب آخر' : av.label}
                            onClick={() => {
                              sound.click();
                              onUpdatePlayerAvatar(av.id);
                              setAvatarPickerOpen(false);
                            }}
                            className={`aspect-square rounded-xl flex items-center justify-center text-lg border transition-all ${
                              selected
                                ? 'bg-amber-400/20 border-amber-400 scale-105'
                                : taken
                                  ? 'bg-white/[0.02] border-white/[0.04] opacity-30 cursor-not-allowed'
                                  : 'bg-[#15171E] border-white/[0.08] hover:border-white/30 cursor-pointer'
                            }`}
                          >
                            {av.emoji}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Assign Role Panel */}
                <div className="rounded-2xl bg-[#090A0E] border border-white/[0.08] p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-sm text-white">
                      تغيير الدور
                    </h3>
                    {!canSwitchOwnRole && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 font-semibold">
                        <Lock className="w-3 h-3" />
                        <span>الفرق مقفلة</span>
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!canSwitchOwnRole}
                      onClick={() => handleRoleAssign(currentPlayerId, 'blue', 'operative')}
                      className={`min-h-[42px] px-3 rounded-full font-display font-bold text-xs text-white inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        myAssignment?.team === 'blue' && myAssignment.role === 'operative'
                          ? 'bg-sky-500 ring-2 ring-white shadow-md shadow-sky-900/60'
                          : 'bg-sky-600/85 hover:bg-sky-500'
                      }`}
                    >
                      {myAssignment?.team === 'blue' && myAssignment.role === 'operative' && (
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>عملاء الأزرق</span>
                    </button>

                    <button
                      type="button"
                      disabled={!canSwitchOwnRole}
                      onClick={() => handleRoleAssign(currentPlayerId, 'red', 'operative')}
                      className={`min-h-[42px] px-3 rounded-full font-display font-bold text-xs text-white inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        myAssignment?.team === 'red' && myAssignment.role === 'operative'
                          ? 'bg-rose-500 ring-2 ring-white shadow-md shadow-rose-900/60'
                          : 'bg-rose-600/85 hover:bg-rose-500'
                      }`}
                    >
                      {myAssignment?.team === 'red' && myAssignment.role === 'operative' && (
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>عملاء الأحمر</span>
                    </button>

                    <button
                      type="button"
                      disabled={!canSwitchOwnRole}
                      onClick={() => handleRoleAssign(currentPlayerId, 'blue', 'spymaster')}
                      className={`min-h-[42px] px-3 rounded-full font-display font-bold text-xs text-white inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        myAssignment?.team === 'blue' && myAssignment.role === 'spymaster'
                          ? 'bg-sky-600 ring-2 ring-white shadow-md shadow-sky-900/60'
                          : 'bg-sky-700/85 hover:bg-sky-600'
                      }`}
                    >
                      {myAssignment?.team === 'blue' && myAssignment.role === 'spymaster' && (
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>قادة الأزرق</span>
                    </button>

                    <button
                      type="button"
                      disabled={!canSwitchOwnRole}
                      onClick={() => handleRoleAssign(currentPlayerId, 'red', 'spymaster')}
                      className={`min-h-[42px] px-3 rounded-full font-display font-bold text-xs text-white inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        myAssignment?.team === 'red' && myAssignment.role === 'spymaster'
                          ? 'bg-rose-600 ring-2 ring-white shadow-md shadow-rose-900/60'
                          : 'bg-rose-700/85 hover:bg-rose-600'
                      }`}
                    >
                      {myAssignment?.team === 'red' && myAssignment.role === 'spymaster' && (
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>قادة الأحمر</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={!canSwitchOwnRole}
                    onClick={() => handleRoleAssign(currentPlayerId, null, 'spectator')}
                    className={`w-full min-h-[40px] px-4 rounded-full font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      !myAssignment
                        ? 'bg-white/15 text-white border-2 border-white'
                        : 'bg-transparent text-slate-200 border border-white/30 hover:bg-white/[0.06]'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>المشاهدون</span>
                  </button>
                </div>

                {/* Leave Match / Return to Lobby CTA */}
                <div className="flex justify-center pt-1">
                  {confirmLeaveMatch ? (
                    <div className="w-full rounded-2xl bg-rose-950/50 border border-rose-400/45 p-3 space-y-2 text-center">
                      <p className="text-xs font-semibold text-rose-100">
                        {isHost
                          ? 'هل تريد إنهاء مباراة كود نيمز والعودة للوبي الغرفة؟'
                          : 'هل تريد مغادرة الغرفة بالكامل؟'}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            sound.click();
                            setConfirmLeaveMatch(false);
                            onClose();
                            if (isHost) {
                              onReturnToLobby();
                            } else if (onLeaveRoom) {
                              onLeaveRoom();
                            }
                          }}
                          className="min-h-[36px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-display font-bold text-xs cursor-pointer"
                        >
                          نعم، تأكيد
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmLeaveMatch(false)}
                          className="min-h-[36px] rounded-xl bg-[#0F1117] border border-white/15 text-slate-200 font-display font-bold text-xs cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  ) : (
                    (isHost || onLeaveRoom) && (
                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          setConfirmLeaveMatch(true);
                        }}
                        className="min-h-[42px] px-7 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-rose-950/40 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>{isHost ? 'العودة للوبي' : 'مغادرة المباراة'}</span>
                      </button>
                    )
                  )}
                </div>
              </div>
            )}

            {/* PREFERENCES TAB */}
            {activeTab === 'preferences' && (
              <div className="space-y-3">
                {/* Sound Effects Toggle */}
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#0F1117] border border-white/[0.08]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isMuted ? (
                      <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-display font-bold text-white">
                        المؤثرات الصوتية
                      </p>
                      <p className="text-[11px] text-slate-400">
                        أصوات التفاعل وكشف الكلمات وانتهاء الأدوار
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!isMuted}
                    onClick={handleToggleSound}
                    className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                      !isMuted ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${
                        !isMuted ? 'left-1' : 'left-6'
                      }`}
                    />
                  </button>
                </div>

                {/* Colorblind / Accessibility Symbols Toggle */}
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#0F1117] border border-white/[0.08]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-display font-bold text-white">
                        رموز تمييز الألوان للبطاقات
                      </p>
                      <p className="text-[11px] text-slate-400">
                        إضافة أيقونات واضحة على كل بطاقة (دائرة للأزرق، نجمة للأحمر، جمجمة للقاتلة)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={colorblindMode}
                    onClick={() => {
                      sound.click();
                      onToggleColorblindMode();
                    }}
                    className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                      colorblindMode ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${
                        colorblindMode ? 'left-1' : 'left-6'
                      }`}
                    />
                  </button>
                </div>

                {/* Current Match Settings Summary */}
                <div className="rounded-2xl bg-[#090A0E] border border-white/[0.07] p-3.5 space-y-2">
                  <h4 className="text-xs font-display font-bold text-slate-300">
                    إعدادات المباراة الحالية
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-[#15171E] px-3 py-2 border border-white/[0.06]">
                      <span className="block text-[10px] text-slate-400">نمط اللعب</span>
                      <span className="font-bold text-white">
                        {settings.mode === 'blitz' ? 'سريع' : 'كلاسيكي'}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#15171E] px-3 py-2 border border-white/[0.06]">
                      <span className="block text-[10px] text-slate-400">حزمة الكلمات</span>
                      <span className="font-bold text-white truncate block">
                        {getCodenamesWordPackLabel(settings.wordPack)}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#15171E] px-3 py-2 border border-white/[0.06]">
                      <span className="block text-[10px] text-slate-400">مؤقت الدور</span>
                      <span className="font-bold text-white">
                        {settings.timerEnabled ? `${settings.turnDurationSec} ثانية` : 'مغلق'}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#15171E] px-3 py-2 border border-white/[0.06]">
                      <span className="block text-[10px] text-slate-400">التخمين الإضافي</span>
                      <span className="font-bold text-white">
                        {settings.allowBonusGuess ? 'مفعّل (+١)' : 'معطّل'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
