import { PhoneCall } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  ConnectionMode,
  DrawStroke,
  Player,
  RoomState,
} from '../../types/game';
import { TelephoneAwardsView } from './TelephoneAwardsView';
import { TelephoneGalleryView } from './TelephoneGalleryView';
import { TelephoneStepView } from './TelephoneStepView';

interface TelephoneGameProps {
  room: RoomState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  mode: ConnectionMode;
  onSubmitText: (text: string) => void;
  onSubmitDrawing: (strokes: DrawStroke[]) => void;
  onAdvanceStep: () => void;
  onSetGalleryChain: (chainIndex: number) => void;
  onVoteAward: (awardType: 'funny' | 'drawing', targetKey: string) => void;
  onRevealAwards: () => void;
  onNextRound: () => void;
  onSimulateDemoStep?: () => void;
  onReturnToLobby: () => void;
}

export function TelephoneGame({
  room,
  players,
  currentPlayerId,
  isHost,
  mode,
  onSubmitText,
  onSubmitDrawing,
  onAdvanceStep,
  onSetGalleryChain,
  onVoteAward,
  onRevealAwards,
  onNextRound,
  onSimulateDemoStep,
  onReturnToLobby,
}: TelephoneGameProps) {
  const game = room.telephoneGame;
  if (!game) return null;

  const phaseLabel =
    game.phase === 'playing-step'
      ? `المرحلة ${game.currentStepIndex + 1} من ${game.totalSteps}`
      : game.phase === 'gallery'
        ? 'معرض السلاسل والتصويت'
        : 'جوائز الجولة';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6"
    >
      {/* Top Game Stage Bar */}
      <header className="rounded-3xl bg-[#15171E] border border-white/[0.08] px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
            <PhoneCall className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display font-extrabold text-lg sm:text-xl text-white">
              تليفون قديم
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums flex-wrap">
              <span>غرفة {room.code}</span>
              <span aria-hidden="true">·</span>
              <span>
                الجولة {game.roundNumber} من {game.totalRounds}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300 font-semibold">{phaseLabel}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Active Phase Content */}
      <AnimatePresence mode="wait">
        {game.phase === 'playing-step' && (
          <motion.div
            key={`step-${game.roundNumber}-${game.currentStepIndex}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <TelephoneStepView
              room={room}
              game={game}
              players={players}
              currentPlayerId={currentPlayerId}
              isHost={isHost}
              mode={mode}
              onSubmitText={onSubmitText}
              onSubmitDrawing={onSubmitDrawing}
              onAdvanceStep={onAdvanceStep}
              onSimulateDemoStep={onSimulateDemoStep}
            />
          </motion.div>
        )}

        {game.phase === 'gallery' && (
          <motion.div
            key={`gallery-${game.roundNumber}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <TelephoneGalleryView
              game={game}
              players={players}
              currentPlayerId={currentPlayerId}
              isHost={isHost}
              mode={mode}
              onSetGalleryChain={onSetGalleryChain}
              onVoteAward={onVoteAward}
              onRevealAwards={onRevealAwards}
              onSimulateDemoStep={onSimulateDemoStep}
            />
          </motion.div>
        )}

        {game.phase === 'awards' && (
          <motion.div
            key={`awards-${game.roundNumber}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <TelephoneAwardsView
              room={room}
              game={game}
              players={players}
              isHost={isHost}
              onNextRound={onNextRound}
              onReturnToLobby={onReturnToLobby}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
