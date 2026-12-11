import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Ban,
  Bell,
  Bot,
  Check,
  Clock,
  Crown,
  Sparkles,
  UserX,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../data/avatars';
import { getGameById } from '../data/games';
import { sound } from '../lib/sound';
import {
  formatOfflineDurationArabic,
  getOfflineElapsedSec,
  getSyncedServerNow,
  isPlayerOffline,
} from '../services/roomService';
import type {
  CodenamesRole,
  CodenamesSettings,
  CodenamesTeam,
  ConnectionMode,
  DominoSide,
  DrawStroke,
  GameId,
  Player,
  RoomState,
  RoyalRumbleJudgeAction,
  WyrChoice,
} from '../types/game';
import { BankAlHazGame } from './bank/BankAlHazGame';
import { BaraElSalfaGame } from './bara/BaraElSalfaGame';
import { BuzzerGame } from './buzzer/BuzzerGame';
import { CodenamesGame } from './codenames/CodenamesGame';
import { DominoGame } from './domino/DominoGame';
import { DrawGuessGame } from './draw/DrawGuessGame';
import { FlagsGame } from './flags/FlagsGame';
import { GameArtwork } from './GameArtwork';
import { IkhdaahomGame } from './ikhdaahom/IkhdaahomGame';
import { LetterChallengeGame } from './letter/LetterChallengeGame';
import { LudoGame } from './ludo/LudoGame';
import { MafiaGame } from './mafia/MafiaGame';
import { MazadGame } from './mazad/MazadGame';
import { MeenElaqrabGame } from './meenaqrab/MeenElaqrabGame';
import { MeenFeenaGame } from './meen/MeenFeenaGame';
import { ProverbsGame } from './proverbs/ProverbsGame';
import { RoyalRumbleGame } from './royalrumble/RoyalRumbleGame';
import { ShayebGame } from './shayeb/ShayebGame';
import { SnakesLaddersGame } from './snakes/SnakesLaddersGame';
import { SpadesGame } from './spades/SpadesGame';
import { TelephoneGame } from './telephone/TelephoneGame';
import { TriviaGame } from './trivia/TriviaGame';
import { WhoAmIGame } from './whoami/WhoAmIGame';
import { WordRushGame } from './wordrush/WordRushGame';
import { ReversedWordsGame } from './reversedwords/ReversedWordsGame';
import { BilliardsGame } from './billiards/BilliardsGame';
import { WouldYouRatherGame } from './wyr/WouldYouRatherGame';

