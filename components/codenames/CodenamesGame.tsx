import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  RotateCcw,
  Settings,
  Shield,
  UserCog,
  Users,
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { sound } from '../../lib/sound';
import type {
  CodenamesRole,
  CodenamesSettings,
  CodenamesTeam,
  Player,
  RoomState,
} from '../../types/game';
import { CodenamesBoard } from './CodenamesBoard';
import { CodenamesResults } from './CodenamesResults';
import {
  CodenamesSettingsModal,
  type CodenamesSettingsTab,
} from './CodenamesSettingsModal';
import { CodenamesTeamSetup } from './CodenamesTeamSetup';

const COLORBLIND_STORAGE_KEY = 'lametna_codenames_colorblind';

interface CodenamesGameProps {
  room: RoomState;
  players: Player[];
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
  onResetTable: () => void;
  onLaunchBoard: () => void;
  onSubmitClue: (word: string, count: number) => void;
  onGuessCard: (cardIndex: number) => void;
  onEndTurn: (timedOut?: boolean) => void;
  onEditTeams: () => void;
  onUpdatePlayerAvatar?: (avatarId: string) => void;
  onUpdatePlayerName?: (name: string) => void;
  onOpenRules?: () => void;
  onOpenPlayerManager?: () => void;
  onReturnToLobby: () => Promise<void> | void;
  onLeaveRoom?: () => void;
}

