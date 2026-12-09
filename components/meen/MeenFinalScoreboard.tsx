import { getMostVotedTitle } from '../../data/meenQuestions';
import type { MeenGameState, Player } from '../../types/game';
import { WinnerPodium } from '../WinnerPodium';

interface MeenFinalScoreboardProps {
  game: MeenGameState;
  players: Player[];
  hostId: string;
  isHost: boolean;
  onPlayAgain: () => void;
  onReturnToLobby: () => void;
}

export function MeenFinalScoreboard({
  game,
  players,
  isHost,
  onPlayAgain,
  onReturnToLobby,
}: MeenFinalScoreboardProps) {
  const ranked = [...players].sort((a, b) => {
    const scoreDiff = (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
    if (scoreDiff !== 0) return scoreDiff;
    return (
      (game.totalVotesReceived[b.id] ?? 0) - (game.totalVotesReceived[a.id] ?? 0)
    );
  });

  const topVotes = ranked.length > 0 ? game.totalVotesReceived[ranked[0].id] ?? 0 : 0;
  const champions =
    topVotes > 0
      ? ranked.filter((p) => (game.totalVotesReceived[p.id] ?? 0) === topVotes)
      : [];
  const winnerTitle = getMostVotedTitle(game.category);

  const title =
    champions.length === 1
      ? `نجم اللمّة: ${champions[0].name}`
      : champions.length > 1
        ? `تعادل في الصدارة: ${champions.map((c) => c.name).join(' و ')}`
        : 'انتهت لعبة مين فينا!';

  return (
    <div className="max-w-4xl mx-auto">
      <WinnerPodium
        title={title}
        subtitle={`النتيجة النهائية بعد ${game.totalRounds} جولات · اللقب: ${winnerTitle}`}
        entries={ranked.map((player) => {
          const totalVotes = game.totalVotesReceived[player.id] ?? 0;
          return {
            id: player.id,
            name: player.name,
            avatarId: player.avatarId,
            isBot: player.isBot,
            score: game.matchScores[player.id] ?? 0,
            subtitle: `${totalVotes} ${totalVotes === 1 ? 'صوت' : 'أصوات'} طوال الجولات`,
          };
        })}
        isHost={isHost}
        playAgainLabel="لعب مرة أخرى"
        lobbyLabel="الرجوع للوبي"
        waitingMessage="بانتظار صاحب الغرفة لبدء لعبة جديدة أو الرجوع للوبي..."
        onPlayAgain={onPlayAgain}
        onReturnToLobby={onReturnToLobby}
      />
    </div>
  );
}
