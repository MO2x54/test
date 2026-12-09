import { Paintbrush } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import type {
  ConnectionMode,
  DrawStroke,
  Player,
  RoomState,
} from '../../types/game';
import { DrawFinalScoreboard } from './DrawFinalScoreboard';
import { DrawPlayView } from './DrawPlayView';
import { DrawTurnSummary } from './DrawTurnSummary';
import { DrawWordPicker } from './DrawWordPicker';

interface DrawGuessGameProps {
  room: RoomState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  mode: ConnectionMode;
  onChooseWord: (word: string) => void;
  onSyncStrokes: (strokes: DrawStroke[]) => void;
  onSubmitGuess: (text: string) => Promise<'correct' | 'close' | 'guess' | 'ignored'>;
  onEndTurn: () => void;
  onNextTurn: () => void;
  onPlayAgain: () => void;
  onSimulateDemoAction?: () => void;
  onReturnToLobby: () => void;
}

export function DrawGuessGame({
  room,
  players,
  currentPlayerId,
  isHost,
  mode,
  onChooseWord,
  onSyncStrokes,
  onSubmitGuess,
  onEndTurn,
  onNextTurn,
  onPlayAgain,
  onSimulateDemoAction,
  onReturnToLobby,
}: DrawGuessGameProps) {
  const game = room.drawGame;
  if (!game) return null;

  const totalTurns = Math.max(1, game.turnOrder.length);
  const playersPerRound = Math.max(1, Math.ceil(totalTurns / game.roundsPerPlayer));
  const currentRound = Math.min(
    game.roundsPerPlayer,
    Math.floor(game.turnIndex / playersPerRound) + 1,
  );
  const currentTurnDisplay = Math.min(totalTurns, game.turnIndex + 1);
  const drawer = players.find((p) => p.id === game.drawerId);
  const isDrawer = currentPlayerId === game.drawerId;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5">
      {/* Compact Game Stage Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.07]">
        <div className="flex items-center gap-2.5 flex-wrap text-xs sm:text-sm text-slate-300 tabular-nums">
          <span className="inline-flex items-center gap-1.5 font-display font-bold text-white">
            <Paintbrush className="w-4 h-4 text-amber-400" />
            <span>رسم وتخمين</span>
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-amber-300 font-semibold">غرفة {room.code}</span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span>
            الجولة {currentRound} من {game.roundsPerPlayer}
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="text-slate-400">
            الدور {currentTurnDisplay} من {totalTurns}
          </span>
        </div>
      </header>

      {/* Active Phase View */}
      <AnimatePresence mode="wait">
        {game.phase === 'choosing-word' && (
          <DrawWordPicker
            key={`pick-${game.turnIndex}`}
            game={game}
            drawer={drawer}
            isDrawer={isDrawer}
            isHost={isHost}
            mode={mode}
            onChooseWord={onChooseWord}
            onSimulateDemoAction={onSimulateDemoAction}
          />
        )}

        {game.phase === 'drawing' && (
          <DrawPlayView
            key={`draw-${game.turnIndex}`}
            game={game}
            players={players}
            currentPlayerId={currentPlayerId}
            isHost={isHost}
            mode={mode}
            onSyncStrokes={onSyncStrokes}
            onSubmitGuess={onSubmitGuess}
            onEndTurn={onEndTurn}
            onSimulateDemoAction={onSimulateDemoAction}
          />
        )}

        {game.phase === 'turn-summary' && (
          <DrawTurnSummary
            key={`summary-${game.turnIndex}`}
            game={game}
            players={players}
            isHost={isHost}
            onNextTurn={onNextTurn}
          />
        )}

        {game.phase === 'final-results' && (
          <DrawFinalScoreboard
            key="draw-final"
            game={game}
            players={players}
            isHost={isHost}
            onPlayAgain={onPlayAgain}
            onReturnToLobby={onReturnToLobby}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
