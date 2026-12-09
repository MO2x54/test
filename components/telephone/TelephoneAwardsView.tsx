import { useMemo } from 'react';
import {
  Award,
  Crown,
  Laugh,
} from 'lucide-react';
import { getAvatarById } from '../../data/avatars';
import { TELEPHONE_AWARD_POINTS } from '../../lib/telephoneEngine';
import type { Player, RoomState, TelephoneGameState } from '../../types/game';
import { DrawCanvas } from '../draw/DrawCanvas';
import { WinnerPodium } from '../WinnerPodium';

interface TelephoneAwardsViewProps {
  room: RoomState;
  game: TelephoneGameState;
  players: Player[];
  isHost: boolean;
  onNextRound: () => void;
  onReturnToLobby: () => void;
}

export function TelephoneAwardsView({
  room,
  game,
  players,
  isHost,
  onNextRound,
  onReturnToLobby,
}: TelephoneAwardsViewProps) {
  const awards = game.awardsResult;
  const hasMoreRounds = game.roundNumber < game.totalRounds;

  const funnyWinners = useMemo(() => {
    if (!awards) return [];
    return awards.funnyWinnerChainIds
      .map((chainId) => {
        const chain = game.chains[chainId];
        if (!chain) return null;
        const firstText = chain.entries.find((e) => e.type === 'write')?.text ?? '';
        const lastTextEntry = [...chain.entries]
          .reverse()
          .find((e) => e.type === 'guess' || e.type === 'write');
        return {
          chain,
          votes: awards.funnyVoteCounts[chainId] ?? 0,
          firstText,
          lastText: lastTextEntry?.text ?? firstText,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [awards, game.chains]);

  const drawingWinners = useMemo(() => {
    if (!awards) return [];
    return awards.bestDrawingWinnerKeys
      .map((key) => {
        const [chainId, stepStr] = key.split(':');
        const stepNum = Number(stepStr);
        const chain = game.chains[chainId];
        const entry = chain?.entries.find(
          (e) => e.stepIndex === stepNum && e.type === 'draw',
        );
        const promptBefore = chain?.entries.find(
          (e) => e.stepIndex === stepNum - 1,
        )?.text;
        if (!entry) return null;
        return {
          key,
          entry,
          promptBefore,
          votes: awards.bestDrawingVoteCounts[key] ?? 0,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [awards, game.chains]);

  const rankedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      const scoreDiff = (game.matchScores[b.id] ?? 0) - (game.matchScores[a.id] ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      return a.joinedAt - b.joinedAt;
    });
  }, [game.matchScores, players]);

  const awardsGrid = (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-right pt-2">
      {/* Funniest Chain Award */}
      <section className="rounded-3xl bg-[#0F1117] border border-white/[0.08] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
            <Laugh className="w-5 h-5 text-amber-400" />
            <span>جائزة أضحك سلسلة</span>
          </h3>
          <span className="text-xs font-bold text-amber-300 tabular-nums">
            +{TELEPHONE_AWARD_POINTS} نقطة
          </span>
        </div>

        {funnyWinners.length === 0 ? (
          <p className="text-sm text-slate-400 py-4 text-center">
            لم تُسجل أصوات لأضحك سلسلة في هذه الجولة.
          </p>
        ) : (
          <div className="space-y-3">
            {funnyWinners.map(({ chain, votes, firstText, lastText }) => {
              const av = getAvatarById(chain.ownerAvatarId);
              return (
                <div
                  key={chain.ownerId}
                  className="rounded-2xl bg-[#15171E] border border-amber-400/25 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl ${av.bgClass} flex items-center justify-center text-lg shrink-0`}
                        aria-hidden="true"
                      >
                        {av.emoji}
                      </div>
                      <div className="min-w-0">
                        <p className="font-display font-bold text-sm text-white truncate">
                          سلسلة {chain.ownerName}
                        </p>
                        <p className="text-xs text-amber-300 tabular-nums">
                          {votes} {votes === 1 ? 'صوت' : 'أصوات'}
                        </p>
                      </div>
                    </div>
                    <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                  </div>

                  <div className="space-y-1 pt-2 border-t border-white/[0.07] text-xs">
                    <p className="text-slate-400">
                      بدأت بـ: <span className="text-slate-100 font-semibold">«{firstText}»</span>
                    </p>
                    {lastText && lastText !== firstText && (
                      <p className="text-slate-400">
                        انتهت بـ:{' '}
                        <span className="text-amber-200 font-semibold">«{lastText}»</span>
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Best Drawing Award */}
      <section className="rounded-3xl bg-[#0F1117] border border-white/[0.08] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-emerald-400" />
            <span>جائزة أدق رسمة</span>
          </h3>
          <span className="text-xs font-bold text-emerald-300 tabular-nums">
            +{TELEPHONE_AWARD_POINTS} نقطة
          </span>
        </div>

        {drawingWinners.length === 0 ? (
          <p className="text-sm text-slate-400 py-4 text-center">
            لم تُسجل أصوات لأدق رسمة في هذه الجولة.
          </p>
        ) : (
          <div className="space-y-3">
            {drawingWinners.map(({ key, entry, promptBefore, votes }) => {
              const av = getAvatarById(entry.authorAvatarId);
              return (
                <div
                  key={key}
                  className="rounded-2xl bg-[#15171E] border border-emerald-400/25 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl ${av.bgClass} flex items-center justify-center text-lg shrink-0`}
                        aria-hidden="true"
                      >
                        {av.emoji}
                      </div>
                      <div className="min-w-0">
                        <p className="font-display font-bold text-sm text-white truncate">
                          {entry.authorName}
                        </p>
                        <p className="text-xs text-emerald-300 tabular-nums">
                          {votes} {votes === 1 ? 'صوت' : 'أصوات'}
                          {promptBefore ? ` · رسم: «${promptBefore}»` : ''}
                        </p>
                      </div>
                    </div>
                    <Award className="w-4 h-4 text-emerald-400 shrink-0" />
                  </div>

                  {entry.strokes && entry.strokes.length > 0 && (
                    <DrawCanvas strokes={entry.strokes} canDraw={false} compact />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );

  return (
    <WinnerPodium
      title="جوائز الجولة ومنصة التتويج"
      subtitle={
        hasMoreRounds
          ? `نتائج الجولة ${game.roundNumber} من ${game.totalRounds} · كل جائزة +${TELEPHONE_AWARD_POINTS} نقطة`
          : `النتائج النهائية للعبة تليفون قديم · كل جائزة +${TELEPHONE_AWARD_POINTS} نقطة`
      }
      entries={rankedPlayers.map((player) => {
        const matchPts = game.matchScores[player.id] ?? 0;
        const roundPts = awards?.pointsAwarded[player.id] ?? 0;
        const totalRoomPts = room.scores?.[player.id] ?? matchPts;
        return {
          id: player.id,
          name: player.name,
          avatarId: player.avatarId,
          isBot: player.isBot,
          score: matchPts,
          subtitle: `${roundPts > 0 ? `+${roundPts} جائزة · ` : ''}إجمالي الغرفة: ${totalRoomPts}`,
        };
      })}
      isHost={isHost}
      playAgainLabel={hasMoreRounds ? 'بدء الجولة التالية' : 'جولة جديدة'}
      lobbyLabel="الرجوع للوبي"
      waitingMessage="بانتظار صاحب الغرفة لبدء جولة جديدة أو الرجوع للوبي..."
      extraContent={awardsGrid}
      onPlayAgain={onNextRound}
      onReturnToLobby={onReturnToLobby}
    />
  );
}