export function CodenamesGame({
  room,
  players,
  currentPlayerId,
  isHost,
  error,
  onAssignPlayer,
  onUpdateSettings,
  onShuffleTeams,
  onResetTeams,
  onResetTable,
  onLaunchBoard,
  onSubmitClue,
  onGuessCard,
  onEndTurn,
  onEditTeams,
  onUpdatePlayerAvatar,
  onUpdatePlayerName,
  onOpenRules,
  onOpenPlayerManager,
  onReturnToLobby,
  onLeaveRoom,
}: CodenamesGameProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<CodenamesSettingsTab>('player');
  const [confirmReturnLobby, setConfirmReturnLobby] = useState(false);
  const [isReturningToLobby, setIsReturningToLobby] = useState(false);
  const [colorblindMode, setColorblindMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(COLORBLIND_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!confirmReturnLobby) return;
    const timer = window.setTimeout(() => setConfirmReturnLobby(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmReturnLobby]);

  const game = room.codenamesGame;
  if (!game) return null;

  const openModal = (tab: CodenamesSettingsTab) => {
    sound.click();
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const handleConfirmReturnLobby = async () => {
    if (!isHost || isReturningToLobby) return;
    setConfirmReturnLobby(false);
    setIsReturningToLobby(true);
    try {
      await Promise.resolve(onReturnToLobby());
    } finally {
      setIsReturningToLobby(false);
    }
  };

  const handleToggleColorblind = () => {
    setColorblindMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLORBLIND_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const phaseLabel =
    game.phase === 'team-setup'
      ? 'تجهيز الفرق والإعدادات'
      : game.phase === 'playing'
        ? `الجولة ${game.roundNumber}`
        : `نتيجة الجولة ${game.roundNumber}`;

  return (
    <div className="w-full max-w-[1440px] mx-auto px-2.5 sm:px-5 lg:px-6 py-3 sm:py-4 space-y-3.5 sm:space-y-4 overflow-x-clip">
      {/* Unified Organized Codenames Header & Controls Bar */}
      <header className="rounded-2xl bg-[#171A23]/90 border border-white/[0.08] px-3 py-2.5 sm:px-4 sm:py-3 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
          {/* Row 1 / Right (RTL): Back to Lobby + Game Identity */}
          <div className="flex flex-wrap items-center justify-between lg:justify-start gap-2.5 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              {isHost &&
                (confirmReturnLobby ? (
                  <div className="inline-flex items-center gap-1 rounded-xl bg-[#0F1117] border border-amber-400/50 p-1">
                    <span className="text-[11px] font-bold text-amber-200 px-1.5 whitespace-nowrap">
                      رجوع للوبي؟
                    </span>
                    <button
                      type="button"
                      disabled={isReturningToLobby}
                      onClick={() => void handleConfirmReturnLobby()}
                      className="min-h-[28px] px-2.5 rounded-lg bg-[#C81E2B] hover:bg-[#DC2626] text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>{isReturningToLobby ? '...' : 'نعم'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReturnLobby(false)}
                      className="min-h-[28px] px-2 rounded-lg bg-[#15171E] text-slate-300 hover:text-white text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isReturningToLobby}
                    onClick={() => {
                      sound.click();
                      setConfirmReturnLobby(true);
                    }}
                    className="min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-xl bg-[#0F1117] hover:bg-white/[0.08] border border-white/12 hover:border-amber-400/50 text-xs font-display font-bold text-slate-200 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <ArrowRight className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>رجوع للوبي</span>
                  </button>
                ))}

              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <h1 className="font-display font-extrabold text-base sm:text-lg text-white whitespace-nowrap">
                  كود نيمز
                </h1>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="text-[11px] sm:text-xs font-mono text-slate-400 tabular-nums whitespace-nowrap">
                  {room.code}
                </span>
                <span className="hidden sm:inline text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline text-xs font-semibold text-amber-300 whitespace-nowrap">
                  {phaseLabel}
                </span>
              </div>
            </div>

            <span className="sm:hidden text-[11px] font-semibold text-amber-300 px-2 py-0.5 rounded-lg bg-amber-400/10 border border-amber-400/25 whitespace-nowrap">
              {phaseLabel}
            </span>
          </div>

          {/* Row 2 / Left (RTL): Uniform Action Controls */}
          <div className="flex flex-wrap items-center justify-start lg:justify-end gap-1.5 sm:gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/[0.06]">
            {isHost && onOpenPlayerManager && (
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  onOpenPlayerManager();
                }}
                className="min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-xl bg-[#0F1117] hover:bg-white/[0.08] border border-white/12 hover:border-amber-400/50 text-slate-200 hover:text-white text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              >
                <UserCog className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>إدارة اللاعبين</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openModal(isHost ? 'admin' : 'player')}
              className="min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-xl bg-[#0F1117] hover:bg-white/[0.08] border border-white/12 hover:border-amber-400/50 text-white text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            >
              {isHost ? (
                <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              ) : (
                <Users className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              )}
              <span>{isHost ? 'الأدمن' : 'اللاعبون'}</span>
              <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-[#15171E] text-amber-300 tabular-nums leading-none">
                {players.length}
              </span>
            </button>

            {isHost && game.phase !== 'team-setup' && (
              <button
                type="button"
                onClick={() => openModal('admin')}
                title="إعادة ضبط الطاولة"
                aria-label="إعادة ضبط الطاولة"
                className="min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-xl bg-[#0F1117] hover:bg-white/[0.08] border border-white/12 hover:border-rose-400/50 text-slate-200 hover:text-white text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                <span className="hidden sm:inline">إعادة الطاولة</span>
              </button>
            )}

            {onOpenRules && (
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  onOpenRules();
                }}
                className="min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-xl bg-[#0F1117] hover:bg-white/[0.08] border border-white/12 hover:border-amber-400/50 text-white text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>القوانين</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openModal('player')}
              className="min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-xl bg-[#0F1117] hover:bg-white/[0.08] border border-white/12 hover:border-amber-400/50 text-white text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>الإعدادات</span>
            </button>
          </div>
        </div>
      </header>

      {/* Active Phase Content */}
      <AnimatePresence mode="wait">
        {game.phase === 'team-setup' && (
          <CodenamesTeamSetup
            key="codenames-setup"
            game={game}
            players={players}
            hostId={room.hostId}
            currentPlayerId={currentPlayerId}
            isHost={isHost}
            error={error}
            onAssignPlayer={onAssignPlayer}
            onUpdateSettings={onUpdateSettings}
            onShuffleTeams={onShuffleTeams}
            onResetTeams={onResetTeams}
            onLaunchBoard={onLaunchBoard}
            onOpenRules={onOpenRules}
          />
        )}

        {game.phase === 'playing' && (
          <CodenamesBoard
            key={`codenames-board-${game.roundNumber}`}
            game={game}
            players={room.players}
            hostId={room.hostId}
            currentPlayerId={currentPlayerId}
            isHost={isHost}
            error={error}
            colorblindMode={colorblindMode}
            onAssignPlayer={onAssignPlayer}
            onSubmitClue={onSubmitClue}
            onGuessCard={onGuessCard}
            onEndTurn={onEndTurn}
          />
        )}

        {game.phase === 'finished' && (
          <CodenamesResults
            key={`codenames-results-${game.roundNumber}`}
            game={game}
            players={players}
            isHost={isHost}
            onNewRound={onLaunchBoard}
            onEditTeams={onEditTeams}
            onReturnToLobby={onReturnToLobby}
          />
        )}
      </AnimatePresence>

      {/* Player / Admin / Preferences Modal */}
      <CodenamesSettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        game={game}
        players={players}
        playersMap={room.players}
        hostId={room.hostId}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        colorblindMode={colorblindMode}
        onToggleColorblindMode={handleToggleColorblind}
        onClose={() => setSettingsOpen(false)}
        onAssignPlayer={onAssignPlayer}
        onUpdateSettings={onUpdateSettings}
        onShuffleTeams={onShuffleTeams}
        onResetTeams={onResetTeams}
        onResetTable={onResetTable}
        onUpdatePlayerAvatar={onUpdatePlayerAvatar}
        onUpdatePlayerName={onUpdatePlayerName}
        onReturnToLobby={onReturnToLobby}
        onLeaveRoom={onLeaveRoom}
      />
    </div>
  );
}
