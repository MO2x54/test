import { Ban, Crown, Info, Loader2, ShieldAlert, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BrandLogo } from './components/BrandLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameGuideModal } from './components/GameGuideModal';
import { GameStageScreen } from './components/GameStageScreen';
import { Header } from './components/Header';
import { HomeScreen } from './components/HomeScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { QuickGameSearchModal } from './components/QuickGameSearchModal';
import { RoomChatDrawer } from './components/RoomChatDrawer';
import { useRoom } from './hooks/useRoom';
import { sound } from './lib/sound';
import type { GameId } from './types/game';

export default function App() {
  const {
    mode,
    connectionStatus,
    isRestoringSession,
    isReconnecting,
    profile,
    room,
    playersList,
    isHost,
    inviteCode,
    isBusy,
    error,
    roomNotice,
    dismissRoomNotice,
    setPlayerName,
    setAvatarId,
    createRoom,
    joinRoom,
    leaveRoom,
    selectGame,
    updateBaraSettings,
    updateMeenSettings,
    updateDrawSettings,
    updateTelephoneSettings,
    updateWyrSettings,
    updateLetterSettings,
    updateSnakesSettings,
    updateBankSettings,
    updateDominoSettings,
    updateSpadesSettings,
    updateIkhdaahomSettings,
    updateMafiaSettings,
    updateMeenElaqrabSettings,
    updateWhoAmISettings,
    updateMazadSettings,
    updateTriviaSettings,
    updateBuzzerSettings,
    updateFlagsSettings,
    updateProverbsSettings,
    updateRoyalRumbleSettings,
    updateWordRushSettings,
    updateReversedWordsSettings,
    updateBilliardsSettings,
    setBilliardsPlayerTeam,
    startGame,
    startNextBaraRound,
    markBaraReady,
    beginBaraDiscussion,
    beginBaraVoting,
    castBaraVote,
    finalizeBaraVoting,
    submitBaraOutsiderGuess,
    simulateDemoBaraVotes,
    castMeenVote,
    revealMeenRound,
    nextMeenRound,
    skipMeenRound,
    restartMeenGame,
    simulateDemoMeenVotes,
    assignCodenamesPlayer,
    updateCodenamesSettings,
    shuffleCodenamesTeams,
    resetCodenamesTeams,
    resetCodenamesTable,
    launchCodenamesBoard,
    submitCodenamesClue,
    guessCodenamesCard,
    endCodenamesTurn,
    openCodenamesTeamSetup,
    chooseDrawWord,
    syncDrawStrokes,
    submitDrawGuess,
    endDrawTurn,
    nextDrawTurn,
    restartDrawGame,
    simulateDemoDrawAction,
    submitTelephoneText,
    submitTelephoneDrawing,
    advanceTelephoneStep,
    setTelephoneGalleryChain,
    voteTelephoneAward,
    revealTelephoneAwards,
    startNextTelephoneRound,
    simulateDemoTelephoneStep,
    addCustomWyrQuestion,
    castWyrVote,
    revealWyrRound,
    nextWyrRound,
    restartWyrGame,
    submitLetterAnswers,
    endLetterWriting,
    stopLetterBus,
    setLetterReviewCategory,
    toggleLetterAnswerRejection,
    toggleLetterAnswerDuplicate,
    toggleLetterAnswerObjection,
    finishLetterReview,
    nextLetterRound,
    restartLetterGame,
    rollSnakesDice,
    restartSnakesGame,
    rollBankDice,
    payBankJailBail,
    buyBankProperty,
    buildBankProperty,
    sellBankBuilding,
    toggleBankMortgage,
    proposeBankTrade,
    respondBankTrade,
    cancelBankTrade,
    endBankTurn,
    declareBankBankruptcy,
    restartBankGame,
    rollLudoDice,
    moveLudoPiece,
    restartLudoGame,
    playDominoTile,
    drawDominoTile,
    passDominoTurn,
    startNextDominoRound,
    restartDominoGame,
    drawShayebCard,
    dropShayebPair,
    restartShayebGame,
    submitSpadesBid,
    playSpadesCard,
    startNextSpadesRound,
    restartSpadesGame,
    submitIkhdaahomBluff,
    advanceIkhdaahomToVoting,
    castIkhdaahomVote,
    revealIkhdaahomRound,
    nextIkhdaahomRound,
    restartIkhdaahomGame,
    submitMafiaNightAction,
    resolveMafiaNight,
    castMafiaDayVote,
    resolveMafiaDay,
    advanceMafiaToNextNight,
    restartMafiaGame,
    submitMeenElaqrabGuess,
    revealMeenElaqrabRound,
    nextMeenElaqrabRound,
    restartMeenElaqrabGame,
    revealWhoAmIHint,
    submitWhoAmIGuess,
    sendWhoAmIChatMessage,
    endWhoAmITurn,
    nextWhoAmITurn,
    restartWhoAmIGame,
    placeMazadBid,
    passMazadBid,
    lockMazadBidding,
    submitMazadAnswer,
    finishMazadProving,
    toggleMazadAnswerRejection,
    finalizeMazadReview,
    nextMazadRound,
    restartMazadGame,
    submitTriviaAnswer,
    revealTriviaRound,
    nextTriviaRound,
    restartTriviaGame,
    pressBuzzer,
    submitBuzzerAnswer,
    resolveBuzzerTimeout,
    reviewBuzzerAttempt,
    nextBuzzerRound,
    restartBuzzerGame,
    submitFlagsAnswer,
    revealFlagsRound,
    adjustFlagsPlayerScore,
    nextFlagsRound,
    restartFlagsGame,
    submitProverbsAnswer,
    revealProverbsRound,
    adjustProverbsPlayerScore,
    nextProverbsRound,
    restartProverbsGame,
    submitRoyalRumbleAnswer,
    revealRoyalRumbleRound,
    judgeRoyalRumbleRound,
    nextRoyalRumbleRound,
    restartRoyalRumbleGame,
    startWordRushLetterRound,
    addWordRushWord,
    removeWordRushWord,
    endWordRushWriting,
    toggleWordRushWordApproval,
    bulkSetWordRushPlayerWords,
    finalizeWordRushRound,
    nextWordRushRound,
    restartWordRushGame,
    submitReversedWordsGuess,
    revealReversedWordsRound,
    nextReversedWordsRound,
    restartReversedWordsGame,
    placeBilliardsCueBall,
    syncBilliardsAim,
    takeBilliardsShot,
    commitBilliardsShot,
    passBilliardsTurnTimeout,
    finishBilliardsSpeedTimer,
    restartBilliardsGame,
    returnToLobby,
    kickPlayer,
    banPlayer,
    transferHost,
    sendChatMessage,
    updatePlayerAvatar,
    updatePlayerName,
    updateTimerEnabled,
    resetScores,
    addBotPlayer,
  } = useRoom();

  const [isMuted, setIsMuted] = useState(() => sound.isMuted());
  const [guideGameId, setGuideGameId] = useState<GameId | null>(null);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [lastReadChatCount, setLastReadChatCount] = useState(0);
  const [lastSeenChatId, setLastSeenChatId] = useState<string | null>(null);
  const prevRoomCodeRef = useRef<string | null>(null);

  const handleToggleMute = () => {
    const nextMuted = sound.toggleMute();
    setIsMuted(nextMuted);
    if (!nextMuted) {
      sound.click();
    }
  };

  const activeScreen =
    isRestoringSession && !room
      ? 'restoring'
      : !room
        ? 'home'
        : room.status === 'playing'
          ? 'game'
          : 'lobby';

  const chatMessages = useMemo(
    () => room?.chatMessages ?? [],
    [room?.chatMessages],
  );
  const isChatAvailable =
    Boolean(room) && (activeScreen === 'lobby' || activeScreen === 'game');

  useEffect(() => {
    const currentCode = room?.code ?? null;
    if (prevRoomCodeRef.current !== currentCode) {
      prevRoomCodeRef.current = currentCode;
      setIsChatOpen(false);
      setLastReadChatCount(chatMessages.length);
      setLastSeenChatId(chatMessages[chatMessages.length - 1]?.id ?? null);
    }
  }, [room?.code, chatMessages]);

  useEffect(() => {
    if (!isChatOpen || !isChatAvailable) return;
    setLastReadChatCount(chatMessages.length);
    setLastSeenChatId(chatMessages[chatMessages.length - 1]?.id ?? null);
  }, [isChatOpen, isChatAvailable, chatMessages]);

  const unreadChatCount = useMemo(() => {
    if (!isChatAvailable || isChatOpen || chatMessages.length === 0) return 0;
    if (!lastSeenChatId) {
      return chatMessages.filter((m) => m.playerId !== profile.id).length;
    }
    const idx = chatMessages.findIndex((m) => m.id === lastSeenChatId);
    if (idx === -1) {
      return Math.max(0, chatMessages.length - lastReadChatCount);
    }
    let count = 0;
    for (let i = idx + 1; i < chatMessages.length; i++) {
      if (chatMessages[i].playerId !== profile.id) count++;
    }
    return count;
  }, [
    isChatAvailable,
    isChatOpen,
    chatMessages,
    lastReadChatCount,
    lastSeenChatId,
    profile.id,
  ]);

  useEffect(() => {
    if (activeScreen === 'game') {
      setQuickSearchOpen(false);
      return;
    }
    const handleShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [activeScreen]);

  return (
    <div className="min-h-svh flex flex-col">
      <Header
        inRoom={Boolean(room) || isRestoringSession}
        activeGameId={room?.selectedGameId ?? null}
        isMuted={isMuted}
        connectionStatus={connectionStatus}
        isReconnecting={isReconnecting}
        showChat={isChatAvailable}
        isChatOpen={isChatOpen}
        unreadChatCount={unreadChatCount}
        onToggleChat={() => setIsChatOpen((prev) => !prev)}
        onOpenGameSearch={
          activeScreen === 'home' || activeScreen === 'lobby'
            ? () => {
                sound.click();
                setQuickSearchOpen(true);
              }
            : undefined
        }
        onOpenGameGuide={(id) => setGuideGameId(id)}
        onToggleMute={handleToggleMute}
        onLeaveRoom={leaveRoom}
      />

      <AnimatePresence>
        {roomNotice && (
          <motion.div
            key={`${roomNotice.tone}-${roomNotice.message}`}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-4xl mx-auto px-4 sm:px-6 pt-3"
          >
            <div
              role="alert"
              className={`rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 shadow-lg ${
                roomNotice.tone === 'banned'
                  ? 'bg-rose-600/20 border-rose-400/55 text-rose-50'
                  : roomNotice.tone === 'kicked'
                    ? 'bg-amber-500/15 border-amber-400/45 text-amber-50'
                    : roomNotice.tone === 'host'
                      ? 'bg-amber-400/15 border-amber-400/45 text-amber-50'
                      : 'bg-sky-500/12 border-sky-400/35 text-sky-100'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl shrink-0 flex items-center justify-center border ${
                    roomNotice.tone === 'banned'
                      ? 'bg-rose-600/25 border-rose-400/50 text-rose-200'
                      : roomNotice.tone === 'kicked'
                        ? 'bg-amber-500/20 border-amber-400/45 text-amber-300'
                        : roomNotice.tone === 'host'
                          ? 'bg-amber-400/20 border-amber-400/45 text-amber-300'
                          : 'bg-sky-500/15 border-sky-400/35 text-sky-300'
                  }`}
                >
                  {roomNotice.tone === 'banned' ? (
                    <Ban className="w-4.5 h-4.5" />
                  ) : roomNotice.tone === 'kicked' ? (
                    <ShieldAlert className="w-4.5 h-4.5" />
                  ) : roomNotice.tone === 'host' ? (
                    <Crown className="w-4.5 h-4.5" />
                  ) : (
                    <Info className="w-4.5 h-4.5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold opacity-85">
                    {roomNotice.tone === 'banned'
                      ? 'تم حظرك من الغرفة'
                      : roomNotice.tone === 'kicked'
                        ? 'تم طردك مؤقتاً من الغرفة'
                        : roomNotice.tone === 'host'
                          ? 'تحديث صلاحية الهوست'
                          : 'تنبيه الجلسة'}
                  </p>
                  <p className="text-sm font-semibold leading-snug">{roomNotice.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  dismissRoomNotice();
                }}
                aria-label="إغلاق التنبيه"
                className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center bg-white/5 hover:bg-white/10 text-slate-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <AnimatePresence mode="wait">
          {activeScreen === 'restoring' && (
            <div
              key="restoring-session"
              className="max-w-md mx-auto px-4 py-20 flex flex-col items-center justify-center gap-4 text-center"
            >
              <BrandLogo size="lg" showWordmark={false} />
              <div className="inline-flex items-center gap-2 text-red-300">
                <Loader2 className="w-5 h-5 animate-spin" />
                <p className="font-display font-bold text-base text-white">
                  جاري استعادة جلستك في الغرفة...
                </p>
              </div>
              <p className="text-xs text-zinc-400">
                يتم إرجاع مكانك وحالتك تلقائياً دون فقدان أي تقدم
              </p>
            </div>
          )}

          {activeScreen === 'home' && (
            <HomeScreen
              key="home-screen"
              profile={profile}
              inviteCode={inviteCode}
              isBusy={isBusy}
              error={error}
              onNameChange={setPlayerName}
              onAvatarChange={setAvatarId}
              onCreateRoom={createRoom}
              onJoinRoom={joinRoom}
            />
          )}

          {activeScreen === 'lobby' && room && (
            <LobbyScreen
              key="lobby-screen"
              room={room}
              players={playersList}
              currentPlayerId={profile.id}
              isHost={isHost}
              error={error}
              onSelectGame={selectGame}
              onOpenGameGuide={(id) => setGuideGameId(id)}
              onUpdateBaraSettings={updateBaraSettings}
              onUpdateMeenSettings={updateMeenSettings}
              onUpdateDrawSettings={updateDrawSettings}
              onUpdateTelephoneSettings={updateTelephoneSettings}
              onUpdateWyrSettings={updateWyrSettings}
              onUpdateLetterSettings={updateLetterSettings}
              onUpdateSnakesSettings={updateSnakesSettings}
              onUpdateBankSettings={updateBankSettings}
              onUpdateDominoSettings={updateDominoSettings}
              onUpdateSpadesSettings={updateSpadesSettings}
              onUpdateIkhdaahomSettings={updateIkhdaahomSettings}
              onUpdateMafiaSettings={updateMafiaSettings}
              onUpdateMeenElaqrabSettings={updateMeenElaqrabSettings}
              onUpdateWhoAmISettings={updateWhoAmISettings}
              onUpdateMazadSettings={updateMazadSettings}
              onUpdateTriviaSettings={updateTriviaSettings}
              onUpdateBuzzerSettings={updateBuzzerSettings}
              onUpdateFlagsSettings={updateFlagsSettings}
              onUpdateProverbsSettings={updateProverbsSettings}
              onUpdateRoyalRumbleSettings={updateRoyalRumbleSettings}
              onUpdateWordRushSettings={updateWordRushSettings}
              onUpdateReversedWordsSettings={updateReversedWordsSettings}
              onUpdateBilliardsSettings={updateBilliardsSettings}
              onSetBilliardsPlayerTeam={setBilliardsPlayerTeam}
              onAddCustomWyrQuestion={addCustomWyrQuestion}
              onStartGame={startGame}
              onKickPlayer={kickPlayer}
              onBanPlayer={banPlayer}
              onTransferHost={transferHost}
              onUpdatePlayerAvatar={updatePlayerAvatar}
              onUpdateTimerEnabled={updateTimerEnabled}
              onResetScores={resetScores}
              onAddBot={addBotPlayer}
            />
          )}

          {activeScreen === 'game' && room && (
            <ErrorBoundary
              key="game-stage-error-boundary"
              resetKey={`${room.code}:${room.status}:${room.selectedGameId}:${room.billiardsGame?.phase ?? ''}`}
              onReturnToLobby={isHost ? returnToLobby : leaveRoom}
              returnLabel={isHost ? 'العودة للوبي' : 'العودة للرئيسية'}
            >
              <GameStageScreen
                key="game-stage-screen"
                room={room}
                players={playersList}
                currentPlayerId={profile.id}
                isHost={isHost}
                mode={mode}
                error={error}
                onMarkBaraReady={markBaraReady}
                onBeginBaraDiscussion={beginBaraDiscussion}
                onBeginBaraVoting={beginBaraVoting}
                onCastBaraVote={castBaraVote}
                onFinalizeBaraVoting={finalizeBaraVoting}
                onSubmitBaraOutsiderGuess={submitBaraOutsiderGuess}
                onSimulateDemoBaraVotes={simulateDemoBaraVotes}
                onStartNextBaraRound={startNextBaraRound}
                onCastMeenVote={castMeenVote}
                onRevealMeenRound={revealMeenRound}
                onNextMeenRound={nextMeenRound}
                onSkipMeenRound={skipMeenRound}
                onRestartMeenGame={restartMeenGame}
                onSimulateDemoMeenVotes={simulateDemoMeenVotes}
                onAssignCodenamesPlayer={assignCodenamesPlayer}
                onUpdateCodenamesSettings={updateCodenamesSettings}
                onShuffleCodenamesTeams={shuffleCodenamesTeams}
                onResetCodenamesTeams={resetCodenamesTeams}
                onResetCodenamesTable={resetCodenamesTable}
                onLaunchCodenamesBoard={launchCodenamesBoard}
                onSubmitCodenamesClue={submitCodenamesClue}
                onGuessCodenamesCard={guessCodenamesCard}
                onEndCodenamesTurn={endCodenamesTurn}
                onOpenCodenamesTeamSetup={openCodenamesTeamSetup}
                onChooseDrawWord={chooseDrawWord}
                onSyncDrawStrokes={syncDrawStrokes}
                onSubmitDrawGuess={submitDrawGuess}
                onEndDrawTurn={endDrawTurn}
                onNextDrawTurn={nextDrawTurn}
                onRestartDrawGame={restartDrawGame}
                onSimulateDemoDrawAction={simulateDemoDrawAction}
                onSubmitTelephoneText={submitTelephoneText}
                onSubmitTelephoneDrawing={submitTelephoneDrawing}
                onAdvanceTelephoneStep={advanceTelephoneStep}
                onSetTelephoneGalleryChain={setTelephoneGalleryChain}
                onVoteTelephoneAward={voteTelephoneAward}
                onRevealTelephoneAwards={revealTelephoneAwards}
                onStartNextTelephoneRound={startNextTelephoneRound}
                onSimulateDemoTelephoneStep={simulateDemoTelephoneStep}
                onCastWyrVote={castWyrVote}
                onRevealWyrRound={revealWyrRound}
                onNextWyrRound={nextWyrRound}
                onRestartWyrGame={restartWyrGame}
                onAddCustomWyrQuestion={addCustomWyrQuestion}
                onSubmitLetterAnswers={submitLetterAnswers}
                onEndLetterWriting={endLetterWriting}
                onStopLetterBus={stopLetterBus}
                onSetLetterReviewCategory={setLetterReviewCategory}
                onToggleLetterRejection={toggleLetterAnswerRejection}
                onToggleLetterDuplicate={toggleLetterAnswerDuplicate}
                onToggleLetterObjection={toggleLetterAnswerObjection}
                onFinishLetterReview={finishLetterReview}
                onNextLetterRound={nextLetterRound}
                onRestartLetterGame={restartLetterGame}
                onRollSnakesDice={rollSnakesDice}
                onRestartSnakesGame={restartSnakesGame}
                onRollBankDice={rollBankDice}
                onPayBankJailBail={payBankJailBail}
                onBuyBankProperty={buyBankProperty}
                onBuildBankProperty={buildBankProperty}
                onSellBankBuilding={sellBankBuilding}
                onToggleBankMortgage={toggleBankMortgage}
                onProposeBankTrade={proposeBankTrade}
                onRespondBankTrade={respondBankTrade}
                onCancelBankTrade={cancelBankTrade}
                onEndBankTurn={endBankTurn}
                onDeclareBankBankruptcy={declareBankBankruptcy}
                onRestartBankGame={restartBankGame}
                onRollLudoDice={rollLudoDice}
                onMoveLudoPiece={moveLudoPiece}
                onRestartLudoGame={restartLudoGame}
                onPlayDominoTile={playDominoTile}
                onDrawDominoTile={drawDominoTile}
                onPassDominoTurn={passDominoTurn}
                onNextDominoRound={startNextDominoRound}
                onRestartDominoGame={restartDominoGame}
                onDrawShayebCard={drawShayebCard}
                onDropShayebPair={dropShayebPair}
                onRestartShayebGame={restartShayebGame}
                onSubmitSpadesBid={submitSpadesBid}
                onPlaySpadesCard={playSpadesCard}
                onNextSpadesRound={startNextSpadesRound}
                onRestartSpadesGame={restartSpadesGame}
                onSubmitIkhdaahomBluff={submitIkhdaahomBluff}
                onAdvanceIkhdaahomToVoting={advanceIkhdaahomToVoting}
                onCastIkhdaahomVote={castIkhdaahomVote}
                onRevealIkhdaahomRound={revealIkhdaahomRound}
                onNextIkhdaahomRound={nextIkhdaahomRound}
                onRestartIkhdaahomGame={restartIkhdaahomGame}
                onSubmitMafiaNightAction={submitMafiaNightAction}
                onResolveMafiaNight={resolveMafiaNight}
                onCastMafiaDayVote={castMafiaDayVote}
                onResolveMafiaDay={resolveMafiaDay}
                onAdvanceMafiaToNextNight={advanceMafiaToNextNight}
                onRestartMafiaGame={restartMafiaGame}
                onSubmitMeenElaqrabGuess={submitMeenElaqrabGuess}
                onRevealMeenElaqrabRound={revealMeenElaqrabRound}
                onNextMeenElaqrabRound={nextMeenElaqrabRound}
                onRestartMeenElaqrabGame={restartMeenElaqrabGame}
                onRevealWhoAmIHint={revealWhoAmIHint}
                onSubmitWhoAmIGuess={submitWhoAmIGuess}
                onSendWhoAmIChatMessage={sendWhoAmIChatMessage}
                onEndWhoAmITurn={endWhoAmITurn}
                onNextWhoAmITurn={nextWhoAmITurn}
                onRestartWhoAmIGame={restartWhoAmIGame}
                onPlaceMazadBid={placeMazadBid}
                onPassMazadBid={passMazadBid}
                onLockMazadBidding={lockMazadBidding}
                onSubmitMazadAnswer={submitMazadAnswer}
                onFinishMazadProving={finishMazadProving}
                onToggleMazadAnswerRejection={toggleMazadAnswerRejection}
                onFinalizeMazadReview={finalizeMazadReview}
                onNextMazadRound={nextMazadRound}
                onRestartMazadGame={restartMazadGame}
                onSubmitTriviaAnswer={submitTriviaAnswer}
                onRevealTriviaRound={revealTriviaRound}
                onNextTriviaRound={nextTriviaRound}
                onRestartTriviaGame={restartTriviaGame}
                onPressBuzzer={pressBuzzer}
                onSubmitBuzzerAnswer={submitBuzzerAnswer}
                onResolveBuzzerTimeout={resolveBuzzerTimeout}
                onReviewBuzzerAttempt={reviewBuzzerAttempt}
                onNextBuzzerRound={nextBuzzerRound}
                onRestartBuzzerGame={restartBuzzerGame}
                onSubmitFlagsAnswer={submitFlagsAnswer}
                onRevealFlagsRound={revealFlagsRound}
                onAdjustFlagsScore={adjustFlagsPlayerScore}
                onNextFlagsRound={nextFlagsRound}
                onRestartFlagsGame={restartFlagsGame}
                onSubmitProverbsAnswer={submitProverbsAnswer}
                onRevealProverbsRound={revealProverbsRound}
                onAdjustProverbsScore={adjustProverbsPlayerScore}
                onNextProverbsRound={nextProverbsRound}
                onRestartProverbsGame={restartProverbsGame}
                onSubmitRoyalRumbleAnswer={submitRoyalRumbleAnswer}
                onRevealRoyalRumbleRound={revealRoyalRumbleRound}
                onJudgeRoyalRumbleRound={judgeRoyalRumbleRound}
                onNextRoyalRumbleRound={nextRoyalRumbleRound}
                onRestartRoyalRumbleGame={restartRoyalRumbleGame}
                onStartWordRushLetterRound={startWordRushLetterRound}
                onAddWordRushWord={addWordRushWord}
                onRemoveWordRushWord={removeWordRushWord}
                onEndWordRushWriting={endWordRushWriting}
                onToggleWordRushWordApproval={toggleWordRushWordApproval}
                onBulkSetWordRushPlayerWords={bulkSetWordRushPlayerWords}
                onFinalizeWordRushRound={finalizeWordRushRound}
                onNextWordRushRound={nextWordRushRound}
                onRestartWordRushGame={restartWordRushGame}
                onSubmitReversedWordsGuess={submitReversedWordsGuess}
                onRevealReversedWordsRound={revealReversedWordsRound}
                onNextReversedWordsRound={nextReversedWordsRound}
                onRestartReversedWordsGame={restartReversedWordsGame}
                onPlaceBilliardsCueBall={placeBilliardsCueBall}
                onSyncBilliardsAim={syncBilliardsAim}
                onTakeBilliardsShot={takeBilliardsShot}
                onCommitBilliardsShot={commitBilliardsShot}
                onPassBilliardsTurnTimeout={passBilliardsTurnTimeout}
                onFinishBilliardsSpeedTimer={finishBilliardsSpeedTimer}
                onRestartBilliardsGame={restartBilliardsGame}
                onReturnToLobby={returnToLobby}
                onLeaveRoom={leaveRoom}
                onKickPlayer={kickPlayer}
                onBanPlayer={banPlayer}
                onTransferHost={transferHost}
                onUpdatePlayerAvatar={updatePlayerAvatar}
                onUpdatePlayerName={updatePlayerName}
                onOpenGameGuide={(id) => setGuideGameId(id)}
              />
            </ErrorBoundary>
          )}
        </AnimatePresence>
      </main>

      <footer className="border-t border-white/[0.07] mt-8">
        <div
          className={`max-w-[1440px] mx-auto px-4 sm:px-6 pt-4 flex items-center justify-center gap-2.5 text-xs text-zinc-400 ${
            activeScreen === 'lobby'
              ? 'pb-[max(5.5rem,calc(4.75rem+env(safe-area-inset-bottom)))] md:pb-[max(1.25rem,env(safe-area-inset-bottom))]'
              : 'pb-[max(1.25rem,env(safe-area-inset-bottom))]'
          }`}
        >
          <BrandLogo size="xs" showWordmark={false} />
          <span>لمّتنا — ألعاب جماعية عربية أونلاين</span>
        </div>
      </footer>

      {room && isChatAvailable && (
        <RoomChatDrawer
          messages={chatMessages}
          currentPlayerId={profile.id}
          isInGame={activeScreen === 'game'}
          isOpen={isChatOpen}
          unreadCount={unreadChatCount}
          onOpenChange={setIsChatOpen}
          onSendMessage={sendChatMessage}
        />
      )}

      <GameGuideModal
        gameId={guideGameId}
        onSelectGuideGame={(id) => setGuideGameId(id)}
        onClose={() => setGuideGameId(null)}
      />

      <QuickGameSearchModal
        open={quickSearchOpen}
        canSelectGame={activeScreen === 'lobby' && isHost}
        selectedGameId={activeScreen === 'lobby' ? room?.selectedGameId ?? null : null}
        onClose={() => setQuickSearchOpen(false)}
        onSelectGame={(id) => selectGame(id)}
        onOpenGameGuide={(id) => setGuideGameId(id)}
      />
    </div>
  );
}