interface GameStageScreenProps {
  room: RoomState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  mode: ConnectionMode;
  error: string | null;
  onMarkBaraReady: () => void;
  onBeginBaraDiscussion: () => void;
  onBeginBaraVoting: () => Promise<void> | void;
  onCastBaraVote: (targetPlayerId: string) => void;
  onFinalizeBaraVoting: () => void;
  onSubmitBaraOutsiderGuess: (word: string) => void;
  onSimulateDemoBaraVotes?: () => void;
  onStartNextBaraRound: () => void;
  onCastMeenVote: (targetPlayerId: string) => void;
  onRevealMeenRound: () => void;
  onNextMeenRound: () => void;
  onSkipMeenRound: () => Promise<void> | void;
  onRestartMeenGame: () => void;
  onSimulateDemoMeenVotes?: () => void;
  onAssignCodenamesPlayer: (
    targetPlayerId: string,
    team: CodenamesTeam | null,
    role: CodenamesRole | 'spectator',
  ) => void;
  onUpdateCodenamesSettings: (patch: Partial<CodenamesSettings>) => void;
  onShuffleCodenamesTeams: () => void;
  onResetCodenamesTeams: () => void;
  onResetCodenamesTable: () => void;
  onLaunchCodenamesBoard: () => void;
  onSubmitCodenamesClue: (word: string, count: number) => void;
  onGuessCodenamesCard: (cardIndex: number) => void;
  onEndCodenamesTurn: (timedOut?: boolean) => void;
  onOpenCodenamesTeamSetup: () => void;
  onChooseDrawWord: (word: string) => void;
  onSyncDrawStrokes: (strokes: DrawStroke[]) => void;
  onSubmitDrawGuess: (
    text: string,
  ) => Promise<'correct' | 'close' | 'guess' | 'ignored'>;
  onEndDrawTurn: () => void;
  onNextDrawTurn: () => void;
  onRestartDrawGame: () => void;
  onSimulateDemoDrawAction?: () => void;
  onSubmitTelephoneText: (text: string) => void;
  onSubmitTelephoneDrawing: (strokes: DrawStroke[]) => void;
  onAdvanceTelephoneStep: () => void;
  onSetTelephoneGalleryChain: (chainIndex: number) => void;
  onVoteTelephoneAward: (awardType: 'funny' | 'drawing', targetKey: string) => void;
  onRevealTelephoneAwards: () => void;
  onStartNextTelephoneRound: () => void;
  onSimulateDemoTelephoneStep?: () => void;
  onCastWyrVote: (choice: WyrChoice) => void;
  onRevealWyrRound: () => void;
  onNextWyrRound: () => void;
  onRestartWyrGame: () => void;
  onAddCustomWyrQuestion: (optionA: string, optionB: string) => Promise<boolean>;
  onSubmitLetterAnswers: (answers: Record<string, string>, lockFinal: boolean) => void;
  onEndLetterWriting: () => void;
  onStopLetterBus: (answers: Record<string, string>) => Promise<void> | void;
  onSetLetterReviewCategory: (categoryIndex: number) => void;
  onToggleLetterRejection: (categoryId: string, targetPlayerId: string) => void;
  onToggleLetterDuplicate: (categoryId: string, targetPlayerId: string) => void;
  onToggleLetterObjection: (categoryId: string, targetPlayerId: string) => void;
  onFinishLetterReview: () => void;
  onNextLetterRound: () => void;
  onRestartLetterGame: () => void;
  onRollSnakesDice: () => Promise<void> | void;
  onRestartSnakesGame: () => Promise<void> | void;
  onRollBankDice: () => Promise<void> | void;
  onPayBankJailBail: () => Promise<void> | void;
  onBuyBankProperty: () => Promise<void> | void;
  onBuildBankProperty: (tileIndex: number) => Promise<void> | void;
  onSellBankBuilding: (tileIndex: number) => Promise<void> | void;
  onToggleBankMortgage: (tileIndex: number) => Promise<void> | void;
  onProposeBankTrade: (offer: {
    toPlayerId: string;
    offerCash: number;
    requestCash: number;
    offerPropertyIndices: number[];
    requestPropertyIndices: number[];
  }) => Promise<void> | void;
  onRespondBankTrade: (accept: boolean) => Promise<void> | void;
  onCancelBankTrade: () => Promise<void> | void;
  onEndBankTurn: () => Promise<void> | void;
  onDeclareBankBankruptcy: () => Promise<void> | void;
  onRestartBankGame: () => Promise<void> | void;
  onRollLudoDice: () => Promise<void> | void;
  onMoveLudoPiece: (pieceIndex: number) => Promise<void> | void;
  onRestartLudoGame: () => Promise<void> | void;
  onPlayDominoTile: (tileId: string, side: DominoSide) => Promise<void> | void;
  onDrawDominoTile: () => Promise<void> | void;
  onPassDominoTurn: () => Promise<void> | void;
  onNextDominoRound: () => Promise<void> | void;
  onRestartDominoGame: () => Promise<void> | void;
  onDrawShayebCard: (cardIndex: number) => Promise<void> | void;
  onDropShayebPair: (cardIds: [string, string]) => Promise<void> | void;
  onRestartShayebGame: () => Promise<void> | void;
  onSubmitSpadesBid: (bid: number) => Promise<void> | void;
  onPlaySpadesCard: (cardId: string) => Promise<void> | void;
  onNextSpadesRound: () => Promise<void> | void;
  onRestartSpadesGame: () => Promise<void> | void;
  onSubmitIkhdaahomBluff: (bluffText: string) => Promise<void>;
  onAdvanceIkhdaahomToVoting: () => Promise<void> | void;
  onCastIkhdaahomVote: (optionId: string) => Promise<void>;
  onRevealIkhdaahomRound: () => Promise<void> | void;
  onNextIkhdaahomRound: () => Promise<void> | void;
  onRestartIkhdaahomGame: () => Promise<void> | void;
  onSubmitMafiaNightAction: (targetPlayerId: string) => Promise<void> | void;
  onResolveMafiaNight: () => Promise<void> | void;
  onCastMafiaDayVote: (targetOrSkip: string) => Promise<void> | void;
  onResolveMafiaDay: () => Promise<void> | void;
  onAdvanceMafiaToNextNight: () => Promise<void> | void;
  onRestartMafiaGame: () => Promise<void> | void;
  onSubmitMeenElaqrabGuess: (guess: number) => Promise<void>;
  onRevealMeenElaqrabRound: () => Promise<void> | void;
  onNextMeenElaqrabRound: () => Promise<void> | void;
  onRestartMeenElaqrabGame: () => Promise<void> | void;
  onRevealWhoAmIHint: (forceManual?: boolean) => Promise<void> | void;
  onSubmitWhoAmIGuess: (
    guessText: string,
  ) => Promise<'correct' | 'close' | 'wrong' | 'ignored'>;
  onSendWhoAmIChatMessage: (
    text: string,
  ) => Promise<'sent' | 'blocked-spoiler' | 'ignored'>;
  onEndWhoAmITurn: () => Promise<void> | void;
  onNextWhoAmITurn: () => Promise<void> | void;
  onRestartWhoAmIGame: () => Promise<void> | void;
  onPlaceMazadBid: (amount: number) => Promise<void> | void;
  onPassMazadBid: () => Promise<void> | void;
  onLockMazadBidding: () => Promise<void> | void;
  onSubmitMazadAnswer: (
    answerText: string,
  ) => Promise<'accepted' | 'duplicate' | 'invalid' | 'ignored'>;
  onFinishMazadProving: () => Promise<void> | void;
  onToggleMazadAnswerRejection: (answerId: string) => Promise<void> | void;
  onFinalizeMazadReview: () => Promise<void> | void;
  onNextMazadRound: () => Promise<void> | void;
  onRestartMazadGame: () => Promise<void> | void;
  onSubmitTriviaAnswer: (optionIndex: number) => Promise<void> | void;
  onRevealTriviaRound: () => Promise<void> | void;
  onNextTriviaRound: () => Promise<void> | void;
  onRestartTriviaGame: () => Promise<void> | void;
  onPressBuzzer: () => Promise<boolean> | void;
  onSubmitBuzzerAnswer: (
    payload: number | { optionIndex?: number | null; text?: string },
  ) => Promise<void> | void;
  onResolveBuzzerTimeout: () => Promise<void> | void;
  onReviewBuzzerAttempt: (
    attemptId: string,
    decision: 'accept' | 'reject',
  ) => Promise<void> | void;
  onNextBuzzerRound: () => Promise<void> | void;
  onRestartBuzzerGame: () => Promise<void> | void;
  onSubmitFlagsAnswer: (payload: {
    optionIndex?: number | null;
    text?: string;
  }) => Promise<void> | void;
  onRevealFlagsRound: () => Promise<void> | void;
  onAdjustFlagsScore: (
    targetPlayerId: string,
    action: 'toggle-correct' | 'add-10' | 'sub-10',
  ) => Promise<void> | void;
  onNextFlagsRound: () => Promise<void> | void;
  onRestartFlagsGame: () => Promise<void> | void;
  onSubmitProverbsAnswer: (payload: {
    optionIndex?: number | null;
    text?: string;
  }) => Promise<void> | void;
  onRevealProverbsRound: () => Promise<void> | void;
  onAdjustProverbsScore: (
    targetPlayerId: string,
    action: 'toggle-correct' | 'add-10' | 'sub-10',
  ) => Promise<void> | void;
  onNextProverbsRound: () => Promise<void> | void;
  onRestartProverbsGame: () => Promise<void> | void;
  onSubmitRoyalRumbleAnswer: (text: string) => Promise<void> | void;
  onRevealRoyalRumbleRound: () => Promise<void> | void;
  onJudgeRoyalRumbleRound: (action: RoyalRumbleJudgeAction) => Promise<void> | void;
  onNextRoyalRumbleRound: () => Promise<void> | void;
  onRestartRoyalRumbleGame: () => Promise<void> | void;
  onStartWordRushLetterRound: (
    letter: string,
    durationSec?: number,
  ) => Promise<void> | void;
  onAddWordRushWord: (text: string) => Promise<void> | void;
  onRemoveWordRushWord: (wordId: string) => Promise<void> | void;
  onEndWordRushWriting: () => Promise<void> | void;
  onToggleWordRushWordApproval: (
    targetPlayerId: string,
    wordId: string,
    approved?: boolean,
  ) => Promise<void> | void;
  onBulkSetWordRushPlayerWords: (
    targetPlayerId: string,
    mode: 'approve-all' | 'reject-flagged',
  ) => Promise<void> | void;
  onFinalizeWordRushRound: () => Promise<void> | void;
  onNextWordRushRound: (options?: {
    nextDurationSec?: number;
    nextLetter?: string;
  }) => Promise<void> | void;
  onRestartWordRushGame: () => Promise<void> | void;
  onSubmitReversedWordsGuess: (
    text: string,
  ) => Promise<'won' | 'wrong' | 'locked' | 'ignored'>;
  onRevealReversedWordsRound: (timedOut?: boolean) => Promise<void> | void;
  onNextReversedWordsRound: () => Promise<void> | void;
  onRestartReversedWordsGame: () => Promise<void> | void;
  onPlaceBilliardsCueBall: (x: number, y: number) => Promise<void> | void;
  onSyncBilliardsAim: (
    aim: {
      angle: number;
      pullPower: number;
      cueX?: number;
      cueY?: number;
    } | null,
  ) => Promise<void> | void;
  onTakeBilliardsShot: (payload: {
    angle: number;
    power: number;
    cueStartX: number;
    cueStartY: number;
    spinX?: number;
    spinY?: number;
  }) => Promise<void> | void;
  onCommitBilliardsShot: (shotId: string) => Promise<void> | void;
  onPassBilliardsTurnTimeout: () => Promise<void> | void;
  onFinishBilliardsSpeedTimer: () => Promise<void> | void;
  onRestartBilliardsGame: () => Promise<void> | void;
  onReturnToLobby: () => Promise<void> | void;
  onLeaveRoom?: () => void;
  onKickPlayer: (targetPlayerId: string) => Promise<void> | void;
  onBanPlayer: (targetPlayerId: string) => Promise<void> | void;
  onTransferHost: (targetPlayerId: string) => Promise<void> | void;
  onUpdatePlayerAvatar?: (avatarId: string) => void;
  onUpdatePlayerName?: (name: string) => void;
  onOpenGameGuide?: (gameId: GameId) => void;
}

