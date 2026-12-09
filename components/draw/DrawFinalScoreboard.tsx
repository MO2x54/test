import type { DrawGameState, Player } from '../../types/game';
import { WinnerPodium } from '../WinnerPodium';

interface DrawFinalScoreboardProps {
  game: DrawGameState;
  players: Player[];
  isHost: boolean;
  onPlayAgain: () => void;
  onReturnToLobby: () => void;
}

export function DrawFinalScoreboard({
  game,
  players,
  isHost,
  onPlayAgain,
  onReturnToLobby,
}: DrawFinalScoreboardProps) {
  const rankedPlayers = [...players].sort((a, b) => {
    const scoreDiff = (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
    if (scoreDiff !== 0) return scoreDiff;
    return (
      (game.correctGuessesCount[b.id] ?? 0) - (game.correctGuessesCount[a.id] ?? 0)
    );
  });

  const topScore = rankedPlayers[0] ? game.matchScores[rankedPlayers[0].id] ?? 0 : 0;
  const champions = rankedPlayers.filter(
    (p) => (game.matchScores[p.id] ?? 0) === topScore && topScore > 0,
  );

  const title =
    champions.length === 1
      ? `البطل: ${champions[0].name}!`
      : champions.length > 1
        ? `تعادل في الصدارة: ${champions.map((c) => c.name).join(' و ')}`
        : 'انتهت لعبة رسم وتخمين!';

  return (
    <div className="max-w-3xl mx-auto">
      <WinnerPodium
        title={title}
        subtitle="النتيجة النهائية · رسم وتخمين"
        entries={rankedPlayers.map((player) => ({
          id: player.id,
          name: player.name,
          avatarId: player.avatarId,
          isBot: player.isBot,
          score: game.matchScores[player.id] ?? 0,
          subtitle: `تخمينات صحيحة: ${game.correctGuessesCount[player.id] ?? 0}`,
        }))}
        isHost={isHost}
        playAgainLabel="لعب مرة أخرى"
        lobbyLabel="الرجوع للوبي"
        waitingMessage="يمكن لصاحب الغرفة بدء لعبة جديدة أو العودة إلى اللوبي."
        onPlayAgain={onPlayAgain}
        onReturnToLobby={onReturnToLobby}
      />
    </div>
  );
}
