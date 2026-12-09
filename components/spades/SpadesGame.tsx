import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Crown,
  RotateCcw,
  Spade,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import {
  getActiveSpadesTurnPlayerId,
  getLegalSpadesCards,
  getSpadesTeamIndex,
} from '../../lib/spadesEngine';
import { sound } from '../../lib/sound';
import type {
  Player,
  RoomState,
  SpadesCard,
  SpadesGameState,
  SpadesSuit,
} from '../../types/game';
import { WinnerPodium, type PodiumEntry } from '../WinnerPodium';

interface SpadesGameProps {
  room: RoomState;
  game: SpadesGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onSubmitBid: (bid: number) => Promise<void> | void;
  onPlayCard: (cardId: string) => Promise<void> | void;
  onNextRound: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => void;
}

const SUIT_INFO: Record<SpadesSuit, { symbol: string; textClass: string }> = {
  spades: { symbol: '♠', textClass: 'text-slate-900' },
  hearts: { symbol: '♥', textClass: 'text-rose-600' },
  diamonds: { symbol: '♦', textClass: 'text-rose-600' },
  clubs: { symbol: '♣', textClass: 'text-slate-900' },
};

function SpadesCardTile({
  card,
  playable = false,
  dimmed = false,
  onClick,
}: {
  card: SpadesCard;
  playable?: boolean;
  dimmed?: boolean;
  onClick?: () => void;
}) {
  const info = SUIT_INFO[card.suit];
  const isSpade = card.suit === 'spades';

  return (
    <motion.button
      type="button"
      disabled={!playable}
      whileHover={playable ? { y: -8 } : undefined}
      whileTap={playable ? { scale: 0.96 } : undefined}
      onClick={onClick}
      dir="ltr"
      className={`w-14 h-22 sm:w-16 sm:h-24 rounded-2xl border-2 p-2 flex flex-col justify-between shadow-md select-none shrink-0 transition-all ${
        isSpade
          ? 'bg-gradient-to-br from-slate-100 to-amber-50'
          : 'bg-gradient-to-br from-white to-slate-100'
      } ${
        playable
          ? 'border-amber-400 hover:border-amber-300 ring-2 ring-amber-400/30 cursor-pointer'
          : dimmed
            ? 'border-slate-300/60 opacity-45 cursor-not-allowed'
            : 'border-slate-300 cursor-default'
      }`}
    >
      <div className={`flex items-center justify-between text-xs font-mono font-extrabold leading-none ${info.textClass}`}>
        <span>{card.rank}</span>
        <span>{info.symbol}</span>
      </div>
      <span className={`text-xl sm:text-2xl text-center leading-none ${info.textClass}`}>
        {info.symbol}
      </span>
      <div className={`flex items-center justify-between text-xs font-mono font-extrabold leading-none rotate-180 ${info.textClass}`}>
        <span>{card.rank}</span>
        <span>{info.symbol}</span>
      </div>
    </motion.button>
  );
}

