import { Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  getMeenCategoryLabel,
  getMeenConcreteCategoryLabel,
} from '../../data/meenQuestions';
import type { ConnectionMode, Player, RoomState } from '../../types/game';
import { MeenFinalScoreboard } from './MeenFinalScoreboard';
import { MeenRoundResults } from './MeenRoundResults';
import { MeenVoting } from './MeenVoting';

interface MeenFeenaGameProps {
  room: RoomState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  mode: ConnectionMode;
  onCastVote: (targetPlayerId: string) => void;
  onRevealRound: () => void;
  onNextRound: () => void;
  onSkipRound: () => Promise<void> | void;
  onPlayAgain: () => void;
  onSimulateDemoVotes?: () => void;
  onReturnToLobby: () => void;
}

export function MeenFeenaGame({
  room,
  players,
  currentPlayerId,
  isHost,
  mode,
  onCastVote,
  onRevealRound,
  onNextRound,
  onSkipRound,
  onPlayAgain,
  onSimulateDemoVotes,
  onReturnToLobby,
}: MeenFeenaGameProps) {
  const game = room.meenGame;
  if (!game) return null;

  if (game.phase === 'final-results') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <MeenFinalScoreboard
          key="meen-final"
          game={game}
          players={players}
          hostId={room.hostId}
          isHost={isHost}
          onPlayAgain={onPlayAgain}
          onReturnToLobby={onReturnToLobby}
        />
      </div>
    );
  }

  const questionCategoryLabel =
    getMeenConcreteCategoryLabel(game.currentQuestion.category) ||
    getMeenCategoryLabel(game.category);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4"
    >
      {/* Top Compact HUD */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-300 font-medium tabular-nums">
          <span className="font-display font-bold text-white inline-flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>مين فينا؟</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-amber-300 font-bold">
            الجولة {game.roundNumber} / {game.totalRounds}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>{questionCategoryLabel}</span>
        </div>
      </header>

      {/* Active Phase Content */}
      <AnimatePresence mode="wait">
        {game.phase === 'voting' && (
          <MeenVoting
            key={`meen-vote-${game.roundNumber}`}
            roomCode={room.code}
            game={game}
            players={players}
            currentPlayerId={currentPlayerId}
            isHost={isHost}
            mode={mode}
            onCastVote={onCastVote}
            onRevealRound={onRevealRound}
            onSkipRound={onSkipRound}
            onSimulateDemoVotes={onSimulateDemoVotes}
          />
        )}

        {game.phase === 'round-results' && (
          <MeenRoundResults
            key={`meen-result-${game.roundNumber}`}
            roomCode={room.code}
            game={game}
            players={players}
            currentPlayerId={currentPlayerId}
            hostId={room.hostId}
            isHost={isHost}
            onNextRound={onNextRound}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