export function GameStageScreen({
  room,
  players,
  currentPlayerId,
  isHost,
  mode,
  error,
  onMarkBaraReady,
  onBeginBaraDiscussion,
  onBeginBaraVoting,
  onCastBaraVote,
  onFinalizeBaraVoting,
  onSubmitBaraOutsiderGuess,
  onSimulateDemoBaraVotes,
  onStartNextBaraRound,
  onCastMeenVote,
  onRevealMeenRound,
  onNextMeenRound,
  onSkipMeenRound,
  onRestartMeenGame,
  onSimulateDemoMeenVotes,
  onAssignCodenamesPlayer,
  onUpdateCodenamesSettings,
  onShuffleCodenamesTeams,
  onResetCodenamesTeams,
  onResetCodenamesTable,
  onLaunchCodenamesBoard,
  onSubmitCodenamesClue,
  onGuessCodenamesCard,
  onEndCodenamesTurn,
  onOpenCodenamesTeamSetup,
  onChooseDrawWord,
  onSyncDrawStrokes,
  onSubmitDrawGuess,
  onEndDrawTurn,
  onNextDrawTurn,
  onRestartDrawGame,
  onSimulateDemoDrawAction,
  onSubmitTelephoneText,
  onSubmitTelephoneDrawing,
  onAdvanceTelephoneStep,
  onSetTelephoneGalleryChain,
  onVoteTelephoneAward,
  onRevealTelephoneAwards,
  onStartNextTelephoneRound,
  onSimulateDemoTelephoneStep,
  onCastWyrVote,
  onRevealWyrRound,
  onNextWyrRound,
  onRestartWyrGame,
  onAddCustomWyrQuestion,
  onSubmitLetterAnswers,
  onEndLetterWriting,
  onStopLetterBus,
  onSetLetterReviewCategory,
  onToggleLetterRejection,
  onToggleLetterDuplicate,
  onToggleLetterObjection,
  onFinishLetterReview,
  onNextLetterRound,
  onRestartLetterGame,
  onRollSnakesDice,
  onRestartSnakesGame,
  onRollBankDice,
  onPayBankJailBail,
  onBuyBankProperty,
  onBuildBankProperty,
  onSellBankBuilding,
  onToggleBankMortgage,
  onProposeBankTrade,
  onRespondBankTrade,
  onCancelBankTrade,
  onEndBankTurn,
  onDeclareBankBankruptcy,
  onRestartBankGame,
  onRollLudoDice,
  onMoveLudoPiece,
  onRestartLudoGame,
  onPlayDominoTile,
  onDrawDominoTile,
  onPassDominoTurn,
  onNextDominoRound,
  onRestartDominoGame,
  onDrawShayebCard,
  onDropShayebPair,
  onRestartShayebGame,
  onSubmitSpadesBid,
  onPlaySpadesCard,
  onNextSpadesRound,
  onRestartSpadesGame,
  onSubmitIkhdaahomBluff,
  onAdvanceIkhdaahomToVoting,
  onCastIkhdaahomVote,
  onRevealIkhdaahomRound,
  onNextIkhdaahomRound,
  onRestartIkhdaahomGame,
  onSubmitMafiaNightAction,
  onResolveMafiaNight,
  onCastMafiaDayVote,
  onResolveMafiaDay,
  onAdvanceMafiaToNextNight,
  onRestartMafiaGame,
  onSubmitMeenElaqrabGuess,
  onRevealMeenElaqrabRound,
  onNextMeenElaqrabRound,
  onRestartMeenElaqrabGame,
  onRevealWhoAmIHint,
  onSubmitWhoAmIGuess,
  onSendWhoAmIChatMessage,
  onEndWhoAmITurn,
  onNextWhoAmITurn,
  onRestartWhoAmIGame,
  onPlaceMazadBid,
  onPassMazadBid,
  onLockMazadBidding,
  onSubmitMazadAnswer,
  onFinishMazadProving,
  onToggleMazadAnswerRejection,
  onFinalizeMazadReview,
  onNextMazadRound,
  onRestartMazadGame,
  onSubmitTriviaAnswer,
  onRevealTriviaRound,
  onNextTriviaRound,
  onRestartTriviaGame,
  onPressBuzzer,
  onSubmitBuzzerAnswer,
  onResolveBuzzerTimeout,
  onReviewBuzzerAttempt,
  onNextBuzzerRound,
  onRestartBuzzerGame,
  onSubmitFlagsAnswer,
  onRevealFlagsRound,
  onAdjustFlagsScore,
  onNextFlagsRound,
  onRestartFlagsGame,
  onSubmitProverbsAnswer,
  onRevealProverbsRound,
  onAdjustProverbsScore,
  onNextProverbsRound,
  onRestartProverbsGame,
  onSubmitRoyalRumbleAnswer,
  onRevealRoyalRumbleRound,
  onJudgeRoyalRumbleRound,
  onNextRoyalRumbleRound,
  onRestartRoyalRumbleGame,
  onStartWordRushLetterRound,
  onAddWordRushWord,
  onRemoveWordRushWord,
  onEndWordRushWriting,
  onToggleWordRushWordApproval,
  onBulkSetWordRushPlayerWords,
  onFinalizeWordRushRound,
  onNextWordRushRound,
  onRestartWordRushGame,
  onSubmitReversedWordsGuess,
  onRevealReversedWordsRound,
  onNextReversedWordsRound,
  onRestartReversedWordsGame,
  onPlaceBilliardsCueBall,
  onSyncBilliardsAim,
  onTakeBilliardsShot,
  onCommitBilliardsShot,
  onPassBilliardsTurnTimeout,
  onFinishBilliardsSpeedTimer,
  onRestartBilliardsGame,
  onReturnToLobby,
  onLeaveRoom,
  onKickPlayer,
  onBanPlayer,
  onTransferHost,
  onUpdatePlayerAvatar,
  onUpdatePlayerName,
  onOpenGameGuide,
}: GameStageScreenProps) {
  const [kickModalOpen, setKickModalOpen] = useState(false);
  const [confirmModAction, setConfirmModAction] = useState<{
    playerId: string;
    mode: 'kick' | 'ban' | 'transfer-host';
  } | null>(null);
  const [confirmReturnLobby, setConfirmReturnLobby] = useState(false);
  const [isReturningToLobby, setIsReturningToLobby] = useState(false);
  const [stageCue, setStageCue] = useState<{
    id: number;
    text: string;
    tone: 'turn' | 'buzz' | 'urgent';
  } | null>(null);

  const lastTurnKeyRef = useRef<string | null>(null);
  const lastBuzzerKeyRef = useRef<string | null>(null);
  const lastUrgentKeyRef = useRef<string | null>(null);

  const [presenceNowMs, setPresenceNowMs] = useState(() => getSyncedServerNow());

  useEffect(() => {
    setPresenceNowMs(getSyncedServerNow());
    const id = window.setInterval(() => setPresenceNowMs(getSyncedServerNow()), 2000);
    return () => window.clearInterval(id);
  }, []);

  const safePlayers = useMemo(() => (Array.isArray(players) ? players : []), [players]);

  const offlineHumans = useMemo(
    () =>
      safePlayers.filter(
        (p) => (!p.isBot || p.isTemporaryBot) && isPlayerOffline(p, presenceNowMs),
      ),
    [safePlayers, presenceNowMs],
  );

  const playerNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of safePlayers) map[p.id] = p.name;
    return map;
  }, [safePlayers]);

  const showCue = (text: string, tone: 'turn' | 'buzz' | 'urgent') => {
    setStageCue({ id: Date.now(), text, tone });
  };

  useEffect(() => {
    if (!stageCue) return;
    const timer = window.setTimeout(
      () => setStageCue(null),
      stageCue.tone === 'urgent' ? 2000 : 2400,
    );
    return () => window.clearTimeout(timer);
  }, [stageCue]);

  useEffect(() => {
    if (!confirmReturnLobby) return;
    const timer = window.setTimeout(() => setConfirmReturnLobby(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmReturnLobby]);

  // Turn start cue across turn-based games
  const turnSignature = useMemo(() => {
    const gid = room.selectedGameId;
    if (gid === 'bank-alhaz' && room.bankGame && room.bankGame.phase !== 'finished') {
      const turnPlayerId = room.bankGame.turnOrder?.[room.bankGame.currentTurnIndex] ?? '';
      return {
        playerId: turnPlayerId,
        key: `bank:${room.bankGame.turnCount}:${turnPlayerId}`,
      };
    }
    if (gid === 'ludo' && room.ludoGame && room.ludoGame.phase !== 'finished') {
      const turnPlayerId = room.ludoGame.turnOrder?.[room.ludoGame.currentTurnIndex] ?? '';
      return {
        playerId: turnPlayerId,
        key: `ludo:${room.ludoGame.turnCount}:${turnPlayerId}`,
      };
    }
    if (gid === 'snakes-ladders' && room.snakesGame && room.snakesGame.phase !== 'finished') {
      const turnPlayerId = room.snakesGame.turnOrder?.[room.snakesGame.currentTurnIndex] ?? '';
      return {
        playerId: turnPlayerId,
        key: `snakes:${room.snakesGame.turnCount}:${turnPlayerId}`,
      };
    }
    if (gid === 'domino' && room.dominoGame && room.dominoGame.phase === 'playing') {
      const turnPlayerId = room.dominoGame.turnOrder?.[room.dominoGame.currentTurnIndex] ?? '';
      return {
        playerId: turnPlayerId,
        key: `domino:${room.dominoGame.roundNumber}:${room.dominoGame.currentTurnIndex}:${turnPlayerId}:${room.dominoGame.chain?.length ?? 0}:${room.dominoGame.lastMove?.id ?? ''}`,
      };
    }
    if (
      gid === 'spades' &&
      room.spadesGame &&
      (room.spadesGame.phase === 'bidding' || room.spadesGame.phase === 'playing')
    ) {
      const turnPlayerId = room.spadesGame.turnOrder?.[room.spadesGame.currentTurnIndex] ?? '';
      return {
        playerId: turnPlayerId,
        key: `spades:${room.spadesGame.roundNumber}:${room.spadesGame.phase}:${room.spadesGame.currentTurnIndex}:${turnPlayerId}:${room.spadesGame.currentTrick?.length ?? 0}`,
      };
    }
    if (gid === 'shayeb' && room.shayebGame && room.shayebGame.phase === 'playing') {
      return {
        playerId: room.shayebGame.currentTurnId,
        key: `shayeb:${room.shayebGame.currentTurnId}:${room.shayebGame.lastMove?.id ?? ''}`,
      };
    }
    if (
      gid === 'draw-guess' &&
      room.drawGame &&
      (room.drawGame.phase === 'choosing-word' || room.drawGame.phase === 'drawing')
    ) {
      return {
        playerId: room.drawGame.drawerId,
        key: `draw:${room.drawGame.turnIndex}:${room.drawGame.drawerId}`,
      };
    }
    if (gid === 'who-am-i' && room.whoAmIGame && room.whoAmIGame.phase === 'playing-turn') {
      return {
        playerId: room.whoAmIGame.activePlayerId,
        key: `whoami:${room.whoAmIGame.turnIndex}:${room.whoAmIGame.activePlayerId}`,
      };
    }
    if (
      gid === 'billiards' &&
      room.billiardsGame &&
      room.billiardsGame.phase === 'playing' &&
      !room.billiardsGame.activeShot
    ) {
      return {
        playerId: room.billiardsGame.turnPlayerId,
        key: `billiards:${room.billiardsGame.shotCount}:${room.billiardsGame.turnPlayerId}`,
      };
    }
    return null;
  }, [room]);

  useEffect(() => {
    if (!turnSignature) {
      lastTurnKeyRef.current = null;
      return;
    }
    if (lastTurnKeyRef.current === turnSignature.key) return;
    lastTurnKeyRef.current = turnSignature.key;
    if (turnSignature.playerId && turnSignature.playerId === currentPlayerId) {
      sound.myTurn();
      showCue('جاء دورك الآن!', 'turn');
    }
  }, [turnSignature, currentPlayerId]);

  // Buzzer claim cue for all players
  const buzzerClaim = useMemo(() => {
    if (
      room.selectedGameId !== 'buzzer' ||
      !room.buzzerGame ||
      room.buzzerGame.phase !== 'answering' ||
      !room.buzzerGame.activeBuzzerId
    ) {
      return null;
    }
    return {
      playerId: room.buzzerGame.activeBuzzerId,
      key: `bz:${room.buzzerGame.roundNumber}:${room.buzzerGame.activeBuzzerId}:${room.buzzerGame.answerEndsAt ?? 'nt'}`,
    };
  }, [room.selectedGameId, room.buzzerGame]);

  useEffect(() => {
    if (!buzzerClaim) {
      lastBuzzerKeyRef.current = null;
      return;
    }
    if (lastBuzzerKeyRef.current === buzzerClaim.key) return;
    lastBuzzerKeyRef.current = buzzerClaim.key;
    if (buzzerClaim.playerId === currentPlayerId) {
      sound.myTurn();
      showCue('ضغطت الجرس أولاً — أجب الآن!', 'turn');
    } else {
      sound.buzz();
      const who = playerNameMap[buzzerClaim.playerId] ?? 'أحد اللاعبين';
      showCue(`${who} ضغط الجرس!`, 'buzz');
    }
  }, [buzzerClaim, currentPlayerId, playerNameMap]);

  // Subtle 5-second visual warning once per active timed round/turn
  const activeUrgentCheck = useMemo(() => {
    const gid = room.selectedGameId;
    if (gid === 'trivia' && room.triviaGame?.phase === 'question' && room.triviaGame.questionEndsAt && !room.triviaGame.answers?.[currentPlayerId]) {
      return { endsAt: room.triviaGame.questionEndsAt, key: `trivia:${room.triviaGame.roundNumber}:${room.triviaGame.questionEndsAt}` };
    }
    if (gid === 'flags' && room.flagsGame?.phase === 'question' && room.flagsGame.questionEndsAt && !room.flagsGame.answers?.[currentPlayerId]) {
      return { endsAt: room.flagsGame.questionEndsAt, key: `flags:${room.flagsGame.roundNumber}:${room.flagsGame.questionEndsAt}` };
    }
    if (gid === 'proverbs' && room.proverbsGame?.phase === 'question' && room.proverbsGame.questionEndsAt && !room.proverbsGame.answers?.[currentPlayerId]) {
      return { endsAt: room.proverbsGame.questionEndsAt, key: `proverbs:${room.proverbsGame.roundNumber}:${room.proverbsGame.questionEndsAt}` };
    }
    if (gid === 'royal-rumble' && room.royalRumbleGame?.phase === 'writing' && room.royalRumbleGame.writingEndsAt && !room.royalRumbleGame.answers?.[currentPlayerId]) {
      return { endsAt: room.royalRumbleGame.writingEndsAt, key: `royal-rumble:${room.royalRumbleGame.roundNumber}:${room.royalRumbleGame.writingEndsAt}` };
    }
    if (gid === 'word-rush' && room.wordRushGame?.phase === 'writing' && room.wordRushGame.writingEndsAt) {
      return { endsAt: room.wordRushGame.writingEndsAt, key: `word-rush:${room.wordRushGame.roundNumber}:${room.wordRushGame.writingEndsAt}` };
    }
    if (
      gid === 'reversed-words' &&
      room.reversedWordsGame?.phase === 'playing' &&
      room.reversedWordsGame.roundEndsAt &&
      presenceNowMs >=
        (room.reversedWordsGame.submitUnlockAt ??
          room.reversedWordsGame.inputUnlockAt + 5000)
    ) {
      return {
        endsAt: room.reversedWordsGame.roundEndsAt,
        key: `reversed-words:${room.reversedWordsGame.roundNumber}:${room.reversedWordsGame.roundEndsAt}`,
      };
    }
    if (gid === 'would-you-rather' && room.wyrGame?.phase === 'voting' && room.wyrGame.votingEndsAt && !room.wyrGame.votes?.[currentPlayerId]) {
      return { endsAt: room.wyrGame.votingEndsAt, key: `wyr:${room.wyrGame.roundNumber}:${room.wyrGame.votingEndsAt}` };
    }
    if (gid === 'letter-challenge' && room.letterGame?.phase === 'writing' && room.letterGame.writingEndsAt && !room.letterGame.submittedPlayerIds?.[currentPlayerId]) {
      return { endsAt: room.letterGame.writingEndsAt, key: `letter:${room.letterGame.roundNumber}:${room.letterGame.writingEndsAt}` };
    }
    if (
      gid === 'ikhdaahom' &&
      room.ikhdaahomGame &&
      room.ikhdaahomGame.phaseEndsAt &&
      ((room.ikhdaahomGame.phase === 'writing-bluff' && !room.ikhdaahomGame.bluffs?.[currentPlayerId]) ||
        (room.ikhdaahomGame.phase === 'voting' && !room.ikhdaahomGame.votes?.[currentPlayerId]))
    ) {
      return { endsAt: room.ikhdaahomGame.phaseEndsAt, key: `ikh:${room.ikhdaahomGame.roundNumber}:${room.ikhdaahomGame.phase}:${room.ikhdaahomGame.phaseEndsAt}` };
    }
    if (gid === 'meen-elaqrab' && room.meenElaqrabGame?.phase === 'guessing' && room.meenElaqrabGame.phaseEndsAt && room.meenElaqrabGame.guesses?.[currentPlayerId] === undefined) {
      return { endsAt: room.meenElaqrabGame.phaseEndsAt, key: `meenaq:${room.meenElaqrabGame.roundNumber}:${room.meenElaqrabGame.phaseEndsAt}` };
    }
    if (gid === 'bara-elsalfa' && room.baraGame?.phase === 'discussion' && room.baraGame.discussionEndsAt) {
      return { endsAt: room.baraGame.discussionEndsAt, key: `bara:${room.baraGame.roundNumber}:${room.baraGame.discussionEndsAt}` };
    }
    if (gid === 'draw-guess' && room.drawGame?.phase === 'drawing' && room.drawGame.turnEndsAt) {
      return { endsAt: room.drawGame.turnEndsAt, key: `draw:${room.drawGame.turnIndex}:${room.drawGame.turnEndsAt}` };
    }
    if (gid === 'who-am-i' && room.whoAmIGame?.phase === 'playing-turn' && room.whoAmIGame.turnEndsAt) {
      return { endsAt: room.whoAmIGame.turnEndsAt, key: `whoami:${room.whoAmIGame.turnIndex}:${room.whoAmIGame.turnEndsAt}` };
    }
    return null;
  }, [room, currentPlayerId]);

  useEffect(() => {
    if (!activeUrgentCheck) return;
    const check = () => {
      if (lastUrgentKeyRef.current === activeUrgentCheck.key) return;
      const remainingMs = activeUrgentCheck.endsAt - Date.now();
      if (remainingMs > 700 && remainingMs <= 5200) {
        lastUrgentKeyRef.current = activeUrgentCheck.key;
        showCue('الوقت يوشك على الانتهاء!', 'urgent');
      }
    };
    check();
    const id = window.setInterval(check, 400);
    return () => window.clearInterval(id);
  }, [activeUrgentCheck]);

  const handleReturnToLobby = async () => {
    if (!isHost || isReturningToLobby) return;
    setConfirmReturnLobby(false);
    setIsReturningToLobby(true);
    try {
      await Promise.resolve(onReturnToLobby());
    } finally {
      setIsReturningToLobby(false);
    }
  };

  let stageContent: ReactNode = null;

  if (room.selectedGameId === 'bara-elsalfa' && room.baraGame) {
    stageContent = (
      <BaraElSalfaGame
        room={room}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        mode={mode}
        onMarkReady={onMarkBaraReady}
        onBeginDiscussion={onBeginBaraDiscussion}
        onBeginVoting={onBeginBaraVoting}
        onCastVote={onCastBaraVote}
        onFinalizeVoting={onFinalizeBaraVoting}
        onSubmitOutsiderGuess={onSubmitBaraOutsiderGuess}
        onSimulateDemoVotes={onSimulateDemoBaraVotes}
        onNextRound={onStartNextBaraRound}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'meen-feena' && room.meenGame) {
    stageContent = (
      <MeenFeenaGame
        room={room}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        mode={mode}
        onCastVote={onCastMeenVote}
        onRevealRound={onRevealMeenRound}
        onNextRound={onNextMeenRound}
        onSkipRound={onSkipMeenRound}
        onPlayAgain={onRestartMeenGame}
        onSimulateDemoVotes={onSimulateDemoMeenVotes}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'codenames' && room.codenamesGame) {
    stageContent = (
      <CodenamesGame
        room={room}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        error={error}
        onAssignPlayer={onAssignCodenamesPlayer}
        onUpdateSettings={onUpdateCodenamesSettings}
        onShuffleTeams={onShuffleCodenamesTeams}
        onResetTeams={onResetCodenamesTeams}
        onResetTable={onResetCodenamesTable}
        onLaunchBoard={onLaunchCodenamesBoard}
        onSubmitClue={onSubmitCodenamesClue}
        onGuessCard={onGuessCodenamesCard}
        onEndTurn={onEndCodenamesTurn}
        onEditTeams={onOpenCodenamesTeamSetup}
        onUpdatePlayerAvatar={onUpdatePlayerAvatar}
        onUpdatePlayerName={onUpdatePlayerName}
        onOpenRules={
          onOpenGameGuide ? () => onOpenGameGuide('codenames') : undefined
        }
        onOpenPlayerManager={
          isHost && safePlayers.length > 1
            ? () => {
                setConfirmModAction(null);
                setKickModalOpen(true);
              }
            : undefined
        }
        onReturnToLobby={onReturnToLobby}
        onLeaveRoom={onLeaveRoom}
      />
    );
  } else if (room.selectedGameId === 'draw-guess' && room.drawGame) {
    stageContent = (
      <DrawGuessGame
        room={room}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        mode={mode}
        onChooseWord={onChooseDrawWord}
        onSyncStrokes={onSyncDrawStrokes}
        onSubmitGuess={onSubmitDrawGuess}
        onEndTurn={onEndDrawTurn}
        onNextTurn={onNextDrawTurn}
        onPlayAgain={onRestartDrawGame}
        onSimulateDemoAction={onSimulateDemoDrawAction}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'telephone' && room.telephoneGame) {
    stageContent = (
      <TelephoneGame
        room={room}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        mode={mode}
        onSubmitText={onSubmitTelephoneText}
        onSubmitDrawing={onSubmitTelephoneDrawing}
        onAdvanceStep={onAdvanceTelephoneStep}
        onSetGalleryChain={onSetTelephoneGalleryChain}
        onVoteAward={onVoteTelephoneAward}
        onRevealAwards={onRevealTelephoneAwards}
        onNextRound={onStartNextTelephoneRound}
        onSimulateDemoStep={onSimulateDemoTelephoneStep}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'would-you-rather' && room.wyrGame) {
    stageContent = (
      <WouldYouRatherGame
        room={room}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onCastVote={onCastWyrVote}
        onRevealRound={onRevealWyrRound}
        onNextRound={onNextWyrRound}
        onRestartGame={onRestartWyrGame}
        onAddCustomQuestion={onAddCustomWyrQuestion}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'letter-challenge' && room.letterGame) {
    stageContent = (
      <LetterChallengeGame
        room={room}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onSubmitAnswers={onSubmitLetterAnswers}
        onEndWriting={onEndLetterWriting}
        onStopBus={onStopLetterBus}
        onSetReviewCategory={onSetLetterReviewCategory}
        onToggleRejection={onToggleLetterRejection}
        onToggleDuplicate={onToggleLetterDuplicate}
        onToggleObjection={onToggleLetterObjection}
        onFinishReview={onFinishLetterReview}
        onNextRound={onNextLetterRound}
        onRestartGame={onRestartLetterGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'snakes-ladders' && room.snakesGame) {
    stageContent = (
      <SnakesLaddersGame
        room={room}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onRollDice={onRollSnakesDice}
        onRestartGame={onRestartSnakesGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'bank-alhaz' && room.bankGame) {
    stageContent = (
      <BankAlHazGame
        room={room}
        game={room.bankGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onRollDice={onRollBankDice}
        onPayJailBail={onPayBankJailBail}
        onBuyProperty={onBuyBankProperty}
        onBuildProperty={onBuildBankProperty}
        onSellBuilding={onSellBankBuilding}
        onToggleMortgage={onToggleBankMortgage}
        onProposeTrade={onProposeBankTrade}
        onRespondTrade={onRespondBankTrade}
        onCancelTrade={onCancelBankTrade}
        onEndTurn={onEndBankTurn}
        onDeclareBankruptcy={onDeclareBankBankruptcy}
        onRestartGame={onRestartBankGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'ludo' && room.ludoGame) {
    stageContent = (
      <LudoGame
        room={room}
        game={room.ludoGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onRollDice={onRollLudoDice}
        onMovePiece={onMoveLudoPiece}
        onRestartGame={onRestartLudoGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'domino' && room.dominoGame) {
    stageContent = (
      <DominoGame
        room={room}
        game={room.dominoGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onPlayTile={onPlayDominoTile}
        onDrawTile={onDrawDominoTile}
        onPassTurn={onPassDominoTurn}
        onNextRound={onNextDominoRound}
        onRestartGame={onRestartDominoGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'shayeb' && room.shayebGame) {
    stageContent = (
      <ShayebGame
        room={room}
        game={room.shayebGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onDrawCard={onDrawShayebCard}
        onDropPair={onDropShayebPair}
        onRestartGame={onRestartShayebGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'spades' && room.spadesGame) {
    stageContent = (
      <SpadesGame
        room={room}
        game={room.spadesGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onSubmitBid={onSubmitSpadesBid}
        onPlayCard={onPlaySpadesCard}
        onNextRound={onNextSpadesRound}
        onRestartGame={onRestartSpadesGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'ikhdaahom' && room.ikhdaahomGame) {
    stageContent = (
      <IkhdaahomGame
        room={room}
        game={room.ikhdaahomGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onSubmitBluff={onSubmitIkhdaahomBluff}
        onAdvanceToVoting={onAdvanceIkhdaahomToVoting}
        onCastVote={onCastIkhdaahomVote}
        onRevealRound={onRevealIkhdaahomRound}
        onNextRound={onNextIkhdaahomRound}
        onRestartGame={onRestartIkhdaahomGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'mafia' && room.mafiaGame) {
    stageContent = (
      <MafiaGame
        room={room}
        game={room.mafiaGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onSubmitNightAction={onSubmitMafiaNightAction}
        onResolveNight={onResolveMafiaNight}
        onCastDayVote={onCastMafiaDayVote}
        onResolveDay={onResolveMafiaDay}
        onAdvanceToNextNight={onAdvanceMafiaToNextNight}
        onRestartGame={onRestartMafiaGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'meen-elaqrab' && room.meenElaqrabGame) {
    stageContent = (
      <MeenElaqrabGame
        room={room}
        game={room.meenElaqrabGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onSubmitGuess={onSubmitMeenElaqrabGuess}
        onRevealRound={onRevealMeenElaqrabRound}
        onNextRound={onNextMeenElaqrabRound}
        onRestartGame={onRestartMeenElaqrabGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'who-am-i' && room.whoAmIGame) {
    stageContent = (
      <WhoAmIGame
        room={room}
        game={room.whoAmIGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onRevealHint={onRevealWhoAmIHint}
        onSubmitGuess={onSubmitWhoAmIGuess}
        onSendChatMessage={onSendWhoAmIChatMessage}
        onEndTurn={onEndWhoAmITurn}
        onNextTurn={onNextWhoAmITurn}
        onRestartGame={onRestartWhoAmIGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'mazad' && room.mazadGame) {
    stageContent = (
      <MazadGame
        room={room}
        game={room.mazadGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onPlaceBid={onPlaceMazadBid}
        onPassBid={onPassMazadBid}
        onLockBidding={onLockMazadBidding}
        onSubmitAnswer={onSubmitMazadAnswer}
        onFinishProving={onFinishMazadProving}
        onToggleAnswerRejection={onToggleMazadAnswerRejection}
        onFinalizeReview={onFinalizeMazadReview}
        onNextRound={onNextMazadRound}
        onRestartGame={onRestartMazadGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'trivia' && room.triviaGame) {
    stageContent = (
      <TriviaGame
        room={room}
        game={room.triviaGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onSubmitAnswer={onSubmitTriviaAnswer}
        onRevealRound={onRevealTriviaRound}
        onNextRound={onNextTriviaRound}
        onRestartGame={onRestartTriviaGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'buzzer' && room.buzzerGame) {
    stageContent = (
      <BuzzerGame
        room={room}
        game={room.buzzerGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onPressBuzzer={onPressBuzzer}
        onSubmitAnswer={onSubmitBuzzerAnswer}
        onResolveTimeout={onResolveBuzzerTimeout}
        onReviewAttempt={onReviewBuzzerAttempt}
        onNextRound={onNextBuzzerRound}
        onRestartGame={onRestartBuzzerGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'flags' && room.flagsGame) {
    stageContent = (
      <FlagsGame
        room={room}
        game={room.flagsGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onSubmitAnswer={onSubmitFlagsAnswer}
        onRevealRound={onRevealFlagsRound}
        onAdjustScore={onAdjustFlagsScore}
        onNextRound={onNextFlagsRound}
        onRestartGame={onRestartFlagsGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'proverbs' && room.proverbsGame) {
    stageContent = (
      <ProverbsGame
        room={room}
        game={room.proverbsGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onSubmitAnswer={onSubmitProverbsAnswer}
        onRevealRound={onRevealProverbsRound}
        onAdjustScore={onAdjustProverbsScore}
        onNextRound={onNextProverbsRound}
        onRestartGame={onRestartProverbsGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'royal-rumble' && room.royalRumbleGame) {
    stageContent = (
      <RoyalRumbleGame
        room={room}
        game={room.royalRumbleGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onSubmitAnswer={onSubmitRoyalRumbleAnswer}
        onRevealRound={onRevealRoyalRumbleRound}
        onJudgeRound={onJudgeRoyalRumbleRound}
        onNextRound={onNextRoyalRumbleRound}
        onRestartGame={onRestartRoyalRumbleGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'word-rush' && room.wordRushGame) {
    stageContent = (
      <WordRushGame
        room={room}
        game={room.wordRushGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onStartLetterRound={onStartWordRushLetterRound}
        onAddWord={onAddWordRushWord}
        onRemoveWord={onRemoveWordRushWord}
        onEndWriting={onEndWordRushWriting}
        onToggleWordApproval={onToggleWordRushWordApproval}
        onBulkSetPlayerWords={onBulkSetWordRushPlayerWords}
        onFinalizeRound={onFinalizeWordRushRound}
        onNextRound={onNextWordRushRound}
        onRestartGame={onRestartWordRushGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'reversed-words' && room.reversedWordsGame) {
    stageContent = (
      <ReversedWordsGame
        room={room}
        game={room.reversedWordsGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onSubmitGuess={onSubmitReversedWordsGuess}
        onRevealRound={onRevealReversedWordsRound}
        onNextRound={onNextReversedWordsRound}
        onRestartGame={onRestartReversedWordsGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else if (room.selectedGameId === 'billiards' && room.billiardsGame) {
    stageContent = (
      <BilliardsGame
        room={room}
        game={room.billiardsGame}
        players={players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onPlaceCueBall={onPlaceBilliardsCueBall}
        onSyncAim={onSyncBilliardsAim}
        onTakeShot={onTakeBilliardsShot}
        onCommitShot={onCommitBilliardsShot}
        onPassTurnTimeout={onPassBilliardsTurnTimeout}
        onFinishSpeedTimer={onFinishBilliardsSpeedTimer}
        onRestartGame={onRestartBilliardsGame}
        onReturnToLobby={onReturnToLobby}
      />
    );
  } else {
    const game = getGameById(room.selectedGameId);

    stageContent = (
    <motion.div
      initial={{ opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.985 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8"
    >
      {/* Selected Game Stage Card */}
      <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-[#0F1117]">
            <GameArtwork
              src={game.imageUrl}
              alt={`لعبة ${game.title}`}
              title={game.title}
              className="lg:h-full"
            />
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold tabular-nums">
                <span>غرفة {room.code}</span>
                <span aria-hidden="true">·</span>
                <span>{game.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{game.durationLabel}</span>
              </div>

              <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-white">
                {game.title}
              </h1>

              <p className="text-slate-300 text-base leading-relaxed">
                {game.description}
              </p>
            </div>

            {/* Rules Overview */}
            <div className="space-y-3 pt-4 border-t border-white/[0.07]">
              <h2 className="font-display font-bold text-base text-white">كيف تُلعب؟</h2>
              <ol className="space-y-2.5 text-sm text-slate-300 leading-relaxed">
                {game.howToPlay.map((step, index) => (
                  <li key={step} className="flex items-baseline gap-2.5">
                    <span className="font-mono text-xs font-bold text-red-400 tabular-nums shrink-0">
                      0{index + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Action Bar */}
            <div className="pt-4 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs sm:text-sm text-slate-400">
                هذه اللعبة غير متاحة حالياً — يمكن لصاحب الغرفة العودة لاختيار لعبة أخرى.
              </p>

              {isHost ? (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  disabled={isReturningToLobby}
                  onClick={() => void handleReturnToLobby()}
                  className="min-h-[48px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:opacity-60 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>{isReturningToLobby ? 'جاري الرجوع للوبي...' : 'رجوع للوبي'}</span>
                </motion.button>
              ) : (
                <span className="text-xs font-medium text-amber-300/90 whitespace-nowrap shrink-0">
                  يمكن لصاحب الغرفة إعادتكم للغرفة في أي وقت
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Active Players Strip */}
      <section
        aria-label="اللاعبون المشاركون في الجولة"
        className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-red-400" />
            <span>اللاعبون المشاركون</span>
          </h2>
          <span className="text-xs text-slate-400 tabular-nums">{safePlayers.length} لاعبين</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {safePlayers.map((player) => {
            const avatar = getAvatarById(player.avatarId);
            const playerIsHost = player.id === room.hostId;
            return (
              <div
                key={player.id}
                className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-[#0F1117] border border-white/[0.06]"
              >
                <div
                  className={`w-10 h-10 rounded-xl ${avatar.bgClass} flex items-center justify-center text-lg shrink-0`}
                  aria-hidden="true"
                >
                  {avatar.emoji}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-semibold text-white truncate">
                      {player.name}
                    </span>
                    {playerIsHost && (
                      <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </motion.div>
    );
  }

  return (
    <>
      {/* Subtle Non-Intrusive Floating Event Cue */}
      <AnimatePresence>
        {stageCue && (
          <motion.div
            key={stageCue.id}
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="fixed top-[72px] inset-x-0 z-40 flex justify-center px-4 pointer-events-none"
          >
            <div
              role="status"
              aria-live="polite"
              className={`px-4 py-2 rounded-2xl border shadow-xl backdrop-blur-md text-xs sm:text-sm font-display font-bold inline-flex items-center gap-2 ${
                stageCue.tone === 'urgent'
                  ? 'bg-rose-950/90 border-rose-400/55 text-rose-100 shadow-rose-950/40'
                  : stageCue.tone === 'buzz'
                    ? 'bg-sky-950/90 border-sky-400/50 text-sky-100 shadow-black/40'
                    : 'bg-[#15171E]/95 border-amber-400/60 text-amber-200 shadow-black/50'
              }`}
            >
              {stageCue.tone === 'urgent' ? (
                <Clock className="w-4 h-4 text-rose-300 shrink-0 animate-pulse" />
              ) : stageCue.tone === 'buzz' ? (
                <Bell className="w-4 h-4 text-sky-300 shrink-0" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              )}
              <span>{stageCue.text}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {isHost && !(room.selectedGameId === 'codenames' && room.codenamesGame) && (
        <div className="border-b border-white/[0.06] bg-[#0E1016]/80">
          <div
            className={`max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 ${
              room.selectedGameId === 'billiards'
                ? 'px-2.5 sm:px-6 py-1.5 sm:py-2.5'
                : 'px-3.5 sm:px-6 py-2.5 sm:py-3'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              {confirmReturnLobby ? (
                <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-[#15171E] border border-amber-400/45 p-1 shadow-md">
                  <span className="text-[11px] font-bold text-amber-200 px-2">
                    تأكيد إنهاء الجولة والرجوع للوبي؟
                  </span>
                  <button
                    type="button"
                    disabled={isReturningToLobby}
                    onClick={() => void handleReturnToLobby()}
                    className="min-h-[32px] px-3 rounded-lg bg-[#C81E2B] hover:bg-[#DC2626] text-white text-xs font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isReturningToLobby ? 'جاري...' : 'نعم، للوبي'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReturnLobby(false)}
                    className="min-h-[32px] px-2.5 rounded-lg bg-[#0F1117] text-slate-300 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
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
                  className={`${
                    room.selectedGameId === 'billiards'
                      ? 'min-h-[32px] sm:min-h-[38px] px-2.5 sm:px-3.5'
                      : 'min-h-[38px] px-3.5'
                  } rounded-xl bg-[#15171E] hover:bg-white/[0.08] border border-white/12 hover:border-red-500/45 text-xs font-semibold text-slate-200 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait`}
                >
                  <ArrowRight className="w-3.5 h-3.5 text-red-400 shrink-0" />
                  <span>{isReturningToLobby ? 'جاري الرجوع للوبي...' : 'رجوع للوبي'}</span>
                </button>
              )}
            </div>

            {safePlayers.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setConfirmModAction(null);
                  setKickModalOpen(true);
                }}
                className={`${
                  room.selectedGameId === 'billiards'
                    ? 'min-h-[32px] sm:min-h-[38px] px-2.5 sm:px-3.5'
                    : 'min-h-[38px] px-3.5'
                } rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  offlineHumans.length > 0
                    ? 'bg-rose-500/15 border-rose-400/45 text-rose-100 hover:bg-rose-500/25'
                    : 'bg-[#15171E] border-white/10 hover:border-red-500/45 text-slate-200 hover:text-red-200'
                }`}
              >
                {offlineHumans.length > 0 ? (
                  <WifiOff className="w-3.5 h-3.5 text-rose-300 shrink-0 animate-pulse" />
                ) : (
                  <Users className="w-3.5 h-3.5 text-red-400 shrink-0" />
                )}
                <span>إدارة اللاعبين ({safePlayers.length})</span>
                {offlineHumans.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-100 tabular-nums">
                    {offlineHumans.length} غير متصل
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {isHost && offlineHumans.length > 0 && (
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-2.5">
          <div
            role="status"
            className="rounded-2xl bg-rose-950/35 border border-rose-500/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <WifiOff className="w-4 h-4 text-rose-300 shrink-0 animate-pulse" />
              <div className="min-w-0 text-xs text-rose-100 leading-snug">
                <span className="font-bold">
                  غير متصل الآن ({offlineHumans.length}):{' '}
                </span>
                <span className="font-semibold text-rose-200">
                  {offlineHumans.map((p) => p.name).join('، ')}
                </span>
                <span className="hidden sm:inline text-rose-200/80">
                  {' '}
                  — يمكنه العودة لمكانه عبر الرابط أو يمكنك طرده الآن.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setConfirmModAction(null);
                setKickModalOpen(true);
              }}
              className="min-h-[32px] px-3 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              <UserX className="w-3.5 h-3.5" />
              <span>إدارة / طرد</span>
            </button>
          </div>
        </div>
      )}

      {stageContent}

      <AnimatePresence>
        {isHost && kickModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => {
              setKickModalOpen(false);
              setConfirmModAction(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-[#15171E] border border-white/10 p-5 space-y-4 shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-label="إدارة اللاعبين وطرد أو حظر لاعب"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-red-400" />
                    <h2 className="font-display font-bold text-base sm:text-lg text-white">
                      إدارة اللاعبين أثناء اللعب
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setKickModalOpen(false);
                      setConfirmModAction(null);
                    }}
                    aria-label="إغلاق"
                    className="min-h-[34px] min-w-[34px] rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  اللاعب غير المتصل يحتفظ بمكانه ونقاطه إذا عاد عبر الرابط، ويمكنك نقل الهوست أو الطرد المؤقت (60 ثانية) أو الحظر النهائي.
                </p>
              </div>

              <ul className="space-y-2 max-h-[60svh] overflow-y-auto pl-0.5">
                {safePlayers.map((player) => {
                  const avatar = getAvatarById(player.avatarId);
                  const isSelf = player.id === currentPlayerId;
                  const playerIsHost = player.id === room.hostId;
                  const isPermanentBot = Boolean(player.isBot) && !player.isTemporaryBot;
                  const isOfflineHuman =
                    !isPermanentBot && isPlayerOffline(player, presenceNowMs);
                  const offlineElapsedSec = isOfflineHuman
                    ? getOfflineElapsedSec(player, presenceNowMs)
                    : 0;
                  const isConfirming = confirmModAction?.playerId === player.id;
                  const confirmMode = isConfirming ? confirmModAction?.mode : null;

                  return (
                    <li
                      key={player.id}
                      className={`rounded-2xl border px-3 py-2.5 flex flex-col gap-2 ${
                        isOfflineHuman
                          ? 'bg-rose-950/20 border-rose-500/45'
                          : 'bg-[#0F1117] border-white/[0.07]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 min-w-0">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div
                            className={`relative w-9 h-9 rounded-xl ${avatar.bgClass} flex items-center justify-center text-lg shrink-0 ${
                              isOfflineHuman ? 'opacity-65 grayscale-[35%]' : ''
                            }`}
                            aria-hidden="true"
                          >
                            {avatar.emoji}
                            {!isPermanentBot && (
                              <span
                                className={`absolute -bottom-0.5 -left-0.5 w-3 h-3 rounded-full ring-2 ring-[#0F1117] ${
                                  isOfflineHuman
                                    ? 'bg-rose-500 animate-pulse'
                                    : 'bg-emerald-400'
                                }`}
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-sm font-bold text-white truncate">
                                {player.name}
                              </span>
                              {playerIsHost && (
                                <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              )}
                              {isPermanentBot && (
                                <Bot className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                              )}
                            </div>
                            <span
                              className={`text-[11px] flex flex-wrap items-center gap-1 tabular-nums leading-snug ${
                                isOfflineHuman ? 'text-rose-300 font-semibold' : 'text-slate-400'
                              }`}
                            >
                              {isOfflineHuman ? (
                                <>
                                  <WifiOff className="w-3 h-3 shrink-0" />
                                  <span>
                                    غير متصل · {formatOfflineDurationArabic(offlineElapsedSec)}
                                    {player.isTemporaryBot ? ' · بوت بديل مؤقت' : ''}
                                  </span>
                                </>
                              ) : isSelf ? (
                                'أنت (الهوست)'
                              ) : isPermanentBot ? (
                                'بوت'
                              ) : (
                                'متصل · لاعب مشارك'
                              )}
                            </span>
                          </div>
                        </div>

                        {!isSelf && !isConfirming && (
                          isPermanentBot ? (
                            <div className="flex items-center justify-end w-full sm:w-auto sm:shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmModAction({ playerId: player.id, mode: 'kick' })
                                }
                                className="min-h-[32px] px-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 hover:bg-rose-500/25 text-rose-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                              >
                                <UserX className="w-3.5 h-3.5 shrink-0" />
                                <span>إزالة</span>
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-end gap-1.5 w-full sm:w-auto sm:shrink-0">
                              {!isOfflineHuman && !player.isTemporaryBot && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmModAction({
                                      playerId: player.id,
                                      mode: 'transfer-host',
                                    })
                                  }
                                  title="نقل صلاحية الهوست لهذا اللاعب"
                                  className="min-h-[32px] px-2.5 rounded-xl bg-amber-400/15 border border-amber-400/40 hover:bg-amber-400/25 text-amber-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                                >
                                  <Crown className="w-3.5 h-3.5 shrink-0" />
                                  <span>نقل الهوست</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmModAction({ playerId: player.id, mode: 'kick' })
                                }
                                title="طرد مؤقت (60 ثانية)"
                                className={`min-h-[32px] px-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                  isOfflineHuman
                                    ? 'bg-[#C81E2B] hover:bg-[#DC2626] border-rose-400/50 text-white'
                                    : 'bg-amber-400/12 border-amber-400/35 hover:bg-amber-400/22 text-amber-200'
                                }`}
                              >
                                <UserX className="w-3.5 h-3.5 shrink-0" />
                                <span>طرد</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmModAction({ playerId: player.id, mode: 'ban' })
                                }
                                title="حظر نهائي من الغرفة"
                                className="min-h-[32px] px-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 hover:bg-rose-500/25 text-rose-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                              >
                                <Ban className="w-3.5 h-3.5 shrink-0" />
                                <span>حظر</span>
                              </button>
                            </div>
                          )
                        )}
                      </div>

                      {!isSelf && isConfirming && confirmMode && (
                        <div className="pt-2 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`text-[11px] font-bold ${
                              confirmMode === 'ban'
                                ? 'text-rose-200'
                                : confirmMode === 'transfer-host'
                                  ? 'text-amber-300'
                                  : 'text-amber-200'
                            }`}
                          >
                            {isPermanentBot
                              ? 'إزالة البوت من الغرفة؟'
                              : confirmMode === 'transfer-host'
                                ? `نقل صلاحية صاحب الغرفة (الهوست) إلى ${player.name}؟`
                                : confirmMode === 'ban'
                                  ? 'حظر نهائي طوال عمر الغرفة؟'
                                  : 'طرد مؤقت (يمكنه العودة بعد 60ث)؟'}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                if (confirmMode === 'transfer-host') {
                                  await onTransferHost(player.id);
                                  setConfirmModAction(null);
                                  setKickModalOpen(false);
                                  return;
                                }
                                if (confirmMode === 'ban') {
                                  await onBanPlayer(player.id);
                                } else {
                                  await onKickPlayer(player.id);
                                }
                                setConfirmModAction(null);
                              }}
                              className={`min-h-[30px] px-3 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                                confirmMode === 'transfer-host'
                                  ? 'bg-amber-500 hover:bg-amber-400 text-[#0B0C10]'
                                  : confirmMode === 'ban'
                                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                                    : 'bg-[#C81E2B] hover:bg-[#DC2626] text-white'
                              }`}
                            >
                              {isPermanentBot
                                ? 'تأكيد الإزالة'
                                : confirmMode === 'transfer-host'
                                  ? 'تأكيد النقل'
                                  : confirmMode === 'ban'
                                    ? 'تأكيد الحظر'
                                    : 'تأكيد الطرد'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmModAction(null)}
                              className="min-h-[30px] px-2.5 rounded-xl bg-[#15171E] text-slate-300 hover:text-white text-xs font-semibold cursor-pointer transition-colors"
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