export function SpadesGame({
  game,
  players,
  currentPlayerId,
  isHost,
  onSubmitBid,
  onPlayCard,
  onNextRound,
  onRestartGame,
  onReturnToLobby,
}: SpadesGameProps) {
  const [isBusy, setIsBusy] = useState(false);

  const playersMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const activeTurnId = getActiveSpadesTurnPlayerId(game);
  const isMyTurn = activeTurnId === currentPlayerId;
  const myTeam = getSpadesTeamIndex(game.turnOrder, currentPlayerId);
  const myHand = game.hands[currentPlayerId] ?? [];

  const legalCardIds = useMemo(() => {
    if (game.phase !== 'playing' || !isMyTurn) return new Set<string>();
    const legal = getLegalSpadesCards(myHand, game.currentTrick, game.spadesBroken);
    return new Set(legal.map((c) => c.id));
  }, [game.currentTrick, game.phase, game.spadesBroken, isMyTurn, myHand]);

  const team0Ids = [game.turnOrder[0], game.turnOrder[2]].filter(Boolean);
  const team1Ids = [game.turnOrder[1], game.turnOrder[3]].filter(Boolean);

  const handleBid = async (bid: number) => {
    if (game.phase !== 'bidding' || !isMyTurn || isBusy) return;
    setIsBusy(true);
    try {
      await onSubmitBid(bid);
      sound.vote();
    } finally {
      window.setTimeout(() => setIsBusy(false), 220);
    }
  };

  const prevPhaseRef = useRef(game.phase);
  useEffect(() => {
    if (prevPhaseRef.current !== 'round-results' && game.phase === 'round-results') {
      sound.roundEnd();
    }
    prevPhaseRef.current = game.phase;
  }, [game.phase]);

  const podiumEntries: PodiumEntry[] = useMemo(() => {
    return game.turnOrder.map((pid) => {
      const p = playersMap[pid];
      const teamIdx = getSpadesTeamIndex(game.turnOrder, pid) ?? 0;
      const teamScore = game.teamScores[teamIdx] ?? 0;
      const isWinnerTeam = teamIdx === game.winnerTeamIndex;
      return {
        id: pid,
        name: p?.name ?? 'لاعب',
        avatarId: p?.avatarId,
        isBot: p?.isBot,
        score: (isWinnerTeam ? 10000 : 0) + teamScore,
        scoreText: `${teamScore} نقطة`,
        subtitle: teamIdx === 0 ? 'الفريق الأول' : 'الفريق الثاني',
      };
    });
  }, [game.turnOrder, game.teamScores, game.winnerTeamIndex, playersMap]);

  const handlePlay = async (cardId: string) => {
    if (game.phase !== 'playing' || !isMyTurn || isBusy || !legalCardIds.has(cardId)) return;
    setIsBusy(true);
    try {
      await onPlayCard(cardId);
      sound.click();
    } finally {
      window.setTimeout(() => setIsBusy(false), 220);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6"
    >
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-3xl bg-[#15171E] border border-white/[0.08] px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
            <Spade className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display font-extrabold text-xl text-white">سبيدس</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#0F1117] border border-white/10 text-xs font-mono font-bold text-amber-300 tabular-nums">
                جولة {game.roundNumber} · الهدف {game.targetScore}
              </span>
              {game.spadesBroken && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-[11px] font-bold text-amber-200">
                  تم كسر البستوني ♠
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 tabular-nums">
              اللفات المكتملة: {game.completedTricksCount} / 13
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {isHost && game.phase === 'finished' && (
            <button
              type="button"
              onClick={onRestartGame}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>مباراة جديدة</span>
            </button>
          )}
        </div>
      </header>

      {/* Teams Scoreboard */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { idx: 0 as const, label: 'الفريق الأول', ids: team0Ids },
          { idx: 1 as const, label: 'الفريق الثاني', ids: team1Ids },
        ].map((team) => {
          const isMine = myTeam === team.idx;
          return (
            <div
              key={team.idx}
              className={`rounded-2xl p-4 border flex items-center justify-between gap-3 ${
                isMine
                  ? 'bg-amber-400/10 border-amber-400/35'
                  : 'bg-[#15171E] border-white/[0.08]'
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display font-bold text-sm text-white">
                    {team.label}
                  </span>
                  {isMine && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-400/20 text-amber-200">
                      فريقك
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 truncate">
                  {team.ids.map((id) => playersMap[id]?.name ?? 'لاعب').join(' و ')}
                </p>
              </div>

              <div className="text-left shrink-0">
                <p className="font-mono font-extrabold text-2xl text-amber-300 tabular-nums">
                  {game.teamScores[team.idx]}
                </p>
                <p className="text-[11px] text-slate-400 tabular-nums">
                  الأكياس: {game.teamBags[team.idx]}/10
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* 4 Seats Status */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {game.turnOrder.map((pid) => {
          const p = playersMap[pid];
          const avatar = getAvatarById(p?.avatarId ?? 'fox');
          const isTurn = activeTurnId === pid;
          const bid = game.bids[pid];
          const won = game.tricksWon[pid] ?? 0;

          return (
            <div
              key={pid}
              className={`rounded-2xl p-3 border space-y-1.5 ${
                isTurn
                  ? 'bg-amber-400/15 border-amber-400'
                  : 'bg-[#15171E] border-white/[0.08]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-8 h-8 rounded-xl ${avatar.bgClass} flex items-center justify-center text-base shrink-0`}
                >
                  {avatar.emoji}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold text-white truncate">
                      {p?.name ?? 'لاعب'}
                    </span>
                    {p?.isBot && <Bot className="w-3 h-3 text-cyan-300 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    {typeof bid === 'number'
                      ? `الرهان: ${bid === 0 ? 'نيل (0)' : bid} · اللفات: ${won}`
                      : 'لم يراهن بعد'}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Main Stage */}
      {game.phase === 'finished' && game.roundSummary ? (
        <WinnerPodium
          title={`فاز ${game.winnerTeamIndex === 0 ? 'الفريق الأول' : 'الفريق الثاني'} بالمباراة!`}
          subtitle={`النتيجة النهائية بعد ${game.roundNumber} جولات`}
          entries={podiumEntries}
          currentPlayerId={currentPlayerId}
          isHost={isHost}
          playAgainLabel="مباراة جديدة"
          lobbyLabel="العودة للّوبي"
          onPlayAgain={onRestartGame}
          onReturnToLobby={onReturnToLobby}
          extraContent={
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {game.roundSummary.teams.map((t) => (
                <div
                  key={t.teamIndex}
                  className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-4 space-y-2 text-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-white">
                      {t.teamIndex === 0 ? 'الفريق الأول' : 'الفريق الثاني'}
                    </span>
                    <span
                      dir="ltr"
                      className={`font-mono font-extrabold ${
                        t.totalDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {t.totalDelta >= 0 ? `+${t.totalDelta}` : t.totalDelta}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 tabular-nums">
                    العقد: {t.teamBid} · المحقق: {t.teamTricks} · الأكياس: +{t.bagsGained}
                  </p>
                  <p className="text-xs text-amber-300 font-bold tabular-nums">
                    الإجمالي النهائي: {t.newScore} نقطة
                  </p>
                </div>
              ))}
            </div>
          }
        />
      ) : game.phase === 'round-results' && game.roundSummary ? (
        <section className="rounded-3xl bg-[#15171E] border border-amber-400/30 p-6 space-y-5">
          <div className="text-center space-y-1">
            <h2 className="font-display font-extrabold text-2xl text-white">
              {`نتيجة الجولة ${game.roundSummary.roundNumber}`}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {game.roundSummary.teams.map((t) => (
              <div
                key={t.teamIndex}
                className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-4 space-y-2 text-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-white">
                    {t.teamIndex === 0 ? 'الفريق الأول' : 'الفريق الثاني'}
                  </span>
                  <span
                    dir="ltr"
                    className={`font-mono font-extrabold ${
                      t.totalDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {t.totalDelta >= 0 ? `+${t.totalDelta}` : t.totalDelta}
                  </span>
                </div>
                <p className="text-xs text-slate-400 tabular-nums">
                  العقد: {t.teamBid} · المحقق: {t.teamTricks} · الأكياس: +{t.bagsGained}
                </p>
                <p className="text-xs text-amber-300 font-bold tabular-nums">
                  الإجمالي الآن: {t.newScore} نقطة
                </p>
              </div>
            ))}
          </div>

          <div className="flex justify-center gap-3 pt-2">
            {isHost ? (
              <>
                <button
                  type="button"
                  onClick={onNextRound}
                  className="min-h-[46px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-extrabold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>الجولة التالية</span>
                </button>
                <button
                  type="button"
                  onClick={onReturnToLobby}
                  className="min-h-[46px] px-6 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] text-white font-display font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>رجوع للغرفة</span>
                </button>
              </>
            ) : (
              <p className="text-xs text-slate-400">
                بانتظار صاحب الغرفة للمتابعة...
              </p>
            )}
          </div>
        </section>
      ) : (
        <div className="space-y-5">
          {/* Bidding Panel or Trick Table */}
          {game.phase === 'bidding' ? (
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-4 text-center">
              <h2 className="font-display font-bold text-lg text-white">
                {isMyTurn
                  ? 'دورك للمزايدة — كم لفة تتوقع أن تفوز بها؟'
                  : `بانتظار ${playersMap[activeTurnId ?? '']?.name ?? '...'} لإعلان رهانه`}
              </h2>

              {isMyTurn && (
                <div className="flex flex-wrap items-center justify-center gap-2 max-w-xl mx-auto">
                  {Array.from({ length: 14 }).map((_, bid) => (
                    <button
                      key={bid}
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleBid(bid)}
                      className={`min-w-[48px] h-12 px-3 rounded-xl border font-mono font-bold text-sm transition-colors cursor-pointer ${
                        bid === 0
                          ? 'bg-rose-500/15 border-rose-400/40 text-rose-200 hover:bg-rose-500/25'
                          : 'bg-[#0F1117] border-white/10 text-white hover:border-amber-400 hover:text-amber-300'
                      }`}
                    >
                      {bid === 0 ? 'نيل 0' : bid}
                    </button>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="font-display font-bold text-base text-white">
                  {isMyTurn
                    ? 'دورك للعب ورقة على الطاولة'
                    : `الدور الآن: ${playersMap[activeTurnId ?? '']?.name ?? '...'}`}
                </h2>
                {game.lastCompletedTrick && (
                  <span className="text-xs text-emerald-300 flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5" />
                    <span>
                      فاز باللفة السابقة: {playersMap[game.lastCompletedTrick.winnerId]?.name ?? 'لاعب'}
                    </span>
                  </span>
                )}
              </div>

              <div className="min-h-[130px] rounded-2xl bg-[#0F1117] border border-white/[0.06] p-4 flex flex-wrap items-center justify-center gap-4">
                {game.currentTrick.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    طاولة فارغة — ابدأ اللفة بلعب ورقة مناسبة.
                  </p>
                ) : (
                  game.currentTrick.map((play) => (
                    <div key={play.card.id} className="flex flex-col items-center gap-1.5">
                      <SpadesCardTile card={play.card} />
                      <span className="text-xs font-semibold text-slate-300">
                        {playersMap[play.playerId]?.name ?? 'لاعب'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {/* My Hand */}
          <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-white">
                أوراقك ({myHand.length})
              </h3>
              {game.phase === 'playing' && isMyTurn && (
                <span className="text-xs font-bold text-amber-300">
                  اضغط على ورقة مضيئة للعبها
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
              {myHand.map((card) => {
                const canPlay = legalCardIds.has(card.id);
                const dimmed = game.phase === 'playing' && isMyTurn && !canPlay;
                return (
                  <SpadesCardTile
                    key={card.id}
                    card={card}
                    playable={canPlay}
                    dimmed={dimmed}
                    onClick={() => handlePlay(card.id)}
                  />
                );
              })}
            </div>
          </section>
        </div>
      )}
    </motion.div>
  );
}
