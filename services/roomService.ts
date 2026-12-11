import {
  get,
  onDisconnect,
  onValue,
  ref,
  remove,
  runTransaction,
  serverTimestamp,
  set,
  update,
  type Database,
} from 'firebase/database';
import {
  AVATARS,
  DEMO_ARABIC_NAMES,
  isAvatarTakenInRoom,
  pickUnusedAvatarId,
} from '../data/avatars';
import {
  DESKTOP_HOST_DISCONNECT_TIMEOUT_MS,
  DESKTOP_STALE_HEARTBEAT_MS,
  HOST_DISCONNECT_TIMEOUT_MS,
  MOBILE_GRACE_PERIOD_MS,
  MOBILE_HOST_DISCONNECT_TIMEOUT_MS,
  MOBILE_STALE_HEARTBEAT_MS,
  PRESENCE_GRACE_PERIOD_MS,
  PRESENCE_HEARTBEAT_INTERVAL_MS,
  PRESENCE_STALE_HEARTBEAT_MS,
  PRESENCE_TEMP_BOT_TAKEOVER_MS,
  detectClientDeviceType,
  formatOfflineDurationArabic,
  getHostDisconnectTimeoutMs,
  getMobileAwaySinceMs,
  getOfflineElapsedSec,
  getPlayerDeviceType,
  getStaleHeartbeatMs,
  getSyncedServerNow,
  isHostDisconnected,
  isPlayerOffline,
  setSyncedServerTimeOffset,
} from '../lib/playerPresence';
import { DEFAULT_BARA_SETTINGS } from '../data/baraWords';
import { DEFAULT_DRAW_SETTINGS, DRAW_WORDS } from '../data/drawWords';
import { DEFAULT_GAME_ID } from '../data/games';
import {
  DEFAULT_MEEN_SETTINGS,
  normalizeMeenCategoryId,
} from '../data/meenQuestions';
import {
  DEFAULT_TELEPHONE_SETTINGS,
  pickRandomTelephonePrompt,
} from '../data/telephonePrompts';
import {
  DEFAULT_WYR_SETTINGS,
  normalizeWyrCategoryId,
} from '../data/wyrQuestions';
import { DEFAULT_LETTER_SETTINGS } from '../data/letterCategories';
import { DEFAULT_SNAKES_SETTINGS } from '../data/snakesLaddersBoard';
import { DEFAULT_BANK_SETTINGS } from '../data/bankBoard';
import { DEFAULT_IKHDAAHOM_SETTINGS } from '../data/ikhdaahomQuestions';
import { DEFAULT_MEEN_ELAQRAB_SETTINGS } from '../data/meenElaqrabQuestions';
import {
  normalizeSharedConcreteCategoryId,
  normalizeSharedQuizCategoryId,
} from '../data/quizCategories';
import {
  DEFAULT_WHO_AM_I_SETTINGS,
  normalizeWhoAmICategoryId,
  normalizeWhoAmIConcreteCategoryId,
  WHO_AM_I_CHARACTERS,
} from '../data/whoAmICharacters';
import {
  DEFAULT_MAZAD_SETTINGS,
  MAZAD_PROMPTS,
} from '../data/mazadPrompts';
import {
  DEFAULT_BUZZER_SETTINGS,
  DEFAULT_TRIVIA_SETTINGS,
  TRIVIA_QUESTIONS,
} from '../data/triviaQuestions';
import { BELL_PUBLIC_QUESTIONS } from '../data/bellQuestions';
import {
  DEFAULT_FLAGS_SETTINGS,
  FLAGS_BANK,
  normalizeFlagsAnswerMode,
  normalizeFlagsCategoryId,
} from '../data/flagsData';
import {
  DEFAULT_PROVERBS_SETTINGS,
  normalizeProverbsAnswerMode,
  normalizeProverbsCategoryId,
  PROVERBS_BANK,
} from '../data/proverbsData';
import { DEFAULT_ROYAL_RUMBLE_SETTINGS } from '../data/royalRumbleData';
import { DEFAULT_WORD_RUSH_SETTINGS } from '../data/wordRushData';
import { DEFAULT_REVERSED_WORDS_SETTINGS } from '../data/reversedWordsData';
import { normalizeAutoAdvanceSec } from '../lib/autoAdvance';
import {
  createNextBaraRoundPatch,
  haveAllPlayersVoted,
  resolveOutsiderGuessTransition,
  resolveVotingTransition,
} from '../lib/baraEngine';
import {
  applyCodenamesClue,
  applyCodenamesEndTurn,
  applyCodenamesGuess,
  buildBalancedAssignments,
  createCodenamesPlayingPatch,
  createCodenamesTeamSetupState,
  isTeamSpymaster,
  normalizeCodenamesSettings,
  sanitizeAssignments,
  teamHasRealOperative,
  updatePlayerAssignment,
} from '../lib/codenamesEngine';
import {
  applyChooseDrawWord,
  applyDrawGuess,
  applyEndDrawTurn,
  applyNextDrawTurn,
  buildDemoSketchStrokes,
  createDrawGamePatch,
} from '../lib/drawEngine';
import { getFirebaseDatabase } from '../lib/firebaseConfig';
import {
  advanceMeenRoundState,
  createMeenGamePatch,
  haveAllActiveMeenPlayersVoted,
  MEEN_SKIP_VOTE_VALUE,
  resolveMeenRoundReveal,
  skipMeenRoundState,
} from '../lib/meenEngine';
import {
  applySingleBotTick,
  createBotPlayerRecord,
  isAutomatedPlayer,
} from '../lib/botEngine';
import {
  applyTelephoneAwardVote,
  applyTelephoneDrawingSubmission,
  applyTelephoneTextSubmission,
  buildDemoTelephoneDrawingStrokes,
  createTelephoneGamePatch,
  finalizeCurrentTelephoneStep,
  getTelephoneStepType,
  haveAllActivePlayersSubmitted,
  resolveTelephoneAwards,
} from '../lib/telephoneEngine';
import {
  advanceWyrRoundState,
  appendCustomWyrQuestionToRoom,
  createWyrGamePatch,
  haveAllActiveWyrPlayersVoted,
  resolveWyrRoundReveal,
} from '../lib/wyrEngine';
import {
  advanceLetterToNextRound,
  applyLetterSubmission,
  computeNextDuplicateAnswersForHostToggle,
  computeNextRejectedAnswersForHostToggle,
  createLetterGamePatch,
  doesAnswerMatchLetter,
  finalizeLetterReviewToResults,
  finalizeLetterWritingPhase,
  haveAllActiveLetterPlayersSubmitted,
  stopLetterBusPhase,
} from '../lib/letterEngine';
import {
  applySnakesLaddersRoll,
  createSnakesGamePatch,
} from '../lib/snakesLaddersEngine';
import {
  applyBankBankruptcy,
  applyBankBuildProperty,
  applyBankBuyProperty,
  applyBankCancelTrade,
  applyBankEndTurn,
  applyBankPayBail,
  applyBankProposeTrade,
  applyBankRespondTrade,
  applyBankRoll,
  applyBankSellBuilding,
  applyBankToggleMortgage,
  createBankGamePatch,
} from '../lib/bankEngine';
import {
  applyLudoMovePiece,
  applyLudoRoll,
  createLudoGamePatch,
} from '../lib/ludoEngine';
import {
  applyDominoDraw,
  applyDominoPass,
  applyDominoPlay,
  createDominoGamePatch,
  DEFAULT_DOMINO_SETTINGS,
} from '../lib/dominoEngine';
import {
  applyShayebDraw,
  applyShayebDropPair,
  createShayebGamePatch,
} from '../lib/shayebEngine';
import {
  applySpadesBid,
  applySpadesPlayCard,
  createSpadesGamePatch,
  DEFAULT_SPADES_SETTINGS,
} from '../lib/spadesEngine';
import {
  advanceIkhdaahomRound,
  applyIkhdaahomBluffSubmission,
  applyIkhdaahomVote,
  createIkhdaahomGamePatch,
  haveAllActiveIkhdaahomBluffsSubmitted,
  haveAllActiveIkhdaahomVotesCast,
  resolveIkhdaahomRound,
  transitionIkhdaahomToVoting,
} from '../lib/ikhdaahomEngine';
import {
  applyMafiaDayVote,
  applyMafiaNightAction,
  createMafiaGamePatch,
  DEFAULT_MAFIA_SETTINGS,
  haveAllActiveNightRolesActed,
  haveAllAliveDayPlayersVoted,
  resolveMafiaDayTransition,
  resolveMafiaNightTransition,
  transitionMafiaToNextNight,
} from '../lib/mafiaEngine';
import {
  advanceMeenElaqrabRound,
  applyMeenElaqrabGuess,
  createMeenElaqrabGamePatch,
  haveAllActiveMeenElaqrabPlayersGuessed,
  MEEN_ELAQRAB_MAX_PLAYERS,
  resolveMeenElaqrabRound,
} from '../lib/meenElaqrabEngine';
import {
  advanceWhoAmITurn,
  applyWhoAmIAnswerQuestion,
  applyWhoAmIAskQuestion,
  applyWhoAmIChatMessage,
  applyWhoAmIGuess,
  applyWhoAmIRevealHint,
  canActorControlWhoAmITurn,
  createWhoAmIGamePatch,
  finalizeWhoAmITurn,
  WHO_AM_I_MAX_HINTS,
} from '../lib/whoAmIEngine';
import {
  applyMazadAnswerSubmission,
  applyMazadBid,
  applyMazadPass,
  applyMazadToggleAnswerRejection,
  applyNextMazadRound,
  createMazadGamePatch,
  resolveMazadRound,
  transitionFromMazadProving,
  transitionMazadToProving,
} from '../lib/mazadEngine';
import {
  applyNextTriviaRound,
  applyTriviaAnswer,
  createTriviaGamePatch,
  resolveTriviaRound,
} from '../lib/triviaEngine';
import {
  applyBuzzerAnswer,
  applyBuzzerHostJudgeAttempt,
  applyBuzzerPress,
  applyBuzzerTimeout,
  applyNextBuzzerRound,
  createBuzzerGamePatch,
} from '../lib/buzzerEngine';
import {
  applyFlagsAnswer,
  applyFlagsHostAdjustEntry,
  applyNextFlagsRound,
  createFlagsGamePatch,
  resolveFlagsRound,
} from '../lib/flagsEngine';
import {
  applyNextProverbsRound,
  applyProverbsAnswer,
  applyProverbsHostAdjustEntry,
  createProverbsGamePatch,
  resolveProverbsRound,
} from '../lib/proverbsEngine';
import {
  applyRoyalRumbleAnswer,
  applyRoyalRumbleHostJudge,
  buildRoyalRumbleNextRoundPatch,
  createRoyalRumbleGamePatch,
  normalizeRoyalRumbleGame,
  normalizeRoyalRumbleSettings,
  resolveRoyalRumbleRound,
} from '../lib/royalRumbleEngine';
import {
  applyAddWordRushWord,
  applyBulkWordRushPlayerWords,
  applyEndWordRushWriting,
  applyFinalizeWordRushRound,
  applyNextWordRushRound,
  applyRemoveWordRushWord,
  applyStartWordRushLetterRound,
  applyToggleWordRushWordApproval,
  createWordRushGamePatch,
  normalizeWordRushGame,
  normalizeWordRushSettings,
} from '../lib/wordRushEngine';
import {
  applyNextReversedWordsRound,
  applyReversedWordsGuess,
  createReversedWordsGamePatch,
  normalizeReversedWordsGame,
  normalizeReversedWordsSettings,
  resolveReversedWordsRound,
} from '../lib/reversedWordsEngine';
import {
  applyBilliardsCueBallPlacement,
  applyBilliardsShotCommit,
  applyBilliardsShotStart,
  applyBilliardsTeamAssignment,
  applyBilliardsTurnTimeout,
  createBilliardsGamePatch,
  DEFAULT_BILLIARDS_SETTINGS,
  getBilliardsMaxPlayers,
  getBilliardsMinPlayers,
  normalizeBilliardsGame,
  normalizeBilliardsSettings,
  resolveBilliardsSpeedTimeout,
} from '../lib/billiardsEngine';

function getRoomMaxPlayersLimit(
  room: Pick<RoomState, 'selectedGameId' | 'billiardsSettings'>,
): number {
  if (room.selectedGameId === 'billiards') {
    return getBilliardsMaxPlayers(room.billiardsSettings);
  }
  return MEEN_ELAQRAB_MAX_PLAYERS;
}

function getRoomFullErrorForLimit(
  room: Pick<RoomState, 'selectedGameId' | 'billiardsSettings'>,
): string {
  if (room.selectedGameId === 'billiards') {
    return room.billiardsSettings?.playFormat === 'teams'
      ? 'الحد الأقصى في بلياردو التيم (٢ ضد ٢) هو ٤ لاعبين.'
      : 'الحد الأقصى في البلياردو الفردي (١ ضد ١) هو لاعبان فقط.';
  }
  return 'الغرفة ممتلئة حالياً (الحد الأقصى ١٦ لاعباً).';
}

function assertBilliardsMatchPlayerCount(room: RoomState): void {
  if (room.selectedGameId !== 'billiards') return;
  const minP = getBilliardsMinPlayers(room.billiardsSettings);
  const maxP = getBilliardsMaxPlayers(room.billiardsSettings);
  const count = Object.keys(room.players ?? {}).length;
  if (count < minP) {
    throw new Error(
      room.billiardsSettings?.playFormat === 'teams'
        ? 'تحتاج لعبة البلياردو في وضع التيم إلى ٤ لاعبين (٢ ضد ٢).'
        : 'تحتاج لعبة البلياردو إلى لاعبين اثنين للبدء.',
    );
  }
  if (count > maxP) {
    throw new Error(
      room.billiardsSettings?.playFormat === 'teams'
        ? 'الحد الأقصى في وضع التيم هو ٤ لاعبين فقط.'
        : 'الحد الأقصى في البلياردو الفردي (١ ضد ١) هو لاعبان فقط.',
    );
  }
}
import { sanitizeActiveGamesAfterPlayerRemoval } from '../lib/kickRecovery';
import {
  formatTempBotName,
  normalizePlayerName,
  stripTempBotSuffix,
} from '../lib/playerName';
import { normalizeQuizDifficulty } from '../lib/quizDifficulty';
import {
  clearLocalUsedBuzzerForRoom,
  clearLocalUsedClosestForRoom,
  clearLocalUsedFlagsForRoom,
  clearLocalUsedMeenForRoom,
  clearLocalUsedProverbsForRoom,
  clearLocalUsedReversedWordsForRoom,
  clearLocalUsedTriviaForRoom,
  clearLocalUsedWhoAmIForRoom,
  clearLocalUsedWyrForRoom,
  normalizeUsedQuizPromptsMap,
  readLocalUsedQuizPrompts,
  writeLocalUsedTriviaIdsForRoom,
} from '../lib/quizDedupe';
import type {
  BankGameState,
  BankLogEntry,
  BankPropertyState,
  BankSettings,
  BankTradeOffer,
  BaraGameState,
  BaraSettings,
  BilliardsSettings,
  BilliardsTeamId,
  BotDifficulty,
  BuzzerAttemptEntry,
  BuzzerGameState,
  BuzzerQuestion,
  BuzzerQuestionType,
  BuzzerSettings,
  CodenamesGameState,
  CodenamesRole,
  CodenamesSettings,
  CodenamesTeam,
  DominoGameState,
  DominoPlacedTile,
  DominoSettings,
  DominoSide,
  DominoTile,
  DrawGameState,
  DrawSettings,
  DrawStroke,
  FlagsGameState,
  FlagsQuestion,
  FlagsRoundEntry,
  FlagsSettings,
  GameId,
  HostTransferEvent,
  IkhdaahomGameState,
  IkhdaahomOption,
  IkhdaahomQuestion,
  IkhdaahomSettings,
  LetterCategory,
  LetterGameState,
  LetterSettings,
  LudoColor,
  LudoGameState,
  MafiaGameState,
  MafiaSettings,
  MazadBidEntry,
  MazadGameState,
  MazadPrompt,
  MazadSettings,
  MazadSubmittedAnswer,
  MeenElaqrabEntry,
  MeenElaqrabGameState,
  MeenElaqrabQuestion,
  MeenElaqrabSettings,
  MeenGameState,
  MeenSettings,
  Player,
  PlayerDeviceType,
  ProverbsGameState,
  ProverbsQuestion,
  ProverbsRoundEntry,
  ProverbsSettings,
  ReversedWordsSettings,
  RoomChatMessage,
  RoomService,
  RoomState,
  RoyalRumbleJudgeAction,
  RoyalRumbleSettings,
  ShayebCard,
  ShayebGameState,
  SnakesLaddersGameState,
  SnakesLaddersSettings,
  SpadesCard,
  SpadesGameState,
  SpadesPlay,
  SpadesSettings,
  SpadesTeamRoundBreakdown,
  TelephoneChain,
  TelephoneEntry,
  TelephoneGameState,
  TelephoneSettings,
  TriviaGameState,
  TriviaQuestion,
  TriviaRoundEntry,
  TriviaSettings,
  WhoAmIAnswerValue,
  WhoAmICharacter,
  WhoAmIChatMessage,
  WhoAmIGameState,
  WhoAmIGuessEntry,
  WhoAmIQuestionEntry,
  WhoAmISettings,
  WordRushSettings,
  WyrChoice,
  WyrGameState,
  WyrQuestion,
  WyrSettings,
} from '../types/game';

/** Unambiguous 4-character alphabet (omits O/0 and I/1 to avoid voice confusion) */
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    const idx = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export {
  DESKTOP_HOST_DISCONNECT_TIMEOUT_MS,
  DESKTOP_STALE_HEARTBEAT_MS,
  HOST_DISCONNECT_TIMEOUT_MS,
  MOBILE_GRACE_PERIOD_MS,
  MOBILE_HOST_DISCONNECT_TIMEOUT_MS,
  MOBILE_STALE_HEARTBEAT_MS,
  PRESENCE_GRACE_PERIOD_MS,
  PRESENCE_HEARTBEAT_INTERVAL_MS,
  PRESENCE_STALE_HEARTBEAT_MS,
  PRESENCE_TEMP_BOT_TAKEOVER_MS,
  detectClientDeviceType,
  formatOfflineDurationArabic,
  getHostDisconnectTimeoutMs,
  getMobileAwaySinceMs,
  getOfflineElapsedSec,
  getPlayerDeviceType,
  getStaleHeartbeatMs,
  getSyncedServerNow,
  isHostDisconnected,
  isPlayerOffline,
};
export const KICK_COOLDOWN_MS = 60_000;
export const MAX_ROOM_CHAT_MESSAGES = 80;
export const MAX_ROOM_CHAT_LENGTH = 200;

/** Games whose turn/team/board structure requires keeping the seat occupied by a bot if a human leaves mid-game */
const NON_DROPPABLE_MIDGAME_IDS = new Set<GameId>([
  'bank-alhaz',
  'ludo',
  'domino',
  'shayeb',
  'spades',
  'snakes-ladders',
  'bara-elsalfa',
  'mafia',
  'codenames',
  'telephone',
  'draw-guess',
  'billiards',
]);

function shouldReplaceLeaverWithBotInActiveGame(room: RoomState): boolean {
  return room.status === 'playing' && NON_DROPPABLE_MIDGAME_IDS.has(room.selectedGameId);
}

function buildReplacedMidgameBot(
  player: Player,
  now = Date.now(),
  clearDeviceBinding = false,
): Player {
  const botRecord = buildTemporaryBotRecord(player, now);
  if (!clearDeviceBinding) return botRecord;
  const { deviceId: _deviceId, sessionId: _sessionId, ...detachedBot } = botRecord;
  return detachedBot;
}

function filterOnlineLobbyPlayersForMatchStart(
  room: RoomState,
  nowMs = Date.now(),
): {
  roomForStart: RoomState;
  excludedIds: string[];
  activePlayers: Record<string, Player>;
  activeScores: Record<string, number>;
} {
  const activePlayers: Record<string, Player> = {};
  const excludedIds: string[] = [];

  for (const [id, player] of Object.entries(room.players)) {
    if (!player) continue;
    // Strip any stale temporary bots from lobby
    if (player.isTemporaryBot) {
      excludedIds.push(id);
      continue;
    }
    // Always keep permanent bots and the host starting the match
    if (player.isBot || id === room.hostId) {
      activePlayers[id] = player;
      continue;
    }
    if (isPlayerOffline(player, nowMs)) {
      excludedIds.push(id);
      continue;
    }
    activePlayers[id] = player;
  }

  if (excludedIds.length === 0) {
    return {
      roomForStart: room,
      excludedIds,
      activePlayers: room.players,
      activeScores: room.scores ?? {},
    };
  }

  const activeScores: Record<string, number> = {};
  for (const [id, score] of Object.entries(room.scores ?? {})) {
    if (activePlayers[id]) {
      activeScores[id] = score;
    }
  }
  for (const id of Object.keys(activePlayers)) {
    if (typeof activeScores[id] !== 'number') {
      activeScores[id] = 0;
    }
  }

  return {
    roomForStart: {
      ...room,
      players: activePlayers,
      scores: activeScores,
    },
    excludedIds,
    activePlayers,
    activeScores,
  };
}

function normalizeChatMessages(raw: unknown): RoomChatMessage[] {
  const list: unknown[] = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];

  const cleaned: RoomChatMessage[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const msg = item as Partial<RoomChatMessage>;
    const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, MAX_ROOM_CHAT_LENGTH) : '';
    const playerId = typeof msg.playerId === 'string' ? msg.playerId.trim() : '';
    const id = typeof msg.id === 'string' ? msg.id.trim() : '';
    if (!text || !playerId || !id) continue;
    cleaned.push({
      id,
      playerId,
      senderName:
        typeof msg.senderName === 'string' && msg.senderName.trim()
          ? msg.senderName.trim()
          : 'لاعب',
      senderAvatarId:
        typeof msg.senderAvatarId === 'string' && msg.senderAvatarId.trim()
          ? msg.senderAvatarId.trim()
          : AVATARS[0]?.id ?? 'av-1',
      text,
      createdAt: typeof msg.createdAt === 'number' && Number.isFinite(msg.createdAt) ? msg.createdAt : 0,
    });
  }

  cleaned.sort((a, b) => a.createdAt - b.createdAt);
  return cleaned.slice(-MAX_ROOM_CHAT_MESSAGES);
}

export function getKickCooldownRemainingSec(
  room: Pick<RoomState, 'kickedPlayerIds' | 'kickedDeviceIds'>,
  playerId?: string,
  deviceId?: string,
  now = Date.now(),
): number {
  const kickedById = playerId ? room.kickedPlayerIds?.[playerId] : undefined;
  const kickedByDev = deviceId ? room.kickedDeviceIds?.[deviceId] : undefined;
  const latestKickAt = Math.max(
    typeof kickedById === 'number' ? kickedById : 0,
    typeof kickedByDev === 'number' ? kickedByDev : 0,
  );
  if (!latestKickAt) return 0;
  const remainingMs = KICK_COOLDOWN_MS - (now - latestKickAt);
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

export function isPlayerBannedFromRoom(
  room: Pick<RoomState, 'bannedPlayerIds' | 'bannedDeviceIds'>,
  playerId?: string,
  deviceId?: string,
): boolean {
  return Boolean(
    (playerId && room.bannedPlayerIds?.[playerId]) ||
      (deviceId && room.bannedDeviceIds?.[deviceId]),
  );
}

function getNextConnectedHostId(
  players: Record<string, Player>,
  excludeId: string,
  now = Date.now(),
): string | null {
  const connectedHumans = Object.values(players)
    .filter(
      (p) =>
        p.id !== excludeId &&
        !isAutomatedPlayer(p) &&
        !isPlayerOffline(p, now),
    )
    .sort((a, b) => a.joinedAt - b.joinedAt);
  return connectedHumans[0]?.id ?? null;
}

function getNextHostId(
  players: Record<string, Player>,
  excludeId: string,
  now = Date.now(),
): string | null {
  const connected = getNextConnectedHostId(players, excludeId, now);
  if (connected) {
    return connected;
  }
  const lobbyDisconnectedHumans = Object.values(players)
    .filter((p) => p.id !== excludeId && !isAutomatedPlayer(p))
    .sort((a, b) => a.joinedAt - b.joinedAt);
  if (lobbyDisconnectedHumans[0]?.id) {
    return lobbyDisconnectedHumans[0].id;
  }
  const temporaryDisconnectedHumans = Object.values(players)
    .filter((p) => p.id !== excludeId && Boolean(p.isTemporaryBot))
    .sort((a, b) => a.joinedAt - b.joinedAt);
  return temporaryDisconnectedHumans[0]?.id ?? null;
}

function buildHostTransferEvent(
  previousHost: Player | undefined,
  newHost: Player | undefined,
  newHostId: string,
  reason: 'left' | 'timeout' | 'manual',
): HostTransferEvent {
  const now = Date.now();
  return {
    id: `ht_${now}_${Math.random().toString(36).slice(2, 6)}`,
    previousHostName:
      stripTempBotSuffix(previousHost?.originalName || previousHost?.name || '') ||
      'صاحب الغرفة',
    newHostId,
    newHostName:
      stripTempBotSuffix(newHost?.originalName || newHost?.name || '') || 'لاعب',
    reason,
    timestamp: now,
  };
}

function applyHostTimeoutFailover(
  room: RoomState,
  nowMs: number,
): { nextRoom: RoomState; removedHostId: string | null } | null {
  const players = room.players;
  const previousHostId = room.hostId;
  const curHost = previousHostId ? players[previousHostId] : undefined;

  const hostMissingOrPermanentBot =
    !curHost || (Boolean(curHost.isBot) && !curHost.isTemporaryBot);
  const hostDisconnected = Boolean(curHost && isHostDisconnected(curHost, nowMs));

  if (!hostMissingOrPermanentBot && !hostDisconnected) {
    return null;
  }

  if (!hostMissingOrPermanentBot && curHost) {
    const hostTimeoutMs = getHostDisconnectTimeoutMs(curHost);
    const awaySince =
      getPlayerDeviceType(curHost) === 'mobile'
        ? getMobileAwaySinceMs(curHost)
        : typeof curHost.disconnectedAt === 'number'
          ? curHost.disconnectedAt
          : typeof curHost.lastSeen === 'number'
            ? curHost.lastSeen
            : null;
    const elapsedMs =
      awaySince !== null ? Math.max(0, nowMs - awaySince) : hostTimeoutMs;
    if (elapsedMs < hostTimeoutMs - 50) {
      return null;
    }
  }

  const nextHostId =
    getNextConnectedHostId(players, previousHostId, nowMs) ??
    (hostMissingOrPermanentBot ? getNextHostId(players, previousHostId, nowMs) : null);
  if (!nextHostId || nextHostId === previousHostId) {
    return null;
  }

  const reason: 'left' | 'timeout' = hostMissingOrPermanentBot ? 'left' : 'timeout';
  const updatedPlayers: Record<string, Player> = { ...players };
  let removedHostId: string | null = null;

  // Permanently remove the disconnected host from players once the 10s timeout expires
  // without sending any room-termination signal so remaining players keep playing seamlessly.
  if (previousHostId && updatedPlayers[previousHostId]) {
    delete updatedPlayers[previousHostId];
    removedHostId = previousHostId;
  }

  if (updatedPlayers[nextHostId]) {
    const { disconnectedAt: _drop, ...promotedRest } = updatedPlayers[nextHostId];
    updatedPlayers[nextHostId] = {
      ...promotedRest,
      isOnline: true,
      isConnected: true,
      status: 'connected',
      lastSeen: Math.max(promotedRest.lastSeen ?? 0, nowMs),
    };
  }

  const nextScores: Record<string, number> = { ...(room.scores ?? {}) };
  if (removedHostId) {
    delete nextScores[removedHostId];
  }

  let nextBilliardsSettings = room.billiardsSettings;
  if (
    removedHostId &&
    nextBilliardsSettings?.teamAssignments &&
    nextBilliardsSettings.teamAssignments[removedHostId]
  ) {
    const nextTeams = { ...nextBilliardsSettings.teamAssignments };
    delete nextTeams[removedHostId];
    nextBilliardsSettings = {
      ...nextBilliardsSettings,
      teamAssignments: nextTeams,
    };
  }

  const baseNextRoom: RoomState = {
    ...room,
    players: updatedPlayers,
    ...(nextBilliardsSettings ? { billiardsSettings: nextBilliardsSettings } : {}),
    hostId: nextHostId,
    hostTransferEvent: buildHostTransferEvent(
      curHost,
      updatedPlayers[nextHostId],
      nextHostId,
      reason,
    ),
    scores: nextScores,
    updatedAt: nowMs,
  };

  if (removedHostId && room.status === 'playing') {
    const recoveryPatch = sanitizeActiveGamesAfterPlayerRemoval(
      baseNextRoom,
      removedHostId,
    );
    const { scores: recoveryScores, ...otherRecoveryPatch } = recoveryPatch;
    const mergedScores: Record<string, number> = { ...nextScores };
    if (recoveryScores) {
      for (const [sid, val] of Object.entries(recoveryScores)) {
        if (updatedPlayers[sid]) {
          mergedScores[sid] = val;
        }
      }
    }
    delete mergedScores[removedHostId];
    return {
      nextRoom: {
        ...baseNextRoom,
        ...otherRecoveryPatch,
        scores: mergedScores,
        updatedAt: nowMs,
      },
      removedHostId,
    };
  }

  return {
    nextRoom: baseNextRoom,
    removedHostId,
  };
}

function buildTemporaryBotRecord(player: Player, now = Date.now()): Player {
  const baseName = stripTempBotSuffix(player.originalName ?? player.name) || 'لاعب';
  return {
    ...player,
    originalName: baseName,
    name: formatTempBotName(baseName),
    isBot: true,
    isTemporaryBot: true,
    botDifficulty: 'medium',
    isOnline: false,
    isConnected: false,
    status: 'disconnected',
    disconnectedAt: player.disconnectedAt ?? now,
  };
}

function restorePlayerFromTemporaryBot(
  existingPlayer: Player,
  incomingPlayer: Player,
  now = Date.now(),
): Player {
  const cleanName = stripTempBotSuffix(
    incomingPlayer.name || existingPlayer.originalName || existingPlayer.name,
  );
  return {
    id: existingPlayer.id,
    name: cleanName || 'لاعب',
    avatarId: incomingPlayer.avatarId || existingPlayer.avatarId,
    joinedAt: existingPlayer.joinedAt,
    deviceId: incomingPlayer.deviceId ?? existingPlayer.deviceId,
    sessionId: incomingPlayer.sessionId ?? existingPlayer.sessionId,
    deviceType: incomingPlayer.deviceType ?? existingPlayer.deviceType,
    isBot: false,
    isTemporaryBot: false,
    isOnline: true,
    isConnected: true,
    status: 'connected',
    lastSeen: now,
  };
}

function stripTemporaryBots(players: Record<string, Player>): Record<string, Player> {
  const cleaned: Record<string, Player> = {};
  for (const [id, p] of Object.entries(players)) {
    if (!p?.isTemporaryBot) {
      cleaned[id] = p;
    }
  }
  return cleaned;
}

const STALE_BOT_ONLY_LOBBY_TTL_MS = 60 * 1000;
const STALE_BOT_ONLY_PLAYING_TTL_MS = 15 * 60 * 1000;
const STALE_LOBBY_TTL_MS = 6 * 60 * 60 * 1000;
const STALE_ROOM_TTL_MS = 12 * 60 * 60 * 1000;
const STALE_CLEANUP_THROTTLE_MS = 2 * 60 * 1000;
const MAX_STALE_CLEANUP_BATCH = 25;

export function isRoomStale(roomRaw: unknown, now = Date.now()): boolean {
  if (!roomRaw || typeof roomRaw !== 'object') return true;
  const r = roomRaw as Partial<RoomState>;
  const players = r.players && typeof r.players === 'object' ? r.players : {};
  const playerList = Object.values(players);
  if (playerList.length === 0) return true;

  const baseUpdatedAt =
    typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt)
      ? r.updatedAt
      : typeof r.createdAt === 'number' && Number.isFinite(r.createdAt)
        ? r.createdAt
        : 0;

  // Consider the freshest human heartbeat alongside room.updatedAt so active sessions never look stale
  let latestHumanActivity = baseUpdatedAt;
  let hasLiveHuman = false;
  let hasOnlineHuman = false;
  for (const p of playerList) {
    if (!p || isAutomatedPlayer(p)) continue;
    hasLiveHuman = true;
    if (typeof p.lastSeen === 'number' && Number.isFinite(p.lastSeen)) {
      if (p.lastSeen > latestHumanActivity) {
        latestHumanActivity = p.lastSeen;
      }
    }
    if (
      p.isOnline !== false &&
      p.isConnected !== false &&
      p.status !== 'disconnected' &&
      typeof p.disconnectedAt !== 'number'
    ) {
      hasOnlineHuman = true;
    }
  }

  // Tolerate small client/server clock differences (up to 60s)
  const ageMs = Math.max(0, now - latestHumanActivity - 60_000);

  if (!hasLiveHuman) {
    if (r.status !== 'playing' && ageMs > STALE_BOT_ONLY_LOBBY_TTL_MS) {
      return true;
    }
    if (ageMs > STALE_BOT_ONLY_PLAYING_TTL_MS) {
      return true;
    }
    return false;
  }

  // Never expire a room while online humans are actively heartbeating within the last 3 hours
  if (hasOnlineHuman && ageMs <= 3 * 60 * 60 * 1000) {
    return false;
  }

  if (r.status !== 'playing' && ageMs > STALE_LOBBY_TTL_MS) {
    return true;
  }

  return ageMs > STALE_ROOM_TTL_MS;
}

function validateAndResolveJoinTarget(
  existing: RoomState,
  player: Player,
): {
  targetPlayerId: string;
  existingSeat: Player | undefined;
  cleanName: string;
  duplicateDeviceIdsToRemove: string[];
} {
  const cleanName = stripTempBotSuffix(player.name).trim();
  const normalizedIncoming = normalizePlayerName(cleanName);
  if (!normalizedIncoming || cleanName.length < 2) {
    throw new Error('اكتب اسمك الأول (حرفين على الأقل) قبل ما تدخل الغرفة.');
  }

  const now = Date.now();

  // 1) Permanent room-long Ban check (by playerId or deviceId)
  if (isPlayerBannedFromRoom(existing, player.id, player.deviceId)) {
    throw new Error('تم حظرك من هذه الغرفة بواسطة صاحب الغرفة ولا يمكنك دخولها مجدداً.');
  }

  // 2) Temporary Kick cooldown check (60 seconds)
  const kickRemainingSec = getKickCooldownRemainingSec(
    existing,
    player.id,
    player.deviceId,
    now,
  );
  if (kickRemainingSec > 0) {
    throw new Error(
      `تم طردك من هذه الغرفة مؤقتاً. يمكنك المحاولة مجدداً بعد ${kickRemainingSec} ثانية.`,
    );
  }

  let targetPlayerId = player.id;
  let existingSeat: Player | undefined = existing.players[player.id];

  // Never let a new player joining with a different name overwrite or delete another player's seat
  if (
    existingSeat &&
    normalizePlayerName(existingSeat.originalName ?? existingSeat.name) !==
      normalizedIncoming
  ) {
    targetPlayerId = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    existingSeat = undefined;
  }

  // Prevent the same device/browser with the same name from creating duplicate players in the same room:
  // reuse only a seat matching both deviceId AND the same normalized player name.
  if (!existingSeat && player.deviceId) {
    const matchingDeviceSeat = Object.values(existing.players).find(
      (p) =>
        !p.isDemo &&
        (!p.isBot || p.isTemporaryBot) &&
        p.deviceId === player.deviceId &&
        normalizePlayerName(p.originalName ?? p.name) === normalizedIncoming,
    );
    if (matchingDeviceSeat) {
      targetPlayerId = matchingDeviceSeat.id;
      existingSeat = matchingDeviceSeat;
    }
  }

  if (!existingSeat) {
    const serverNow = getSyncedServerNow();
    const matchingOfflineSeat = Object.values(existing.players).find(
      (p) =>
        !p.isDemo &&
        (!p.isBot || p.isTemporaryBot) &&
        isPlayerOffline(p, serverNow) &&
        normalizePlayerName(p.originalName ?? p.name) === normalizedIncoming,
    );
    if (matchingOfflineSeat) {
      targetPlayerId = matchingOfflineSeat.id;
      existingSeat = matchingOfflineSeat;
    }
  }

  if (isPlayerBannedFromRoom(existing, targetPlayerId, player.deviceId)) {
    throw new Error('تم حظرك من هذه الغرفة بواسطة صاحب الغرفة ولا يمكنك دخولها مجدداً.');
  }
  const targetKickRemainingSec = getKickCooldownRemainingSec(
    existing,
    targetPlayerId,
    player.deviceId,
    now,
  );
  if (targetKickRemainingSec > 0) {
    throw new Error(
      `تم طردك من هذه الغرفة مؤقتاً. يمكنك المحاولة مجدداً بعد ${targetKickRemainingSec} ثانية.`,
    );
  }

  // Collect stray duplicate seats ONLY for the same deviceId AND same normalized player name
  const duplicateDeviceIdsToRemove = player.deviceId
    ? Object.values(existing.players)
        .filter(
          (p) =>
            p.id !== targetPlayerId &&
            !p.isDemo &&
            (!p.isBot || p.isTemporaryBot) &&
            p.deviceId === player.deviceId &&
            normalizePlayerName(p.originalName ?? p.name) === normalizedIncoming,
        )
        .map((p) => p.id)
    : [];
  const dupSet = new Set(duplicateDeviceIdsToRemove);

  const conflictingPlayer = Object.values(existing.players).find((p) => {
    if (p.id === targetPlayerId || dupSet.has(p.id)) return false;
    const existingNorm = normalizePlayerName(
      p.isTemporaryBot ? (p.originalName ?? p.name) : p.name,
    );
    return existingNorm === normalizedIncoming;
  });

  if (conflictingPlayer) {
    if (conflictingPlayer.id === existing.hostId) {
      throw new Error('لا يمكن الدخول بنفس اسم صاحب الغرفة. من فضلك اختر اسماً مختلفاً.');
    }
    throw new Error('هذا الاسم مستخدم بالفعل في الغرفة. من فضلك اختر اسماً مختلفاً.');
  }

  return { targetPlayerId, existingSeat, cleanName, duplicateDeviceIdsToRemove };
}

function normalizeBaraGame(game: BaraGameState | null | undefined): BaraGameState | null {
  if (!game) return null;
  return {
    ...game,
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    discussionEndsAt:
      typeof game.discussionEndsAt === 'number' ? game.discussionEndsAt : null,
    guessOptions: game.guessOptions ?? [],
    readyPlayerIds: game.readyPlayerIds ?? {},
    votes: game.votes ?? {},
    outsiderGuess: game.outsiderGuess ?? null,
    result: game.result
      ? {
          ...game.result,
          topVotedIds: game.result.topVotedIds ?? [],
          voteCounts: game.result.voteCounts ?? {},
          pointsAwarded: game.result.pointsAwarded ?? {},
        }
      : null,
  };
}

function normalizeMeenGame(game: MeenGameState | null | undefined): MeenGameState | null {
  if (!game) return null;
  const normalizeQ = (q: MeenGameState['currentQuestion']) => {
    const mapped = normalizeMeenCategoryId(q?.category);
    return {
      ...q,
      category: mapped === 'mixed' ? ('daily' as const) : mapped,
    };
  };
  return {
    ...game,
    category: normalizeMeenCategoryId(game.category),
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    autoAdvanceSec: normalizeAutoAdvanceSec(game.autoAdvanceSec),
    questionDeck: (game.questionDeck ?? []).filter(Boolean).map(normalizeQ),
    currentQuestion: normalizeQ(game.currentQuestion),
    votes: game.votes ?? {},
    matchScores: game.matchScores ?? {},
    totalVotesReceived: game.totalVotesReceived ?? {},
    votingEndsAt: game.votingEndsAt ?? null,
    roundResult: game.roundResult
      ? {
          ...game.roundResult,
          voteCounts: game.roundResult.voteCounts ?? {},
          winnerIds: game.roundResult.winnerIds ?? [],
          pointsAwarded: game.roundResult.pointsAwarded ?? {},
        }
      : null,
  };
}

function normalizeCodenamesGame(
  game: CodenamesGameState | null | undefined,
  players: Record<string, Player>,
): CodenamesGameState | null {
  if (!game) return null;
  return {
    ...game,
    assignments: sanitizeAssignments(players, game.assignments ?? {}),
    settings: normalizeCodenamesSettings(game.settings),
    turnStartedAt: game.turnStartedAt ?? null,
    board: Array.isArray(game.board) ? game.board : [],
    clueHistory: Array.isArray(game.clueHistory) ? game.clueHistory : [],
    gameLog: Array.isArray(game.gameLog) ? game.gameLog : [],
    currentClue: game.currentClue ?? null,
    winnerTeam: game.winnerTeam ?? null,
    winReason: game.winReason ?? null,
    assassinWord: game.assassinWord ?? null,
    lastEventMessage: game.lastEventMessage ?? null,
  };
}

/**
 * Firebase Realtime Database throws if any nested property is `undefined`.
 * Recursively strips `undefined` fields before every write.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        clean[key] = stripUndefined(val);
      }
    }
    return clean as T;
  }
  return value;
}

function translateFirebaseError(err: unknown, fallback: string): Error {
  const message = err instanceof Error ? err.message : String(err ?? '');
  const upper = message.toUpperCase();
  if (upper.includes('PERMISSION_DENIED')) {
    return new Error(
      'تعذر الحفظ في Firebase: تأكد من تفعيل قواعد القراءة والكتابة (Rules) في Realtime Database.',
    );
  }
  if (upper.includes('NETWORK') || upper.includes('DISCONNECTED')) {
    return new Error('تعذر الاتصال بالإنترنت. تحقق من الشبكة وحاول مرة أخرى.');
  }
  return err instanceof Error ? err : new Error(fallback);
}

const VALID_DRAW_TOOLS = new Set(['freehand', 'fill', 'line', 'rect', 'ellipse']);

function sanitizeDrawStroke(stroke: DrawStroke): DrawStroke {
  const pts = Array.isArray(stroke.points) ? stroke.points : [];
  const tool =
    typeof stroke.tool === 'string' && VALID_DRAW_TOOLS.has(stroke.tool)
      ? stroke.tool
      : undefined;

  let trimmedPts = pts;
  if (tool === 'fill') {
    trimmedPts = pts.length > 0 ? [pts[0]] : [];
  } else if (tool === 'line' || tool === 'rect' || tool === 'ellipse') {
    trimmedPts =
      pts.length >= 2 ? [pts[0], pts[pts.length - 1]] : pts.slice(0, 1);
  } else if (pts.length > 160) {
    // Keep freehand stroke payload lean (cap to 160 points per stroke)
    const step = (pts.length - 1) / 159;
    trimmedPts = Array.from({ length: 160 }, (_, i) => pts[Math.round(i * step)]);
  }

  const cleanPoints = trimmedPts.map((pt) => ({
    x: Math.round(Math.max(0, Math.min(1, pt.x)) * 1000) / 1000,
    y: Math.round(Math.max(0, Math.min(1, pt.y)) * 1000) / 1000,
  }));

  const result: DrawStroke = {
    id: stroke.id,
    color: stroke.color,
    size: stroke.size,
    points: cleanPoints,
  };
  if (tool && tool !== 'freehand') {
    result.tool = tool;
  }
  if (stroke.filled) {
    result.filled = true;
  }
  if (stroke.isEraser) {
    result.isEraser = true;
  }
  return result;
}

function normalizeStrokesCollection(raw: unknown): DrawStroke[] {
  if (!raw) return [];
  let list: DrawStroke[] = [];
  if (Array.isArray(raw)) {
    list = raw.filter(Boolean) as DrawStroke[];
  } else if (typeof raw === 'object') {
    list = Object.entries(raw as Record<string, DrawStroke>)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, val]) => val)
      .filter(Boolean);
  }
  return list.map((s) => {
    const tool =
      typeof s.tool === 'string' && VALID_DRAW_TOOLS.has(s.tool)
        ? s.tool
        : undefined;
    return {
      ...s,
      ...(tool && tool !== 'freehand' ? { tool } : {}),
      ...(s.filled ? { filled: true } : {}),
      points: Array.isArray(s.points) ? s.points : [],
    };
  });
}

function normalizeDrawGame(
  game: DrawGameState | null | undefined,
): DrawGameState | null {
  if (!game) return null;
  return {
    ...game,
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    turnOrder: Array.isArray(game.turnOrder) ? game.turnOrder : [],
    wordOptions: Array.isArray(game.wordOptions) ? game.wordOptions : [],
    currentWord: game.currentWord ?? null,
    turnEndsAt: game.turnEndsAt ?? null,
    strokes: normalizeStrokesCollection(game.strokes),
    messages: Array.isArray(game.messages) ? game.messages : [],
    guessedPlayerIds: game.guessedPlayerIds ?? {},
    turnPointsAwarded: game.turnPointsAwarded ?? {},
    matchScores: game.matchScores ?? {},
    correctGuessesCount: game.correctGuessesCount ?? {},
  };
}

function normalizeTelephoneEntries(raw: unknown): TelephoneEntry[] {
  if (!raw) return [];
  let list: TelephoneEntry[] = [];
  if (Array.isArray(raw)) {
    list = raw.filter(Boolean) as TelephoneEntry[];
  } else if (typeof raw === 'object') {
    list = Object.entries(raw as Record<string, TelephoneEntry>)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, v]) => v)
      .filter(Boolean);
  }
  return list.map((entry) => ({
    ...entry,
    ...(entry.type === 'draw'
      ? { strokes: normalizeStrokesCollection(entry.strokes) }
      : {}),
  }));
}

function normalizeTelephoneGame(
  game: TelephoneGameState | null | undefined,
): TelephoneGameState | null {
  if (!game) return null;
  const rawChains = game.chains ?? {};
  const normalizedChains: Record<string, TelephoneChain> = {};
  for (const [ownerId, chain] of Object.entries(rawChains)) {
    if (!chain) continue;
    normalizedChains[ownerId] = {
      ...chain,
      entries: normalizeTelephoneEntries(chain.entries),
    };
  }

  return {
    ...game,
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    seatOrder: Array.isArray(game.seatOrder) ? game.seatOrder : [],
    stepEndsAt: game.stepEndsAt ?? null,
    stepSubmissions: game.stepSubmissions ?? {},
    chains: normalizedChains,
    activeChainIndex: typeof game.activeChainIndex === 'number' ? game.activeChainIndex : 0,
    funnyChainVotes: game.funnyChainVotes ?? {},
    bestDrawingVotes: game.bestDrawingVotes ?? {},
    awardsResult: game.awardsResult
      ? {
          ...game.awardsResult,
          funnyVoteCounts: game.awardsResult.funnyVoteCounts ?? {},
          bestDrawingVoteCounts: game.awardsResult.bestDrawingVoteCounts ?? {},
          funnyWinnerChainIds: Array.isArray(game.awardsResult.funnyWinnerChainIds)
            ? game.awardsResult.funnyWinnerChainIds
            : [],
          bestDrawingWinnerKeys: Array.isArray(game.awardsResult.bestDrawingWinnerKeys)
            ? game.awardsResult.bestDrawingWinnerKeys
            : [],
          pointsAwarded: game.awardsResult.pointsAwarded ?? {},
        }
      : null,
    matchScores: game.matchScores ?? {},
  };
}

function normalizeWyrQuestionsList(raw: unknown): WyrQuestion[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean) as WyrQuestion[];
  if (typeof raw === 'object') {
    return Object.entries(raw as Record<string, WyrQuestion>)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, v]) => v)
      .filter(Boolean);
  }
  return [];
}

function clampInt(
  val: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function normalizeWyrGame(game: WyrGameState | null | undefined): WyrGameState | null {
  if (!game) return null;
  const deck = normalizeWyrQuestionsList(game.questionDeck);
  return {
    ...game,
    category: normalizeWyrCategoryId(game.category),
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    votingDurationSec: clampInt(
      game.votingDurationSec,
      10,
      60,
      DEFAULT_WYR_SETTINGS.votingDurationSec,
    ),
    speedBonus: typeof game.speedBonus === 'boolean' ? game.speedBonus : true,
    autoAdvanceSec: normalizeAutoAdvanceSec(game.autoAdvanceSec),
    questionDeck: deck,
    currentQuestion: game.currentQuestion ?? deck[0],
    votingStartedAt:
      typeof game.votingStartedAt === 'number' ? game.votingStartedAt : null,
    votingEndsAt: game.votingEndsAt ?? null,
    votes: game.votes ?? {},
    voteSubmittedAt: game.voteSubmittedAt ?? {},
    matchScores: game.matchScores ?? {},
    majorityMatches: game.majorityMatches ?? {},
    roundResult: game.roundResult
      ? {
          ...game.roundResult,
          votersA: Array.isArray(game.roundResult.votersA)
            ? game.roundResult.votersA
            : [],
          votersB: Array.isArray(game.roundResult.votersB)
            ? game.roundResult.votersB
            : [],
          pointsAwarded: game.roundResult.pointsAwarded ?? {},
        }
      : null,
  };
}

function normalizeStringArray(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter((v): v is string => typeof v === 'string');
  if (typeof raw === 'object') {
    return Object.entries(raw as Record<string, unknown>)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, v]) => v)
      .filter((v): v is string => typeof v === 'string');
  }
  return [];
}

function normalizeIkhdaahomQuestion(raw: IkhdaahomQuestion): IkhdaahomQuestion {
  return {
    ...raw,
    categoryId: raw.categoryId ?? normalizeSharedConcreteCategoryId(raw.category),
    sampleLies: normalizeStringArray(raw.sampleLies),
  };
}

function normalizeIkhdaahomGame(
  game: IkhdaahomGameState | null | undefined,
): IkhdaahomGameState | null {
  if (!game) return null;
  const rawDeck = Array.isArray(game.questionDeck)
    ? game.questionDeck
    : game.questionDeck && typeof game.questionDeck === 'object'
      ? Object.entries(game.questionDeck as Record<string, IkhdaahomQuestion>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const questionDeck = rawDeck.filter(Boolean).map(normalizeIkhdaahomQuestion);
  const currentQuestion = game.currentQuestion
    ? normalizeIkhdaahomQuestion(game.currentQuestion)
    : questionDeck[0];

  const rawOptions = Array.isArray(game.options)
    ? game.options
    : game.options && typeof game.options === 'object'
      ? Object.entries(game.options as Record<string, IkhdaahomOption>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const options: IkhdaahomOption[] = rawOptions
    .filter(Boolean)
    .map((opt) => ({
      ...opt,
      isTruth: Boolean(opt.isTruth),
      authorIds: normalizeStringArray(opt.authorIds),
    }));

  const rawSummary = game.roundSummary;
  const rawFooled = rawSummary?.fooledByPlayer ?? {};
  const fooledByPlayer: Record<string, string[]> = {};
  for (const [authorId, victims] of Object.entries(rawFooled)) {
    fooledByPlayer[authorId] = normalizeStringArray(victims);
  }

  return {
    ...game,
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    bluffDurationSec: clampInt(
      game.bluffDurationSec,
      15,
      60,
      DEFAULT_IKHDAAHOM_SETTINGS.bluffDurationSec,
    ),
    voteDurationSec: clampInt(
      game.voteDurationSec,
      10,
      60,
      DEFAULT_IKHDAAHOM_SETTINGS.voteDurationSec,
    ),
    speedBonus: typeof game.speedBonus === 'boolean' ? game.speedBonus : true,
    autoAdvanceSec: normalizeAutoAdvanceSec(game.autoAdvanceSec),
    category: normalizeSharedQuizCategoryId(game.category),
    questionDeck,
    currentQuestion,
    phaseEndsAt: game.phaseEndsAt ?? null,
    votingStartedAt:
      typeof game.votingStartedAt === 'number' ? game.votingStartedAt : null,
    bluffs: game.bluffs ?? {},
    options,
    votes: game.votes ?? {},
    voteSubmittedAt: game.voteSubmittedAt ?? {},
    roundSummary: rawSummary
      ? {
          ...rawSummary,
          pointsEarned: rawSummary.pointsEarned ?? {},
          truthFinders: normalizeStringArray(rawSummary.truthFinders),
          fooledByPlayer,
        }
      : null,
    matchScores: game.matchScores ?? {},
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function normalizeMafiaGame(
  game: MafiaGameState | null | undefined,
): MafiaGameState | null {
  if (!game) return null;
  const turnOrder = normalizeStringArray(game.turnOrder);
  const rawInspections = game.detectiveInspections ?? {};
  const detectiveInspections: Record<string, Record<string, 'mafia' | 'innocent'>> = {};
  for (const [detId, log] of Object.entries(rawInspections)) {
    if (log && typeof log === 'object') {
      detectiveInspections[detId] = { ...log };
    }
  }
  const rawDaySummary = game.lastDaySummary ?? null;
  return {
    ...game,
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    cycleNumber: typeof game.cycleNumber === 'number' ? game.cycleNumber : 1,
    phase:
      game.phase === 'day' || game.phase === 'day-results' || game.phase === 'finished'
        ? game.phase
        : 'night',
    nightDurationSec:
      game.nightDurationSec === 30 || game.nightDurationSec === 60
        ? game.nightDurationSec
        : 45,
    dayDurationSec:
      game.dayDurationSec === 60 || game.dayDurationSec === 120
        ? game.dayDurationSec
        : 90,
    doctorCanSelfHeal:
      typeof game.doctorCanSelfHeal === 'boolean' ? game.doctorCanSelfHeal : true,
    turnOrder,
    roles: game.roles ?? {},
    aliveIds: game.aliveIds ?? {},
    eliminatedBy: game.eliminatedBy ?? {},
    phaseEndsAt: game.phaseEndsAt ?? null,
    mafiaVotes: game.mafiaVotes ?? {},
    doctorTargetId: game.doctorTargetId ?? null,
    detectiveTargetId: game.detectiveTargetId ?? null,
    detectiveInspections,
    dayVotes: game.dayVotes ?? {},
    lastNightSummary: game.lastNightSummary ?? null,
    lastDaySummary: rawDaySummary
      ? {
          ...rawDaySummary,
          voteCounts: rawDaySummary.voteCounts ?? {},
        }
      : null,
    winnerTeam: game.winnerTeam ?? null,
    pointsAwarded: game.pointsAwarded ?? {},
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function normalizeMeenElaqrabQuestion(raw: MeenElaqrabQuestion): MeenElaqrabQuestion {
  const sanitized: MeenElaqrabQuestion = {
    id: raw.id,
    categoryId: raw.categoryId ?? normalizeSharedConcreteCategoryId(raw.category),
    category: raw.category,
    prompt: raw.prompt,
    unit: raw.unit ?? '',
  };
  if (typeof raw.allowDecimal === 'boolean') {
    sanitized.allowDecimal = raw.allowDecimal;
  }
  if (typeof raw.allowNegative === 'boolean') {
    sanitized.allowNegative = raw.allowNegative;
  }
  return sanitized;
}

function normalizeMeenElaqrabGame(
  game: MeenElaqrabGameState | null | undefined,
): MeenElaqrabGameState | null {
  if (!game) return null;
  const rawDeck = Array.isArray(game.questionDeck)
    ? game.questionDeck
    : game.questionDeck && typeof game.questionDeck === 'object'
      ? Object.entries(game.questionDeck as Record<string, MeenElaqrabQuestion>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const questionDeck = rawDeck.filter(Boolean).map(normalizeMeenElaqrabQuestion);
  const currentQuestion = game.currentQuestion
    ? normalizeMeenElaqrabQuestion(game.currentQuestion)
    : questionDeck[0];

  const guesses: Record<string, number> = {};
  if (game.guesses && typeof game.guesses === 'object') {
    for (const [pid, val] of Object.entries(game.guesses)) {
      if (typeof val === 'number' && Number.isFinite(val)) {
        guesses[pid] = val;
      }
    }
  }

  const rawSummary = game.roundSummary ?? null;
  let roundSummary = null;
  if (rawSummary) {
    const rawEntries = Array.isArray(rawSummary.entries)
      ? rawSummary.entries
      : rawSummary.entries && typeof rawSummary.entries === 'object'
        ? Object.entries(rawSummary.entries as Record<string, MeenElaqrabEntry>)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([, v]) => v)
        : [];
    roundSummary = {
      ...rawSummary,
      entries: rawEntries.filter(Boolean),
      winnerIds: normalizeStringArray(rawSummary.winnerIds),
      exactHitIds: normalizeStringArray(rawSummary.exactHitIds),
      bestDiff: typeof rawSummary.bestDiff === 'number' ? rawSummary.bestDiff : null,
    };
  }

  return {
    ...game,
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    roundNumber: typeof game.roundNumber === 'number' ? game.roundNumber : 1,
    totalRounds: clampInt(game.totalRounds, 1, 50, questionDeck.length || 10),
    guessDurationSec: clampInt(
      game.guessDurationSec,
      10,
      60,
      DEFAULT_MEEN_ELAQRAB_SETTINGS.guessDurationSec,
    ),
    speedBonus: typeof game.speedBonus === 'boolean' ? game.speedBonus : true,
    autoAdvanceSec: normalizeAutoAdvanceSec(game.autoAdvanceSec),
    category: normalizeSharedQuizCategoryId(game.category),
    phase:
      game.phase === 'round-results' || game.phase === 'final-results'
        ? game.phase
        : 'guessing',
    questionDeck,
    currentQuestion,
    roundStartedAt:
      typeof game.roundStartedAt === 'number' ? game.roundStartedAt : null,
    phaseEndsAt: game.phaseEndsAt ?? null,
    guesses,
    guessSubmittedAt: game.guessSubmittedAt ?? {},
    roundSummary,
    matchScores: game.matchScores ?? {},
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function normalizeWhoAmIGame(
  game: WhoAmIGameState | null | undefined,
): WhoAmIGameState | null {
  if (!game) return null;

  const turnOrder = normalizeStringArray(game.turnOrder);
  const usedCharacterIds = normalizeStringArray(game.usedCharacterIds);

  const rawGuesses = Array.isArray(game.guesses)
    ? game.guesses
    : game.guesses && typeof game.guesses === 'object'
      ? Object.entries(game.guesses as Record<string, WhoAmIGuessEntry>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const guesses = rawGuesses.filter(Boolean);

  const rawQuestions = Array.isArray(game.questions)
    ? game.questions
    : game.questions && typeof game.questions === 'object'
      ? Object.entries(game.questions as Record<string, WhoAmIQuestionEntry>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const questions: WhoAmIQuestionEntry[] = rawQuestions
    .filter(Boolean)
    .map((q) => ({
      ...q,
      replies: q.replies ?? {},
    }));

  const resolvedPhase: WhoAmIGameState['phase'] =
    game.phase === 'turn-summary' || game.phase === 'final-results'
      ? game.phase
      : 'playing-turn';
  const revealedHintsCount = Math.max(
    1,
    Math.min(
      WHO_AM_I_MAX_HINTS,
      typeof game.revealedHintsCount === 'number' ? Math.round(game.revealedHintsCount) : 1,
    ),
  );

  const rawChar = game.currentCharacter;
  const fallbackChar = WHO_AM_I_CHARACTERS[0];
  const currentCharacter: WhoAmICharacter = rawChar
    ? {
        id: typeof rawChar.id === 'string' && rawChar.id.trim() ? rawChar.id.trim() : fallbackChar.id,
        category: normalizeWhoAmIConcreteCategoryId(rawChar.category),
        // Never leak answer, acceptedAnswers, or unrevealed clues during playing-turn
        name: resolvedPhase === 'playing-turn' ? '' : (rawChar.name ?? ''),
        aliases: [],
        hints: (() => {
          const h = normalizeStringArray(rawChar.hints);
          if (resolvedPhase === 'playing-turn') {
            return h.slice(0, revealedHintsCount);
          }
          return h.slice(0, WHO_AM_I_MAX_HINTS);
        })(),
      }
    : {
        id: fallbackChar.id,
        category: fallbackChar.category,
        name: resolvedPhase === 'playing-turn' ? '' : fallbackChar.name,
        aliases: [],
        hints:
          resolvedPhase === 'playing-turn'
            ? fallbackChar.hints.slice(0, 1)
            : fallbackChar.hints.slice(0, WHO_AM_I_MAX_HINTS),
      };

  const rawChatMessages = Array.isArray(game.chatMessages)
    ? game.chatMessages
    : game.chatMessages && typeof game.chatMessages === 'object'
      ? Object.entries(game.chatMessages as Record<string, WhoAmIChatMessage>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const chatMessages = rawChatMessages.filter(Boolean);

  return {
    ...game,
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    phase: resolvedPhase,
    roundsPerPlayer: clampInt(
      game.roundsPerPlayer,
      1,
      15,
      DEFAULT_WHO_AM_I_SETTINGS.roundsPerPlayer,
    ),
    turnDurationSec: clampInt(
      game.turnDurationSec,
      15,
      120,
      DEFAULT_WHO_AM_I_SETTINGS.turnDurationSec,
    ),
    speedBonus: typeof game.speedBonus === 'boolean' ? game.speedBonus : true,
    autoAdvanceSec: normalizeAutoAdvanceSec(game.autoAdvanceSec),
    category: normalizeWhoAmICategoryId(game.category),
    difficulty: normalizeQuizDifficulty(game.difficulty),
    turnOrder,
    turnIndex: typeof game.turnIndex === 'number' ? game.turnIndex : 0,
    activePlayerId: game.activePlayerId ?? '',
    currentCharacter,
    revealedHintsCount,
    nextHintAt: typeof game.nextHintAt === 'number' ? game.nextHintAt : null,
    guesses,
    chatMessages,
    questions,
    turnStartedAt:
      typeof game.turnStartedAt === 'number' ? game.turnStartedAt : null,
    turnEndsAt: typeof game.turnEndsAt === 'number' ? game.turnEndsAt : null,
    turnSummary: game.turnSummary
      ? {
          ...game.turnSummary,
          category: normalizeWhoAmIConcreteCategoryId(game.turnSummary.category),
        }
      : null,
    matchScores: game.matchScores ?? {},
    solvedCountByPlayer: game.solvedCountByPlayer ?? {},
    usedCharacterIds,
    customCharacters: Array.isArray(game.customCharacters)
      ? game.customCharacters
      : game.customCharacters && typeof game.customCharacters === 'object'
        ? Object.entries(game.customCharacters as Record<string, WhoAmICharacter>)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([, v]) => v)
            .filter(Boolean)
        : undefined,
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function normalizeMazadPrompt(
  raw: MazadPrompt | null | undefined,
): MazadPrompt {
  const fallback = MAZAD_PROMPTS[0];
  if (!raw) return fallback;
  return {
    ...raw,
    id: raw.id ?? fallback.id,
    categoryId: normalizeSharedConcreteCategoryId(raw.categoryId),
    category: raw.category ?? fallback.category,
    title: raw.title ?? fallback.title,
    hint: raw.hint ?? fallback.hint,
    minBid: typeof raw.minBid === 'number' ? raw.minBid : 3,
    maxBid: typeof raw.maxBid === 'number' ? raw.maxBid : 18,
    validSamples: normalizeStringArray(raw.validSamples),
  };
}

function normalizeMazadAnswersList(
  raw: MazadSubmittedAnswer[] | Record<string, MazadSubmittedAnswer> | null | undefined,
): MazadSubmittedAnswer[] {
  if (!raw) return [];
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'object'
      ? Object.entries(raw)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  return list.filter(Boolean).map((a) => ({
    ...a,
    autoVerified: Boolean(a.autoVerified),
    rejected: Boolean(a.rejected),
  }));
}

function normalizeMazadGame(
  game: MazadGameState | null | undefined,
): MazadGameState | null {
  if (!game) return null;

  const rawDeck = Array.isArray(game.promptDeck)
    ? game.promptDeck
    : game.promptDeck && typeof game.promptDeck === 'object'
      ? Object.entries(game.promptDeck as Record<string, MazadPrompt>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const promptDeck = rawDeck.filter(Boolean).map(normalizeMazadPrompt);
  const currentPrompt = normalizeMazadPrompt(game.currentPrompt ?? promptDeck[0]);

  const rawHistory = Array.isArray(game.bidHistory)
    ? game.bidHistory
    : game.bidHistory && typeof game.bidHistory === 'object'
      ? Object.entries(game.bidHistory as Record<string, MazadBidEntry>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const bidHistory = rawHistory.filter(Boolean);

  const answers = normalizeMazadAnswersList(game.answers);

  return {
    ...game,
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    roundNumber: typeof game.roundNumber === 'number' ? game.roundNumber : 1,
    totalRounds: clampInt(game.totalRounds, 1, 30, DEFAULT_MAZAD_SETTINGS.totalRounds),
    proofDurationSec: clampInt(
      game.proofDurationSec,
      10,
      60,
      DEFAULT_MAZAD_SETTINGS.proofDurationSec ?? 30,
    ),
    speedBonus: typeof game.speedBonus === 'boolean' ? game.speedBonus : true,
    autoAdvanceSec: normalizeAutoAdvanceSec(game.autoAdvanceSec),
    category: normalizeSharedQuizCategoryId(game.category),
    phase:
      game.phase === 'proving' ||
      game.phase === 'review' ||
      game.phase === 'round-results' ||
      game.phase === 'final-results'
        ? game.phase
        : 'bidding',
    promptDeck: promptDeck.length > 0 ? promptDeck : [currentPrompt],
    currentPrompt,
    highestBid: typeof game.highestBid === 'number' ? game.highestBid : 0,
    highestBidderId: game.highestBidderId ?? null,
    passedPlayerIds: game.passedPlayerIds ?? {},
    bidHistory,
    biddingEndsAt:
      typeof game.biddingEndsAt === 'number' ? game.biddingEndsAt : null,
    proofStartedAt:
      typeof game.proofStartedAt === 'number' ? game.proofStartedAt : null,
    proofEndsAt: typeof game.proofEndsAt === 'number' ? game.proofEndsAt : null,
    reviewEndsAt:
      typeof game.reviewEndsAt === 'number' ? game.reviewEndsAt : null,
    answers,
    roundSummary: game.roundSummary
      ? {
          ...game.roundSummary,
          pointsDelta: game.roundSummary.pointsDelta ?? {},
          answers: normalizeMazadAnswersList(game.roundSummary.answers),
        }
      : null,
    matchScores: game.matchScores ?? {},
    successfulBidsByPlayer: game.successfulBidsByPlayer ?? {},
    wonAuctionsByPlayer: game.wonAuctionsByPlayer ?? {},
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function normalizeTriviaQuestion(
  raw: TriviaQuestion | null | undefined,
): TriviaQuestion {
  const fallback = TRIVIA_QUESTIONS[0];
  if (!raw) return fallback;
  const rawOpts = normalizeStringArray(raw.options as unknown);
  const options: [string, string, string, string] = [
    rawOpts[0] ?? fallback.options[0],
    rawOpts[1] ?? fallback.options[1],
    rawOpts[2] ?? fallback.options[2],
    rawOpts[3] ?? fallback.options[3],
  ];
  const acceptedAnswers = normalizeStringArray(raw.acceptedAnswers);
  return {
    ...raw,
    categoryId: normalizeSharedConcreteCategoryId(raw.categoryId),
    options,
    correctIndex:
      typeof raw.correctIndex === 'number' &&
      raw.correctIndex >= 0 &&
      raw.correctIndex <= 3
        ? raw.correctIndex
        : 0,
    ...(acceptedAnswers.length > 0 ? { acceptedAnswers } : {}),
    ...(raw.roundMode === 'typing' || raw.roundMode === 'choices'
      ? { roundMode: raw.roundMode }
      : {}),
    explanation: typeof raw.explanation === 'string' ? raw.explanation : '',
    difficulty:
      raw.difficulty === 'easy' || raw.difficulty === 'hard'
        ? raw.difficulty
        : 'medium',
  };
}

function normalizeTriviaGame(
  game: TriviaGameState | null | undefined,
): TriviaGameState | null {
  if (!game) return null;

  const rawDeck = Array.isArray(game.questionDeck)
    ? game.questionDeck
    : game.questionDeck && typeof game.questionDeck === 'object'
      ? Object.entries(game.questionDeck as Record<string, TriviaQuestion>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const questionDeck = rawDeck.filter(Boolean).map(normalizeTriviaQuestion);
  const currentQuestion = normalizeTriviaQuestion(
    game.currentQuestion ?? questionDeck[0],
  );

  const rawSummaryEntries = game.roundSummary?.entries;
  const normalizedEntries: TriviaRoundEntry[] = Array.isArray(rawSummaryEntries)
    ? rawSummaryEntries.filter(Boolean)
    : rawSummaryEntries && typeof rawSummaryEntries === 'object'
      ? Object.entries(rawSummaryEntries as Record<string, TriviaRoundEntry>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
          .filter(Boolean)
      : [];

  return {
    ...game,
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    autoAdvanceSec: normalizeAutoAdvanceSec(game.autoAdvanceSec),
    roundNumber: typeof game.roundNumber === 'number' ? game.roundNumber : 1,
    totalRounds: clampInt(game.totalRounds, 1, 50, DEFAULT_TRIVIA_SETTINGS.totalRounds),
    questionDurationSec: clampInt(
      game.questionDurationSec,
      10,
      60,
      DEFAULT_TRIVIA_SETTINGS.questionDurationSec,
    ),
    speedBonus: typeof game.speedBonus === 'boolean' ? game.speedBonus : true,
    category: normalizeSharedQuizCategoryId(game.category),
    phase:
      game.phase === 'round-results' || game.phase === 'final-results'
        ? game.phase
        : 'question',
    questionDeck: questionDeck.length > 0 ? questionDeck : [currentQuestion],
    currentQuestion,
    questionStartedAt:
      typeof game.questionStartedAt === 'number' ? game.questionStartedAt : null,
    questionEndsAt:
      typeof game.questionEndsAt === 'number' ? game.questionEndsAt : null,
    answers: game.answers ?? {},
    roundSummary: game.roundSummary
      ? {
          ...game.roundSummary,
          entries: normalizedEntries,
        }
      : null,
    matchScores: game.matchScores ?? {},
    correctCounts: game.correctCounts ?? {},
    streaks: game.streaks ?? {},
    bestStreaks: game.bestStreaks ?? {},
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function normalizeBuzzerAttemptsList(
  raw: BuzzerAttemptEntry[] | Record<string, BuzzerAttemptEntry> | null | undefined,
): BuzzerAttemptEntry[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.entries(raw)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  return list.filter(Boolean).map((entry) => ({
    ...entry,
    optionIndex:
      typeof entry.optionIndex === 'number' ? entry.optionIndex : null,
    submittedText:
      typeof entry.submittedText === 'string' ? entry.submittedText : null,
    ...(entry.hostOverride === 'accepted' || entry.hostOverride === 'rejected'
      ? { hostOverride: entry.hostOverride }
      : {}),
  }));
}

function normalizeBuzzerQuestion(
  raw: (Partial<BuzzerQuestion> & { question?: string }) | null | undefined,
  includeMcqOptions: boolean,
): BuzzerQuestion {
  const fallback = BELL_PUBLIC_QUESTIONS[0];
  if (!raw || typeof raw !== 'object') return fallback;

  const type: BuzzerQuestionType =
    raw.type === 'mcq' || raw.type === 'complete' || raw.type === 'direct'
      ? raw.type
      : Array.isArray(raw.options) && raw.options.length === 4
        ? 'mcq'
        : 'direct';

  const prompt =
    typeof raw.prompt === 'string' && raw.prompt.trim()
      ? raw.prompt.trim()
      : typeof raw.question === 'string' && raw.question.trim()
        ? raw.question.trim()
        : fallback.prompt;

  const base: BuzzerQuestion = {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : fallback.id,
    categoryId: normalizeSharedConcreteCategoryId(raw.categoryId),
    category:
      typeof raw.category === 'string' && raw.category.trim()
        ? raw.category.trim()
        : fallback.category,
    type,
    prompt,
  };

  if (includeMcqOptions && type === 'mcq') {
    const rawOpts = normalizeStringArray(raw.options as unknown);
    if (rawOpts.length >= 4) {
      base.options = [rawOpts[0], rawOpts[1], rawOpts[2], rawOpts[3]];
    }
  }

  return base;
}

function normalizeBuzzerGame(
  game: BuzzerGameState | null | undefined,
): BuzzerGameState | null {
  if (!game) return null;

  const phase: BuzzerGameState['phase'] =
    game.phase === 'answering' ||
    game.phase === 'round-results' ||
    game.phase === 'final-results'
      ? game.phase
      : 'open-buzz';

  const rawDeck = Array.isArray(game.questionDeck)
    ? game.questionDeck
    : game.questionDeck && typeof game.questionDeck === 'object'
      ? Object.entries(game.questionDeck as Record<string, BuzzerQuestion>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const questionDeck = rawDeck
    .filter(Boolean)
    .map((item) => normalizeBuzzerQuestion(item, false));
  const includeCurrentOptions = phase === 'answering' || phase === 'round-results';
  const currentQuestion = normalizeBuzzerQuestion(
    game.currentQuestion ?? questionDeck[0],
    includeCurrentOptions,
  );
  const attempts = normalizeBuzzerAttemptsList(game.attempts);

  const rawRoundModes = Array.isArray(game.roundModes)
    ? game.roundModes
    : game.roundModes && typeof game.roundModes === 'object'
      ? Object.entries(game.roundModes as Record<string, 'choices' | 'typing'>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const normalizedRoundModes: ('choices' | 'typing')[] = rawRoundModes.map((m) =>
    m === 'typing' ? 'typing' : 'choices',
  );
  const roundNumber = typeof game.roundNumber === 'number' ? game.roundNumber : 1;
  const lockedCurrentRoundMode: 'choices' | 'typing' =
    currentQuestion.type === 'mcq' ? 'choices' : 'typing';

  const rawSummaryOptions = normalizeStringArray(game.roundSummary?.options as unknown);
  const normalizedSummaryOptions: [string, string, string, string] | undefined =
    rawSummaryOptions.length >= 4
      ? [
          rawSummaryOptions[0],
          rawSummaryOptions[1],
          rawSummaryOptions[2],
          rawSummaryOptions[3],
        ]
      : undefined;
  const normalizedAcceptedAnswers = normalizeStringArray(
    game.roundSummary?.acceptedAnswers as unknown,
  );

  return {
    ...game,
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    roundNumber,
    totalRounds: clampInt(game.totalRounds, 1, 50, DEFAULT_BUZZER_SETTINGS.totalRounds),
    answerDurationSec: clampInt(
      game.answerDurationSec,
      8,
      60,
      DEFAULT_BUZZER_SETTINGS.answerDurationSec,
    ),
    speedBonus: typeof game.speedBonus === 'boolean' ? game.speedBonus : true,
    category: normalizeSharedQuizCategoryId(game.category),
    answerMode:
      game.answerMode === 'choices' ||
      game.answerMode === 'typing' ||
      game.answerMode === 'mixed'
        ? game.answerMode
        : DEFAULT_BUZZER_SETTINGS.answerMode,
    roundModes: normalizedRoundModes,
    currentRoundMode: lockedCurrentRoundMode,
    phase,
    questionDeck: questionDeck.length > 0 ? questionDeck : [currentQuestion],
    currentQuestion,
    activeBuzzerId: game.activeBuzzerId ?? null,
    lockedOutPlayerIds: game.lockedOutPlayerIds ?? {},
    isStealOpportunity: Boolean(game.isStealOpportunity),
    buzzOpenedAt:
      typeof game.buzzOpenedAt === 'number' ? game.buzzOpenedAt : null,
    buzzReadyAt:
      typeof game.buzzReadyAt === 'number' ? game.buzzReadyAt : null,
    buzzEndsAt: typeof game.buzzEndsAt === 'number' ? game.buzzEndsAt : null,
    answerStartedAt:
      typeof game.answerStartedAt === 'number' ? game.answerStartedAt : null,
    answerEndsAt:
      typeof game.answerEndsAt === 'number' ? game.answerEndsAt : null,
    attempts,
    roundSummary: game.roundSummary
      ? {
          ...game.roundSummary,
          ...(normalizedSummaryOptions ? { options: normalizedSummaryOptions } : {}),
          ...(normalizedAcceptedAnswers.length > 0
            ? { acceptedAnswers: normalizedAcceptedAnswers }
            : {}),
          attempts: normalizeBuzzerAttemptsList(game.roundSummary.attempts),
          pointsDelta: game.roundSummary.pointsDelta ?? {},
        }
      : null,
    matchScores: game.matchScores ?? {},
    correctBuzzes: game.correctBuzzes ?? {},
    stealsCount: game.stealsCount ?? {},
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function normalizeFlagsQuestion(q: Partial<FlagsQuestion> | undefined): FlagsQuestion {
  const fb = FLAGS_BANK[0];
  const rawOptions = Array.isArray(q?.options)
    ? q.options
    : q?.options && typeof q.options === 'object'
      ? Object.entries(q.options as Record<string, string>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const options: [string, string, string, string] = [
    rawOptions[0] ?? q?.nameAr ?? fb.nameAr,
    rawOptions[1] ?? 'مصر',
    rawOptions[2] ?? 'الإمارات',
    rawOptions[3] ?? 'الكويت',
  ];
  const correctIndex =
    typeof q?.correctIndex === 'number' && q.correctIndex >= -1 && q.correctIndex <= 3
      ? q.correctIndex
      : -1;

  return {
    id: q?.id ?? fb.id,
    code: typeof q?.code === 'string' ? q.code : '',
    nameAr: typeof q?.nameAr === 'string' ? q.nameAr : '',
    acceptedAliases: normalizeStringArray(q?.acceptedAliases),
    region: q?.region === 'arab' ? 'arab' : 'world',
    continent: typeof q?.continent === 'string' ? q.continent : '',
    capital: typeof q?.capital === 'string' ? q.capital : '',
    difficulty:
      q?.difficulty === 'easy' || q?.difficulty === 'hard' ? q.difficulty : 'medium',
    roundMode: q?.roundMode === 'typing' ? 'typing' : 'choices',
    options,
    correctIndex,
    fact: typeof q?.fact === 'string' ? q.fact : undefined,
    prompt: typeof q?.prompt === 'string' ? q.prompt : undefined,
    categoryLabel: typeof q?.categoryLabel === 'string' ? q.categoryLabel : undefined,
    questionType:
      q?.questionType === 'identify' ||
      q?.questionType === 'clue' ||
      q?.questionType === 'similar'
        ? q.questionType
        : undefined,
  };
}

function normalizeFlagsGame(
  game: FlagsGameState | null | undefined,
): FlagsGameState | null {
  if (!game) return null;

  const rawDeck = Array.isArray(game.questionDeck)
    ? game.questionDeck
    : game.questionDeck && typeof game.questionDeck === 'object'
      ? Object.entries(game.questionDeck as Record<string, FlagsQuestion>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const questionDeck = rawDeck.filter(Boolean).map(normalizeFlagsQuestion);
  const currentQuestion = normalizeFlagsQuestion(
    game.currentQuestion ?? questionDeck[0],
  );

  const rawSummaryEntries = game.roundSummary?.entries;
  const normalizedEntries: FlagsRoundEntry[] = Array.isArray(rawSummaryEntries)
    ? rawSummaryEntries.filter(Boolean)
    : rawSummaryEntries && typeof rawSummaryEntries === 'object'
      ? Object.entries(rawSummaryEntries as Record<string, FlagsRoundEntry>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
          .filter(Boolean)
      : [];

  return {
    ...game,
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    roundNumber: typeof game.roundNumber === 'number' ? game.roundNumber : 1,
    totalRounds: clampInt(game.totalRounds, 1, 50, DEFAULT_FLAGS_SETTINGS.totalRounds),
    questionDurationSec: clampInt(
      game.questionDurationSec,
      10,
      60,
      DEFAULT_FLAGS_SETTINGS.questionDurationSec,
    ),
    speedBonus: typeof game.speedBonus === 'boolean' ? game.speedBonus : true,
    autoAdvanceSec: normalizeAutoAdvanceSec(game.autoAdvanceSec),
    category: normalizeFlagsCategoryId(game.category),
    answerMode: normalizeFlagsAnswerMode(game.answerMode),
    phase:
      game.phase === 'round-results' || game.phase === 'final-results'
        ? game.phase
        : 'question',
    questionDeck: questionDeck.length > 0 ? questionDeck : [currentQuestion],
    currentQuestion,
    questionStartedAt:
      typeof game.questionStartedAt === 'number' ? game.questionStartedAt : null,
    questionEndsAt:
      typeof game.questionEndsAt === 'number' ? game.questionEndsAt : null,
    answers: game.answers ?? {},
    roundSummary: game.roundSummary
      ? {
          ...game.roundSummary,
          entries: normalizedEntries,
        }
      : null,
    matchScores: game.matchScores ?? {},
    correctCounts: game.correctCounts ?? {},
    streaks: game.streaks ?? {},
    bestStreaks: game.bestStreaks ?? {},
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function normalizeProverbsQuestion(
  q: Partial<ProverbsQuestion> | undefined,
): ProverbsQuestion {
  const fb = PROVERBS_BANK[0];
  const roundMode = q?.roundMode === 'typing' ? 'typing' : 'choices';
  const rawOptions = Array.isArray(q?.options)
    ? q.options
    : q?.options && typeof q.options === 'object'
      ? Object.entries(q.options as Record<string, string>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const options: [string, string, string, string] =
    roundMode === 'choices'
      ? [
          rawOptions[0] ?? '',
          rawOptions[1] ?? '',
          rawOptions[2] ?? '',
          rawOptions[3] ?? '',
        ]
      : ['', '', '', ''];
  const normalizedCategoryId = normalizeProverbsCategoryId(
    q?.categoryId ?? q?.category ?? fb.categoryId,
  );

  return {
    id: q?.id ?? fb.id,
    categoryId:
      normalizedCategoryId === 'mixed' ? fb.categoryId : normalizedCategoryId,
    category: q?.category ?? fb.category,
    promptPart: q?.promptPart ?? fb.promptPart,
    roundMode,
    options,
  };
}

function normalizeProverbsGame(
  game: ProverbsGameState | null | undefined,
): ProverbsGameState | null {
  if (!game) return null;

  const rawDeck = Array.isArray(game.questionDeck)
    ? game.questionDeck
    : game.questionDeck && typeof game.questionDeck === 'object'
      ? Object.entries(game.questionDeck as Record<string, ProverbsQuestion>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  const questionDeck = rawDeck.filter(Boolean).map(normalizeProverbsQuestion);
  const currentQuestion = normalizeProverbsQuestion(
    game.currentQuestion ?? questionDeck[0],
  );

  const rawSummaryEntries = game.roundSummary?.entries;
  const normalizedEntries: ProverbsRoundEntry[] = Array.isArray(rawSummaryEntries)
    ? rawSummaryEntries.filter(Boolean)
    : rawSummaryEntries && typeof rawSummaryEntries === 'object'
      ? Object.entries(rawSummaryEntries as Record<string, ProverbsRoundEntry>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
          .filter(Boolean)
      : [];

  return {
    ...game,
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    roundNumber: typeof game.roundNumber === 'number' ? game.roundNumber : 1,
    totalRounds: clampInt(
      game.totalRounds,
      1,
      50,
      DEFAULT_PROVERBS_SETTINGS.totalRounds,
    ),
    questionDurationSec: clampInt(
      game.questionDurationSec,
      10,
      60,
      DEFAULT_PROVERBS_SETTINGS.questionDurationSec,
    ),
    speedBonus: typeof game.speedBonus === 'boolean' ? game.speedBonus : true,
    autoAdvanceSec: normalizeAutoAdvanceSec(game.autoAdvanceSec),
    category: normalizeProverbsCategoryId(game.category),
    answerMode: normalizeProverbsAnswerMode(game.answerMode),
    phase:
      game.phase === 'round-results' || game.phase === 'final-results'
        ? game.phase
        : 'question',
    questionDeck: questionDeck.length > 0 ? questionDeck : [currentQuestion],
    currentQuestion,
    questionStartedAt:
      typeof game.questionStartedAt === 'number' ? game.questionStartedAt : null,
    questionEndsAt:
      typeof game.questionEndsAt === 'number' ? game.questionEndsAt : null,
    answers: game.answers ?? {},
    roundSummary: game.roundSummary
      ? {
          ...game.roundSummary,
          entries: normalizedEntries,
        }
      : null,
    matchScores: game.matchScores ?? {},
    correctCounts: game.correctCounts ?? {},
    streaks: game.streaks ?? {},
    bestStreaks: game.bestStreaks ?? {},
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function normalizeLetterCategories(raw: unknown): LetterCategory[] {
  if (!raw) return DEFAULT_LETTER_SETTINGS.categories;
  let list: LetterCategory[] = [];
  if (Array.isArray(raw)) {
    list = raw.filter(Boolean) as LetterCategory[];
  } else if (typeof raw === 'object') {
    list = Object.entries(raw as Record<string, LetterCategory>)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, v]) => v)
      .filter(Boolean);
  }
  return list.length > 0 ? list : DEFAULT_LETTER_SETTINGS.categories;
}

function normalizeLetterGame(
  game: LetterGameState | null | undefined,
): LetterGameState | null {
  if (!game) return null;
  const rawSubmissions = game.submissions ?? {};
  const submissions: Record<string, Record<string, string>> = {};
  for (const [pid, map] of Object.entries(rawSubmissions)) {
    if (map && typeof map === 'object') {
      submissions[pid] = { ...map };
    }
  }
  const rawObjections = game.objections ?? {};
  const objections: Record<string, Record<string, boolean>> = {};
  for (const [key, map] of Object.entries(rawObjections)) {
    if (map && typeof map === 'object') {
      objections[key] = { ...map };
    }
  }
  return {
    ...game,
    timerEnabled: typeof game.timerEnabled === 'boolean' ? game.timerEnabled : undefined,
    durationSec: clampInt(
      game.durationSec,
      15,
      120,
      DEFAULT_LETTER_SETTINGS.durationSec,
    ),
    speedBonus: typeof game.speedBonus === 'boolean' ? game.speedBonus : true,
    categories: normalizeLetterCategories(game.categories),
    usedLetters: Array.isArray(game.usedLetters)
      ? game.usedLetters.filter(Boolean)
      : game.usedLetters && typeof game.usedLetters === 'object'
        ? Object.values(game.usedLetters as Record<string, string>).filter(Boolean)
        : [],
    writingStartedAt:
      typeof game.writingStartedAt === 'number' ? game.writingStartedAt : null,
    writingEndsAt: game.writingEndsAt ?? null,
    submissions,
    submittedPlayerIds: game.submittedPlayerIds ?? {},
    submittedAt: game.submittedAt ?? {},
    reviewCategoryIndex:
      typeof game.reviewCategoryIndex === 'number' ? game.reviewCategoryIndex : 0,
    rejectedAnswers: game.rejectedAnswers ?? {},
    duplicateAnswers: game.duplicateAnswers ?? {},
    objections,
    busStoppedById:
      typeof game.busStoppedById === 'string' && game.busStoppedById
        ? game.busStoppedById
        : null,
    roundPoints: game.roundPoints ?? {},
    matchScores: game.matchScores ?? {},
  };
}

function normalizeSnakesGame(
  game: SnakesLaddersGameState | null | undefined,
): SnakesLaddersGameState | null {
  if (!game) return null;
  const turnOrder = Array.isArray(game.turnOrder)
    ? game.turnOrder.filter(Boolean)
    : game.turnOrder && typeof game.turnOrder === 'object'
      ? Object.values(game.turnOrder as Record<string, string>).filter(Boolean)
      : [];
  return {
    ...game,
    speed: game.speed === 'fast' ? 'fast' : 'normal',
    exactFinish: Boolean(game.exactFinish),
    turnOrder,
    currentTurnIndex:
      typeof game.currentTurnIndex === 'number' ? game.currentTurnIndex : 0,
    positions: game.positions ?? {},
    rollCounts: game.rollCounts ?? {},
    laddersClimbed: game.laddersClimbed ?? {},
    snakesBitten: game.snakesBitten ?? {},
    consecutiveSixes:
      typeof game.consecutiveSixes === 'number' ? game.consecutiveSixes : 0,
    lastMove: game.lastMove ?? null,
    winnerId: game.winnerId ?? null,
    turnCount: typeof game.turnCount === 'number' ? game.turnCount : 0,
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function normalizeBankEventsLog(raw: unknown): BankLogEntry[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean) as BankLogEntry[];
  if (typeof raw === 'object') {
    return Object.entries(raw as Record<string, BankLogEntry>)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, v]) => v)
      .filter(Boolean);
  }
  return [];
}

function normalizeNumberArray(raw: unknown): number[] {
  if (!raw) return [];
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];
  return arr
    .map((v) => Number(v))
    .filter((n) => Number.isFinite(n));
}

function normalizeBankTrade(raw: unknown): BankTradeOffer | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Partial<BankTradeOffer>;
  if (!t.fromPlayerId || !t.toPlayerId) return null;
  return {
    id: typeof t.id === 'string' ? t.id : `bt_${Date.now()}`,
    fromPlayerId: t.fromPlayerId,
    toPlayerId: t.toPlayerId,
    offerCash: typeof t.offerCash === 'number' ? t.offerCash : 0,
    requestCash: typeof t.requestCash === 'number' ? t.requestCash : 0,
    offerPropertyIndices: normalizeNumberArray(t.offerPropertyIndices),
    requestPropertyIndices: normalizeNumberArray(t.requestPropertyIndices),
    createdAt: typeof t.createdAt === 'number' ? t.createdAt : Date.now(),
  };
}

function normalizeBankGame(
  game: BankGameState | null | undefined,
): BankGameState | null {
  if (!game) return null;
  const turnOrder = Array.isArray(game.turnOrder)
    ? game.turnOrder.filter(Boolean)
    : game.turnOrder && typeof game.turnOrder === 'object'
      ? Object.values(game.turnOrder as Record<string, string>).filter(Boolean)
      : [];

  const rawProps = game.properties ?? {};
  const properties: Record<string, BankPropertyState> = {};
  for (const [k, v] of Object.entries(rawProps)) {
    if (v && typeof v === 'object' && v.ownerId) {
      properties[k] = {
        ownerId: v.ownerId,
        level: typeof v.level === 'number' ? v.level : 0,
        mortgaged: Boolean(v.mortgaged),
      };
    }
  }

  return {
    ...game,
    startingCash: game.startingCash === 2000 ? 2000 : 1500,
    maxTurns: game.maxTurns === 40 || game.maxTurns === 60 ? game.maxTurns : 0,
    turnOrder,
    currentTurnIndex:
      typeof game.currentTurnIndex === 'number' ? game.currentTurnIndex : 0,
    turnStage: game.turnStage === 'action' ? 'action' : 'roll',
    positions: game.positions ?? {},
    cash: game.cash ?? {},
    jailTurns: game.jailTurns ?? {},
    bankruptIds: game.bankruptIds ?? {},
    properties,
    parkingPot: typeof game.parkingPot === 'number' ? game.parkingPot : 0,
    consecutiveDoubles:
      typeof game.consecutiveDoubles === 'number' ? game.consecutiveDoubles : 0,
    hasPendingExtraRoll: Boolean(game.hasPendingExtraRoll),
    debtCreditorId: game.debtCreditorId ?? null,
    pendingTrade: normalizeBankTrade(game.pendingTrade),
    lastMove: game.lastMove
      ? {
          ...game.lastMove,
          dice: Array.isArray(game.lastMove.dice) && game.lastMove.dice.length === 2
            ? [game.lastMove.dice[0], game.lastMove.dice[1]]
            : [1, 1],
          cardDrawn: game.lastMove.cardDrawn ?? null,
        }
      : null,
    eventsLog: normalizeBankEventsLog(game.eventsLog),
    winnerId: game.winnerId ?? null,
    turnCount: typeof game.turnCount === 'number' ? game.turnCount : 0,
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function normalizeLudoPiecesTuple(raw: unknown): [number, number, number, number] {
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? [
          (raw as Record<string, unknown>)['0'],
          (raw as Record<string, unknown>)['1'],
          (raw as Record<string, unknown>)['2'],
          (raw as Record<string, unknown>)['3'],
        ]
      : [];
  const toVal = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : -1);
  return [toVal(arr[0]), toVal(arr[1]), toVal(arr[2]), toVal(arr[3])];
}

function normalizeLudoGame(
  game: LudoGameState | null | undefined,
): LudoGameState | null {
  if (!game) return null;
  const turnOrder = Array.isArray(game.turnOrder)
    ? game.turnOrder.filter(Boolean)
    : game.turnOrder && typeof game.turnOrder === 'object'
      ? Object.values(game.turnOrder as Record<string, string>).filter(Boolean)
      : [];

  const rawPieces = game.pieces ?? {};
  const pieces: Record<string, [number, number, number, number]> = {};
  for (const id of new Set([...turnOrder, ...Object.keys(rawPieces)])) {
    pieces[id] = normalizeLudoPiecesTuple(rawPieces[id]);
  }

  const rawColors = game.playerColors ?? {};
  const playerColors: Record<string, LudoColor> = {};
  for (const [k, v] of Object.entries(rawColors)) {
    if (v === 'red' || v === 'green' || v === 'yellow' || v === 'blue') {
      playerColors[k] = v;
    }
  }

  const rawLastMove = game.lastMove;
  const capturedRaw = rawLastMove?.capturedTargets;
  const normalizedCaptured = Array.isArray(capturedRaw)
    ? capturedRaw.filter(Boolean)
    : capturedRaw && typeof capturedRaw === 'object'
      ? Object.values(capturedRaw as Record<string, { playerId: string; color: LudoColor; pieceIndex: number }>).filter(Boolean)
      : undefined;

  return {
    ...game,
    phase: game.phase === 'finished' ? 'finished' : 'playing',
    turnOrder,
    playerColors,
    currentTurnIndex: typeof game.currentTurnIndex === 'number' ? game.currentTurnIndex : 0,
    turnStage: game.turnStage === 'choose-piece' ? 'choose-piece' : 'roll',
    lastDiceValue: typeof game.lastDiceValue === 'number' ? game.lastDiceValue : null,
    pieces,
    capturesCount: game.capturesCount ?? {},
    rollCounts: game.rollCounts ?? {},
    consecutiveSixes: typeof game.consecutiveSixes === 'number' ? game.consecutiveSixes : 0,
    lastMove: rawLastMove
      ? {
          ...rawLastMove,
          capturedTargets: normalizedCaptured,
        }
      : null,
    winnerId: game.winnerId ?? null,
    turnCount: typeof game.turnCount === 'number' ? game.turnCount : 0,
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function normalizeDominoTilesList(raw: unknown): DominoTile[] {
  if (!raw) return [];
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'object'
      ? Object.entries(raw as Record<string, DominoTile>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  return arr.filter(
    (t): t is DominoTile =>
      Boolean(t) &&
      typeof t.id === 'string' &&
      typeof t.a === 'number' &&
      typeof t.b === 'number',
  );
}

function normalizeDominoPlacedList(raw: unknown): DominoPlacedTile[] {
  if (!raw) return [];
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'object'
      ? Object.entries(raw as Record<string, DominoPlacedTile>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  return arr.filter(
    (t): t is DominoPlacedTile =>
      Boolean(t) &&
      typeof t.id === 'string' &&
      typeof t.left === 'number' &&
      typeof t.right === 'number',
  );
}

function normalizeDominoGame(
  game: DominoGameState | null | undefined,
): DominoGameState | null {
  if (!game) return null;
  const turnOrder = Array.isArray(game.turnOrder)
    ? game.turnOrder.filter(Boolean)
    : game.turnOrder && typeof game.turnOrder === 'object'
      ? Object.values(game.turnOrder as Record<string, string>).filter(Boolean)
      : [];

  const rawHands = game.hands ?? {};
  const hands: Record<string, DominoTile[]> = {};
  for (const pid of new Set([...turnOrder, ...Object.keys(rawHands)])) {
    hands[pid] = normalizeDominoTilesList(rawHands[pid]);
  }

  const rawTeamScores = game.teamScores as unknown;
  let teamScores: [number, number] = [0, 0];
  if (Array.isArray(rawTeamScores)) {
    teamScores = [
      typeof rawTeamScores[0] === 'number' ? rawTeamScores[0] : 0,
      typeof rawTeamScores[1] === 'number' ? rawTeamScores[1] : 0,
    ];
  } else if (rawTeamScores && typeof rawTeamScores === 'object') {
    const obj = rawTeamScores as Record<string, unknown>;
    teamScores = [
      typeof obj['0'] === 'number' ? (obj['0'] as number) : 0,
      typeof obj['1'] === 'number' ? (obj['1'] as number) : 0,
    ];
  }

  let roundSummary = game.roundSummary ?? null;
  if (roundSummary) {
    const rawWinners = roundSummary.winnerIds as unknown;
    const winnerIds = Array.isArray(rawWinners)
      ? rawWinners.filter(Boolean)
      : rawWinners && typeof rawWinners === 'object'
        ? Object.values(rawWinners as Record<string, string>).filter(Boolean)
        : [];
    const rawRemHands = roundSummary.remainingHandsByPlayer ?? {};
    const remainingHandsByPlayer: Record<string, DominoTile[]> = {};
    for (const pid of new Set([...turnOrder, ...Object.keys(rawRemHands)])) {
      remainingHandsByPlayer[pid] = normalizeDominoTilesList(rawRemHands[pid]);
    }
    roundSummary = {
      ...roundSummary,
      winnerIds,
      winnerTeamIndex:
        roundSummary.winnerTeamIndex === 0 || roundSummary.winnerTeamIndex === 1
          ? roundSummary.winnerTeamIndex
          : null,
      remainingPipsByPlayer: roundSummary.remainingPipsByPlayer ?? {},
      remainingHandsByPlayer,
    };
  }

  return {
    ...game,
    roundNumber: typeof game.roundNumber === 'number' ? game.roundNumber : 1,
    targetScore: game.targetScore === 150 ? 150 : 100,
    mode: game.mode === 'teams' ? 'teams' : 'solo',
    phase:
      game.phase === 'round-results' || game.phase === 'finished'
        ? game.phase
        : 'playing',
    turnOrder,
    currentTurnIndex:
      typeof game.currentTurnIndex === 'number' ? game.currentTurnIndex : 0,
    openingPlayerId: game.openingPlayerId ?? turnOrder[0] ?? '',
    hands,
    boneyard: normalizeDominoTilesList(game.boneyard),
    chain: normalizeDominoPlacedList(game.chain),
    leftEnd: typeof game.leftEnd === 'number' ? game.leftEnd : null,
    rightEnd: typeof game.rightEnd === 'number' ? game.rightEnd : null,
    consecutivePasses:
      typeof game.consecutivePasses === 'number' ? game.consecutivePasses : 0,
    scores: game.scores ?? {},
    teamScores,
    roundSummary,
    lastMove: game.lastMove ?? null,
    winnerId: game.winnerId ?? null,
    winnerTeamIndex:
      game.winnerTeamIndex === 0 || game.winnerTeamIndex === 1
        ? game.winnerTeamIndex
        : null,
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function normalizeShayebCardsList(raw: unknown): ShayebCard[] {
  if (!raw) return [];
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'object'
      ? Object.entries(raw as Record<string, ShayebCard>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  return arr.filter(
    (c): c is ShayebCard =>
      Boolean(c) &&
      typeof c.id === 'string' &&
      typeof c.rank === 'string' &&
      typeof c.suit === 'string',
  );
}

function normalizeShayebGame(
  game: ShayebGameState | null | undefined,
): ShayebGameState | null {
  if (!game) return null;
  const turnOrder = Array.isArray(game.turnOrder)
    ? game.turnOrder.filter(Boolean)
    : game.turnOrder && typeof game.turnOrder === 'object'
      ? Object.values(game.turnOrder as Record<string, string>).filter(Boolean)
      : [];

  const rawHands = game.hands ?? {};
  const hands: Record<string, ShayebCard[]> = {};
  for (const pid of new Set([...turnOrder, ...Object.keys(rawHands)])) {
    hands[pid] = normalizeShayebCardsList(rawHands[pid]);
  }

  const rawWinners = game.winnersOrder as unknown;
  const winnersOrder = Array.isArray(rawWinners)
    ? rawWinners.filter(Boolean)
    : rawWinners && typeof rawWinners === 'object'
      ? Object.values(rawWinners as Record<string, string>).filter(Boolean)
      : [];

  const rawLastPair = game.lastDiscardedPair as unknown;
  const pairArr = normalizeShayebCardsList(rawLastPair);
  const lastDiscardedPair: [ShayebCard, ShayebCard] | null =
    pairArr.length >= 2 ? [pairArr[0], pairArr[1]] : null;

  let lastMove = game.lastMove ?? null;
  if (lastMove) {
    const movePair = normalizeShayebCardsList(lastMove.matchedPair);
    lastMove = {
      ...lastMove,
      matchedPair: movePair.length >= 2 ? [movePair[0], movePair[1]] : null,
      drawerFinished: Boolean(lastMove.drawerFinished),
      donorFinished: Boolean(lastMove.donorFinished),
    };
  }

  return {
    ...game,
    phase: game.phase === 'finished' ? 'finished' : 'playing',
    turnOrder,
    currentTurnId: game.currentTurnId ?? turnOrder[0] ?? '',
    turnStage: game.turnStage === 'discard-pair' ? 'discard-pair' : 'draw',
    lastDrawnCardId: game.lastDrawnCardId ?? null,
    hands,
    discardedCount:
      typeof game.discardedCount === 'number' ? game.discardedCount : 0,
    lastDiscardedPair,
    winnersOrder,
    loserId: game.loserId ?? null,
    lastMove,
    turnCount: typeof game.turnCount === 'number' ? game.turnCount : 0,
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function normalizeSpadesCardsList(raw: unknown): SpadesCard[] {
  if (!raw) return [];
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'object'
      ? Object.entries(raw as Record<string, SpadesCard>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  return arr.filter(
    (c): c is SpadesCard =>
      Boolean(c) &&
      typeof c.id === 'string' &&
      typeof c.suit === 'string' &&
      typeof c.rank === 'string' &&
      typeof c.value === 'number',
  );
}

function normalizeSpadesPlaysList(raw: unknown): SpadesPlay[] {
  if (!raw) return [];
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'object'
      ? Object.entries(raw as Record<string, SpadesPlay>)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, v]) => v)
      : [];
  return arr.filter(
    (p): p is SpadesPlay =>
      Boolean(p) &&
      typeof p.playerId === 'string' &&
      Boolean(p.card) &&
      typeof p.card.id === 'string' &&
      typeof p.card.value === 'number',
  );
}

function normalizeSpadesNumberTuple(raw: unknown): [number, number] {
  if (Array.isArray(raw)) {
    return [
      typeof raw[0] === 'number' ? raw[0] : 0,
      typeof raw[1] === 'number' ? raw[1] : 0,
    ];
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    return [
      typeof obj['0'] === 'number' ? (obj['0'] as number) : 0,
      typeof obj['1'] === 'number' ? (obj['1'] as number) : 0,
    ];
  }
  return [0, 0];
}

function normalizeSpadesGame(
  game: SpadesGameState | null | undefined,
): SpadesGameState | null {
  if (!game) return null;
  const turnOrder = Array.isArray(game.turnOrder)
    ? game.turnOrder.filter(Boolean)
    : game.turnOrder && typeof game.turnOrder === 'object'
      ? Object.values(game.turnOrder as Record<string, string>).filter(Boolean)
      : [];

  const rawHands = game.hands ?? {};
  const hands: Record<string, SpadesCard[]> = {};
  for (const pid of new Set([...turnOrder, ...Object.keys(rawHands)])) {
    hands[pid] = normalizeSpadesCardsList(rawHands[pid]);
  }

  let lastCompletedTrick = game.lastCompletedTrick ?? null;
  if (lastCompletedTrick) {
    lastCompletedTrick = {
      ...lastCompletedTrick,
      plays: normalizeSpadesPlaysList(lastCompletedTrick.plays),
    };
  }

  let roundSummary = game.roundSummary ?? null;
  if (roundSummary) {
    const rawTeams = roundSummary.teams as unknown;
    const teamsArr: SpadesTeamRoundBreakdown[] = Array.isArray(rawTeams)
      ? rawTeams
      : rawTeams && typeof rawTeams === 'object'
        ? [
            (rawTeams as Record<string, SpadesTeamRoundBreakdown>)['0'],
            (rawTeams as Record<string, SpadesTeamRoundBreakdown>)['1'],
          ]
        : [];
    const safeTeam = (idx: 0 | 1): SpadesTeamRoundBreakdown => {
      const t = teamsArr[idx];
      const rawPids = t?.playerIds as unknown;
      const pArr = Array.isArray(rawPids)
        ? rawPids.filter(Boolean)
        : rawPids && typeof rawPids === 'object'
          ? Object.values(rawPids as Record<string, string>).filter(Boolean)
          : [];
      return {
        teamIndex: idx,
        playerIds: [
          pArr[0] ?? turnOrder[idx] ?? '',
          pArr[1] ?? turnOrder[idx + 2] ?? '',
        ],
        teamBid: typeof t?.teamBid === 'number' ? t.teamBid : 0,
        teamTricks: typeof t?.teamTricks === 'number' ? t.teamTricks : 0,
        contractPoints: typeof t?.contractPoints === 'number' ? t.contractPoints : 0,
        nilPoints: typeof t?.nilPoints === 'number' ? t.nilPoints : 0,
        bagsGained: typeof t?.bagsGained === 'number' ? t.bagsGained : 0,
        bagPenalty: typeof t?.bagPenalty === 'number' ? t.bagPenalty : 0,
        totalDelta: typeof t?.totalDelta === 'number' ? t.totalDelta : 0,
        newScore: typeof t?.newScore === 'number' ? t.newScore : 0,
        newBags: typeof t?.newBags === 'number' ? t.newBags : 0,
      };
    };

    roundSummary = {
      roundNumber:
        typeof roundSummary.roundNumber === 'number' ? roundSummary.roundNumber : 1,
      teams: [safeTeam(0), safeTeam(1)],
      bidsByPlayer: roundSummary.bidsByPlayer ?? {},
      tricksByPlayer: roundSummary.tricksByPlayer ?? {},
    };
  }

  return {
    ...game,
    roundNumber: typeof game.roundNumber === 'number' ? game.roundNumber : 1,
    targetScore:
      game.targetScore === 100 || game.targetScore === 500 ? game.targetScore : 250,
    phase:
      game.phase === 'playing' ||
      game.phase === 'round-results' ||
      game.phase === 'finished'
        ? game.phase
        : 'bidding',
    turnOrder,
    dealerIndex: typeof game.dealerIndex === 'number' ? game.dealerIndex : 0,
    currentTurnIndex:
      typeof game.currentTurnIndex === 'number' ? game.currentTurnIndex : 0,
    hands,
    bids: game.bids ?? {},
    tricksWon: game.tricksWon ?? {},
    spadesBroken: Boolean(game.spadesBroken),
    currentTrick: normalizeSpadesPlaysList(game.currentTrick),
    completedTricksCount:
      typeof game.completedTricksCount === 'number' ? game.completedTricksCount : 0,
    lastCompletedTrick,
    teamScores: normalizeSpadesNumberTuple(game.teamScores),
    teamBags: normalizeSpadesNumberTuple(game.teamBags),
    roundSummary,
    winnerTeamIndex:
      game.winnerTeamIndex === 0 || game.winnerTeamIndex === 1
        ? game.winnerTeamIndex
        : null,
    startedAt: typeof game.startedAt === 'number' ? game.startedAt : Date.now(),
  };
}

function ensureFourPlayersForSpades(room: RoomState): {
  players: Record<string, Player>;
  scores: Record<string, number>;
  roomForSpades: RoomState;
} {
  const players = { ...(room.players ?? {}) };
  const scores = { ...(room.scores ?? {}) };
  while (Object.keys(players).length < 4) {
    const bot = createBotPlayerRecord(players, 'medium');
    players[bot.id] = bot;
    scores[bot.id] = scores[bot.id] ?? 0;
  }
  return {
    players,
    scores,
    roomForSpades: {
      ...room,
      players,
      scores,
    },
  };
}

function sanitizePlayersMap(
  rawPlayers: Record<string, Player> | undefined | null,
  kickedPlayerIds: Record<string, number>,
  kickedDeviceIds: Record<string, number>,
  bannedPlayerIds: Record<string, number> = {},
  bannedDeviceIds: Record<string, number> = {},
): { players: Record<string, Player>; ghostIds: string[] } {
  const players: Record<string, Player> = {};
  const ghostIds: string[] = [];
  if (!rawPlayers || typeof rawPlayers !== 'object') {
    return { players, ghostIds };
  }

  for (const [key, entry] of Object.entries(rawPlayers)) {
    // Reject malformed ghost entries (e.g., partial { isOnline: false, disconnectedAt } created by stale onDisconnect)
    if (
      !entry ||
      typeof entry !== 'object' ||
      typeof entry.id !== 'string' ||
      entry.id.trim().length === 0 ||
      typeof entry.name !== 'string' ||
      entry.name.trim().length === 0
    ) {
      ghostIds.push(key);
      continue;
    }

    const bannedById = bannedPlayerIds[key] ?? bannedPlayerIds[entry.id];
    const bannedByDevice = entry.deviceId ? bannedDeviceIds[entry.deviceId] : undefined;
    if (typeof bannedById === 'number' || typeof bannedByDevice === 'number') {
      ghostIds.push(key);
      continue;
    }

    const joinedAt = typeof entry.joinedAt === 'number' ? entry.joinedAt : 0;
    const kickedByIdAt = kickedPlayerIds[key] ?? kickedPlayerIds[entry.id];
    const kickedByDeviceAt = entry.deviceId ? kickedDeviceIds[entry.deviceId] : undefined;
    if (
      (typeof kickedByIdAt === 'number' && kickedByIdAt >= joinedAt) ||
      (typeof kickedByDeviceAt === 'number' && kickedByDeviceAt >= joinedAt)
    ) {
      ghostIds.push(key);
      continue;
    }

    players[key] = entry;
  }

  return { players, ghostIds };
}

function normalizeRoom(data: RoomState): RoomState {
  const kickedPlayerIds = data.kickedPlayerIds ?? {};
  const kickedDeviceIds = data.kickedDeviceIds ?? {};
  const bannedPlayerIds = data.bannedPlayerIds ?? {};
  const bannedDeviceIds = data.bannedDeviceIds ?? {};
  const { players } = sanitizePlayersMap(
    data.players,
    kickedPlayerIds,
    kickedDeviceIds,
    bannedPlayerIds,
    bannedDeviceIds,
  );
  const rawLetterSettings = data.letterSettings;
  const normalizedLetterSettings: LetterSettings = rawLetterSettings
    ? {
        totalRounds: clampInt(
          rawLetterSettings.totalRounds,
          3,
          25,
          DEFAULT_LETTER_SETTINGS.totalRounds,
        ),
        durationSec: clampInt(
          rawLetterSettings.durationSec,
          15,
          120,
          DEFAULT_LETTER_SETTINGS.durationSec,
        ),
        categories: normalizeLetterCategories(rawLetterSettings.categories),
        speedBonus:
          typeof rawLetterSettings.speedBonus === 'boolean'
            ? rawLetterSettings.speedBonus
            : true,
      }
    : DEFAULT_LETTER_SETTINGS;

  return {
    ...data,
    players,
    kickedPlayerIds,
    kickedDeviceIds,
    bannedPlayerIds,
    bannedDeviceIds,
    timerEnabled: typeof data.timerEnabled === 'boolean' ? data.timerEnabled : true,
    baraSettings: data.baraSettings ?? DEFAULT_BARA_SETTINGS,
    baraGame: normalizeBaraGame(data.baraGame),
    meenSettings: {
      ...DEFAULT_MEEN_SETTINGS,
      ...(data.meenSettings ?? {}),
      category: normalizeMeenCategoryId(
        data.meenSettings?.category ?? DEFAULT_MEEN_SETTINGS.category,
      ),
      autoAdvanceSec: normalizeAutoAdvanceSec(data.meenSettings?.autoAdvanceSec),
    },
    meenGame: normalizeMeenGame(data.meenGame),
    codenamesGame: normalizeCodenamesGame(data.codenamesGame, players),
    drawSettings: data.drawSettings ?? DEFAULT_DRAW_SETTINGS,
    drawGame: normalizeDrawGame(data.drawGame),
    telephoneSettings: data.telephoneSettings ?? DEFAULT_TELEPHONE_SETTINGS,
    telephoneGame: normalizeTelephoneGame(data.telephoneGame),
    wyrSettings: {
      ...DEFAULT_WYR_SETTINGS,
      ...(data.wyrSettings ?? {}),
      category: normalizeWyrCategoryId(
        data.wyrSettings?.category ?? DEFAULT_WYR_SETTINGS.category,
      ),
      totalRounds: clampInt(
        data.wyrSettings?.totalRounds,
        5,
        45,
        DEFAULT_WYR_SETTINGS.totalRounds,
      ),
      votingDurationSec: clampInt(
        data.wyrSettings?.votingDurationSec,
        10,
        60,
        DEFAULT_WYR_SETTINGS.votingDurationSec,
      ),
      speedBonus:
        typeof data.wyrSettings?.speedBonus === 'boolean'
          ? data.wyrSettings.speedBonus
          : true,
      autoAdvanceSec: normalizeAutoAdvanceSec(data.wyrSettings?.autoAdvanceSec),
    },
    wyrGame: normalizeWyrGame(data.wyrGame),
    customWyrQuestions: normalizeWyrQuestionsList(data.customWyrQuestions),
    letterSettings: normalizedLetterSettings,
    letterGame: normalizeLetterGame(data.letterGame),
    snakesSettings: {
      ...DEFAULT_SNAKES_SETTINGS,
      ...(data.snakesSettings ?? {}),
    },
    snakesGame: normalizeSnakesGame(data.snakesGame),
    bankSettings: {
      ...DEFAULT_BANK_SETTINGS,
      ...(data.bankSettings ?? {}),
    },
    bankGame: normalizeBankGame(data.bankGame),
    ludoGame: normalizeLudoGame(data.ludoGame),
    dominoSettings: {
      ...DEFAULT_DOMINO_SETTINGS,
      ...(data.dominoSettings ?? {}),
    },
    dominoGame: normalizeDominoGame(data.dominoGame),
    shayebGame: normalizeShayebGame(data.shayebGame),
    spadesSettings: {
      ...DEFAULT_SPADES_SETTINGS,
      ...(data.spadesSettings ?? {}),
    },
    spadesGame: normalizeSpadesGame(data.spadesGame),
    ikhdaahomSettings: {
      ...DEFAULT_IKHDAAHOM_SETTINGS,
      ...(data.ikhdaahomSettings ?? {}),
      totalRounds: clampInt(
        data.ikhdaahomSettings?.totalRounds,
        5,
        50,
        DEFAULT_IKHDAAHOM_SETTINGS.totalRounds,
      ),
      bluffDurationSec: clampInt(
        data.ikhdaahomSettings?.bluffDurationSec,
        15,
        60,
        DEFAULT_IKHDAAHOM_SETTINGS.bluffDurationSec,
      ),
      voteDurationSec: clampInt(
        data.ikhdaahomSettings?.voteDurationSec,
        10,
        60,
        DEFAULT_IKHDAAHOM_SETTINGS.voteDurationSec,
      ),
      speedBonus:
        typeof data.ikhdaahomSettings?.speedBonus === 'boolean'
          ? data.ikhdaahomSettings.speedBonus
          : true,
      category: normalizeSharedQuizCategoryId(
        data.ikhdaahomSettings?.category ?? DEFAULT_IKHDAAHOM_SETTINGS.category,
      ),
      autoAdvanceSec: normalizeAutoAdvanceSec(data.ikhdaahomSettings?.autoAdvanceSec),
    },
    ikhdaahomGame: normalizeIkhdaahomGame(data.ikhdaahomGame),
    mafiaSettings: {
      ...DEFAULT_MAFIA_SETTINGS,
      ...(data.mafiaSettings ?? {}),
    },
    mafiaGame: normalizeMafiaGame(data.mafiaGame),
    meenElaqrabSettings: {
      ...DEFAULT_MEEN_ELAQRAB_SETTINGS,
      ...(data.meenElaqrabSettings ?? {}),
      totalRounds: clampInt(
        data.meenElaqrabSettings?.totalRounds,
        5,
        50,
        DEFAULT_MEEN_ELAQRAB_SETTINGS.totalRounds,
      ),
      guessDurationSec: clampInt(
        data.meenElaqrabSettings?.guessDurationSec,
        10,
        60,
        DEFAULT_MEEN_ELAQRAB_SETTINGS.guessDurationSec,
      ),
      speedBonus:
        typeof data.meenElaqrabSettings?.speedBonus === 'boolean'
          ? data.meenElaqrabSettings.speedBonus
          : true,
      category: normalizeSharedQuizCategoryId(
        data.meenElaqrabSettings?.category ?? DEFAULT_MEEN_ELAQRAB_SETTINGS.category,
      ),
      difficulty: normalizeQuizDifficulty(
        data.meenElaqrabSettings?.difficulty ?? DEFAULT_MEEN_ELAQRAB_SETTINGS.difficulty,
      ),
      autoAdvanceSec: normalizeAutoAdvanceSec(data.meenElaqrabSettings?.autoAdvanceSec),
    },
    meenElaqrabGame: normalizeMeenElaqrabGame(data.meenElaqrabGame),
    whoAmISettings: {
      ...DEFAULT_WHO_AM_I_SETTINGS,
      ...(data.whoAmISettings ?? {}),
      roundsPerPlayer: clampInt(
        data.whoAmISettings?.roundsPerPlayer,
        1,
        15,
        DEFAULT_WHO_AM_I_SETTINGS.roundsPerPlayer,
      ),
      turnDurationSec: clampInt(
        data.whoAmISettings?.turnDurationSec,
        15,
        120,
        DEFAULT_WHO_AM_I_SETTINGS.turnDurationSec,
      ),
      speedBonus:
        typeof data.whoAmISettings?.speedBonus === 'boolean'
          ? data.whoAmISettings.speedBonus
          : true,
      category: normalizeWhoAmICategoryId(
        data.whoAmISettings?.category ?? DEFAULT_WHO_AM_I_SETTINGS.category,
      ),
      difficulty: normalizeQuizDifficulty(
        data.whoAmISettings?.difficulty ?? DEFAULT_WHO_AM_I_SETTINGS.difficulty,
      ),
      autoAdvanceSec: normalizeAutoAdvanceSec(data.whoAmISettings?.autoAdvanceSec),
    },
    whoAmIGame: normalizeWhoAmIGame(data.whoAmIGame),
    mazadSettings: {
      ...DEFAULT_MAZAD_SETTINGS,
      ...(data.mazadSettings ?? {}),
      totalRounds: clampInt(
        data.mazadSettings?.totalRounds,
        3,
        30,
        DEFAULT_MAZAD_SETTINGS.totalRounds,
      ),
      proofDurationSec: clampInt(
        data.mazadSettings?.proofDurationSec,
        10,
        60,
        DEFAULT_MAZAD_SETTINGS.proofDurationSec ?? 30,
      ),
      speedBonus:
        typeof data.mazadSettings?.speedBonus === 'boolean'
          ? data.mazadSettings.speedBonus
          : true,
      category: normalizeSharedQuizCategoryId(
        data.mazadSettings?.category ?? DEFAULT_MAZAD_SETTINGS.category,
      ),
      autoAdvanceSec: normalizeAutoAdvanceSec(data.mazadSettings?.autoAdvanceSec),
    },
    mazadGame: normalizeMazadGame(data.mazadGame),
    triviaSettings: {
      ...DEFAULT_TRIVIA_SETTINGS,
      ...(data.triviaSettings ?? {}),
      totalRounds: clampInt(
        data.triviaSettings?.totalRounds,
        5,
        50,
        DEFAULT_TRIVIA_SETTINGS.totalRounds,
      ),
      questionDurationSec: clampInt(
        data.triviaSettings?.questionDurationSec,
        10,
        60,
        DEFAULT_TRIVIA_SETTINGS.questionDurationSec,
      ),
      speedBonus:
        typeof data.triviaSettings?.speedBonus === 'boolean'
          ? data.triviaSettings.speedBonus
          : true,
      category: normalizeSharedQuizCategoryId(
        data.triviaSettings?.category ?? DEFAULT_TRIVIA_SETTINGS.category,
      ),
      difficulty: normalizeQuizDifficulty(
        data.triviaSettings?.difficulty ?? DEFAULT_TRIVIA_SETTINGS.difficulty,
      ),
      autoAdvanceSec: normalizeAutoAdvanceSec(data.triviaSettings?.autoAdvanceSec),
    },
    triviaGame: normalizeTriviaGame(data.triviaGame),
    buzzerSettings: {
      ...DEFAULT_BUZZER_SETTINGS,
      ...(data.buzzerSettings ?? {}),
      totalRounds: clampInt(
        data.buzzerSettings?.totalRounds,
        5,
        50,
        DEFAULT_BUZZER_SETTINGS.totalRounds,
      ),
      answerDurationSec: clampInt(
        data.buzzerSettings?.answerDurationSec,
        8,
        60,
        DEFAULT_BUZZER_SETTINGS.answerDurationSec,
      ),
      speedBonus:
        typeof data.buzzerSettings?.speedBonus === 'boolean'
          ? data.buzzerSettings.speedBonus
          : true,
      category: normalizeSharedQuizCategoryId(
        data.buzzerSettings?.category ?? DEFAULT_BUZZER_SETTINGS.category,
      ),
      difficulty: normalizeQuizDifficulty(
        data.buzzerSettings?.difficulty ?? DEFAULT_BUZZER_SETTINGS.difficulty,
      ),
      answerMode:
        data.buzzerSettings?.answerMode === 'choices' ||
        data.buzzerSettings?.answerMode === 'typing' ||
        data.buzzerSettings?.answerMode === 'mixed'
          ? data.buzzerSettings.answerMode
          : DEFAULT_BUZZER_SETTINGS.answerMode,
      autoAdvanceSec: normalizeAutoAdvanceSec(data.buzzerSettings?.autoAdvanceSec),
    },
    buzzerGame: normalizeBuzzerGame(data.buzzerGame),
    flagsSettings: {
      ...DEFAULT_FLAGS_SETTINGS,
      ...(data.flagsSettings ?? {}),
      totalRounds: clampInt(
        data.flagsSettings?.totalRounds,
        5,
        50,
        DEFAULT_FLAGS_SETTINGS.totalRounds,
      ),
      questionDurationSec: clampInt(
        data.flagsSettings?.questionDurationSec,
        10,
        60,
        DEFAULT_FLAGS_SETTINGS.questionDurationSec,
      ),
      speedBonus:
        typeof data.flagsSettings?.speedBonus === 'boolean'
          ? data.flagsSettings.speedBonus
          : true,
      category: normalizeFlagsCategoryId(
        data.flagsSettings?.category ?? DEFAULT_FLAGS_SETTINGS.category,
      ),
      difficulty: normalizeQuizDifficulty(
        data.flagsSettings?.difficulty ?? DEFAULT_FLAGS_SETTINGS.difficulty,
      ),
      answerMode: normalizeFlagsAnswerMode(
        data.flagsSettings?.answerMode ?? DEFAULT_FLAGS_SETTINGS.answerMode,
      ),
      autoAdvanceSec: normalizeAutoAdvanceSec(data.flagsSettings?.autoAdvanceSec),
    },
    flagsGame: normalizeFlagsGame(data.flagsGame),
    proverbsSettings: {
      ...DEFAULT_PROVERBS_SETTINGS,
      ...(data.proverbsSettings ?? {}),
      totalRounds: clampInt(
        data.proverbsSettings?.totalRounds,
        5,
        50,
        DEFAULT_PROVERBS_SETTINGS.totalRounds,
      ),
      questionDurationSec: clampInt(
        data.proverbsSettings?.questionDurationSec,
        10,
        60,
        DEFAULT_PROVERBS_SETTINGS.questionDurationSec,
      ),
      speedBonus:
        typeof data.proverbsSettings?.speedBonus === 'boolean'
          ? data.proverbsSettings.speedBonus
          : true,
      category: normalizeProverbsCategoryId(
        data.proverbsSettings?.category ?? DEFAULT_PROVERBS_SETTINGS.category,
      ),
      difficulty: normalizeQuizDifficulty(
        data.proverbsSettings?.difficulty ?? DEFAULT_PROVERBS_SETTINGS.difficulty,
      ),
      answerMode: normalizeProverbsAnswerMode(
        data.proverbsSettings?.answerMode ?? DEFAULT_PROVERBS_SETTINGS.answerMode,
      ),
      autoAdvanceSec: normalizeAutoAdvanceSec(data.proverbsSettings?.autoAdvanceSec),
    },
    proverbsGame: normalizeProverbsGame(data.proverbsGame),
    royalRumbleSettings: normalizeRoyalRumbleSettings(data.royalRumbleSettings),
    royalRumbleGame: normalizeRoyalRumbleGame(data.royalRumbleGame),
    wordRushSettings: normalizeWordRushSettings(data.wordRushSettings),
    wordRushGame: normalizeWordRushGame(data.wordRushGame),
    reversedWordsSettings: normalizeReversedWordsSettings(
      data.reversedWordsSettings,
    ),
    reversedWordsGame: normalizeReversedWordsGame(data.reversedWordsGame),
    billiardsSettings: normalizeBilliardsSettings(data.billiardsSettings),
    billiardsGame: normalizeBilliardsGame(data.billiardsGame),
    scores:
      data.scores && typeof data.scores === 'object' && !Array.isArray(data.scores)
        ? data.scores
        : {},
    chatMessages: normalizeChatMessages(data.chatMessages),
    usedBaraWords: normalizeStringArray(data.usedBaraWords),
    usedMeenQuestionIds: normalizeStringArray(data.usedMeenQuestionIds),
    usedCodenamesWords: normalizeStringArray(data.usedCodenamesWords),
    usedDrawWords: normalizeStringArray(data.usedDrawWords),
    usedTelephonePrompts: normalizeStringArray(data.usedTelephonePrompts),
    usedWyrQuestionIds: normalizeStringArray(data.usedWyrQuestionIds),
    usedIkhdaahomQuestionIds: normalizeStringArray(data.usedIkhdaahomQuestionIds),
    usedMeenElaqrabQuestionIds: normalizeStringArray(data.usedMeenElaqrabQuestionIds),
    usedWhoAmICharacterIds: normalizeStringArray(data.usedWhoAmICharacterIds),
    usedMazadPromptIds: normalizeStringArray(data.usedMazadPromptIds),
    usedTriviaQuestionIds: (() => {
      const merged = Array.from(
        new Set([
          ...normalizeStringArray(data.usedTriviaQuestionIds),
          ...normalizeStringArray(data.usedQuestionIds),
        ]),
      );
      if (data.code && merged.length > 0) {
        writeLocalUsedTriviaIdsForRoom(data.code, merged);
      }
      return merged;
    })(),
    usedQuestionIds: Array.from(
      new Set([
        ...normalizeStringArray(data.usedQuestionIds),
        ...normalizeStringArray(data.usedTriviaQuestionIds),
      ]),
    ),
    usedBuzzerQuestionIds: normalizeStringArray(data.usedBuzzerQuestionIds),
    usedFlagIds: normalizeStringArray(data.usedFlagIds),
    usedProverbIds: normalizeStringArray(data.usedProverbIds),
    usedRoyalRumblePromptIds: normalizeStringArray(data.usedRoyalRumblePromptIds),
    usedReversedWordIds: normalizeStringArray(data.usedReversedWordIds),
    usedQuizPrompts: normalizeUsedQuizPromptsMap(data.usedQuizPrompts),
  };
}

function canActorControlDrawer(
  _room: RoomState,
  game: DrawGameState,
  actorId: string,
): boolean {
  return actorId === game.drawerId;
}

function canActorGiveClue(_room: RoomState, game: CodenamesGameState, actorId: string): boolean {
  return isTeamSpymaster(game.assignments, game.currentTeam, actorId);
}

function canActorGuessCard(room: RoomState, game: CodenamesGameState, actorId: string): boolean {
  const assignment = game.assignments[actorId];
  if (assignment?.team === game.currentTeam && assignment.role === 'operative') {
    return true;
  }
  const hasRealOp = teamHasRealOperative(room.players, game.assignments, game.currentTeam);
  if (!hasRealOp && assignment?.team === game.currentTeam) {
    return true;
  }
  return false;
}

function canActorEndTurn(_room: RoomState, game: CodenamesGameState, actorId: string): boolean {
  const assignment = game.assignments[actorId];
  return assignment?.team === game.currentTeam;
}

/**
 * 1) Real Firebase Realtime Database Service
 * Active automatically whenever VITE_FIREBASE_* environment variables are configured.
 */
class FirebaseRoomService implements RoomService {
  readonly mode = 'firebase' as const;
  private db: Database;
  private presenceCleanups = new Map<string, () => void>();
  private presenceMeta = new Map<
    string,
    {
      code: string;
      playerId: string;
      status: 'lobby' | 'playing';
      name: string;
      sessionId?: string;
    }
  >();
  private lastSyncedStrokes = new Map<string, { count: number; lastId: string | null }>();
  private lastRoomTouchAt = new Map<string, number>();
  private hostTransferInFlight = new Map<string, Promise<void>>();
  private lastHostTransferAt = new Map<string, number>();
  private lastCleanupAt = 0;
  private serverTimeOffsetMs = 0;

  constructor(db: Database) {
    this.db = db;
    try {
      onValue(ref(this.db, '.info/serverTimeOffset'), (snap) => {
        const val = snap.val();
        if (typeof val === 'number' && Number.isFinite(val)) {
          this.serverTimeOffsetMs = val;
          setSyncedServerTimeOffset(val);
        }
      });
    } catch {
      // Ignore server time offset subscription errors
    }
  }

  getServerNow(): number {
    return Date.now() + this.serverTimeOffsetMs;
  }

  private async cleanupStaleRooms(skipCode?: string): Promise<void> {
    const now = this.getServerNow();
    if (now - this.lastCleanupAt < STALE_CLEANUP_THROTTLE_MS) return;
    this.lastCleanupAt = now;

    try {
      const snap = await get(ref(this.db, 'rooms'));
      if (!snap.exists()) return;
      const allRooms = snap.val() as Record<string, unknown> | null;
      if (!allRooms || typeof allRooms !== 'object') return;

      const staleCodes: string[] = [];
      for (const [roomCode, roomRaw] of Object.entries(allRooms)) {
        if (skipCode && roomCode === skipCode) continue;
        if (isRoomStale(roomRaw, now)) {
          staleCodes.push(roomCode);
          if (staleCodes.length >= MAX_STALE_CLEANUP_BATCH) break;
        }
      }

      if (staleCodes.length === 0) return;
      await Promise.allSettled(staleCodes.map((c) => remove(this.roomRef(c))));
    } catch {
      // Non-critical background cleanup
    }
  }

  private roomRef(code: string) {
    return ref(this.db, `rooms/${code}`);
  }

  private playerRef(code: string, playerId: string) {
    return ref(this.db, `rooms/${code}/players/${playerId}`);
  }

  private async safeUpdate(code: string, payload: Record<string, unknown>): Promise<void> {
    await update(this.roomRef(code), stripUndefined(payload));
  }

  private armOnDisconnectForKey(key: string) {
    const meta = this.presenceMeta.get(key);
    if (!meta) return;
    const pRef = this.playerRef(meta.code, meta.playerId);
    void onDisconnect(pRef)
      .cancel()
      .catch(() => {})
      .finally(() => {
        // Guard strictly against async race if cancelPresence/cleanupPresence ran while cancel() resolved
        const latest = this.presenceMeta.get(key);
        if (!latest || latest !== meta) return;
        // Mark player immediately offline with server disconnect timestamp in both lobby & playing.
        // Seat & score are preserved so the player can seamlessly rejoin via the room link before being kicked;
        // explicit departures via leaveRoom/kickPlayer/banPlayer cancel onDisconnect immediately.
        void onDisconnect(pRef).update(
          stripUndefined({
            isOnline: false,
            isConnected: false,
            status: 'disconnected',
            disconnectedAt: serverTimestamp(),
          }),
        );
      });
  }

  /**
   * Keeps `onDisconnect` registered across transient mobile network drops
   * by re-attaching whenever `.info/connected` transitions to `true`.
   */
  private registerPresence(
    code: string,
    playerId: string,
    status: 'lobby' | 'playing' = 'lobby',
    playerName = 'لاعب',
    sessionId?: string,
  ) {
    const key = `${code}:${playerId}`;
    this.cleanupPresence(code, playerId);
    this.presenceMeta.set(key, {
      code,
      playerId,
      status,
      name: stripTempBotSuffix(playerName) || 'لاعب',
      sessionId,
    });

    const connectedRef = ref(this.db, '.info/connected');
    const unsub = onValue(connectedRef, (snap) => {
      if (snap.val() === true) {
        this.armOnDisconnectForKey(key);
        const latest = this.presenceMeta.get(key);
        const clientDeviceType = detectClientDeviceType();
        const isHiddenMobile =
          clientDeviceType === 'mobile' &&
          typeof document !== 'undefined' &&
          document.visibilityState === 'hidden';
        if (latest && !isHiddenMobile) {
          void this.heartbeatPresence(
            latest.code,
            latest.playerId,
            latest.sessionId,
            clientDeviceType,
          );
        }
      }
    });

    this.presenceCleanups.set(key, () => {
      unsub();
    });
  }

  async cancelPresence(code: string, playerId: string): Promise<void> {
    this.cleanupPresence(code, playerId);
    try {
      await onDisconnect(this.playerRef(code, playerId)).cancel();
    } catch {
      // Best-effort server-side onDisconnect cancellation
    }
  }

  private syncPresenceModeForRoom(room: RoomState) {
    for (const [key, meta] of Array.from(this.presenceMeta.entries())) {
      if (meta.code !== room.code) continue;
      const p = room.players?.[meta.playerId];
      const wasBanned = isPlayerBannedFromRoom(room, meta.playerId, p?.deviceId);
      const kickRemSec = getKickCooldownRemainingSec(
        room,
        meta.playerId,
        p?.deviceId,
      );
      const supersededByNewTab = Boolean(
        meta.sessionId && p?.sessionId && p.sessionId !== meta.sessionId,
      );

      // Immediately disarm onDisconnect if player was removed, kicked, banned, or superseded by a newer tab
      if (!p || wasBanned || kickRemSec > 0 || supersededByNewTab) {
        void this.cancelPresence(room.code, meta.playerId);
        continue;
      }

      if (p.isTemporaryBot) continue;
      const cleanName = stripTempBotSuffix(p.name) || meta.name;
      if (meta.status !== room.status || meta.name !== cleanName) {
        meta.status = room.status;
        meta.name = cleanName;
        this.armOnDisconnectForKey(key);
      }
    }
  }

  private cleanupPresence(code: string, playerId: string) {
    const key = `${code}:${playerId}`;
    this.presenceMeta.delete(key);
    const prev = this.presenceCleanups.get(key);
    if (prev) {
      prev();
      this.presenceCleanups.delete(key);
    }
  }

  async createRoom(player: Player): Promise<RoomState> {
    try {
      const now = this.getServerNow();
      let code = generateRoomCode();

      for (let attempt = 0; attempt < 6; attempt++) {
        const snap = await get(this.roomRef(code));
        if (!snap.exists()) break;
        const val = snap.val() as RoomState;
        const activeCount = Object.keys(val?.players ?? {}).length;
        if (activeCount === 0 || isRoomStale(val, now)) break;
        code = generateRoomCode();
      }
      const room: RoomState = {
        code,
        hostId: player.id,
        selectedGameId: DEFAULT_GAME_ID,
        status: 'lobby',
        timerEnabled: true,
        createdAt: now,
        updatedAt: now,
        players: {
          [player.id]: {
            ...player,
            joinedAt: now,
            isOnline: true,
            isConnected: true,
            status: 'connected',
            lastSeen: now,
          },
        },
        kickedPlayerIds: {},
        kickedDeviceIds: {},
        bannedPlayerIds: {},
        bannedDeviceIds: {},
        baraSettings: { ...DEFAULT_BARA_SETTINGS },
        baraGame: null,
        meenSettings: { ...DEFAULT_MEEN_SETTINGS },
        meenGame: null,
        codenamesGame: null,
        drawSettings: { ...DEFAULT_DRAW_SETTINGS },
        drawGame: null,
        telephoneSettings: { ...DEFAULT_TELEPHONE_SETTINGS },
        telephoneGame: null,
        wyrSettings: { ...DEFAULT_WYR_SETTINGS },
        wyrGame: null,
        customWyrQuestions: [],
        letterSettings: {
          ...DEFAULT_LETTER_SETTINGS,
          categories: [...DEFAULT_LETTER_SETTINGS.categories],
        },
        letterGame: null,
        snakesSettings: { ...DEFAULT_SNAKES_SETTINGS },
        snakesGame: null,
        bankSettings: { ...DEFAULT_BANK_SETTINGS },
        bankGame: null,
        ludoGame: null,
        dominoSettings: { ...DEFAULT_DOMINO_SETTINGS },
        dominoGame: null,
        shayebGame: null,
        spadesSettings: { ...DEFAULT_SPADES_SETTINGS },
        spadesGame: null,
        ikhdaahomSettings: { ...DEFAULT_IKHDAAHOM_SETTINGS },
        ikhdaahomGame: null,
        mafiaSettings: { ...DEFAULT_MAFIA_SETTINGS },
        mafiaGame: null,
        meenElaqrabSettings: { ...DEFAULT_MEEN_ELAQRAB_SETTINGS },
        meenElaqrabGame: null,
        whoAmISettings: { ...DEFAULT_WHO_AM_I_SETTINGS },
        whoAmIGame: null,
        mazadSettings: { ...DEFAULT_MAZAD_SETTINGS },
        mazadGame: null,
        triviaSettings: { ...DEFAULT_TRIVIA_SETTINGS },
        triviaGame: null,
        buzzerSettings: { ...DEFAULT_BUZZER_SETTINGS },
        buzzerGame: null,
        flagsSettings: { ...DEFAULT_FLAGS_SETTINGS },
        flagsGame: null,
        proverbsSettings: { ...DEFAULT_PROVERBS_SETTINGS },
        proverbsGame: null,
        royalRumbleSettings: { ...DEFAULT_ROYAL_RUMBLE_SETTINGS },
        royalRumbleGame: null,
        wordRushSettings: { ...DEFAULT_WORD_RUSH_SETTINGS },
        wordRushGame: null,
        reversedWordsSettings: { ...DEFAULT_REVERSED_WORDS_SETTINGS },
        reversedWordsGame: null,
        billiardsSettings: { ...DEFAULT_BILLIARDS_SETTINGS },
        billiardsGame: null,
        scores: { [player.id]: 0 },
        usedBaraWords: [],
        usedMeenQuestionIds: [],
        usedCodenamesWords: [],
        usedDrawWords: [],
        usedTelephonePrompts: [],
        usedWyrQuestionIds: [],
        usedIkhdaahomQuestionIds: [],
        usedMeenElaqrabQuestionIds: [],
        usedWhoAmICharacterIds: [],
        usedMazadPromptIds: [],
        usedTriviaQuestionIds: [],
        usedQuestionIds: [],
        usedBuzzerQuestionIds: [],
        usedFlagIds: [],
        usedProverbIds: [],
        usedRoyalRumblePromptIds: [],
        usedReversedWordIds: [],
        usedQuizPrompts: (() => {
          clearLocalUsedTriviaForRoom(code);
          clearLocalUsedBuzzerForRoom(code);
          clearLocalUsedClosestForRoom(code);
          clearLocalUsedProverbsForRoom(code);
          clearLocalUsedMeenForRoom(code);
          clearLocalUsedWyrForRoom(code);
          clearLocalUsedWhoAmIForRoom(code);
          clearLocalUsedFlagsForRoom(code);
          clearLocalUsedReversedWordsForRoom(code);
          const initial = { ...readLocalUsedQuizPrompts() };
          delete initial.trivia;
          delete initial.buzzer;
          delete initial['meen-elaqrab'];
          delete initial.proverbs;
          delete initial['meen-feena'];
          delete initial['would-you-rather'];
          delete initial['who-am-i'];
          delete initial.flags;
          delete initial['reversed-words'];
          return initial;
        })(),
      };

      await set(this.roomRef(code), stripUndefined(room));
      this.registerPresence(code, player.id, 'lobby', player.name, player.sessionId);
      void this.cleanupStaleRooms(code);
      return room;
    } catch (err) {
      throw translateFirebaseError(err, 'تعذر إنشاء الغرفة على الخادم، حاول مرة أخرى.');
    }
  }

  async joinRoom(rawCode: string, player: Player): Promise<RoomState> {
    const code = normalizeRoomCode(rawCode);
    if (code.length !== 4) {
      throw new Error('كود الغرفة لازم يكون مكون من ٤ حروف أو أرقام.');
    }

    try {
      const snap = await get(this.roomRef(code));
      if (!snap.exists()) {
        throw new Error('ما لقيناش غرفة بالكود ده. تأكد من الكود وحاول تاني.');
      }

      const existing = normalizeRoom(snap.val() as RoomState);
      const activePlayerCount = Object.keys(existing.players).length;
      if (activePlayerCount === 0 || isRoomStale(existing, this.getServerNow())) {
        await remove(this.roomRef(code));
        throw new Error('انتهت صلاحية هذه الغرفة أو غادرها جميع اللاعبين.');
      }

      const {
        targetPlayerId,
        existingSeat,
        cleanName,
        duplicateDeviceIdsToRemove,
      } = validateAndResolveJoinTarget(existing, player);

      const maxAllowed = getRoomMaxPlayersLimit(existing);
      if (!existingSeat && activePlayerCount >= maxAllowed) {
        throw new Error(getRoomFullErrorForLimit(existing));
      }

      const now = this.getServerNow();
      const resolvedAvatarId = pickUnusedAvatarId(
        existing.players,
        player.avatarId || existingSeat?.avatarId,
        targetPlayerId,
      );
      const playerData: Player = existingSeat
        ? restorePlayerFromTemporaryBot(
            existingSeat,
            {
              ...player,
              name: cleanName,
              avatarId: resolvedAvatarId,
            },
            now,
          )
        : {
            ...player,
            avatarId: resolvedAvatarId,
            name: cleanName,
            joinedAt: now,
            isOnline: true,
            isConnected: true,
            status: 'connected',
            lastSeen: now,
          };

      const dupRemovals: Record<string, null> = {};
      for (const dupId of duplicateDeviceIdsToRemove) {
        dupRemovals[`players/${dupId}`] = null;
        dupRemovals[`scores/${dupId}`] = null;
      }
      // Clear expired kick entries upon allowed manual rejoin
      const kickClearPatch: Record<string, null> = {};
      if (existing.kickedPlayerIds?.[targetPlayerId]) {
        kickClearPatch[`kickedPlayerIds/${targetPlayerId}`] = null;
      }
      if (existing.kickedPlayerIds?.[player.id]) {
        kickClearPatch[`kickedPlayerIds/${player.id}`] = null;
      }
      if (player.deviceId && existing.kickedDeviceIds?.[player.deviceId]) {
        kickClearPatch[`kickedDeviceIds/${player.deviceId}`] = null;
      }

      await set(this.playerRef(code, targetPlayerId), stripUndefined(playerData));
      await this.safeUpdate(code, {
        updatedAt: now,
        [`scores/${targetPlayerId}`]: existing.scores?.[targetPlayerId] ?? 0,
        ...dupRemovals,
        ...kickClearPatch,
      });
      this.registerPresence(
        code,
        targetPlayerId,
        existing.status,
        playerData.name,
        playerData.sessionId,
      );
      void this.cleanupStaleRooms(code);

      const nextPlayers = { ...existing.players, [targetPlayerId]: playerData };
      for (const dupId of duplicateDeviceIdsToRemove) {
        delete nextPlayers[dupId];
      }

      return {
        ...existing,
        updatedAt: now,
        players: nextPlayers,
      };
    } catch (err) {
      throw translateFirebaseError(err, 'تعذر الانضمام للغرفة، تأكد من الكود وحاول تاني.');
    }
  }

  async getRoomSnapshot(rawCode: string): Promise<RoomState | null> {
    const code = normalizeRoomCode(rawCode);
    if (code.length !== 4) return null;
    try {
      const snap = await get(this.roomRef(code));
      if (!snap.exists()) return null;
      const room = normalizeRoom(snap.val() as RoomState);
      // Read-only check: never delete rooms from a snapshot read (prevents transient-state room nukes)
      if (Object.keys(room.players).length === 0 || isRoomStale(room, this.getServerNow())) {
        return null;
      }
      return room;
    } catch {
      return null;
    }
  }

  async reclaimDisconnectedPlayer(code: string, player: Player): Promise<void> {
    let targetStatus: 'lobby' | 'playing' = 'playing';
    let didReclaim = false;
    let shouldCancelPresence = false;
    let resolvedName = player.name;
    let resolvedSessionId = player.sessionId;
    try {
      await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
        if (!currentRaw) {
          return;
        }
        const room = normalizeRoom(currentRaw);
        targetStatus = room.status;
        if (
          isPlayerBannedFromRoom(room, player.id, player.deviceId) ||
          getKickCooldownRemainingSec(room, player.id, player.deviceId) > 0
        ) {
          shouldCancelPresence = true;
          return;
        }

        const seat = room.players?.[player.id];
        if (!seat) {
          shouldCancelPresence = true;
          return;
        }

        const now = Date.now() + this.serverTimeOffsetMs;
        const needsOnlineRestore =
          seat.isOnline === false ||
          seat.isConnected === false ||
          seat.status === 'disconnected' ||
          typeof seat.disconnectedAt === 'number' ||
          Boolean(seat.isTemporaryBot);
        const needsSessionSync = Boolean(
          player.sessionId && seat.sessionId !== player.sessionId,
        );
        const needsDeviceSync = Boolean(
          player.deviceId && seat.deviceId !== player.deviceId,
        );
        if (!needsOnlineRestore && !needsSessionSync && !needsDeviceSync) {
          didReclaim = true;
          resolvedName = seat.name;
          resolvedSessionId = seat.sessionId ?? player.sessionId;
          return;
        }
        const restored = restorePlayerFromTemporaryBot(seat, player, now);
        didReclaim = true;
        resolvedName = restored.name;
        resolvedSessionId = restored.sessionId;
        return stripUndefined({
          ...room,
          updatedAt: Date.now(),
          players: {
            ...room.players,
            [player.id]: restored,
          },
        });
      });

      if (shouldCancelPresence) {
        await this.cancelPresence(code, player.id);
      } else if (didReclaim) {
        this.registerPresence(code, player.id, targetStatus, resolvedName, resolvedSessionId);
      }
    } catch {
      // Best-effort reclaim
    }
  }

  async heartbeatPresence(
    code: string,
    playerId: string,
    sessionId?: string,
    deviceType?: PlayerDeviceType,
  ): Promise<void> {
    try {
      const nowServerMs = this.getServerNow();
      let heartbeatApplied = false;
      await runTransaction(
        this.playerRef(code, playerId),
        (cur: Player | null) => {
          // Never resurrect a deleted/kicked/left seat and NEVER write null back on cache miss
          if (!cur || typeof cur !== 'object' || !cur.id || !cur.name) return;
          if (sessionId && cur.sessionId && cur.sessionId !== sessionId) return;
          heartbeatApplied = true;
          const { disconnectedAt: _drop, ...rest } = cur;
          return stripUndefined({
            ...rest,
            deviceType: deviceType ?? cur.deviceType,
            isOnline: true,
            isConnected: true,
            status: 'connected',
            lastSeen: nowServerMs,
          });
        },
        { applyLocally: false },
      );

      // Keep room.updatedAt fresh during active play/lobby (throttled to once per 60s per room)
      if (heartbeatApplied) {
        const lastTouch = this.lastRoomTouchAt.get(code) ?? 0;
        if (nowServerMs - lastTouch >= 60_000) {
          this.lastRoomTouchAt.set(code, nowServerMs);
          void update(this.roomRef(code), { updatedAt: nowServerMs }).catch(() => {});
        }
      }
    } catch {
      // Best-effort lightweight heartbeat
    }
  }

  async markDisconnected(
    code: string,
    playerId: string,
    sessionId?: string,
  ): Promise<void> {
    try {
      const nowServerMs = this.getServerNow();
      await runTransaction(
        this.playerRef(code, playerId),
        (cur: Player | null) => {
          if (!cur || typeof cur !== 'object' || !cur.id || !cur.name) return;
          if (sessionId && cur.sessionId && cur.sessionId !== sessionId) return;
          return stripUndefined({
            ...cur,
            isOnline: false,
            isConnected: false,
            status: 'disconnected',
            disconnectedAt: cur.disconnectedAt ?? nowServerMs,
          });
        },
        { applyLocally: false },
      );
    } catch {
      // Best-effort immediate disconnect hint on mobile pagehide
    }
  }

  async sweepDisconnectedPlayers(code: string, callerPlayerId?: string): Promise<void> {
    try {
      await runTransaction(
        this.roomRef(code),
        (currentRaw: RoomState | null) => {
          if (!currentRaw) return;
          const room = normalizeRoom(currentRaw);
          const players = room.players;
          const nowServerMs = this.getServerNow();
          const replaceWithBotInMatch = shouldReplaceLeaverWithBotInActiveGame(room);

          let mutated = false;
          const updatedPlayers: Record<string, Player> = { ...players };

          for (const p of Object.values(players)) {
            // Never touch permanent bots or the active caller running the sweep
            if (p.isBot && !p.isTemporaryBot) continue;
            if (callerPlayerId && p.id === callerPlayerId) continue;

            const playerStaleMs = getStaleHeartbeatMs(p);
            const isStaleHeartbeat =
              typeof p.lastSeen === 'number' &&
              nowServerMs - p.lastSeen >= playerStaleMs;
            const alreadyMarkedOffline =
              p.isOnline === false ||
              p.isConnected === false ||
              p.status === 'disconnected' ||
              typeof p.disconnectedAt === 'number';

            // 1) Persist offline status when heartbeat went stale past device threshold
            if (
              (isStaleHeartbeat || alreadyMarkedOffline) &&
              (p.isOnline !== false ||
                p.isConnected !== false ||
                p.status !== 'disconnected' ||
                typeof p.disconnectedAt !== 'number')
            ) {
              const inferredDisconnectedAt =
                typeof p.disconnectedAt === 'number'
                  ? p.disconnectedAt
                  : typeof p.lastSeen === 'number'
                    ? Math.min(nowServerMs, p.lastSeen)
                    : nowServerMs;
              updatedPlayers[p.id] = {
                ...p,
                isOnline: false,
                isConnected: false,
                status: 'disconnected',
                disconnectedAt: inferredDisconnectedAt,
              };
              mutated = true;
            }

            // 2) For non-host disconnected players in turn-based / board games, convert offline human
            // to temporary bot after 30s grace (host disconnects are removed cleanly at 10s by transferHostIfTimedOut).
            const curEntry = updatedPlayers[p.id];
            if (
              p.id !== room.hostId &&
              replaceWithBotInMatch &&
              curEntry &&
              !curEntry.isTemporaryBot &&
              typeof curEntry.disconnectedAt === 'number' &&
              nowServerMs - curEntry.disconnectedAt >= PRESENCE_TEMP_BOT_TAKEOVER_MS - 250
            ) {
              updatedPlayers[p.id] = buildReplacedMidgameBot(
                curEntry,
                curEntry.disconnectedAt,
                false,
              );
              mutated = true;
            }
          }

          if (!mutated) return;

          return stripUndefined({
            ...room,
            players: updatedPlayers,
            updatedAt: nowServerMs,
          });
        },
        { applyLocally: false },
      );
    } catch {
      // Best-effort atomic presence sync
    }
  }

  async leaveRoom(code: string, playerId: string): Promise<void> {
    this.cleanupPresence(code, playerId);
    this.lastSyncedStrokes.delete(code);
    this.lastRoomTouchAt.delete(code);
    this.lastHostTransferAt.delete(code);

    const pRef = this.playerRef(code, playerId);
    // Cancel this player's onDisconnect handler BEFORE mutating room state so a stale
    // disconnect callback from the departing host/player can never touch the room later.
    await onDisconnect(pRef)
      .cancel()
      .catch(() => {});

    // Atomic transaction: transfers host ownership cleanly if other humans remain,
    // and ONLY deletes the room when the LAST human player leaves.
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const players = room.players;
      if (!players[playerId]) {
        return;
      }

      const nowServerMs = this.getServerNow();
      const remainingHumans = Object.values(players)
        .filter((p) => p.id !== playerId && !isAutomatedPlayer(p))
        .sort((a, b) => a.joinedAt - b.joinedAt);

      if (remainingHumans.length === 0) {
        // Truly the last human player leaving — close the room cleanly
        return null;
      }

      const replaceWithBotInMatch = shouldReplaceLeaverWithBotInActiveGame(room);
      const nextHost = replaceWithBotInMatch
        ? getNextConnectedHostId(players, playerId, nowServerMs) ??
          remainingHumans[0].id
        : getNextHostId(players, playerId, nowServerMs) ?? remainingHumans[0].id;

      const remainingPlayers: Record<string, Player> = { ...players };
      if (replaceWithBotInMatch) {
        remainingPlayers[playerId] = buildReplacedMidgameBot(
          players[playerId],
          nowServerMs,
          true,
        );
      } else {
        delete remainingPlayers[playerId];
      }

      const isHostLeaving = room.hostId === playerId;
      const nextHostId = isHostLeaving ? nextHost : room.hostId;

      // Protect the newly promoted host's heartbeat timestamp so they are never swept right after transfer
      if (isHostLeaving && remainingPlayers[nextHostId]) {
        const { disconnectedAt: _drop, ...promotedRest } = remainingPlayers[nextHostId];
        remainingPlayers[nextHostId] = {
          ...promotedRest,
          isOnline: true,
          isConnected: true,
          status: 'connected',
          lastSeen: Math.max(promotedRest.lastSeen ?? 0, nowServerMs),
        };
      }

      const hostTransferEvent = isHostLeaving
        ? buildHostTransferEvent(players[playerId], remainingPlayers[nextHostId], nextHostId, 'left')
        : room.hostTransferEvent;

      const baseNextRoom: RoomState = {
        ...room,
        players: remainingPlayers,
        hostId: nextHostId,
        ...(hostTransferEvent ? { hostTransferEvent } : {}),
      };

      if (replaceWithBotInMatch) {
        return stripUndefined({
          ...baseNextRoom,
          updatedAt: nowServerMs,
        });
      }

      const recoveryPatch = sanitizeActiveGamesAfterPlayerRemoval(baseNextRoom, playerId);
      const { scores: recoveryScores, ...otherRecoveryPatch } = recoveryPatch;
      const nextScores: Record<string, number> = { ...(room.scores ?? {}) };
      if (recoveryScores) {
        for (const [sid, val] of Object.entries(recoveryScores)) {
          if (remainingPlayers[sid]) nextScores[sid] = val;
        }
      }
      delete nextScores[playerId];

      return stripUndefined({
        ...baseNextRoom,
        ...otherRecoveryPatch,
        scores: nextScores,
        updatedAt: nowServerMs,
      });
    });
  }

  async transferHostIfTimedOut(code: string): Promise<void> {
    const existingInFlight = this.hostTransferInFlight.get(code);
    if (existingInFlight) {
      return existingInFlight;
    }

    const nowCheck = this.getServerNow();
    const lastAttempt = this.lastHostTransferAt.get(code) ?? 0;
    if (nowCheck - lastAttempt < 800) {
      return;
    }
    this.lastHostTransferAt.set(code, nowCheck);

    const task = (async () => {
      let removedHostId: string | null = null;
      let transferredAtMs = 0;
      try {
        await runTransaction(
          this.roomRef(code),
          (currentRaw: RoomState | null) => {
            if (!currentRaw) return;
            const room = normalizeRoom(currentRaw);
            const nowServerMs = this.getServerNow();
            const result = applyHostTimeoutFailover(room, nowServerMs);
            if (!result) return;
            removedHostId = result.removedHostId;
            transferredAtMs = nowServerMs;
            return stripUndefined(result.nextRoom);
          },
          { applyLocally: false },
        );
        if (transferredAtMs > 0) {
          this.lastRoomTouchAt.set(code, transferredAtMs);
        }
        if (removedHostId) {
          this.cleanupPresence(code, removedHostId);
        }
      } catch {
        // Best-effort atomic host failover
      } finally {
        this.hostTransferInFlight.delete(code);
      }
    })();

    this.hostTransferInFlight.set(code, task);
    return task;
  }

  async transferHost(
    code: string,
    hostId: string,
    targetPlayerId: string,
  ): Promise<void> {
    if (!targetPlayerId || targetPlayerId === hostId) return;
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      if (room.hostId !== hostId) return;

      const nowServerMs = this.getServerNow();
      const target = room.players[targetPlayerId];
      if (!target || isAutomatedPlayer(target) || isPlayerOffline(target, nowServerMs)) {
        return;
      }

      const updatedPlayers: Record<string, Player> = {
        ...room.players,
        [targetPlayerId]: {
          ...target,
          lastSeen: Math.max(target.lastSeen ?? 0, nowServerMs),
        },
      };

      return stripUndefined({
        ...room,
        players: updatedPlayers,
        hostId: targetPlayerId,
        hostTransferEvent: buildHostTransferEvent(
          room.players[hostId],
          updatedPlayers[targetPlayerId],
          targetPlayerId,
          'manual',
        ),
        updatedAt: nowServerMs,
      });
    });
  }

  async sendChatMessage(code: string, playerId: string, text: string): Promise<void> {
    const cleanText = text.trim().slice(0, MAX_ROOM_CHAT_LENGTH);
    if (!cleanText) return;

    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const sender = room.players[playerId];
      if (!sender) return;

      const nowServerMs = this.getServerNow();
      const nextMessage: RoomChatMessage = {
        id: `chat_${nowServerMs}_${Math.random().toString(36).slice(2, 6)}`,
        playerId,
        senderName:
          stripTempBotSuffix(sender.originalName || sender.name) || 'لاعب',
        senderAvatarId: sender.avatarId,
        text: cleanText,
        createdAt: nowServerMs,
      };
      const nextMessages = [...(room.chatMessages ?? []), nextMessage].slice(
        -MAX_ROOM_CHAT_MESSAGES,
      );

      return stripUndefined({
        ...room,
        chatMessages: nextMessages,
        updatedAt: nowServerMs,
      });
    });
  }

  async selectGame(code: string, hostId: string, gameId: GameId): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      selectedGameId: gameId,
      updatedAt: Date.now(),
    });
  }

  async updatePlayerAvatar(
    code: string,
    playerId: string,
    avatarId: string,
  ): Promise<void> {
    if (!AVATARS.some((a) => a.id === avatarId)) {
      throw new Error('الشخصية المختارة غير متاحة.');
    }
    let validationError: Error | null = null;
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const existingPlayer = room.players[playerId];
      if (!existingPlayer) return;

      if (isAvatarTakenInRoom(room.players, avatarId, playerId)) {
        validationError = new Error('هذه الشخصية اختارها لاعب آخر في الغرفة.');
        return;
      }

      return stripUndefined({
        ...room,
        players: {
          ...room.players,
          [playerId]: {
            ...existingPlayer,
            avatarId,
          },
        },
        updatedAt: Date.now(),
      });
    });
    if (validationError) throw validationError;
  }

  async updatePlayerName(
    code: string,
    playerId: string,
    rawName: string,
  ): Promise<void> {
    const cleanName = rawName.trim().slice(0, 24);
    if (cleanName.length < 2) {
      throw new Error('يجب أن يتكون الاسم من حرفين على الأقل.');
    }
    const normalizedIncoming = normalizePlayerName(cleanName);
    let validationError: Error | null = null;
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const existingPlayer = room.players[playerId];
      if (!existingPlayer) return;

      const duplicate = Object.values(room.players).some(
        (p) =>
          p.id !== playerId &&
          normalizePlayerName(p.originalName ?? p.name) === normalizedIncoming,
      );
      if (duplicate) {
        validationError = new Error('هذا الاسم مستخدم بالفعل داخل الغرفة.');
        return;
      }

      return stripUndefined({
        ...room,
        players: {
          ...room.players,
          [playerId]: {
            ...existingPlayer,
            name: cleanName,
          },
        },
        updatedAt: Date.now(),
      });
    });
    if (validationError) throw validationError;
  }

  async updateTimerEnabled(
    code: string,
    hostId: string,
    enabled: boolean,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      timerEnabled: Boolean(enabled),
      updatedAt: Date.now(),
    });
  }

  async updateBaraSettings(
    code: string,
    hostId: string,
    settings: BaraSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      baraSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateMeenSettings(
    code: string,
    hostId: string,
    settings: MeenSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      meenSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateDrawSettings(
    code: string,
    hostId: string,
    settings: DrawSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      drawSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateTelephoneSettings(
    code: string,
    hostId: string,
    settings: TelephoneSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      telephoneSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateWyrSettings(
    code: string,
    hostId: string,
    settings: WyrSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      wyrSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateLetterSettings(
    code: string,
    hostId: string,
    settings: LetterSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      letterSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateSnakesSettings(
    code: string,
    hostId: string,
    settings: SnakesLaddersSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      snakesSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateBankSettings(
    code: string,
    hostId: string,
    settings: BankSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      bankSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateDominoSettings(
    code: string,
    hostId: string,
    settings: DominoSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      dominoSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateSpadesSettings(
    code: string,
    hostId: string,
    settings: SpadesSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      spadesSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateIkhdaahomSettings(
    code: string,
    hostId: string,
    settings: IkhdaahomSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      ikhdaahomSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateMafiaSettings(
    code: string,
    hostId: string,
    settings: MafiaSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      mafiaSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateMeenElaqrabSettings(
    code: string,
    hostId: string,
    settings: MeenElaqrabSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      meenElaqrabSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateWhoAmISettings(
    code: string,
    hostId: string,
    settings: WhoAmISettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      whoAmISettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateMazadSettings(
    code: string,
    hostId: string,
    settings: MazadSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      mazadSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateTriviaSettings(
    code: string,
    hostId: string,
    settings: TriviaSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      triviaSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateBuzzerSettings(
    code: string,
    hostId: string,
    settings: BuzzerSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      buzzerSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateFlagsSettings(
    code: string,
    hostId: string,
    settings: FlagsSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      flagsSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateProverbsSettings(
    code: string,
    hostId: string,
    settings: ProverbsSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      proverbsSettings: settings,
      updatedAt: Date.now(),
    });
  }

  async updateRoyalRumbleSettings(
    code: string,
    hostId: string,
    settings: RoyalRumbleSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      royalRumbleSettings: normalizeRoyalRumbleSettings(settings),
      updatedAt: Date.now(),
    });
  }

  async updateWordRushSettings(
    code: string,
    hostId: string,
    settings: WordRushSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      wordRushSettings: normalizeWordRushSettings(settings),
      updatedAt: Date.now(),
    });
  }

  async updateReversedWordsSettings(
    code: string,
    hostId: string,
    settings: ReversedWordsSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      reversedWordsSettings: normalizeReversedWordsSettings(settings),
      updatedAt: Date.now(),
    });
  }

  async updateBilliardsSettings(
    code: string,
    hostId: string,
    settings: BilliardsSettings,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    await this.safeUpdate(code, {
      billiardsSettings: normalizeBilliardsSettings(settings),
      updatedAt: Date.now(),
    });
  }

  async startGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const rawRoom = normalizeRoom(snap.val() as RoomState);
    if (rawRoom.hostId !== hostId) return;

    const startPrep = filterOnlineLobbyPlayersForMatchStart(
      rawRoom,
      this.getServerNow(),
    );
    const room = startPrep.roomForStart;

    const resetAllGames = {
      ...(startPrep.excludedIds.length > 0
        ? { players: startPrep.activePlayers, scores: startPrep.activeScores }
        : {}),
      baraGame: null,
      meenGame: null,
      codenamesGame: null,
      drawGame: null,
      telephoneGame: null,
      wyrGame: null,
      letterGame: null,
      snakesGame: null,
      bankGame: null,
      ludoGame: null,
      dominoGame: null,
      shayebGame: null,
      spadesGame: null,
      ikhdaahomGame: null,
      mafiaGame: null,
      meenElaqrabGame: null,
      whoAmIGame: null,
      mazadGame: null,
      triviaGame: null,
      buzzerGame: null,
      flagsGame: null,
      proverbsGame: null,
      royalRumbleGame: null,
      wordRushGame: null,
      reversedWordsGame: null,
      billiardsGame: null,
    };

    if (room.selectedGameId === 'bara-elsalfa') {
      const roundPatch = createNextBaraRoundPatch({
        ...room,
        baraGame: null,
      });
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        baraGame: roundPatch.baraGame,
        usedBaraWords: roundPatch.usedBaraWords,
        scores: roundPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'meen-feena') {
      const meenPatch = createMeenGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        meenGame: meenPatch.meenGame,
        usedMeenQuestionIds: meenPatch.usedMeenQuestionIds,
        usedQuizPrompts: meenPatch.usedQuizPrompts,
        scores: meenPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'codenames') {
      const setupState = createCodenamesTeamSetupState(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        codenamesGame: setupState,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'draw-guess') {
      const drawPatch = createDrawGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        drawGame: drawPatch.drawGame,
        scores: drawPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'telephone') {
      const telPatch = createTelephoneGamePatch(room, 1);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        telephoneGame: telPatch.telephoneGame,
        scores: telPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'would-you-rather') {
      const wyrPatch = createWyrGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        wyrGame: wyrPatch.wyrGame,
        usedWyrQuestionIds: wyrPatch.usedWyrQuestionIds,
        usedQuizPrompts: wyrPatch.usedQuizPrompts,
        scores: wyrPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'letter-challenge') {
      const letterPatch = createLetterGamePatch(room, 1);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        letterGame: letterPatch.letterGame,
        scores: letterPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'snakes-ladders') {
      const snakesPatch = createSnakesGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        snakesGame: snakesPatch.snakesGame,
        scores: snakesPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'bank-alhaz') {
      const bankPatch = createBankGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        bankSettings: bankPatch.bankSettings,
        bankGame: bankPatch.bankGame,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'ludo') {
      const ludoPatch = createLudoGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        ludoGame: ludoPatch.ludoGame,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'domino') {
      const dominoPatch = createDominoGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        dominoSettings: dominoPatch.dominoSettings,
        dominoGame: dominoPatch.dominoGame,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'shayeb') {
      const shayebPatch = createShayebGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        shayebGame: shayebPatch.shayebGame,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'spades') {
      const filled = ensureFourPlayersForSpades(room);
      const spadesPatch = createSpadesGamePatch(filled.roomForSpades);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        players: filled.players,
        scores: filled.scores,
        spadesSettings: spadesPatch.spadesSettings,
        spadesGame: spadesPatch.spadesGame,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'ikhdaahom') {
      const ikhPatch = createIkhdaahomGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        ikhdaahomSettings: ikhPatch.ikhdaahomSettings,
        ikhdaahomGame: ikhPatch.ikhdaahomGame,
        usedIkhdaahomQuestionIds: ikhPatch.usedIkhdaahomQuestionIds,
        usedQuizPrompts: ikhPatch.usedQuizPrompts,
        scores: ikhPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'mafia') {
      const mafiaPatch = createMafiaGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        mafiaSettings: mafiaPatch.mafiaSettings,
        mafiaGame: mafiaPatch.mafiaGame,
        scores: mafiaPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'meen-elaqrab') {
      const meenElaqrabPatch = createMeenElaqrabGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        meenElaqrabSettings: meenElaqrabPatch.meenElaqrabSettings,
        meenElaqrabGame: meenElaqrabPatch.meenElaqrabGame,
        usedMeenElaqrabQuestionIds: meenElaqrabPatch.usedMeenElaqrabQuestionIds,
        usedQuizPrompts: meenElaqrabPatch.usedQuizPrompts,
        scores: meenElaqrabPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'who-am-i') {
      const whoAmIPatch = createWhoAmIGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        whoAmISettings: whoAmIPatch.whoAmISettings,
        whoAmIGame: whoAmIPatch.whoAmIGame,
        usedWhoAmICharacterIds: whoAmIPatch.usedWhoAmICharacterIds,
        usedQuizPrompts: whoAmIPatch.usedQuizPrompts,
        scores: whoAmIPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'mazad') {
      const mazadPatch = createMazadGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        mazadSettings: mazadPatch.mazadSettings,
        mazadGame: mazadPatch.mazadGame,
        usedMazadPromptIds: mazadPatch.usedMazadPromptIds,
        usedQuizPrompts: mazadPatch.usedQuizPrompts,
        scores: mazadPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'trivia') {
      const triviaPatch = createTriviaGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        triviaSettings: triviaPatch.triviaSettings,
        triviaGame: triviaPatch.triviaGame,
        usedTriviaQuestionIds: triviaPatch.usedTriviaQuestionIds,
        usedQuestionIds: triviaPatch.usedQuestionIds,
        usedQuizPrompts: triviaPatch.usedQuizPrompts,
        scores: triviaPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'buzzer') {
      const buzzerPatch = createBuzzerGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        buzzerSettings: buzzerPatch.buzzerSettings,
        buzzerGame: buzzerPatch.buzzerGame,
        usedBuzzerQuestionIds: buzzerPatch.usedBuzzerQuestionIds,
        usedQuizPrompts: buzzerPatch.usedQuizPrompts,
        scores: buzzerPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'flags') {
      const flagsPatch = createFlagsGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        flagsSettings: flagsPatch.flagsSettings,
        flagsGame: flagsPatch.flagsGame,
        usedFlagIds: flagsPatch.usedFlagIds,
        usedQuizPrompts: flagsPatch.usedQuizPrompts,
        scores: flagsPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'proverbs') {
      const proverbsPatch = createProverbsGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        proverbsSettings: proverbsPatch.proverbsSettings,
        proverbsGame: proverbsPatch.proverbsGame,
        usedProverbIds: proverbsPatch.usedProverbIds,
        usedQuizPrompts: proverbsPatch.usedQuizPrompts,
        scores: proverbsPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'royal-rumble') {
      const rrPatch = createRoyalRumbleGamePatch(room, Date.now());
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        royalRumbleSettings: rrPatch.royalRumbleSettings,
        royalRumbleGame: rrPatch.royalRumbleGame,
        usedRoyalRumblePromptIds: rrPatch.usedRoyalRumblePromptIds,
        usedQuizPrompts: rrPatch.usedQuizPrompts,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'word-rush') {
      const wrPatch = createWordRushGamePatch(room);
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        wordRushSettings: wrPatch.wordRushSettings,
        wordRushGame: wrPatch.wordRushGame,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'reversed-words') {
      const rwPatch = createReversedWordsGamePatch(room, this.getServerNow());
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        reversedWordsSettings: rwPatch.reversedWordsSettings,
        reversedWordsGame: rwPatch.reversedWordsGame,
        usedReversedWordIds: rwPatch.usedReversedWordIds,
        usedQuizPrompts: rwPatch.usedQuizPrompts,
        scores: rwPatch.scores,
        updatedAt: Date.now(),
      });
      return;
    }

    if (room.selectedGameId === 'billiards') {
      assertBilliardsMatchPlayerCount(room);
      const billiardsPatch = createBilliardsGamePatch(room, this.getServerNow());
      await this.safeUpdate(code, {
        ...resetAllGames,
        status: 'playing',
        billiardsSettings: billiardsPatch.billiardsSettings,
        billiardsGame: billiardsPatch.billiardsGame,
        updatedAt: Date.now(),
      });
      return;
    }

    await this.safeUpdate(code, {
      ...resetAllGames,
      status: 'playing',
      updatedAt: Date.now(),
    });
  }

  // ---------- Bara El Salfa ----------

  async startNextBaraRound(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const roundPatch = createNextBaraRoundPatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      baraGame: roundPatch.baraGame,
      usedBaraWords: roundPatch.usedBaraWords,
      scores: roundPatch.scores,
      updatedAt: Date.now(),
    });
  }

  async markBaraReady(code: string, playerId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (!room.baraGame || room.baraGame.phase !== 'role-reveal') return;
    if (!room.players[playerId]) return;

    await this.safeUpdate(code, {
      [`baraGame/readyPlayerIds/${playerId}`]: true,
      updatedAt: Date.now(),
    });
  }

  async beginBaraDiscussion(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId || !room.baraGame || room.baraGame.phase !== 'role-reveal') return;
    const allReady = Object.keys(room.players).every((id) =>
      Boolean(room.baraGame?.readyPlayerIds?.[id]),
    );
    if (!allReady) return;

    const useTimer =
      room.timerEnabled !== false && room.baraGame.timerEnabled !== false;
    const endsAt = useTimer
      ? Date.now() + room.baraGame.discussionMinutes * 60_000
      : null;
    await this.safeUpdate(code, {
      'baraGame/phase': 'discussion',
      'baraGame/discussionEndsAt': endsAt,
      updatedAt: Date.now(),
    });
  }

  async beginBaraVoting(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      if (room.status !== 'playing') return;
      if (room.hostId !== hostId || !room.baraGame) return;
      if (room.baraGame.phase !== 'discussion') return;

      return stripUndefined({
        ...room,
        baraGame: {
          ...room.baraGame,
          phase: 'voting',
          discussionEndsAt: null,
          votes: {},
        },
        updatedAt: Date.now(),
      });
    });
  }

  async castBaraVote(
    code: string,
    voterId: string,
    targetPlayerId: string,
  ): Promise<void> {
    if (voterId === targetPlayerId) return;

    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.baraGame;
      if (!game || game.phase !== 'voting') return;
      if (!room.players[voterId] || !room.players[targetPlayerId]) return;

      const updatedVotes = { ...game.votes, [voterId]: targetPlayerId };

      if (haveAllPlayersVoted(room.players, updatedVotes)) {
        const resolved = resolveVotingTransition(room, game, updatedVotes);
        return stripUndefined({
          ...room,
          baraGame: resolved.baraGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        });
      }

      return stripUndefined({
        ...room,
        baraGame: {
          ...game,
          votes: updatedVotes,
        },
        updatedAt: Date.now(),
      });
    });
  }

  async finalizeBaraVoting(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    const game = room.baraGame;
    if (room.hostId !== hostId || !game || game.phase !== 'voting') return;
    if (!haveAllPlayersVoted(room.players, game.votes)) return;

    const resolved = resolveVotingTransition(room, game, game.votes);
    await this.safeUpdate(code, {
      baraGame: resolved.baraGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    });
  }

  async submitBaraOutsiderGuess(
    code: string,
    actorId: string,
    word: string,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    const game = room.baraGame;
    if (!game || game.phase !== 'outsider-guess') return;
    if (actorId !== game.outsiderId) return;

    const resolved = resolveOutsiderGuessTransition(room, game, word);
    await this.safeUpdate(code, {
      baraGame: resolved.baraGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Meen Feena ----------

  async castMeenVote(
    code: string,
    voterId: string,
    targetPlayerId: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.meenGame;
      if (!game || game.phase !== 'voting') return;
      const isSkipVote = targetPlayerId === MEEN_SKIP_VOTE_VALUE;
      if (!room.players[voterId] || (!isSkipVote && !room.players[targetPlayerId])) {
        return;
      }

      const updatedVotes = { ...game.votes, [voterId]: targetPlayerId };
      const updatedGame = { ...game, votes: updatedVotes };
      if (haveAllActiveMeenPlayersVoted(room.players, updatedVotes)) {
        const resolved = resolveMeenRoundReveal(room, updatedGame);
        return stripUndefined({
          ...room,
          meenGame: resolved.meenGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        });
      }

      return stripUndefined({
        ...room,
        meenGame: updatedGame,
        updatedAt: Date.now(),
      });
    });
  }

  async revealMeenRound(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    const game = room.meenGame;
    if (room.hostId !== hostId || !game || game.phase !== 'voting') return;
    const allVoted = haveAllActiveMeenPlayersVoted(room.players, game.votes);
    const timedOut = typeof game.votingEndsAt === 'number' && Date.now() >= game.votingEndsAt;
    if (!allVoted && !timedOut) return;

    const resolved = resolveMeenRoundReveal(room, game);
    await this.safeUpdate(code, {
      meenGame: resolved.meenGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    });
  }

  async nextMeenRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.meenGame;
      if (room.hostId !== hostId || !game || game.phase !== 'round-results') {
        return;
      }
      return stripUndefined({
        ...room,
        meenGame: advanceMeenRoundState(game),
        updatedAt: Date.now(),
      });
    });
  }

  async skipMeenRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.meenGame;
      if (room.hostId !== hostId || !game || game.phase !== 'voting') {
        return;
      }
      const patch = skipMeenRoundState(room, game);
      return stripUndefined({
        ...room,
        meenGame: patch.meenGame,
        usedMeenQuestionIds: patch.usedMeenQuestionIds,
        usedQuizPrompts: patch.usedQuizPrompts,
        updatedAt: Date.now(),
      });
    });
  }

  async restartMeenGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const meenPatch = createMeenGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      meenGame: meenPatch.meenGame,
      usedMeenQuestionIds: meenPatch.usedMeenQuestionIds,
      usedQuizPrompts: meenPatch.usedQuizPrompts,
      scores: meenPatch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Codenames ----------

  async assignCodenamesPlayer(
    code: string,
    actorId: string,
    targetPlayerId: string,
    team: CodenamesTeam | null,
    role: CodenamesRole | 'spectator',
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    const game = room.codenamesGame;
    if (!game || (game.phase !== 'team-setup' && game.phase !== 'playing')) return;

    const settings = normalizeCodenamesSettings(game.settings);
    const isHostActor = actorId === room.hostId;
    if (!isHostActor) {
      if (actorId !== targetPlayerId) return;
      if (settings.teamsLocked) {
        throw new Error('الفرق مقفلة حالياً من قِبل صاحب الغرفة.');
      }
    }

    const nextAssignments = updatePlayerAssignment(
      room.players,
      game.assignments,
      targetPlayerId,
      team,
      role,
    );

    await this.safeUpdate(code, {
      'codenamesGame/assignments': nextAssignments,
      updatedAt: Date.now(),
    });
  }

  async updateCodenamesSettings(
    code: string,
    hostId: string,
    partial: Partial<CodenamesSettings>,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    const game = room.codenamesGame;
    if (room.hostId !== hostId || !game) return;

    const nextSettings = normalizeCodenamesSettings({
      ...normalizeCodenamesSettings(game.settings),
      ...partial,
    });

    const patch: Record<string, unknown> = {
      'codenamesGame/settings': nextSettings,
      updatedAt: Date.now(),
    };
    if (game.phase === 'playing') {
      patch['codenamesGame/turnStartedAt'] = nextSettings.timerEnabled
        ? (game.turnStartedAt ?? Date.now())
        : null;
    }

    await this.safeUpdate(code, patch);
  }

  async shuffleCodenamesTeams(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    const game = room.codenamesGame;
    if (room.hostId !== hostId || !game) return;

    const nextAssignments = buildBalancedAssignments(room.players, true);
    await this.safeUpdate(code, {
      'codenamesGame/assignments': nextAssignments,
      updatedAt: Date.now(),
    });
  }

  async resetCodenamesTeams(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    const game = room.codenamesGame;
    if (room.hostId !== hostId || !game) return;

    await this.safeUpdate(code, {
      'codenamesGame/assignments': {},
      updatedAt: Date.now(),
    });
  }

  async resetCodenamesTable(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const setupState = createCodenamesTeamSetupState(room, {
      preserveAssignments: true,
    });
    await this.safeUpdate(code, {
      codenamesGame: setupState,
      updatedAt: Date.now(),
    });
  }

  async launchCodenamesBoard(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createCodenamesPlayingPatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      codenamesGame: patch.codenamesGame,
      usedCodenamesWords: patch.usedCodenamesWords,
      updatedAt: Date.now(),
    });
  }

  async submitCodenamesClue(
    code: string,
    actorId: string,
    word: string,
    count: number,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    const game = room.codenamesGame;
    if (!game || !canActorGiveClue(room, game, actorId)) return;

    const nextGame = applyCodenamesClue(game, room.players, actorId, word, count);
    await this.safeUpdate(code, {
      codenamesGame: nextGame,
      updatedAt: Date.now(),
    });
  }

  async guessCodenamesCard(
    code: string,
    actorId: string,
    cardIndex: number,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    const game = room.codenamesGame;
    if (!game || !canActorGuessCard(room, game, actorId)) return;

    const nextGame = applyCodenamesGuess(game, room.players, actorId, cardIndex);
    await this.safeUpdate(code, {
      codenamesGame: nextGame,
      updatedAt: Date.now(),
    });
  }

  async endCodenamesTurn(
    code: string,
    actorId: string,
    timedOut = false,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    const game = room.codenamesGame;
    if (!game) return;
    const allowed =
      canActorEndTurn(room, game, actorId) ||
      (timedOut && room.hostId === actorId);
    if (!allowed) return;

    const nextGame = applyCodenamesEndTurn(game, timedOut);
    await this.safeUpdate(code, {
      codenamesGame: nextGame,
      updatedAt: Date.now(),
    });
  }

  async openCodenamesTeamSetup(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const setupState = createCodenamesTeamSetupState(room, {
      preserveAssignments: true,
    });
    await this.safeUpdate(code, {
      codenamesGame: setupState,
      updatedAt: Date.now(),
    });
  }

  // ---------- Draw & Guess ----------

  async chooseDrawWord(code: string, actorId: string, word: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    const game = room.drawGame;
    if (!game || game.phase !== 'choosing-word') return;
    if (!canActorControlDrawer(room, game, actorId)) return;

    this.lastSyncedStrokes.set(code, { count: 0, lastId: null });
    const patch = applyChooseDrawWord(room, game, word);
    await this.safeUpdate(code, {
      drawGame: patch.drawGame,
      usedDrawWords: patch.usedDrawWords,
      updatedAt: Date.now(),
    });
  }

  async syncDrawStrokes(
    code: string,
    actorId: string,
    strokes: DrawStroke[],
  ): Promise<void> {
    const capped = strokes.slice(-220).map(sanitizeDrawStroke);
    const prev = this.lastSyncedStrokes.get(code) ?? { count: 0, lastId: null };
    const nextCount = capped.length;
    const nextLast = nextCount > 0 ? capped[nextCount - 1] : null;

    // Fast path: incremental single-stroke patch during active drawing
    // Avoids reading & rewriting the entire strokes array over mobile networks
    const isUpdatingSameLastStroke =
      nextCount > 0 && nextCount === prev.count && nextLast?.id === prev.lastId;
    const isAppendingSingleStroke =
      nextCount > 0 && nextCount === prev.count + 1;

    if (isUpdatingSameLastStroke || isAppendingSingleStroke) {
      const lastIdx = nextCount - 1;
      this.lastSyncedStrokes.set(code, {
        count: nextCount,
        lastId: nextLast?.id ?? null,
      });
      await this.safeUpdate(code, {
        [`drawGame/strokes/${lastIdx}`]: nextLast,
        updatedAt: Date.now(),
      });
      return;
    }

    // Full sync path: verify permissions on Undo / Clear / Reset
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    const game = room.drawGame;
    if (!game || game.phase !== 'drawing') return;
    if (!canActorControlDrawer(room, game, actorId)) return;

    this.lastSyncedStrokes.set(code, {
      count: nextCount,
      lastId: nextLast?.id ?? null,
    });
    await this.safeUpdate(code, {
      'drawGame/strokes': nextCount === 0 ? null : capped,
      updatedAt: Date.now(),
    });
  }

  async submitDrawGuess(
    code: string,
    playerId: string,
    text: string,
  ): Promise<'correct' | 'close' | 'guess' | 'ignored'> {
    let finalOutcome: 'correct' | 'close' | 'guess' | 'ignored' = 'ignored';

    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.drawGame;
      if (!game || game.phase !== 'drawing') {
        finalOutcome = 'ignored';
        return;
      }

      const resolved = applyDrawGuess(room, game, playerId, text);
      finalOutcome = resolved.outcome;
      // Do not write public messages for ignored or private close guesses
      if (resolved.outcome === 'ignored' || resolved.outcome === 'close') {
        return;
      }

      return stripUndefined({
        ...room,
        drawGame: resolved.drawGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });

    return finalOutcome;
  }

  async endDrawTurn(code: string, actorId: string): Promise<void> {
    let ended = false;
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      ended = false;
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.drawGame;
      if (!game || game.phase !== 'drawing') return;
      const activeGuessers = Object.keys(room.players).filter((id) => id !== game.drawerId);
      const allGuessersGuessed =
        activeGuessers.length > 0 &&
        activeGuessers.every((id) => Boolean(game.guessedPlayerIds?.[id]));
      const drawerMissing = !room.players[game.drawerId];
      const timedOut = typeof game.turnEndsAt === 'number' && Date.now() >= game.turnEndsAt;
      const untimed = game.turnEndsAt === null || room.timerEnabled === false;
      if (
        actorId !== game.drawerId &&
        !(actorId === room.hostId && (drawerMissing || timedOut || allGuessersGuessed || untimed))
      ) {
        return;
      }

      ended = true;
      return stripUndefined({
        ...room,
        drawGame: applyEndDrawTurn(game),
        updatedAt: Date.now(),
      });
    });
    if (ended) {
      this.lastSyncedStrokes.delete(code);
    }
  }

  async nextDrawTurn(code: string, hostId: string): Promise<void> {
    let advanced = false;
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      advanced = false;
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.drawGame;
      if (room.hostId !== hostId || !game || game.phase !== 'turn-summary') {
        return;
      }
      advanced = true;
      return stripUndefined({
        ...room,
        drawGame: applyNextDrawTurn(room, game),
        updatedAt: Date.now(),
      });
    });
    if (advanced) {
      this.lastSyncedStrokes.delete(code);
    }
  }

  async restartDrawGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    this.lastSyncedStrokes.delete(code);
    const patch = createDrawGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      drawGame: patch.drawGame,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Telephone (تليفون قديم) ----------

  async submitTelephoneText(
    code: string,
    playerId: string,
    text: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.telephoneGame;
      if (!game || game.phase !== 'playing-step') return;

      const patch = applyTelephoneTextSubmission(room, game, playerId, text);
      return stripUndefined({
        ...room,
        telephoneGame: patch.telephoneGame,
        usedTelephonePrompts: patch.usedTelephonePrompts,
        updatedAt: Date.now(),
      });
    });
  }

  async submitTelephoneDrawing(
    code: string,
    playerId: string,
    strokes: DrawStroke[],
  ): Promise<void> {
    const cleanStrokes = strokes.slice(-180).map(sanitizeDrawStroke);
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.telephoneGame;
      if (!game || game.phase !== 'playing-step') return;

      const patch = applyTelephoneDrawingSubmission(room, game, playerId, cleanStrokes);
      return stripUndefined({
        ...room,
        telephoneGame: patch.telephoneGame,
        usedTelephonePrompts: patch.usedTelephonePrompts,
        updatedAt: Date.now(),
      });
    });
  }

  async advanceTelephoneStep(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.telephoneGame;
      if (room.hostId !== hostId || !game || game.phase !== 'playing-step') {
        return;
      }
      const allSubmitted = haveAllActivePlayersSubmitted(room.players, game);
      const timedOut = typeof game.stepEndsAt === 'number' && Date.now() >= game.stepEndsAt;
      const untimed = game.stepEndsAt === null || room.timerEnabled === false;
      if (!allSubmitted && !timedOut && !untimed) {
        return;
      }

      const patch = finalizeCurrentTelephoneStep(room, game);
      return stripUndefined({
        ...room,
        telephoneGame: patch.telephoneGame,
        usedTelephonePrompts: patch.usedTelephonePrompts,
        updatedAt: Date.now(),
      });
    });
  }

  async setTelephoneGalleryChain(
    code: string,
    hostId: string,
    chainIndex: number,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    const game = room.telephoneGame;
    if (room.hostId !== hostId || !game || game.phase !== 'gallery') return;

    const clamped = Math.max(0, Math.min(game.seatOrder.length - 1, chainIndex));
    await this.safeUpdate(code, {
      'telephoneGame/activeChainIndex': clamped,
      updatedAt: Date.now(),
    });
  }

  async voteTelephoneAward(
    code: string,
    voterId: string,
    awardType: 'funny' | 'drawing',
    targetKey: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.telephoneGame;
      if (!game || game.phase !== 'gallery' || !room.players[voterId]) return;

      return stripUndefined({
        ...room,
        telephoneGame: applyTelephoneAwardVote(game, voterId, awardType, targetKey),
        updatedAt: Date.now(),
      });
    });
  }

  async revealTelephoneAwards(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.telephoneGame;
      if (room.hostId !== hostId || !game || game.phase !== 'gallery') return;

      const resolved = resolveTelephoneAwards(room, game);
      return stripUndefined({
        ...room,
        telephoneGame: resolved.telephoneGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async startNextTelephoneRound(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const prevGame = room.telephoneGame;
    const isFreshMatch = !prevGame || prevGame.roundNumber >= prevGame.totalRounds;
    const nextRound = isFreshMatch ? 1 : prevGame.roundNumber + 1;
    const prevScores = isFreshMatch ? undefined : prevGame.matchScores;

    const patch = createTelephoneGamePatch(room, nextRound, prevScores);
    await this.safeUpdate(code, {
      status: 'playing',
      telephoneGame: patch.telephoneGame,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Would You Rather (لو خُيّرت) ----------

  async addCustomWyrQuestion(
    code: string,
    playerId: string,
    optionA: string,
    optionB: string,
  ): Promise<void> {
    let validationError: Error | null = null;
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      if (!room.players[playerId]) return;
      try {
        const patch = appendCustomWyrQuestionToRoom(room, playerId, optionA, optionB);
        return stripUndefined({
          ...room,
          customWyrQuestions: patch.customWyrQuestions,
          wyrGame: patch.wyrGame,
          updatedAt: Date.now(),
        });
      } catch (err) {
        validationError = err instanceof Error ? err : new Error('تعذر إضافة السؤال.');
        return;
      }
    });
    if (validationError) throw validationError;
  }

  async castWyrVote(
    code: string,
    voterId: string,
    choice: WyrChoice,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.wyrGame;
      if (!game || game.phase !== 'voting' || !room.players[voterId]) return;

      const updatedVotes = { ...game.votes, [voterId]: choice };
      const updatedVoteSubmittedAt = {
        ...(game.voteSubmittedAt ?? {}),
        [voterId]: game.voteSubmittedAt?.[voterId] ?? Date.now(),
      };
      const updatedGame: WyrGameState = {
        ...game,
        votes: updatedVotes,
        voteSubmittedAt: updatedVoteSubmittedAt,
      };

      if (haveAllActiveWyrPlayersVoted(room.players, updatedVotes)) {
        const resolved = resolveWyrRoundReveal(room, updatedGame);
        return stripUndefined({
          ...room,
          wyrGame: resolved.wyrGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        });
      }

      return stripUndefined({
        ...room,
        wyrGame: updatedGame,
        updatedAt: Date.now(),
      });
    });
  }

  async revealWyrRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.wyrGame;
      if (room.hostId !== hostId || !game || game.phase !== 'voting') return;
      const allVoted = haveAllActiveWyrPlayersVoted(room.players, game.votes);
      const timedOut = typeof game.votingEndsAt === 'number' && Date.now() >= game.votingEndsAt;
      const untimed = game.votingEndsAt === null || room.timerEnabled === false;
      if (!allVoted && !timedOut && !untimed) return;

      const resolved = resolveWyrRoundReveal(room, game);
      return stripUndefined({
        ...room,
        wyrGame: resolved.wyrGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async nextWyrRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.wyrGame;
      if (room.hostId !== hostId || !game || game.phase !== 'round-results') {
        return;
      }
      return stripUndefined({
        ...room,
        wyrGame: advanceWyrRoundState(game),
        updatedAt: Date.now(),
      });
    });
  }

  async restartWyrGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createWyrGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      wyrGame: patch.wyrGame,
      usedWyrQuestionIds: patch.usedWyrQuestionIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Letter Challenge (تحدي الحروف) ----------

  async submitLetterAnswers(
    code: string,
    playerId: string,
    answers: Record<string, string>,
    lockFinal: boolean,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.letterGame;
      if (!game || game.phase !== 'writing' || !room.players[playerId]) {
        return;
      }

      const nextGame = applyLetterSubmission(room, game, playerId, answers, lockFinal);
      return stripUndefined({
        ...room,
        letterGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async endLetterWriting(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.letterGame;
      if (room.hostId !== hostId || !game || game.phase !== 'writing') {
        return;
      }
      const allSubmitted = haveAllActiveLetterPlayersSubmitted(
        room.players,
        game.submittedPlayerIds,
      );
      const timedOut = typeof game.writingEndsAt === 'number' && Date.now() >= game.writingEndsAt;
      const untimed = game.writingEndsAt === null || room.timerEnabled === false;
      if (!allSubmitted && !timedOut && !untimed) {
        return;
      }

      return stripUndefined({
        ...room,
        letterGame: finalizeLetterWritingPhase(game),
        updatedAt: Date.now(),
      });
    });
  }

  async stopLetterBus(
    code: string,
    playerId: string,
    answers: Record<string, string>,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.letterGame;
      if (!game || game.phase !== 'writing' || !room.players[playerId]) {
        return;
      }

      const nextGame = stopLetterBusPhase(room, game, playerId, answers);
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        letterGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async setLetterReviewCategory(
    _code: string,
    _hostId: string,
    _categoryIndex: number,
  ): Promise<void> {
    return;
  }

  async toggleLetterAnswerRejection(
    code: string,
    hostId: string,
    categoryId: string,
    targetPlayerId: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.letterGame;
      if (
        room.hostId !== hostId ||
        !game ||
        game.phase !== 'review' ||
        !room.players[targetPlayerId] ||
        !game.categories.some((c) => c.id === categoryId)
      ) {
        return;
      }

      const rawAnswer = (game.submissions[targetPlayerId]?.[categoryId] ?? '').trim();
      if (!rawAnswer || !doesAnswerMatchLetter(rawAnswer, game.currentLetter)) {
        return;
      }

      const nextRejected = computeNextRejectedAnswersForHostToggle(
        Object.keys(room.players),
        targetPlayerId,
        categoryId,
        game.rejectedAnswers ?? {},
        game.objections ?? {},
        room.players,
      );

      return stripUndefined({
        ...room,
        letterGame: {
          ...game,
          rejectedAnswers: nextRejected,
        },
        updatedAt: Date.now(),
      });
    });
  }

  async toggleLetterAnswerDuplicate(
    code: string,
    hostId: string,
    categoryId: string,
    targetPlayerId: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.letterGame;
      if (
        room.hostId !== hostId ||
        !game ||
        game.phase !== 'review' ||
        !room.players[targetPlayerId] ||
        !game.categories.some((c) => c.id === categoryId)
      ) {
        return;
      }

      const nextDuplicates = computeNextDuplicateAnswersForHostToggle(
        Object.keys(room.players),
        targetPlayerId,
        categoryId,
        game.submissions,
        game.currentLetter,
        game.rejectedAnswers ?? {},
        game.objections ?? {},
        game.duplicateAnswers ?? {},
        room.players,
      );

      return stripUndefined({
        ...room,
        letterGame: {
          ...game,
          duplicateAnswers: nextDuplicates,
        },
        updatedAt: Date.now(),
      });
    });
  }

  async toggleLetterAnswerObjection(
    code: string,
    playerId: string,
    categoryId: string,
    targetPlayerId: string,
  ): Promise<void> {
    if (playerId === targetPlayerId) return;
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.letterGame;
      if (!game || game.phase !== 'review' || !room.players[playerId]) {
        return;
      }

      const key = `${categoryId}:${targetPlayerId}`;
      const existingMap = { ...(game.objections[key] ?? {}) };
      if (existingMap[playerId]) {
        delete existingMap[playerId];
      } else {
        existingMap[playerId] = true;
      }

      const nextObjections = { ...game.objections };
      if (Object.keys(existingMap).length === 0) {
        delete nextObjections[key];
      } else {
        nextObjections[key] = existingMap;
      }

      return stripUndefined({
        ...room,
        letterGame: {
          ...game,
          objections: nextObjections,
        },
        updatedAt: Date.now(),
      });
    });
  }

  async finishLetterReview(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.letterGame;
      if (room.hostId !== hostId || !game || game.phase !== 'review') {
        return;
      }

      const resolved = finalizeLetterReviewToResults(room, game);
      return stripUndefined({
        ...room,
        letterGame: resolved.letterGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async nextLetterRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.letterGame;
      if (room.hostId !== hostId || !game || game.phase !== 'round-results') {
        return;
      }

      const next = advanceLetterToNextRound(room, game);
      return stripUndefined({
        ...room,
        letterGame: next.letterGame,
        scores: next.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async restartLetterGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createLetterGamePatch(room, 1);
    await this.safeUpdate(code, {
      status: 'playing',
      letterGame: patch.letterGame,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Snakes & Ladders (السلم والثعبان) ----------

  async rollSnakesDice(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.snakesGame;
      if (!game || game.phase !== 'playing') return;

      const resolved = applySnakesLaddersRoll(room, game, actorId);
      if (resolved.snakesGame === game) return;

      return stripUndefined({
        ...room,
        snakesGame: resolved.snakesGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async restartSnakesGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;
    if (room.snakesGame && room.snakesGame.phase !== 'finished') return;

    const patch = createSnakesGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      snakesGame: patch.snakesGame,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Bank Al-Haz (بنك الحظ) ----------

  async rollBankDice(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.bankGame;
      if (!game || game.phase !== 'playing') return;

      const resolved = applyBankRoll(room, game, actorId);
      if (resolved.bankGame === game) return;

      return stripUndefined({
        ...room,
        bankGame: resolved.bankGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async payBankJailBail(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.bankGame;
      if (!game || game.phase !== 'playing') return;

      const nextGame = applyBankPayBail(room, game, actorId);
      if (nextGame === game) return;

      return stripUndefined({
        ...room,
        bankGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async buyBankProperty(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.bankGame;
      if (!game || game.phase !== 'playing') return;

      const nextGame = applyBankBuyProperty(room, game, actorId);
      if (nextGame === game) return;

      return stripUndefined({
        ...room,
        bankGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async buildBankProperty(
    code: string,
    actorId: string,
    tileIndex: number,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.bankGame;
      if (!game || game.phase !== 'playing') return;

      const nextGame = applyBankBuildProperty(room, game, actorId, tileIndex);
      if (nextGame === game) return;

      return stripUndefined({
        ...room,
        bankGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async sellBankBuilding(
    code: string,
    actorId: string,
    tileIndex: number,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.bankGame;
      if (!game || game.phase !== 'playing') return;

      const nextGame = applyBankSellBuilding(room, game, actorId, tileIndex);
      if (nextGame === game) return;

      return stripUndefined({
        ...room,
        bankGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async toggleBankMortgage(
    code: string,
    actorId: string,
    tileIndex: number,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.bankGame;
      if (!game || game.phase !== 'playing') return;

      const nextGame = applyBankToggleMortgage(room, game, actorId, tileIndex);
      if (nextGame === game) return;

      return stripUndefined({
        ...room,
        bankGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async proposeBankTrade(
    code: string,
    actorId: string,
    offer: {
      toPlayerId: string;
      offerCash: number;
      requestCash: number;
      offerPropertyIndices: number[];
      requestPropertyIndices: number[];
    },
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.bankGame;
      if (!game || game.phase !== 'playing') return;

      const nextGame = applyBankProposeTrade(room, game, actorId, offer);
      if (nextGame === game) return;

      return stripUndefined({
        ...room,
        bankGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async respondBankTrade(
    code: string,
    actorId: string,
    accept: boolean,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.bankGame;
      if (!game || game.phase !== 'playing') return;

      const nextGame = applyBankRespondTrade(room, game, actorId, accept);
      if (nextGame === game) return;

      return stripUndefined({
        ...room,
        bankGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async cancelBankTrade(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.bankGame;
      if (!game || game.phase !== 'playing') return;

      const nextGame = applyBankCancelTrade(room, game, actorId);
      if (nextGame === game) return;

      return stripUndefined({
        ...room,
        bankGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async endBankTurn(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.bankGame;
      if (!game || game.phase !== 'playing') return;

      const resolved = applyBankEndTurn(room, game, actorId);
      if (resolved.bankGame === game) return;

      return stripUndefined({
        ...room,
        bankGame: resolved.bankGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async declareBankBankruptcy(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.bankGame;
      if (!game || game.phase !== 'playing') return;

      const resolved = applyBankBankruptcy(room, game, actorId);
      if (resolved.bankGame === game) return;

      return stripUndefined({
        ...room,
        bankGame: resolved.bankGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async restartBankGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;
    if (room.bankGame && room.bankGame.phase !== 'finished') return;

    const patch = createBankGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      bankSettings: patch.bankSettings,
      bankGame: patch.bankGame,
      updatedAt: Date.now(),
    });
  }

  // ---------- Ludo (لودو) ----------

  async rollLudoDice(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.ludoGame;
      if (!game || game.phase !== 'playing') return;

      const resolved = applyLudoRoll(room, game, actorId);
      if (resolved.ludoGame === game) return;

      return stripUndefined({
        ...room,
        ludoGame: resolved.ludoGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async moveLudoPiece(code: string, actorId: string, pieceIndex: number): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.ludoGame;
      if (!game || game.phase !== 'playing') return;

      const resolved = applyLudoMovePiece(room, game, actorId, pieceIndex);
      if (resolved.ludoGame === game) return;

      return stripUndefined({
        ...room,
        ludoGame: resolved.ludoGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async restartLudoGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;
    if (room.ludoGame && room.ludoGame.phase !== 'finished') return;

    const patch = createLudoGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      ludoGame: patch.ludoGame,
      updatedAt: Date.now(),
    });
  }

  // ---------- Domino (دومينو) ----------

  async playDominoTile(
    code: string,
    actorId: string,
    tileId: string,
    side: DominoSide,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.dominoGame;
      if (!game || game.phase !== 'playing') return;

      const resolved = applyDominoPlay(room, game, actorId, tileId, side);
      if (resolved.dominoGame === game) return;

      return stripUndefined({
        ...room,
        dominoGame: resolved.dominoGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async drawDominoTile(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.dominoGame;
      if (!game || game.phase !== 'playing') return;

      const nextGame = applyDominoDraw(room, game, actorId);
      if (nextGame === game) return;

      return stripUndefined({
        ...room,
        dominoGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async passDominoTurn(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.dominoGame;
      if (!game || game.phase !== 'playing') return;

      const resolved = applyDominoPass(room, game, actorId);
      if (resolved.dominoGame === game) return;

      return stripUndefined({
        ...room,
        dominoGame: resolved.dominoGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async startNextDominoRound(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId || !room.dominoGame) return;

    const prev = room.dominoGame;
    const patch = createDominoGamePatch(room, {
      roundNumber: prev.roundNumber + 1,
      scores: prev.scores,
      teamScores: prev.teamScores,
      previousWinnerId: prev.roundSummary?.winnerIds[0] ?? null,
      previousTurnOrder: prev.turnOrder,
    });
    await this.safeUpdate(code, {
      status: 'playing',
      dominoSettings: patch.dominoSettings,
      dominoGame: patch.dominoGame,
      updatedAt: Date.now(),
    });
  }

  async restartDominoGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;
    if (room.dominoGame && room.dominoGame.phase !== 'finished') return;

    const patch = createDominoGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      dominoSettings: patch.dominoSettings,
      dominoGame: patch.dominoGame,
      updatedAt: Date.now(),
    });
  }

  // ---------- Shayeb (الشايب) ----------

  async drawShayebCard(
    code: string,
    actorId: string,
    cardIndex: number,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.shayebGame;
      if (!game || game.phase !== 'playing') return;

      const resolved = applyShayebDraw(room, game, actorId, cardIndex);
      if (resolved.shayebGame === game) return;

      return stripUndefined({
        ...room,
        shayebGame: resolved.shayebGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async dropShayebPair(
    code: string,
    actorId: string,
    cardIds: [string, string],
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.shayebGame;
      if (!game || game.phase !== 'playing') return;

      const resolved = applyShayebDropPair(room, game, actorId, cardIds);
      if (resolved.shayebGame === game) return;

      return stripUndefined({
        ...room,
        shayebGame: resolved.shayebGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async restartShayebGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;
    if (room.shayebGame && room.shayebGame.phase !== 'finished') return;

    const patch = createShayebGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      shayebGame: patch.shayebGame,
      updatedAt: Date.now(),
    });
  }

  // ---------- Spades (سبيدس) ----------

  async submitSpadesBid(
    code: string,
    actorId: string,
    bid: number,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.spadesGame;
      if (!game || game.phase !== 'bidding') return;

      const nextGame = applySpadesBid(game, actorId, bid);
      if (nextGame === game) return;

      return stripUndefined({
        ...room,
        spadesGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async playSpadesCard(
    code: string,
    actorId: string,
    cardId: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.spadesGame;
      if (!game || game.phase !== 'playing') return;

      const resolved = applySpadesPlayCard(room, game, actorId, cardId);
      if (resolved.spadesGame === game) return;

      return stripUndefined({
        ...room,
        spadesGame: resolved.spadesGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async startNextSpadesRound(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId || !room.spadesGame) return;

    const prev = room.spadesGame;
    const filled = ensureFourPlayersForSpades(room);
    const patch = createSpadesGamePatch(filled.roomForSpades, {
      roundNumber: prev.roundNumber + 1,
      dealerIndex: (prev.dealerIndex + 1) % 4,
      teamScores: prev.teamScores,
      teamBags: prev.teamBags,
      previousTurnOrder: prev.turnOrder,
    });
    await this.safeUpdate(code, {
      status: 'playing',
      players: filled.players,
      scores: filled.scores,
      spadesSettings: patch.spadesSettings,
      spadesGame: patch.spadesGame,
      updatedAt: Date.now(),
    });
  }

  async restartSpadesGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;
    if (room.spadesGame && room.spadesGame.phase !== 'finished') return;

    const filled = ensureFourPlayersForSpades(room);
    const patch = createSpadesGamePatch(filled.roomForSpades);
    await this.safeUpdate(code, {
      status: 'playing',
      players: filled.players,
      scores: filled.scores,
      spadesSettings: patch.spadesSettings,
      spadesGame: patch.spadesGame,
      updatedAt: Date.now(),
    });
  }

  // ---------- Ikhdaahom (اخدعهم) ----------

  async submitIkhdaahomBluff(
    code: string,
    playerId: string,
    bluffText: string,
  ): Promise<void> {
    let validationError: Error | null = null;
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.ikhdaahomGame;
      if (!game || game.phase !== 'writing-bluff' || !room.players[playerId]) {
        return;
      }

      try {
        const nextGame = applyIkhdaahomBluffSubmission(room, game, playerId, bluffText);
        return stripUndefined({
          ...room,
          ikhdaahomGame: nextGame,
          updatedAt: Date.now(),
        });
      } catch (err) {
        validationError =
          err instanceof Error ? err : new Error('تعذر إرسال الكذبة، حاول مرة أخرى.');
        return;
      }
    });
    if (validationError) throw validationError;
  }

  async advanceIkhdaahomToVoting(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.ikhdaahomGame;
      if (room.hostId !== hostId || !game || game.phase !== 'writing-bluff') {
        return;
      }
      const allBluffs = haveAllActiveIkhdaahomBluffsSubmitted(room.players, game);
      const timedOut = typeof game.phaseEndsAt === 'number' && Date.now() >= game.phaseEndsAt;
      const untimed = game.phaseEndsAt === null || room.timerEnabled === false;
      if (!allBluffs && !timedOut && !untimed) {
        return;
      }

      return stripUndefined({
        ...room,
        ikhdaahomGame: transitionIkhdaahomToVoting(game),
        updatedAt: Date.now(),
      });
    });
  }

  async castIkhdaahomVote(
    code: string,
    voterId: string,
    optionId: string,
  ): Promise<void> {
    let validationError: Error | null = null;
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.ikhdaahomGame;
      if (!game || game.phase !== 'voting' || !room.players[voterId]) {
        return;
      }

      try {
        const resolved = applyIkhdaahomVote(room, game, voterId, optionId);
        return stripUndefined({
          ...room,
          ikhdaahomGame: resolved.ikhdaahomGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        });
      } catch (err) {
        validationError =
          err instanceof Error ? err : new Error('تعذر تسجيل تصويتك.');
        return;
      }
    });
    if (validationError) throw validationError;
  }

  async revealIkhdaahomRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.ikhdaahomGame;
      if (room.hostId !== hostId || !game || game.phase !== 'voting') {
        return;
      }
      const allVoted = haveAllActiveIkhdaahomVotesCast(room.players, game);
      const timedOut = typeof game.phaseEndsAt === 'number' && Date.now() >= game.phaseEndsAt;
      const untimed = game.phaseEndsAt === null || room.timerEnabled === false;
      if (!allVoted && !timedOut && !untimed) {
        return;
      }

      const resolved = resolveIkhdaahomRound(room, game);
      return stripUndefined({
        ...room,
        ikhdaahomGame: resolved.ikhdaahomGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async nextIkhdaahomRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.ikhdaahomGame;
      if (room.hostId !== hostId || !game || game.phase !== 'round-results') {
        return;
      }
      return stripUndefined({
        ...room,
        ikhdaahomGame: advanceIkhdaahomRound(game),
        updatedAt: Date.now(),
      });
    });
  }

  async restartIkhdaahomGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createIkhdaahomGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      ikhdaahomSettings: patch.ikhdaahomSettings,
      ikhdaahomGame: patch.ikhdaahomGame,
      usedIkhdaahomQuestionIds: patch.usedIkhdaahomQuestionIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Mafia (مافيا) ----------

  async submitMafiaNightAction(
    code: string,
    actorId: string,
    targetPlayerId: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.mafiaGame;
      if (!game || game.phase !== 'night') return;

      const resolved = applyMafiaNightAction(room, game, actorId, targetPlayerId);
      if (resolved.mafiaGame === game) return;
      return stripUndefined({
        ...room,
        mafiaGame: resolved.mafiaGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async resolveMafiaNight(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.mafiaGame;
      if (room.hostId !== hostId || !game || game.phase !== 'night') {
        return;
      }
      const allActed = haveAllActiveNightRolesActed(room.players, game);
      const timedOut = typeof game.phaseEndsAt === 'number' && Date.now() >= game.phaseEndsAt;
      const untimed = game.phaseEndsAt === null || room.timerEnabled === false;
      if (!allActed && !timedOut && !untimed) {
        return;
      }

      const resolved = resolveMafiaNightTransition(room, game);
      return stripUndefined({
        ...room,
        mafiaGame: resolved.mafiaGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async castMafiaDayVote(
    code: string,
    voterId: string,
    targetOrSkip: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.mafiaGame;
      if (!game || game.phase !== 'day') return;

      const resolved = applyMafiaDayVote(room, game, voterId, targetOrSkip);
      if (resolved.mafiaGame === game) return;
      return stripUndefined({
        ...room,
        mafiaGame: resolved.mafiaGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async resolveMafiaDay(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.mafiaGame;
      if (room.hostId !== hostId || !game || game.phase !== 'day') {
        return;
      }
      const allVoted = haveAllAliveDayPlayersVoted(room.players, game);
      const timedOut = typeof game.phaseEndsAt === 'number' && Date.now() >= game.phaseEndsAt;
      const untimed = game.phaseEndsAt === null || room.timerEnabled === false;
      if (!allVoted && !timedOut && !untimed) {
        return;
      }

      const resolved = resolveMafiaDayTransition(room, game);
      return stripUndefined({
        ...room,
        mafiaGame: resolved.mafiaGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async advanceMafiaToNextNight(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.mafiaGame;
      if (room.hostId !== hostId || !game || game.phase !== 'day-results') {
        return;
      }
      return stripUndefined({
        ...room,
        mafiaGame: transitionMafiaToNextNight(game),
        updatedAt: Date.now(),
      });
    });
  }

  async restartMafiaGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createMafiaGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      mafiaSettings: patch.mafiaSettings,
      mafiaGame: patch.mafiaGame,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Meen El-Aqrab (مين الأقرب) ----------

  async submitMeenElaqrabGuess(
    code: string,
    playerId: string,
    guess: number,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.meenElaqrabGame;
      if (!game || game.phase !== 'guessing' || !room.players[playerId]) {
        return;
      }
      const resolved = applyMeenElaqrabGuess(room, game, playerId, guess);
      if (resolved.meenElaqrabGame === game) return;
      return stripUndefined({
        ...room,
        meenElaqrabGame: resolved.meenElaqrabGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async revealMeenElaqrabRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.meenElaqrabGame;
      if (room.hostId !== hostId || !game || game.phase !== 'guessing') {
        return;
      }
      const allGuessed = haveAllActiveMeenElaqrabPlayersGuessed(room.players, game.guesses);
      const timedOut = typeof game.phaseEndsAt === 'number' && Date.now() >= game.phaseEndsAt;
      const untimed = game.phaseEndsAt === null || room.timerEnabled === false;
      if (!allGuessed && !timedOut && !untimed) {
        return;
      }
      const resolved = resolveMeenElaqrabRound(room, game);
      if (resolved.meenElaqrabGame === game) return;
      return stripUndefined({
        ...room,
        meenElaqrabGame: resolved.meenElaqrabGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async nextMeenElaqrabRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.meenElaqrabGame;
      if (room.hostId !== hostId || !game || game.phase !== 'round-results') {
        return;
      }
      return stripUndefined({
        ...room,
        meenElaqrabGame: advanceMeenElaqrabRound(game),
        updatedAt: Date.now(),
      });
    });
  }

  async restartMeenElaqrabGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createMeenElaqrabGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      meenElaqrabSettings: patch.meenElaqrabSettings,
      meenElaqrabGame: patch.meenElaqrabGame,
      usedMeenElaqrabQuestionIds: patch.usedMeenElaqrabQuestionIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Who Am I (من أنا؟) ----------

  async revealWhoAmIHint(
    code: string,
    actorId: string,
    forceManual = false,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.whoAmIGame;
      if (!game || game.phase !== 'playing-turn') return;
      const nextGame = applyWhoAmIRevealHint(room, game, actorId, forceManual);
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        whoAmIGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async submitWhoAmIGuess(
    code: string,
    actorId: string,
    guessText: string,
  ): Promise<'correct' | 'close' | 'wrong' | 'ignored'> {
    let outcome: 'correct' | 'close' | 'wrong' | 'ignored' = 'ignored';
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.whoAmIGame;
      if (!game || game.phase !== 'playing-turn') return;
      const resolved = applyWhoAmIGuess(room, game, actorId, guessText);
      outcome = resolved.outcome;
      if (resolved.whoAmIGame === game) return;
      return stripUndefined({
        ...room,
        whoAmIGame: resolved.whoAmIGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
    return outcome;
  }

  async sendWhoAmIChatMessage(
    code: string,
    actorId: string,
    text: string,
  ): Promise<'sent' | 'blocked-spoiler' | 'ignored'> {
    let outcome: 'sent' | 'blocked-spoiler' | 'ignored' = 'ignored';
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.whoAmIGame;
      if (!game || game.phase === 'final-results') return;
      const resolved = applyWhoAmIChatMessage(room, game, actorId, text);
      outcome = resolved.outcome;
      if (resolved.whoAmIGame === game) return;
      return stripUndefined({
        ...room,
        whoAmIGame: resolved.whoAmIGame,
        updatedAt: Date.now(),
      });
    });
    return outcome;
  }

  async askWhoAmIQuestion(
    code: string,
    actorId: string,
    questionText: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.whoAmIGame;
      if (!game || game.phase !== 'playing-turn') return;
      const nextGame = applyWhoAmIAskQuestion(room, game, actorId, questionText);
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        whoAmIGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async answerWhoAmIQuestion(
    code: string,
    responderId: string,
    questionId: string,
    answer: WhoAmIAnswerValue,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.whoAmIGame;
      if (!game || game.phase !== 'playing-turn') return;
      const nextGame = applyWhoAmIAnswerQuestion(
        room,
        game,
        responderId,
        questionId,
        answer,
      );
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        whoAmIGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async endWhoAmITurn(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.whoAmIGame;
      if (!game || game.phase !== 'playing-turn') return;

      const isHostActor = room.hostId === actorId;
      const timedOut =
        typeof game.turnEndsAt === 'number' && Date.now() >= game.turnEndsAt;
      const untimed = game.turnEndsAt === null || room.timerEnabled === false;
      if (
        !canActorControlWhoAmITurn(room, game, actorId) &&
        !(isHostActor && (timedOut || untimed))
      ) {
        return;
      }

      const reason = timedOut ? 'timeout' : 'skipped';
      const finalized = finalizeWhoAmITurn(room, game, reason, null);
      return stripUndefined({
        ...room,
        whoAmIGame: finalized.whoAmIGame,
        scores: finalized.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async nextWhoAmITurn(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.whoAmIGame;
      if (room.hostId !== hostId || !game || game.phase !== 'turn-summary') {
        return;
      }
      const next = advanceWhoAmITurn(room, game);
      return stripUndefined({
        ...room,
        whoAmIGame: next.whoAmIGame,
        usedWhoAmICharacterIds: next.usedWhoAmICharacterIds,
        usedQuizPrompts: next.usedQuizPrompts,
        updatedAt: Date.now(),
      });
    });
  }

  async restartWhoAmIGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createWhoAmIGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      whoAmISettings: patch.whoAmISettings,
      whoAmIGame: patch.whoAmIGame,
      usedWhoAmICharacterIds: patch.usedWhoAmICharacterIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Mazad (مزاد) ----------

  async placeMazadBid(code: string, actorId: string, amount: number): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.mazadGame;
      if (!game || game.phase !== 'bidding') return;
      const nextGame = applyMazadBid(room, game, actorId, amount);
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        mazadGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async passMazadBid(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.mazadGame;
      if (!game || game.phase !== 'bidding') return;
      const nextGame = applyMazadPass(room, game, actorId);
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        mazadGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async lockMazadBidding(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.mazadGame;
      if (!game || game.phase !== 'bidding') return;
      const timedOut =
        typeof game.biddingEndsAt === 'number' && Date.now() >= game.biddingEndsAt;
      if (room.hostId !== actorId && !timedOut) return;
      const nextGame = transitionMazadToProving(room, game);
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        mazadGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async submitMazadAnswer(
    code: string,
    actorId: string,
    answerText: string,
  ): Promise<'accepted' | 'duplicate' | 'invalid' | 'ignored'> {
    let outcome: 'accepted' | 'duplicate' | 'invalid' | 'ignored' = 'ignored';
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.mazadGame;
      if (!game || game.phase !== 'proving') return;
      const resolved = applyMazadAnswerSubmission(room, game, actorId, answerText);
      outcome = resolved.outcome;
      if (resolved.mazadGame === game) return;
      return stripUndefined({
        ...room,
        mazadGame: resolved.mazadGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
    return outcome;
  }

  async finishMazadProving(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.mazadGame;
      if (!game || game.phase !== 'proving') return;
      const timedOut =
        typeof game.proofEndsAt === 'number' && Date.now() >= game.proofEndsAt;
      const isBidder = game.highestBidderId === actorId;
      const isHostActor = room.hostId === actorId;
      if (!isBidder && !isHostActor && !timedOut) return;
      const reason = timedOut ? 'timeout' : 'completed';
      const resolved = transitionFromMazadProving(room, game, reason);
      return stripUndefined({
        ...room,
        mazadGame: resolved.mazadGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async toggleMazadAnswerRejection(
    code: string,
    actorId: string,
    answerId: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.mazadGame;
      if (!game || game.phase !== 'review') return;
      const nextGame = applyMazadToggleAnswerRejection(room, game, actorId, answerId);
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        mazadGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async finalizeMazadReview(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.mazadGame;
      if (!game || game.phase !== 'review') return;
      const timedOut =
        typeof game.reviewEndsAt === 'number' && Date.now() >= game.reviewEndsAt;
      const isHostActor = room.hostId === actorId;
      const isOtherHuman =
        actorId !== game.highestBidderId && Boolean(room.players?.[actorId]);
      if (!isHostActor && !isOtherHuman && !timedOut) return;
      const resolved = resolveMazadRound(room, game, 'reviewed');
      return stripUndefined({
        ...room,
        mazadGame: resolved.mazadGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async nextMazadRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.mazadGame;
      if (room.hostId !== hostId || !game || game.phase !== 'round-results') {
        return;
      }
      return stripUndefined({
        ...room,
        mazadGame: applyNextMazadRound(room, game),
        updatedAt: Date.now(),
      });
    });
  }

  async restartMazadGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createMazadGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      mazadSettings: patch.mazadSettings,
      mazadGame: patch.mazadGame,
      usedMazadPromptIds: patch.usedMazadPromptIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Trivia (معلومات عامة) ----------

  async submitTriviaAnswer(
    code: string,
    playerId: string,
    optionIndex: number,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.triviaGame;
      if (!game || game.phase !== 'question') return;
      const resolved = applyTriviaAnswer(room, game, playerId, optionIndex);
      if (resolved.triviaGame === game) return;
      return stripUndefined({
        ...room,
        triviaGame: resolved.triviaGame,
        scores: resolved.scores ?? room.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async revealTriviaRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.triviaGame;
      if (room.hostId !== hostId || !game || game.phase !== 'question') {
        return;
      }
      const resolved = resolveTriviaRound(room, game);
      return stripUndefined({
        ...room,
        triviaGame: resolved.triviaGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async nextTriviaRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.triviaGame;
      if (room.hostId !== hostId || !game || game.phase !== 'round-results') {
        return;
      }
      return stripUndefined({
        ...room,
        triviaGame: applyNextTriviaRound(game),
        updatedAt: Date.now(),
      });
    });
  }

  async restartTriviaGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createTriviaGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      triviaSettings: patch.triviaSettings,
      triviaGame: patch.triviaGame,
      usedTriviaQuestionIds: patch.usedTriviaQuestionIds,
      usedQuestionIds: patch.usedQuestionIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Buzzer (الجرس) ----------

  async pressBuzzer(code: string, playerId: string): Promise<boolean> {
    let claimed = false;
    await runTransaction(this.roomRef(code), (currentRaw) => {
      claimed = false;
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.buzzerGame;
      if (!game || game.phase !== 'open-buzz') return;
      const res = applyBuzzerPress(room, game, playerId);
      if (!res.claimed) return;
      claimed = true;
      return stripUndefined({
        ...room,
        buzzerGame: res.buzzerGame,
        updatedAt: Date.now(),
      });
    });
    return claimed;
  }

  async submitBuzzerAnswer(
    code: string,
    playerId: string,
    payload: number | { optionIndex?: number | null; text?: string },
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.buzzerGame;
      if (!game || game.phase !== 'answering') return;
      const resolved = applyBuzzerAnswer(room, game, playerId, payload);
      if (resolved.buzzerGame === game) return;
      return stripUndefined({
        ...room,
        buzzerGame: resolved.buzzerGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async resolveBuzzerTimeout(code: string, actorId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.buzzerGame;
      if (!game || (game.phase !== 'open-buzz' && game.phase !== 'answering')) {
        return;
      }
      const isHost = room.hostId === actorId;
      const isActiveBuzzer = game.activeBuzzerId === actorId;
      if (!isHost && !isActiveBuzzer) return;

      const resolved = applyBuzzerTimeout(room, game, false);
      if (resolved.buzzerGame === game) return;
      return stripUndefined({
        ...room,
        buzzerGame: resolved.buzzerGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async reviewBuzzerAttempt(
    code: string,
    hostId: string,
    attemptId: string,
    decision: 'accept' | 'reject',
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.buzzerGame;
      if (
        room.hostId !== hostId ||
        !game ||
        game.phase !== 'round-results'
      ) {
        return;
      }
      const resolved = applyBuzzerHostJudgeAttempt(
        room,
        game,
        hostId,
        attemptId,
        decision,
      );
      if (resolved.buzzerGame === game) return;
      return stripUndefined({
        ...room,
        buzzerGame: resolved.buzzerGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async nextBuzzerRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.buzzerGame;
      if (room.hostId !== hostId || !game || game.phase !== 'round-results') {
        return;
      }
      return stripUndefined({
        ...room,
        buzzerGame: applyNextBuzzerRound(game),
        updatedAt: Date.now(),
      });
    });
  }

  async restartBuzzerGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createBuzzerGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      buzzerSettings: patch.buzzerSettings,
      buzzerGame: patch.buzzerGame,
      usedBuzzerQuestionIds: patch.usedBuzzerQuestionIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Flags (أعلام) ----------

  async submitFlagsAnswer(
    code: string,
    playerId: string,
    payload: { optionIndex?: number | null; text?: string },
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.flagsGame;
      if (!game || game.phase !== 'question') return;
      const resolved = applyFlagsAnswer(room, game, playerId, payload);
      if (resolved.flagsGame === game) return;
      return stripUndefined({
        ...room,
        flagsGame: resolved.flagsGame,
        scores: resolved.scores ?? room.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async revealFlagsRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.flagsGame;
      if (room.hostId !== hostId || !game || game.phase !== 'question') {
        return;
      }
      const resolved = resolveFlagsRound(room, game);
      return stripUndefined({
        ...room,
        flagsGame: resolved.flagsGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async adjustFlagsPlayerScore(
    code: string,
    hostId: string,
    targetPlayerId: string,
    action: 'toggle-correct' | 'add-10' | 'sub-10',
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.flagsGame;
      if (room.hostId !== hostId || !game || game.phase !== 'round-results') {
        return;
      }
      const resolved = applyFlagsHostAdjustEntry(
        room,
        game,
        hostId,
        targetPlayerId,
        action,
      );
      if (resolved.flagsGame === game) return;
      return stripUndefined({
        ...room,
        flagsGame: resolved.flagsGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async nextFlagsRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.flagsGame;
      if (room.hostId !== hostId || !game || game.phase !== 'round-results') {
        return;
      }
      return stripUndefined({
        ...room,
        flagsGame: applyNextFlagsRound(game),
        updatedAt: Date.now(),
      });
    });
  }

  async restartFlagsGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createFlagsGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      flagsSettings: patch.flagsSettings,
      flagsGame: patch.flagsGame,
      usedFlagIds: patch.usedFlagIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Proverbs (أكمل المثل) ----------

  async submitProverbsAnswer(
    code: string,
    playerId: string,
    payload: { optionIndex?: number | null; text?: string },
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.proverbsGame;
      if (!game || game.phase !== 'question') return;
      const resolved = applyProverbsAnswer(room, game, playerId, payload);
      if (resolved.proverbsGame === game) return;
      return stripUndefined({
        ...room,
        proverbsGame: resolved.proverbsGame,
        scores: resolved.scores ?? room.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async revealProverbsRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.proverbsGame;
      if (room.hostId !== hostId || !game || game.phase !== 'question') {
        return;
      }
      const resolved = resolveProverbsRound(room, game);
      return stripUndefined({
        ...room,
        proverbsGame: resolved.proverbsGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async adjustProverbsPlayerScore(
    code: string,
    hostId: string,
    targetPlayerId: string,
    action: 'toggle-correct' | 'add-10' | 'sub-10',
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.proverbsGame;
      if (room.hostId !== hostId || !game || game.phase !== 'round-results') {
        return;
      }
      const resolved = applyProverbsHostAdjustEntry(
        room,
        game,
        hostId,
        targetPlayerId,
        action,
      );
      if (resolved.proverbsGame === game) return;
      return stripUndefined({
        ...room,
        proverbsGame: resolved.proverbsGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async nextProverbsRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.proverbsGame;
      if (room.hostId !== hostId || !game || game.phase !== 'round-results') {
        return;
      }
      return stripUndefined({
        ...room,
        proverbsGame: applyNextProverbsRound(game),
        updatedAt: Date.now(),
      });
    });
  }

  async restartProverbsGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createProverbsGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      proverbsSettings: patch.proverbsSettings,
      proverbsGame: patch.proverbsGame,
      usedProverbIds: patch.usedProverbIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Royal Rumble (الرويال رامبل) ----------

  async submitRoyalRumbleAnswer(
    code: string,
    playerId: string,
    text: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.royalRumbleGame;
      if (!game || game.phase !== 'writing') return;
      const resolved = applyRoyalRumbleAnswer(room, game, playerId, text);
      if (resolved.royalRumbleGame === game) return;
      return stripUndefined({
        ...room,
        royalRumbleGame: resolved.royalRumbleGame,
        scores: resolved.scores ?? room.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async revealRoyalRumbleRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.royalRumbleGame;
      if (room.hostId !== hostId || !game || game.phase !== 'writing') {
        return;
      }
      const resolved = resolveRoyalRumbleRound(room, game);
      return stripUndefined({
        ...room,
        royalRumbleGame: resolved.royalRumbleGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async judgeRoyalRumbleRound(
    code: string,
    hostId: string,
    action: RoyalRumbleJudgeAction,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.royalRumbleGame;
      if (room.hostId !== hostId || !game || game.phase !== 'review') {
        return;
      }
      const resolved = applyRoyalRumbleHostJudge(room, game, hostId, action);
      if (resolved.royalRumbleGame === game) return;
      return stripUndefined({
        ...room,
        royalRumbleGame: resolved.royalRumbleGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async nextRoyalRumbleRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.royalRumbleGame;
      if (room.hostId !== hostId || !game || game.phase !== 'review') {
        return;
      }
      const nextPatch = buildRoyalRumbleNextRoundPatch(room, game, Date.now());
      return stripUndefined({
        ...room,
        royalRumbleGame: nextPatch.royalRumbleGame,
        usedRoyalRumblePromptIds: nextPatch.usedRoyalRumblePromptIds,
        usedQuizPrompts: nextPatch.usedQuizPrompts,
        updatedAt: Date.now(),
      });
    });
  }

  async restartRoyalRumbleGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createRoyalRumbleGamePatch(room, Date.now());
    await this.safeUpdate(code, {
      status: 'playing',
      royalRumbleSettings: patch.royalRumbleSettings,
      royalRumbleGame: patch.royalRumbleGame,
      usedRoyalRumblePromptIds: patch.usedRoyalRumblePromptIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      updatedAt: Date.now(),
    });
  }

  // ---------- Word Rush (لعبة الكلمات) ----------

  async startWordRushLetterRound(
    code: string,
    hostId: string,
    letter: string,
    durationSec?: number,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.wordRushGame;
      if (room.hostId !== hostId || !game || game.phase !== 'letter-setup') {
        return;
      }
      const nextGame = applyStartWordRushLetterRound(
        room,
        game,
        letter,
        durationSec,
      );
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        wordRushSettings: normalizeWordRushSettings({
          ...(room.wordRushSettings ?? DEFAULT_WORD_RUSH_SETTINGS),
          roundDurationSec: nextGame.roundDurationSec,
        }),
        wordRushGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async addWordRushWord(
    code: string,
    playerId: string,
    text: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.wordRushGame;
      if (!game || game.phase !== 'writing') return;
      const nextGame = applyAddWordRushWord(room, game, playerId, text);
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        wordRushGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async removeWordRushWord(
    code: string,
    playerId: string,
    wordId: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.wordRushGame;
      if (!game || game.phase !== 'writing') return;
      const nextGame = applyRemoveWordRushWord(room, game, playerId, wordId);
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        wordRushGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async endWordRushWriting(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.wordRushGame;
      if (room.hostId !== hostId || !game || game.phase !== 'writing') {
        return;
      }
      const nextGame = applyEndWordRushWriting(room, game);
      return stripUndefined({
        ...room,
        wordRushGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async toggleWordRushWordApproval(
    code: string,
    hostId: string,
    targetPlayerId: string,
    wordId: string,
    approved?: boolean,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.wordRushGame;
      if (room.hostId !== hostId || !game || game.phase !== 'review') {
        return;
      }
      const nextGame = applyToggleWordRushWordApproval(
        game,
        targetPlayerId,
        wordId,
        approved,
      );
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        wordRushGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async bulkSetWordRushPlayerWords(
    code: string,
    hostId: string,
    targetPlayerId: string,
    mode: 'approve-all' | 'reject-flagged',
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.wordRushGame;
      if (room.hostId !== hostId || !game || game.phase !== 'review') {
        return;
      }
      const nextGame = applyBulkWordRushPlayerWords(game, targetPlayerId, mode);
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        wordRushGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async finalizeWordRushRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw as RoomState);
      const game = room.wordRushGame;
      if (room.hostId !== hostId || !game || game.phase !== 'review') {
        return;
      }
      const resolved = applyFinalizeWordRushRound(room, game);
      return stripUndefined({
        ...room,
        wordRushGame: resolved.wordRushGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async nextWordRushRound(
    code: string,
    hostId: string,
    options?: { nextDurationSec?: number; nextLetter?: string },
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.wordRushGame;
      if (room.hostId !== hostId || !game || game.phase !== 'round-results') {
        return;
      }
      const nextGame = applyNextWordRushRound(room, game, options);
      return stripUndefined({
        ...room,
        wordRushSettings: normalizeWordRushSettings({
          ...(room.wordRushSettings ?? DEFAULT_WORD_RUSH_SETTINGS),
          roundDurationSec: nextGame.roundDurationSec,
        }),
        wordRushGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async restartWordRushGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createWordRushGamePatch(room);
    await this.safeUpdate(code, {
      status: 'playing',
      wordRushSettings: patch.wordRushSettings,
      wordRushGame: patch.wordRushGame,
      updatedAt: Date.now(),
    });
  }

  // ---------- Reversed Words (الكلمات المعكوسة) ----------

  async submitReversedWordsGuess(
    code: string,
    playerId: string,
    text: string,
  ): Promise<'won' | 'wrong' | 'locked' | 'ignored'> {
    let outcome: 'won' | 'wrong' | 'locked' | 'ignored' = 'ignored';
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.reversedWordsGame;
      if (!game || game.phase !== 'playing') {
        outcome = 'ignored';
        return;
      }
      const res = applyReversedWordsGuess(
        room,
        game,
        playerId,
        text,
        this.getServerNow(),
      );
      outcome = res.status;
      if (res.reversedWordsGame === game) {
        return;
      }
      return stripUndefined({
        ...room,
        reversedWordsGame: res.reversedWordsGame,
        scores: res.scores ?? room.scores,
        updatedAt: Date.now(),
      });
    });
    return outcome;
  }

  async revealReversedWordsRound(
    code: string,
    actorId: string,
    timedOut = true,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.reversedWordsGame;
      if (!game || game.phase !== 'playing') return;
      const now = this.getServerNow();
      const canTimeoutResolve =
        timedOut &&
        Boolean(room.players?.[actorId]) &&
        typeof game.roundEndsAt === 'number' &&
        now >= game.roundEndsAt;
      if (room.hostId !== actorId && !canTimeoutResolve) {
        return;
      }
      const res = resolveReversedWordsRound(room, game, timedOut);
      return stripUndefined({
        ...room,
        reversedWordsGame: res.reversedWordsGame,
        updatedAt: Date.now(),
      });
    });
  }

  async nextReversedWordsRound(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.reversedWordsGame;
      if (room.hostId !== hostId || !game || game.phase !== 'round-results') {
        return;
      }
      return stripUndefined({
        ...room,
        reversedWordsGame: applyNextReversedWordsRound(game, this.getServerNow()),
        updatedAt: Date.now(),
      });
    });
  }

  async restartReversedWordsGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const patch = createReversedWordsGamePatch(room, this.getServerNow());
    await this.safeUpdate(code, {
      status: 'playing',
      reversedWordsSettings: patch.reversedWordsSettings,
      reversedWordsGame: patch.reversedWordsGame,
      usedReversedWordIds: patch.usedReversedWordIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    });
  }

  // ---------- Billiards (بلياردو) ----------

  async setBilliardsPlayerTeam(
    code: string,
    actorId: string,
    targetPlayerId: string,
    team: BilliardsTeamId | null,
  ): Promise<void> {
    let validationError: Error | null = null;
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      validationError = null;
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      if (room.status !== 'lobby') return;
      try {
        const nextSettings = applyBilliardsTeamAssignment(
          room,
          actorId,
          targetPlayerId,
          team,
        );
        return stripUndefined({
          ...room,
          billiardsSettings: nextSettings,
          updatedAt: Date.now(),
        });
      } catch (err) {
        validationError =
          err instanceof Error ? err : new Error('تعذر تحديث الفريق.');
        return;
      }
    });
    if (validationError) {
      throw validationError;
    }
  }

  async placeBilliardsCueBall(
    code: string,
    playerId: string,
    x: number,
    y: number,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.billiardsGame;
      if (!game || game.phase !== 'playing') return;
      const nextGame = applyBilliardsCueBallPlacement(game, playerId, x, y);
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        billiardsGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async syncBilliardsAim(
    code: string,
    playerId: string,
    aim: {
      angle: number;
      pullPower: number;
      cueX?: number;
      cueY?: number;
    } | null,
  ): Promise<void> {
    if (!aim) {
      await this.safeUpdate(code, {
        'billiardsGame/liveAim': null,
      });
      return;
    }
    const payload = stripUndefined({
      playerId,
      angle: Number.isFinite(aim.angle) ? Math.round(aim.angle * 1000) / 1000 : 0,
      pullPower: Number.isFinite(aim.pullPower)
        ? Math.max(0, Math.min(1, Math.round(aim.pullPower * 100) / 100))
        : 0,
      ...(typeof aim.cueX === 'number' && Number.isFinite(aim.cueX)
        ? { cueX: Math.round(aim.cueX * 10) / 10 }
        : {}),
      ...(typeof aim.cueY === 'number' && Number.isFinite(aim.cueY)
        ? { cueY: Math.round(aim.cueY * 10) / 10 }
        : {}),
      updatedAt: this.getServerNow(),
    });
    await this.safeUpdate(code, {
      'billiardsGame/liveAim': payload,
    });
  }

  async takeBilliardsShot(
    code: string,
    playerId: string,
    payload: {
      angle: number;
      power: number;
      cueStartX: number;
      cueStartY: number;
      spinX?: number;
      spinY?: number;
    },
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.billiardsGame;
      if (!game || game.phase !== 'playing') return;
      const nextGame = applyBilliardsShotStart(
        room,
        game,
        playerId,
        payload,
        this.getServerNow(),
      );
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        billiardsGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async commitBilliardsShot(
    code: string,
    actorId: string,
    shotId: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.billiardsGame;
      if (!game || game.phase !== 'playing' || !game.activeShot) return;
      const now = this.getServerNow();
      const canCommit =
        game.activeShot.shooterId === actorId ||
        (room.hostId === actorId &&
          now >=
            game.activeShot.firedAt +
              (game.activeShot.windupMs ?? 0) +
              game.activeShot.simDurationMs);
      if (!canCommit) return;
      const res = applyBilliardsShotCommit(room, game, shotId, now);
      if (res.billiardsGame === game) return;
      return stripUndefined({
        ...room,
        billiardsGame: res.billiardsGame,
        scores: res.scores ?? room.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async passBilliardsTurnTimeout(
    code: string,
    actorId: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.billiardsGame;
      if (!game || game.phase !== 'playing' || game.activeShot) return;
      const now = this.getServerNow();
      const canPass =
        room.hostId === actorId ||
        game.turnPlayerId === actorId ||
        Boolean(room.players?.[actorId]);
      if (!canPass) return;
      const nextGame = applyBilliardsTurnTimeout(room, game, now);
      if (nextGame === game) return;
      return stripUndefined({
        ...room,
        billiardsGame: nextGame,
        updatedAt: Date.now(),
      });
    });
  }

  async finishBilliardsSpeedTimer(
    code: string,
    actorId: string,
  ): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      const game = room.billiardsGame;
      if (!game || game.phase !== 'playing' || game.mode !== 'speed-pool') {
        return;
      }
      const now = this.getServerNow();
      const expired = typeof game.endsAt === 'number' && now >= game.endsAt;
      if (room.hostId !== actorId && !(expired && room.players?.[actorId])) {
        return;
      }
      const res = resolveBilliardsSpeedTimeout(room, game, now);
      return stripUndefined({
        ...room,
        billiardsGame: res.billiardsGame,
        scores: res.scores ?? room.scores,
        updatedAt: Date.now(),
      });
    });
  }

  async restartBilliardsGame(code: string, hostId: string): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    assertBilliardsMatchPlayerCount(room);
    const patch = createBilliardsGamePatch(room, this.getServerNow());
    await this.safeUpdate(code, {
      status: 'playing',
      billiardsSettings: patch.billiardsSettings,
      billiardsGame: patch.billiardsGame,
      updatedAt: Date.now(),
    });
  }

  // ---------- Lobby & Moderation ----------

  async returnToLobby(code: string, hostId: string): Promise<void> {
    this.lastSyncedStrokes.delete(code);
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      if (room.hostId !== hostId) return;

      const cleanedPlayers = stripTemporaryBots(room.players);
      return stripUndefined({
        ...room,
        status: 'lobby',
        players: cleanedPlayers,
        baraGame: null,
        meenGame: null,
        codenamesGame: null,
        drawGame: null,
        telephoneGame: null,
        wyrGame: null,
        letterGame: null,
        snakesGame: null,
        bankGame: null,
        ludoGame: null,
        dominoGame: null,
        shayebGame: null,
        spadesGame: null,
        ikhdaahomGame: null,
        mafiaGame: null,
        meenElaqrabGame: null,
        whoAmIGame: null,
        mazadGame: null,
        triviaGame: null,
        buzzerGame: null,
        flagsGame: null,
        proverbsGame: null,
        royalRumbleGame: null,
        wordRushGame: null,
        reversedWordsGame: null,
        billiardsGame: null,
        updatedAt: Date.now(),
      });
    });
  }

  async resetScores(code: string, hostId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      if (room.hostId !== hostId) return;

      const resetScoresMap: Record<string, number> = {};
      for (const pid of Object.keys(room.scores ?? {})) {
        resetScoresMap[pid] = 0;
      }
      for (const pid of Object.keys(room.players ?? {})) {
        resetScoresMap[pid] = 0;
      }
      return stripUndefined({
        ...room,
        scores: resetScoresMap,
        updatedAt: Date.now(),
      });
    });
  }

  async kickPlayer(code: string, hostId: string, targetPlayerId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      if (room.hostId !== hostId || targetPlayerId === hostId) return;

      const targetPlayer = room.players[targetPlayerId];
      const targetDeviceId = targetPlayer?.deviceId;
      const now = Date.now();

      const remainingPlayers: Record<string, Player> = {};
      for (const [id, p] of Object.entries(room.players)) {
        if (id === targetPlayerId) continue;
        if (targetDeviceId && p.deviceId === targetDeviceId && id !== hostId) continue;
        remainingPlayers[id] = p;
      }

      const recoveryPatch = sanitizeActiveGamesAfterPlayerRemoval(
        { ...room, players: remainingPlayers },
        targetPlayerId,
      );

      const nextScores: Record<string, number> = {
        ...(recoveryPatch.scores ?? room.scores ?? {}),
      };
      delete nextScores[targetPlayerId];
      for (const id of Object.keys(nextScores)) {
        if (!remainingPlayers[id]) {
          delete nextScores[id];
        }
      }

      const nextKickedPlayerIds: Record<string, number> = {
        ...(room.kickedPlayerIds ?? {}),
        [targetPlayerId]: now,
      };
      const nextKickedDeviceIds: Record<string, number> = {
        ...(room.kickedDeviceIds ?? {}),
        ...(targetDeviceId ? { [targetDeviceId]: now } : {}),
      };

      return stripUndefined({
        ...room,
        ...recoveryPatch,
        players: remainingPlayers,
        scores: nextScores,
        kickedPlayerIds: nextKickedPlayerIds,
        kickedDeviceIds: nextKickedDeviceIds,
        updatedAt: now,
      });
    });
  }

  async banPlayer(code: string, hostId: string, targetPlayerId: string): Promise<void> {
    await runTransaction(this.roomRef(code), (currentRaw: RoomState | null) => {
      if (!currentRaw) return;
      const room = normalizeRoom(currentRaw);
      if (room.hostId !== hostId || targetPlayerId === hostId) return;

      const targetPlayer = room.players[targetPlayerId];
      const targetDeviceId = targetPlayer?.deviceId;
      const now = Date.now();

      const remainingPlayers: Record<string, Player> = {};
      for (const [id, p] of Object.entries(room.players)) {
        if (id === targetPlayerId) continue;
        if (targetDeviceId && p.deviceId === targetDeviceId && id !== hostId) continue;
        remainingPlayers[id] = p;
      }

      const recoveryPatch = sanitizeActiveGamesAfterPlayerRemoval(
        { ...room, players: remainingPlayers },
        targetPlayerId,
      );

      const nextScores: Record<string, number> = {
        ...(recoveryPatch.scores ?? room.scores ?? {}),
      };
      delete nextScores[targetPlayerId];
      for (const id of Object.keys(nextScores)) {
        if (!remainingPlayers[id]) {
          delete nextScores[id];
        }
      }

      const nextBannedPlayerIds: Record<string, number> = {
        ...(room.bannedPlayerIds ?? {}),
        [targetPlayerId]: now,
      };
      const nextBannedDeviceIds: Record<string, number> = {
        ...(room.bannedDeviceIds ?? {}),
        ...(targetDeviceId ? { [targetDeviceId]: now } : {}),
      };

      return stripUndefined({
        ...room,
        ...recoveryPatch,
        players: remainingPlayers,
        scores: nextScores,
        bannedPlayerIds: nextBannedPlayerIds,
        bannedDeviceIds: nextBannedDeviceIds,
        updatedAt: now,
      });
    });
  }

  async addBotPlayer(
    code: string,
    hostId: string,
    difficulty: BotDifficulty,
  ): Promise<void> {
    const snap = await get(this.roomRef(code));
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.val() as RoomState);
    if (room.hostId !== hostId) return;

    const maxAllowed = getRoomMaxPlayersLimit(room);
    if (Object.keys(room.players).length >= maxAllowed) {
      throw new Error(getRoomFullErrorForLimit(room));
    }

    const bot = createBotPlayerRecord(room.players, difficulty);
    await set(this.playerRef(code, bot.id), stripUndefined(bot));
    await this.safeUpdate(code, {
      [`scores/${bot.id}`]: 0,
      updatedAt: Date.now(),
    });
  }

  async runBotTick(code: string, hostId: string): Promise<boolean> {
    let didChange = false;
    await runTransaction(
      this.roomRef(code),
      (currentRaw: RoomState | null) => {
        if (!currentRaw) return;
        const room = normalizeRoom(currentRaw);
        if (room.hostId !== hostId || room.status !== 'playing') {
          return;
        }

        const result = applySingleBotTick(room);
        if (!result.changed) {
          return;
        }
        didChange = true;
        return stripUndefined(result.nextRoom);
      },
      { applyLocally: false },
    );
    return didChange;
  }

  subscribeToRoom(
    code: string,
    onUpdate: (room: RoomState | null) => void,
    onError?: (error: Error) => void,
  ): () => void {
    const unsubscribe = onValue(
      this.roomRef(code),
      (snapshot) => {
        if (!snapshot.exists()) {
          onUpdate(null);
          return;
        }
        const rawVal = snapshot.val() as RoomState;
        const rawKickedIds = rawVal.kickedPlayerIds ?? {};
        const rawKickedDevices = rawVal.kickedDeviceIds ?? {};
        const rawBannedIds = rawVal.bannedPlayerIds ?? {};
        const rawBannedDevices = rawVal.bannedDeviceIds ?? {};
        const { ghostIds } = sanitizePlayersMap(
          rawVal.players,
          rawKickedIds,
          rawKickedDevices,
          rawBannedIds,
          rawBannedDevices,
        );
        if (ghostIds.length > 0) {
          // Proactively scrub any ghost/stale-onDisconnect entries from Firebase RTDB
          for (const ghostId of ghostIds) {
            void remove(this.playerRef(code, ghostId)).catch(() => {});
          }
        }

        const data = normalizeRoom(rawVal);
        const players = data.players;
        const playerCount = Object.keys(players).length;

        if (playerCount === 0) {
          // Never call remove() from a read listener — transient snapshots must not destroy a live room
          onUpdate(null);
          return;
        }

        this.syncPresenceModeForRoom(data);

        // Atomic host failover: immediately if host is completely gone/permanent-bot,
        // or after HOST_DISCONNECT_TIMEOUT_MS (10s) if host disconnected unexpectedly.
        const currentHost = data.hostId ? players[data.hostId] : undefined;
        const hostMissingOrPermanentBot =
          !currentHost || (Boolean(currentHost.isBot) && !currentHost.isTemporaryBot);
        const nowServerMs = this.getServerNow();

        if (hostMissingOrPermanentBot) {
          const fallbackHost =
            getNextConnectedHostId(players, '', nowServerMs) ??
            getNextHostId(players, '', nowServerMs);
          if (fallbackHost) {
            void this.transferHostIfTimedOut(code);
            onUpdate({ ...data, hostId: fallbackHost });
            return;
          }
        } else if (currentHost) {
          if (isHostDisconnected(currentHost, nowServerMs)) {
            const hostTimeoutMs = getHostDisconnectTimeoutMs(currentHost);
            const awaySince =
              getPlayerDeviceType(currentHost) === 'mobile'
                ? getMobileAwaySinceMs(currentHost)
                : typeof currentHost.disconnectedAt === 'number'
                  ? currentHost.disconnectedAt
                  : typeof currentHost.lastSeen === 'number'
                    ? currentHost.lastSeen
                    : null;
            const elapsedMs =
              awaySince !== null ? Math.max(0, nowServerMs - awaySince) : hostTimeoutMs;
            if (elapsedMs >= hostTimeoutMs - 50) {
              void this.transferHostIfTimedOut(code);
            }
          }
        }
        onUpdate(data);
      },
      (err) => {
        onError?.(translateFirebaseError(err, 'حدث خطأ في الاتصال بالغرفة.'));
      },
    );

    return () => {
      unsubscribe();
      this.lastSyncedStrokes.delete(code);
      this.lastHostTransferAt.delete(code);
    };
  }
}

/**
 * 2) Local Multi-Tab Room Service (Instant Zero-Config Mode)
 * Persists rooms in localStorage and syncs live across tabs via BroadcastChannel + storage events.
 */
const LOCAL_STORAGE_KEY = 'lametna_local_rooms_v1';
const CHANNEL_NAME = 'lametna_room_sync_v1';

class LocalRoomService implements RoomService {
  readonly mode = 'local' as const;
  private channel: BroadcastChannel | null = null;
  private listeners = new Map<string, Set<(room: RoomState | null) => void>>();

  constructor() {
    if (typeof window !== 'undefined') {
      if ('BroadcastChannel' in window) {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (event: MessageEvent<{ code?: string }>) => {
          if (event.data?.code) {
            this.notifyRoom(event.data.code);
          }
        };
      }

      window.addEventListener('storage', (event) => {
        if (event.key === LOCAL_STORAGE_KEY) {
          for (const code of this.listeners.keys()) {
            this.notifyRoom(code);
          }
        }
      });
    }
  }

  private readAllRooms(): Record<string, RoomState> {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, RoomState>;
      const now = Date.now();
      let pruned = false;
      const fresh: Record<string, RoomState> = {};
      for (const [code, roomRaw] of Object.entries(parsed)) {
        if (isRoomStale(roomRaw, now)) {
          pruned = true;
        } else {
          fresh[code] = roomRaw;
        }
      }
      if (pruned) {
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(fresh));
        } catch {
          // Ignore quota errors
        }
      }
      return fresh;
    } catch {
      return {};
    }
  }

  private writeAllRooms(rooms: Record<string, RoomState>, changedCode: string) {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(rooms));
    } catch {
      // Ignore quota errors
    }
    this.notifyRoom(changedCode);
    this.channel?.postMessage({ code: changedCode });
  }

  private notifyRoom(code: string) {
    const subs = this.listeners.get(code);
    if (!subs || subs.size === 0) return;
    const rooms = this.readAllRooms();
    const raw = rooms[code];
    if (!raw) {
      subs.forEach((cb) => cb(null));
      return;
    }

    let room = normalizeRoom(raw);
    const players = room.players;
    const playerCount = Object.keys(players).length;

    if (playerCount === 0) {
      delete rooms[code];
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(rooms));
      } catch {
        // Ignore quota errors
      }
      subs.forEach((cb) => cb(null));
      return;
    }

    if (!room.hostId || !players[room.hostId] || isAutomatedPlayer(players[room.hostId])) {
      const fallbackHost =
        getNextConnectedHostId(players, '') ?? getNextHostId(players, '');
      if (fallbackHost) {
        room = { ...room, hostId: fallbackHost };
        rooms[code] = room;
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(rooms));
        } catch {
          // Ignore quota errors
        }
      } else if (room.status === 'lobby' && Object.values(players).every(isAutomatedPlayer)) {
        delete rooms[code];
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(rooms));
        } catch {
          // Ignore quota errors
        }
        subs.forEach((cb) => cb(null));
        return;
      }
    }

    subs.forEach((cb) => cb(room));
  }

  async createRoom(player: Player): Promise<RoomState> {
    const rooms = this.readAllRooms();
    const now = Date.now();
    let code = generateRoomCode();
    while (rooms[code] && !isRoomStale(rooms[code], now)) {
      code = generateRoomCode();
    }
    const room: RoomState = {
      code,
      hostId: player.id,
      selectedGameId: DEFAULT_GAME_ID,
      status: 'lobby',
      timerEnabled: true,
      createdAt: now,
      updatedAt: now,
      players: {
        [player.id]: {
          ...player,
          joinedAt: now,
          isOnline: true,
          isConnected: true,
          status: 'connected',
          lastSeen: now,
        },
      },
      kickedPlayerIds: {},
      kickedDeviceIds: {},
      bannedPlayerIds: {},
      bannedDeviceIds: {},
      baraSettings: { ...DEFAULT_BARA_SETTINGS },
      baraGame: null,
      meenSettings: { ...DEFAULT_MEEN_SETTINGS },
      meenGame: null,
      codenamesGame: null,
      drawSettings: { ...DEFAULT_DRAW_SETTINGS },
      drawGame: null,
      telephoneSettings: { ...DEFAULT_TELEPHONE_SETTINGS },
      telephoneGame: null,
      wyrSettings: { ...DEFAULT_WYR_SETTINGS },
      wyrGame: null,
      customWyrQuestions: [],
      letterSettings: {
        ...DEFAULT_LETTER_SETTINGS,
        categories: [...DEFAULT_LETTER_SETTINGS.categories],
      },
      letterGame: null,
      snakesSettings: { ...DEFAULT_SNAKES_SETTINGS },
      snakesGame: null,
      bankSettings: { ...DEFAULT_BANK_SETTINGS },
      bankGame: null,
      ludoGame: null,
      dominoSettings: { ...DEFAULT_DOMINO_SETTINGS },
      dominoGame: null,
      shayebGame: null,
      spadesSettings: { ...DEFAULT_SPADES_SETTINGS },
      spadesGame: null,
      ikhdaahomSettings: { ...DEFAULT_IKHDAAHOM_SETTINGS },
      ikhdaahomGame: null,
      mafiaSettings: { ...DEFAULT_MAFIA_SETTINGS },
      mafiaGame: null,
      meenElaqrabSettings: { ...DEFAULT_MEEN_ELAQRAB_SETTINGS },
      meenElaqrabGame: null,
      whoAmISettings: { ...DEFAULT_WHO_AM_I_SETTINGS },
      whoAmIGame: null,
      mazadSettings: { ...DEFAULT_MAZAD_SETTINGS },
      mazadGame: null,
      triviaSettings: { ...DEFAULT_TRIVIA_SETTINGS },
      triviaGame: null,
      buzzerSettings: { ...DEFAULT_BUZZER_SETTINGS },
      buzzerGame: null,
      flagsSettings: { ...DEFAULT_FLAGS_SETTINGS },
      flagsGame: null,
      proverbsSettings: { ...DEFAULT_PROVERBS_SETTINGS },
      proverbsGame: null,
      royalRumbleSettings: { ...DEFAULT_ROYAL_RUMBLE_SETTINGS },
      royalRumbleGame: null,
      wordRushSettings: { ...DEFAULT_WORD_RUSH_SETTINGS },
      wordRushGame: null,
      reversedWordsSettings: { ...DEFAULT_REVERSED_WORDS_SETTINGS },
      reversedWordsGame: null,
      billiardsSettings: { ...DEFAULT_BILLIARDS_SETTINGS },
      billiardsGame: null,
      scores: { [player.id]: 0 },
      usedBaraWords: [],
      usedMeenQuestionIds: [],
      usedCodenamesWords: [],
      usedDrawWords: [],
      usedTelephonePrompts: [],
      usedWyrQuestionIds: [],
      usedIkhdaahomQuestionIds: [],
      usedMeenElaqrabQuestionIds: [],
      usedWhoAmICharacterIds: [],
      usedMazadPromptIds: [],
      usedTriviaQuestionIds: [],
      usedQuestionIds: [],
      usedBuzzerQuestionIds: [],
      usedFlagIds: [],
      usedProverbIds: [],
      usedRoyalRumblePromptIds: [],
      usedReversedWordIds: [],
      usedQuizPrompts: (() => {
        clearLocalUsedTriviaForRoom(code);
        clearLocalUsedBuzzerForRoom(code);
        clearLocalUsedClosestForRoom(code);
        clearLocalUsedProverbsForRoom(code);
        clearLocalUsedMeenForRoom(code);
        clearLocalUsedWyrForRoom(code);
        clearLocalUsedWhoAmIForRoom(code);
        clearLocalUsedFlagsForRoom(code);
        clearLocalUsedReversedWordsForRoom(code);
        const initial = { ...readLocalUsedQuizPrompts() };
        delete initial.trivia;
        delete initial.buzzer;
        delete initial['meen-elaqrab'];
        delete initial.proverbs;
        delete initial['meen-feena'];
        delete initial['would-you-rather'];
        delete initial['who-am-i'];
        delete initial.flags;
        delete initial['reversed-words'];
        return initial;
      })(),
    };

    rooms[code] = room;
    this.writeAllRooms(rooms, code);
    return room;
  }

  async joinRoom(rawCode: string, player: Player): Promise<RoomState> {
    const code = normalizeRoomCode(rawCode);
    if (code.length !== 4) {
      throw new Error('كود الغرفة لازم يكون مكون من ٤ حروف أو أرقام.');
    }

    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) {
      throw new Error('ما لقيناش غرفة بالكود ده. تأكد من الكود وحاول تاني.');
    }

    const existing = normalizeRoom(existingRaw);
    const activePlayerCount = Object.keys(existing.players).length;
    if (activePlayerCount === 0 || isRoomStale(existing, Date.now())) {
      delete rooms[code];
      this.writeAllRooms(rooms, code);
      throw new Error('انتهت صلاحية هذه الغرفة أو غادرها جميع اللاعبين.');
    }

    const {
      targetPlayerId,
      existingSeat,
      cleanName,
      duplicateDeviceIdsToRemove,
    } = validateAndResolveJoinTarget(existing, player);

    const maxAllowed = getRoomMaxPlayersLimit(existing);
    if (!existingSeat && activePlayerCount >= maxAllowed) {
      throw new Error(getRoomFullErrorForLimit(existing));
    }

    const now = Date.now();
    const resolvedAvatarId = pickUnusedAvatarId(
      existing.players,
      player.avatarId || existingSeat?.avatarId,
      targetPlayerId,
    );
    const playerData: Player = existingSeat
      ? restorePlayerFromTemporaryBot(
          existingSeat,
          {
            ...player,
            name: cleanName,
            avatarId: resolvedAvatarId,
          },
          now,
        )
      : {
          ...player,
          avatarId: resolvedAvatarId,
          name: cleanName,
          joinedAt: now,
          isOnline: true,
          isConnected: true,
          status: 'connected',
          lastSeen: now,
        };

    const nextPlayers = {
      ...existing.players,
      [targetPlayerId]: playerData,
    };
    const nextScores = {
      ...existing.scores,
      [targetPlayerId]: existing.scores?.[targetPlayerId] ?? 0,
    };
    for (const dupId of duplicateDeviceIdsToRemove) {
      delete nextPlayers[dupId];
      delete nextScores[dupId];
    }

    const nextKickedPlayerIds = { ...(existing.kickedPlayerIds ?? {}) };
    delete nextKickedPlayerIds[targetPlayerId];
    delete nextKickedPlayerIds[player.id];
    const nextKickedDeviceIds = { ...(existing.kickedDeviceIds ?? {}) };
    if (player.deviceId) {
      delete nextKickedDeviceIds[player.deviceId];
    }

    const updated: RoomState = {
      ...existing,
      updatedAt: now,
      players: nextPlayers,
      scores: nextScores,
      kickedPlayerIds: nextKickedPlayerIds,
      kickedDeviceIds: nextKickedDeviceIds,
    };

    rooms[code] = updated;
    this.writeAllRooms(rooms, code);
    return updated;
  }

  async getRoomSnapshot(rawCode: string): Promise<RoomState | null> {
    const code = normalizeRoomCode(rawCode);
    if (code.length !== 4) return null;
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return null;
    const existing = normalizeRoom(existingRaw);
    if (Object.keys(existing.players).length === 0 || isRoomStale(existing, Date.now())) {
      delete rooms[code];
      this.writeAllRooms(rooms, code);
      return null;
    }
    return existing;
  }

  async reclaimDisconnectedPlayer(code: string, player: Player): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (
      isPlayerBannedFromRoom(existing, player.id, player.deviceId) ||
      getKickCooldownRemainingSec(existing, player.id, player.deviceId) > 0
    ) {
      return;
    }

    const seat = existing.players?.[player.id];
    if (!seat) return;
    const needsOnlineRestore =
      seat.isOnline === false ||
      seat.isConnected === false ||
      seat.status === 'disconnected' ||
      typeof seat.disconnectedAt === 'number' ||
      Boolean(seat.isTemporaryBot);
    const needsSessionSync = Boolean(
      player.sessionId && seat.sessionId !== player.sessionId,
    );
    const needsDeviceSync = Boolean(
      player.deviceId && seat.deviceId !== player.deviceId,
    );
    if (!needsOnlineRestore && !needsSessionSync && !needsDeviceSync) {
      return;
    }
    const restored = restorePlayerFromTemporaryBot(seat, player, Date.now());
    rooms[code] = {
      ...existing,
      updatedAt: Date.now(),
      players: {
        ...existing.players,
        [player.id]: restored,
      },
    };
    this.writeAllRooms(rooms, code);
  }

  getServerNow(): number {
    return Date.now();
  }

  async heartbeatPresence(
    code: string,
    playerId: string,
    sessionId?: string,
    deviceType?: PlayerDeviceType,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const seat = existing.players?.[playerId];
    if (!seat) return;
    if (sessionId && seat.sessionId && seat.sessionId !== sessionId) return;
    const now = Date.now();
    const { disconnectedAt: _drop, ...rest } = seat;
    rooms[code] = {
      ...existing,
      updatedAt: Math.max(existing.updatedAt ?? 0, now),
      players: {
        ...existing.players,
        [playerId]: {
          ...rest,
          deviceType: deviceType ?? seat.deviceType,
          isOnline: true,
          isConnected: true,
          status: 'connected',
          lastSeen: now,
        },
      },
    };
    this.writeAllRooms(rooms, code);
  }

  async markDisconnected(
    code: string,
    playerId: string,
    sessionId?: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const seat = existing.players?.[playerId];
    if (!seat) return;
    if (sessionId && seat.sessionId && seat.sessionId !== sessionId) return;
    const now = Date.now();
    rooms[code] = {
      ...existing,
      players: {
        ...existing.players,
        [playerId]: {
          ...seat,
          isOnline: false,
          isConnected: false,
          status: 'disconnected',
          disconnectedAt: seat.disconnectedAt ?? now,
        },
      },
    };
    this.writeAllRooms(rooms, code);
  }

  async sweepDisconnectedPlayers(code: string, callerPlayerId?: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const now = Date.now();
    const replaceWithBotInMatch = shouldReplaceLeaverWithBotInActiveGame(existing);

    let mutated = false;
    const updatedPlayers: Record<string, Player> = { ...existing.players };

    for (const p of Object.values(existing.players)) {
      if (p.isBot && !p.isTemporaryBot) continue;
      if (callerPlayerId && p.id === callerPlayerId) continue;

      const playerStaleMs = getStaleHeartbeatMs(p);
      const isStaleHeartbeat =
        typeof p.lastSeen === 'number' &&
        now - p.lastSeen >= playerStaleMs;
      const alreadyMarkedOffline =
        p.isOnline === false ||
        p.isConnected === false ||
        p.status === 'disconnected' ||
        typeof p.disconnectedAt === 'number';

      if (
        (isStaleHeartbeat || alreadyMarkedOffline) &&
        (p.isOnline !== false ||
          p.isConnected !== false ||
          p.status !== 'disconnected' ||
          typeof p.disconnectedAt !== 'number')
      ) {
        const inferredDisconnectedAt =
          typeof p.disconnectedAt === 'number'
            ? p.disconnectedAt
            : typeof p.lastSeen === 'number'
              ? Math.min(now, p.lastSeen)
              : now;
        updatedPlayers[p.id] = {
          ...p,
          isOnline: false,
          isConnected: false,
          status: 'disconnected',
          disconnectedAt: inferredDisconnectedAt,
        };
        mutated = true;
      }

      const curEntry = updatedPlayers[p.id];
      if (
        p.id !== existing.hostId &&
        replaceWithBotInMatch &&
        curEntry &&
        !curEntry.isTemporaryBot &&
        typeof curEntry.disconnectedAt === 'number' &&
        now - curEntry.disconnectedAt >= PRESENCE_TEMP_BOT_TAKEOVER_MS - 250
      ) {
        updatedPlayers[p.id] = buildReplacedMidgameBot(
          curEntry,
          curEntry.disconnectedAt,
          false,
        );
        mutated = true;
      }
    }

    if (!mutated) return;

    rooms[code] = {
      ...existing,
      players: updatedPlayers,
      updatedAt: now,
    };
    this.writeAllRooms(rooms, code);
  }

  async leaveRoom(code: string, playerId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const now = Date.now();

    const remainingHumans = Object.values(existing.players)
      .filter((p) => p.id !== playerId && !isAutomatedPlayer(p))
      .sort((a, b) => a.joinedAt - b.joinedAt);

    if (remainingHumans.length === 0) {
      delete rooms[code];
      this.writeAllRooms(rooms, code);
      return;
    }

    const replaceWithBotInMatch = shouldReplaceLeaverWithBotInActiveGame(existing);
    const nextHost = replaceWithBotInMatch
      ? getNextConnectedHostId(existing.players, playerId, now) ??
        remainingHumans[0].id
      : getNextHostId(existing.players, playerId, now) ?? remainingHumans[0].id;

    const updatedPlayers = { ...existing.players };
    if (replaceWithBotInMatch && updatedPlayers[playerId]) {
      updatedPlayers[playerId] = buildReplacedMidgameBot(
        updatedPlayers[playerId],
        now,
        true,
      );
    } else {
      delete updatedPlayers[playerId];
    }

    const isHostLeaving = existing.hostId === playerId;
    const nextHostId = isHostLeaving ? nextHost : existing.hostId;
    if (isHostLeaving && updatedPlayers[nextHostId]) {
      const { disconnectedAt: _drop, ...promotedRest } = updatedPlayers[nextHostId];
      updatedPlayers[nextHostId] = {
        ...promotedRest,
        isOnline: true,
        isConnected: true,
        status: 'connected',
        lastSeen: Math.max(promotedRest.lastSeen ?? 0, now),
      };
    }

    const hostTransferEvent = isHostLeaving
      ? buildHostTransferEvent(
          existing.players[playerId],
          updatedPlayers[nextHostId],
          nextHostId,
          'left',
        )
      : existing.hostTransferEvent;

    if (replaceWithBotInMatch) {
      rooms[code] = {
        ...existing,
        hostId: nextHostId,
        hostTransferEvent,
        updatedAt: now,
        players: updatedPlayers,
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    const updatedScores = { ...(existing.scores ?? {}) };
    delete updatedScores[playerId];

    const nextRoomBase: RoomState = {
      ...existing,
      hostId: nextHostId,
      hostTransferEvent,
      updatedAt: now,
      players: updatedPlayers,
      scores: updatedScores,
    };
    const recoveryPatch = sanitizeActiveGamesAfterPlayerRemoval(nextRoomBase, playerId);
    if (recoveryPatch.scores) {
      const cleanedScores = { ...recoveryPatch.scores };
      delete cleanedScores[playerId];
      recoveryPatch.scores = cleanedScores;
    }

    rooms[code] = {
      ...nextRoomBase,
      ...recoveryPatch,
    };

    this.writeAllRooms(rooms, code);
  }

  async transferHostIfTimedOut(code: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const now = Date.now();
    const result = applyHostTimeoutFailover(existing, now);
    if (!result) return;
    rooms[code] = result.nextRoom;
    this.writeAllRooms(rooms, code);
  }

  async transferHost(
    code: string,
    hostId: string,
    targetPlayerId: string,
  ): Promise<void> {
    if (!targetPlayerId || targetPlayerId === hostId) return;
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const now = Date.now();
    const target = existing.players[targetPlayerId];
    if (!target || isAutomatedPlayer(target) || isPlayerOffline(target, now)) {
      return;
    }

    const updatedPlayers: Record<string, Player> = {
      ...existing.players,
      [targetPlayerId]: {
        ...target,
        lastSeen: Math.max(target.lastSeen ?? 0, now),
      },
    };

    rooms[code] = {
      ...existing,
      players: updatedPlayers,
      hostId: targetPlayerId,
      hostTransferEvent: buildHostTransferEvent(
        existing.players[hostId],
        updatedPlayers[targetPlayerId],
        targetPlayerId,
        'manual',
      ),
      updatedAt: now,
    };
    this.writeAllRooms(rooms, code);
  }

  async sendChatMessage(code: string, playerId: string, text: string): Promise<void> {
    const cleanText = text.trim().slice(0, MAX_ROOM_CHAT_LENGTH);
    if (!cleanText) return;
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const sender = existing.players[playerId];
    if (!sender) return;

    const now = Date.now();
    const nextMessage: RoomChatMessage = {
      id: `chat_${now}_${Math.random().toString(36).slice(2, 6)}`,
      playerId,
      senderName:
        stripTempBotSuffix(sender.originalName || sender.name) || 'لاعب',
      senderAvatarId: sender.avatarId,
      text: cleanText,
      createdAt: now,
    };

    rooms[code] = {
      ...existing,
      chatMessages: [...(existing.chatMessages ?? []), nextMessage].slice(
        -MAX_ROOM_CHAT_MESSAGES,
      ),
      updatedAt: now,
    };
    this.writeAllRooms(rooms, code);
  }

  async selectGame(code: string, hostId: string, gameId: GameId): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      selectedGameId: gameId,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updatePlayerAvatar(
    code: string,
    playerId: string,
    avatarId: string,
  ): Promise<void> {
    if (!AVATARS.some((a) => a.id === avatarId)) {
      throw new Error('الشخصية المختارة غير متاحة.');
    }
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const targetPlayer = existing.players[playerId];
    if (!targetPlayer) return;

    if (isAvatarTakenInRoom(existing.players, avatarId, playerId)) {
      throw new Error('هذه الشخصية اختارها لاعب آخر في الغرفة.');
    }

    rooms[code] = {
      ...existing,
      players: {
        ...existing.players,
        [playerId]: {
          ...targetPlayer,
          avatarId,
        },
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updatePlayerName(
    code: string,
    playerId: string,
    rawName: string,
  ): Promise<void> {
    const cleanName = rawName.trim().slice(0, 24);
    if (cleanName.length < 2) {
      throw new Error('يجب أن يتكون الاسم من حرفين على الأقل.');
    }
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const targetPlayer = existing.players[playerId];
    if (!targetPlayer) return;

    const normalizedIncoming = normalizePlayerName(cleanName);
    const duplicate = Object.values(existing.players).some(
      (p) =>
        p.id !== playerId &&
        normalizePlayerName(p.originalName ?? p.name) === normalizedIncoming,
    );
    if (duplicate) {
      throw new Error('هذا الاسم مستخدم بالفعل داخل الغرفة.');
    }

    rooms[code] = {
      ...existing,
      players: {
        ...existing.players,
        [playerId]: {
          ...targetPlayer,
          name: cleanName,
        },
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateTimerEnabled(
    code: string,
    hostId: string,
    enabled: boolean,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      timerEnabled: Boolean(enabled),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateBaraSettings(
    code: string,
    hostId: string,
    settings: BaraSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      baraSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateMeenSettings(
    code: string,
    hostId: string,
    settings: MeenSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      meenSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateDrawSettings(
    code: string,
    hostId: string,
    settings: DrawSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      drawSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateTelephoneSettings(
    code: string,
    hostId: string,
    settings: TelephoneSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      telephoneSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateWyrSettings(
    code: string,
    hostId: string,
    settings: WyrSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      wyrSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateLetterSettings(
    code: string,
    hostId: string,
    settings: LetterSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      letterSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateSnakesSettings(
    code: string,
    hostId: string,
    settings: SnakesLaddersSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      snakesSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateBankSettings(
    code: string,
    hostId: string,
    settings: BankSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      bankSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateDominoSettings(
    code: string,
    hostId: string,
    settings: DominoSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      dominoSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateSpadesSettings(
    code: string,
    hostId: string,
    settings: SpadesSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      spadesSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateIkhdaahomSettings(
    code: string,
    hostId: string,
    settings: IkhdaahomSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      ikhdaahomSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateMafiaSettings(
    code: string,
    hostId: string,
    settings: MafiaSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      mafiaSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateMeenElaqrabSettings(
    code: string,
    hostId: string,
    settings: MeenElaqrabSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      meenElaqrabSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateWhoAmISettings(
    code: string,
    hostId: string,
    settings: WhoAmISettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      whoAmISettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateMazadSettings(
    code: string,
    hostId: string,
    settings: MazadSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      mazadSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateTriviaSettings(
    code: string,
    hostId: string,
    settings: TriviaSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      triviaSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateBuzzerSettings(
    code: string,
    hostId: string,
    settings: BuzzerSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      buzzerSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateFlagsSettings(
    code: string,
    hostId: string,
    settings: FlagsSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      flagsSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateProverbsSettings(
    code: string,
    hostId: string,
    settings: ProverbsSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      proverbsSettings: settings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateRoyalRumbleSettings(
    code: string,
    hostId: string,
    settings: RoyalRumbleSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      royalRumbleSettings: normalizeRoyalRumbleSettings(settings),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateWordRushSettings(
    code: string,
    hostId: string,
    settings: WordRushSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      wordRushSettings: normalizeWordRushSettings(settings),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateReversedWordsSettings(
    code: string,
    hostId: string,
    settings: ReversedWordsSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      reversedWordsSettings: normalizeReversedWordsSettings(settings),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateBilliardsSettings(
    code: string,
    hostId: string,
    settings: BilliardsSettings,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      billiardsSettings: normalizeBilliardsSettings(settings),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async startGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const rawExisting = normalizeRoom(existingRaw);
    if (rawExisting.hostId !== hostId) return;

    const startPrep = filterOnlineLobbyPlayersForMatchStart(rawExisting, Date.now());
    const existing = startPrep.roomForStart;

    const resetAllGames = {
      baraGame: null,
      meenGame: null,
      codenamesGame: null,
      drawGame: null,
      telephoneGame: null,
      wyrGame: null,
      letterGame: null,
      snakesGame: null,
      bankGame: null,
      ludoGame: null,
      dominoGame: null,
      shayebGame: null,
      spadesGame: null,
      ikhdaahomGame: null,
      mafiaGame: null,
      meenElaqrabGame: null,
      whoAmIGame: null,
      mazadGame: null,
      triviaGame: null,
      buzzerGame: null,
      flagsGame: null,
      proverbsGame: null,
      royalRumbleGame: null,
      wordRushGame: null,
      reversedWordsGame: null,
      billiardsGame: null,
    };

    if (existing.selectedGameId === 'bara-elsalfa') {
      const roundPatch = createNextBaraRoundPatch({
        ...existing,
        baraGame: null,
      });
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        baraGame: roundPatch.baraGame,
        usedBaraWords: roundPatch.usedBaraWords,
        scores: roundPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'meen-feena') {
      const meenPatch = createMeenGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        meenGame: meenPatch.meenGame,
        usedMeenQuestionIds: meenPatch.usedMeenQuestionIds,
        usedQuizPrompts: meenPatch.usedQuizPrompts,
        scores: meenPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'codenames') {
      const setupState = createCodenamesTeamSetupState(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        codenamesGame: setupState,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'draw-guess') {
      const drawPatch = createDrawGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        drawGame: drawPatch.drawGame,
        scores: drawPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'telephone') {
      const telPatch = createTelephoneGamePatch(existing, 1);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        telephoneGame: telPatch.telephoneGame,
        scores: telPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'would-you-rather') {
      const wyrPatch = createWyrGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        wyrGame: wyrPatch.wyrGame,
        usedWyrQuestionIds: wyrPatch.usedWyrQuestionIds,
        usedQuizPrompts: wyrPatch.usedQuizPrompts,
        scores: wyrPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'letter-challenge') {
      const letterPatch = createLetterGamePatch(existing, 1);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        letterGame: letterPatch.letterGame,
        scores: letterPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'snakes-ladders') {
      const snakesPatch = createSnakesGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        snakesGame: snakesPatch.snakesGame,
        scores: snakesPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'bank-alhaz') {
      const bankPatch = createBankGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        bankSettings: bankPatch.bankSettings,
        bankGame: bankPatch.bankGame,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'ludo') {
      const ludoPatch = createLudoGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        ludoGame: ludoPatch.ludoGame,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'domino') {
      const dominoPatch = createDominoGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        dominoSettings: dominoPatch.dominoSettings,
        dominoGame: dominoPatch.dominoGame,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'shayeb') {
      const shayebPatch = createShayebGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        shayebGame: shayebPatch.shayebGame,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'spades') {
      const filled = ensureFourPlayersForSpades(existing);
      const spadesPatch = createSpadesGamePatch(filled.roomForSpades);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        players: filled.players,
        scores: filled.scores,
        spadesSettings: spadesPatch.spadesSettings,
        spadesGame: spadesPatch.spadesGame,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'ikhdaahom') {
      const ikhPatch = createIkhdaahomGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        ikhdaahomSettings: ikhPatch.ikhdaahomSettings,
        ikhdaahomGame: ikhPatch.ikhdaahomGame,
        usedIkhdaahomQuestionIds: ikhPatch.usedIkhdaahomQuestionIds,
        usedQuizPrompts: ikhPatch.usedQuizPrompts,
        scores: ikhPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'mafia') {
      const mafiaPatch = createMafiaGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        mafiaSettings: mafiaPatch.mafiaSettings,
        mafiaGame: mafiaPatch.mafiaGame,
        scores: mafiaPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'meen-elaqrab') {
      const meenElaqrabPatch = createMeenElaqrabGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        meenElaqrabSettings: meenElaqrabPatch.meenElaqrabSettings,
        meenElaqrabGame: meenElaqrabPatch.meenElaqrabGame,
        usedMeenElaqrabQuestionIds: meenElaqrabPatch.usedMeenElaqrabQuestionIds,
        usedQuizPrompts: meenElaqrabPatch.usedQuizPrompts,
        scores: meenElaqrabPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'who-am-i') {
      const whoAmIPatch = createWhoAmIGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        whoAmISettings: whoAmIPatch.whoAmISettings,
        whoAmIGame: whoAmIPatch.whoAmIGame,
        usedWhoAmICharacterIds: whoAmIPatch.usedWhoAmICharacterIds,
        usedQuizPrompts: whoAmIPatch.usedQuizPrompts,
        scores: whoAmIPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'mazad') {
      const mazadPatch = createMazadGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        mazadSettings: mazadPatch.mazadSettings,
        mazadGame: mazadPatch.mazadGame,
        usedMazadPromptIds: mazadPatch.usedMazadPromptIds,
        usedQuizPrompts: mazadPatch.usedQuizPrompts,
        scores: mazadPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'trivia') {
      const triviaPatch = createTriviaGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        triviaSettings: triviaPatch.triviaSettings,
        triviaGame: triviaPatch.triviaGame,
        usedTriviaQuestionIds: triviaPatch.usedTriviaQuestionIds,
        usedQuestionIds: triviaPatch.usedQuestionIds,
        usedQuizPrompts: triviaPatch.usedQuizPrompts,
        scores: triviaPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'buzzer') {
      const buzzerPatch = createBuzzerGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        buzzerSettings: buzzerPatch.buzzerSettings,
        buzzerGame: buzzerPatch.buzzerGame,
        usedBuzzerQuestionIds: buzzerPatch.usedBuzzerQuestionIds,
        usedQuizPrompts: buzzerPatch.usedQuizPrompts,
        scores: buzzerPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'flags') {
      const flagsPatch = createFlagsGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        flagsSettings: flagsPatch.flagsSettings,
        flagsGame: flagsPatch.flagsGame,
        usedFlagIds: flagsPatch.usedFlagIds,
        usedQuizPrompts: flagsPatch.usedQuizPrompts,
        scores: flagsPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'proverbs') {
      const proverbsPatch = createProverbsGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        proverbsSettings: proverbsPatch.proverbsSettings,
        proverbsGame: proverbsPatch.proverbsGame,
        usedProverbIds: proverbsPatch.usedProverbIds,
        usedQuizPrompts: proverbsPatch.usedQuizPrompts,
        scores: proverbsPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'royal-rumble') {
      const rrPatch = createRoyalRumbleGamePatch(existing, Date.now());
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        royalRumbleSettings: rrPatch.royalRumbleSettings,
        royalRumbleGame: rrPatch.royalRumbleGame,
        usedRoyalRumblePromptIds: rrPatch.usedRoyalRumblePromptIds,
        usedQuizPrompts: rrPatch.usedQuizPrompts,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'word-rush') {
      const wrPatch = createWordRushGamePatch(existing);
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        wordRushSettings: wrPatch.wordRushSettings,
        wordRushGame: wrPatch.wordRushGame,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'reversed-words') {
      const rwPatch = createReversedWordsGamePatch(existing, Date.now());
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        reversedWordsSettings: rwPatch.reversedWordsSettings,
        reversedWordsGame: rwPatch.reversedWordsGame,
        usedReversedWordIds: rwPatch.usedReversedWordIds,
        usedQuizPrompts: rwPatch.usedQuizPrompts,
        scores: rwPatch.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (existing.selectedGameId === 'billiards') {
      assertBilliardsMatchPlayerCount(existing);
      const billiardsPatch = createBilliardsGamePatch(existing, Date.now());
      rooms[code] = {
        ...existing,
        ...resetAllGames,
        status: 'playing',
        billiardsSettings: billiardsPatch.billiardsSettings,
        billiardsGame: billiardsPatch.billiardsGame,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    rooms[code] = {
      ...existing,
      ...resetAllGames,
      status: 'playing',
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Bara El Salfa ----------

  async startNextBaraRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const roundPatch = createNextBaraRoundPatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      baraGame: roundPatch.baraGame,
      usedBaraWords: roundPatch.usedBaraWords,
      scores: roundPatch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async markBaraReady(code: string, playerId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.baraGame;
    if (!game || game.phase !== 'role-reveal' || !existing.players[playerId]) return;

    rooms[code] = {
      ...existing,
      baraGame: {
        ...game,
        readyPlayerIds: {
          ...game.readyPlayerIds,
          [playerId]: true,
        },
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async beginBaraDiscussion(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.baraGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'role-reveal') return;
    const allReady = Object.keys(existing.players).every((id) =>
      Boolean(game.readyPlayerIds?.[id]),
    );
    if (!allReady) return;

    const useTimer =
      existing.timerEnabled !== false && game.timerEnabled !== false;
    const endsAt = useTimer ? Date.now() + game.discussionMinutes * 60_000 : null;
    rooms[code] = {
      ...existing,
      baraGame: {
        ...game,
        phase: 'discussion',
        discussionEndsAt: endsAt,
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async beginBaraVoting(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.baraGame;
    if (
      existing.status !== 'playing' ||
      existing.hostId !== hostId ||
      !game ||
      game.phase !== 'discussion'
    ) {
      return;
    }

    rooms[code] = {
      ...existing,
      baraGame: {
        ...game,
        phase: 'voting',
        discussionEndsAt: null,
        votes: {},
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async castBaraVote(
    code: string,
    voterId: string,
    targetPlayerId: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.baraGame;
    if (!game || game.phase !== 'voting') return;
    if (!existing.players[voterId] || !existing.players[targetPlayerId]) return;
    if (voterId === targetPlayerId) return;

    const updatedVotes = { ...game.votes, [voterId]: targetPlayerId };

    if (haveAllPlayersVoted(existing.players, updatedVotes)) {
      const resolved = resolveVotingTransition(existing, game, updatedVotes);
      rooms[code] = {
        ...existing,
        baraGame: resolved.baraGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    rooms[code] = {
      ...existing,
      baraGame: {
        ...game,
        votes: updatedVotes,
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async finalizeBaraVoting(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.baraGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'voting') return;
    if (!haveAllPlayersVoted(existing.players, game.votes)) return;

    const resolved = resolveVotingTransition(existing, game, game.votes);
    rooms[code] = {
      ...existing,
      baraGame: resolved.baraGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async submitBaraOutsiderGuess(
    code: string,
    actorId: string,
    word: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.baraGame;
    if (!game || game.phase !== 'outsider-guess') return;
    if (actorId !== game.outsiderId) return;

    const resolved = resolveOutsiderGuessTransition(existing, game, word);
    rooms[code] = {
      ...existing,
      baraGame: resolved.baraGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async simulateDemoBaraVotes(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.baraGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'voting') return;

    const playerIds = Object.keys(existing.players);
    const updatedVotes: Record<string, string> = { ...game.votes };

    for (const player of Object.values(existing.players)) {
      if (!player.isDemo || updatedVotes[player.id]) continue;
      const candidates = playerIds.filter((id) => id !== player.id);
      if (candidates.length === 0) continue;

      if (player.id !== game.outsiderId && Math.random() < 0.65) {
        updatedVotes[player.id] = game.outsiderId;
      } else {
        updatedVotes[player.id] =
          candidates[Math.floor(Math.random() * candidates.length)];
      }
    }

    if (haveAllPlayersVoted(existing.players, updatedVotes)) {
      const resolved = resolveVotingTransition(existing, game, updatedVotes);
      rooms[code] = {
        ...existing,
        baraGame: resolved.baraGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      };
    } else {
      rooms[code] = {
        ...existing,
        baraGame: {
          ...game,
          votes: updatedVotes,
        },
        updatedAt: Date.now(),
      };
    }

    this.writeAllRooms(rooms, code);
  }

  // ---------- Meen Feena ----------

  async castMeenVote(
    code: string,
    voterId: string,
    targetPlayerId: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.meenGame;
    if (!game || game.phase !== 'voting') return;
    const isSkipVote = targetPlayerId === MEEN_SKIP_VOTE_VALUE;
    if (!existing.players[voterId] || (!isSkipVote && !existing.players[targetPlayerId])) {
      return;
    }

    const updatedVotes = {
      ...game.votes,
      [voterId]: targetPlayerId,
    };
    const updatedGame = {
      ...game,
      votes: updatedVotes,
    };

    if (haveAllActiveMeenPlayersVoted(existing.players, updatedVotes)) {
      const resolved = resolveMeenRoundReveal(existing, updatedGame);
      rooms[code] = {
        ...existing,
        meenGame: resolved.meenGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    rooms[code] = {
      ...existing,
      meenGame: updatedGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async revealMeenRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.meenGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'voting') return;
    const allVoted = haveAllActiveMeenPlayersVoted(existing.players, game.votes);
    const timedOut = typeof game.votingEndsAt === 'number' && Date.now() >= game.votingEndsAt;
    if (!allVoted && !timedOut) return;

    const resolved = resolveMeenRoundReveal(existing, game);
    rooms[code] = {
      ...existing,
      meenGame: resolved.meenGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async nextMeenRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.meenGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'round-results') return;

    rooms[code] = {
      ...existing,
      meenGame: advanceMeenRoundState(game),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async skipMeenRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.meenGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'voting') return;

    const patch = skipMeenRoundState(existing, game);
    rooms[code] = {
      ...existing,
      meenGame: patch.meenGame,
      usedMeenQuestionIds: patch.usedMeenQuestionIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartMeenGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const meenPatch = createMeenGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      meenGame: meenPatch.meenGame,
      usedMeenQuestionIds: meenPatch.usedMeenQuestionIds,
      usedQuizPrompts: meenPatch.usedQuizPrompts,
      scores: meenPatch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async simulateDemoMeenVotes(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.meenGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'voting') return;

    const playerIds = Object.keys(existing.players);
    if (playerIds.length === 0) return;

    const updatedVotes: Record<string, string> = { ...game.votes };
    const roundFavoriteId = playerIds[Math.floor(Math.random() * playerIds.length)];

    for (const player of Object.values(existing.players)) {
      if (!player.isDemo || updatedVotes[player.id]) continue;
      if (Math.random() < 0.55) {
        updatedVotes[player.id] = roundFavoriteId;
      } else {
        updatedVotes[player.id] =
          playerIds[Math.floor(Math.random() * playerIds.length)];
      }
    }

    rooms[code] = {
      ...existing,
      meenGame: {
        ...game,
        votes: updatedVotes,
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Codenames ----------

  async assignCodenamesPlayer(
    code: string,
    actorId: string,
    targetPlayerId: string,
    team: CodenamesTeam | null,
    role: CodenamesRole | 'spectator',
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.codenamesGame;
    if (!game || (game.phase !== 'team-setup' && game.phase !== 'playing')) return;

    const settings = normalizeCodenamesSettings(game.settings);
    const isHostActor = actorId === existing.hostId;
    if (!isHostActor) {
      if (actorId !== targetPlayerId) return;
      if (settings.teamsLocked) {
        throw new Error('الفرق مقفلة حالياً من قِبل صاحب الغرفة.');
      }
    }

    const nextAssignments = updatePlayerAssignment(
      existing.players,
      game.assignments,
      targetPlayerId,
      team,
      role,
    );

    rooms[code] = {
      ...existing,
      codenamesGame: {
        ...game,
        assignments: nextAssignments,
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async updateCodenamesSettings(
    code: string,
    hostId: string,
    partial: Partial<CodenamesSettings>,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.codenamesGame;
    if (existing.hostId !== hostId || !game) return;

    const nextSettings = normalizeCodenamesSettings({
      ...normalizeCodenamesSettings(game.settings),
      ...partial,
    });

    rooms[code] = {
      ...existing,
      codenamesGame: {
        ...game,
        settings: nextSettings,
        turnStartedAt:
          game.phase === 'playing'
            ? nextSettings.timerEnabled
              ? (game.turnStartedAt ?? Date.now())
              : null
            : game.turnStartedAt ?? null,
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async shuffleCodenamesTeams(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.codenamesGame;
    if (existing.hostId !== hostId || !game) return;

    rooms[code] = {
      ...existing,
      codenamesGame: {
        ...game,
        assignments: buildBalancedAssignments(existing.players, true),
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async resetCodenamesTeams(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.codenamesGame;
    if (existing.hostId !== hostId || !game) return;

    rooms[code] = {
      ...existing,
      codenamesGame: {
        ...game,
        assignments: {},
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async resetCodenamesTable(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      codenamesGame: createCodenamesTeamSetupState(existing, {
        preserveAssignments: true,
      }),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async launchCodenamesBoard(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createCodenamesPlayingPatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      codenamesGame: patch.codenamesGame,
      usedCodenamesWords: patch.usedCodenamesWords,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async submitCodenamesClue(
    code: string,
    actorId: string,
    word: string,
    count: number,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.codenamesGame;
    if (!game || !canActorGiveClue(existing, game, actorId)) return;

    const nextGame = applyCodenamesClue(game, existing.players, actorId, word, count);
    rooms[code] = {
      ...existing,
      codenamesGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async guessCodenamesCard(
    code: string,
    actorId: string,
    cardIndex: number,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.codenamesGame;
    if (!game || !canActorGuessCard(existing, game, actorId)) return;

    const nextGame = applyCodenamesGuess(game, existing.players, actorId, cardIndex);
    rooms[code] = {
      ...existing,
      codenamesGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async endCodenamesTurn(
    code: string,
    actorId: string,
    timedOut = false,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.codenamesGame;
    if (!game) return;
    const allowed =
      canActorEndTurn(existing, game, actorId) ||
      (timedOut && existing.hostId === actorId);
    if (!allowed) return;

    const nextGame = applyCodenamesEndTurn(game, timedOut);
    rooms[code] = {
      ...existing,
      codenamesGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async openCodenamesTeamSetup(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      codenamesGame: createCodenamesTeamSetupState(existing, {
        preserveAssignments: true,
      }),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Draw & Guess ----------

  async chooseDrawWord(code: string, actorId: string, word: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.drawGame;
    if (!game || game.phase !== 'choosing-word') return;
    if (!canActorControlDrawer(existing, game, actorId)) return;

    const patch = applyChooseDrawWord(existing, game, word);
    rooms[code] = {
      ...existing,
      drawGame: patch.drawGame,
      usedDrawWords: patch.usedDrawWords,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async syncDrawStrokes(
    code: string,
    actorId: string,
    strokes: DrawStroke[],
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.drawGame;
    if (!game || game.phase !== 'drawing') return;
    if (!canActorControlDrawer(existing, game, actorId)) return;

    rooms[code] = {
      ...existing,
      drawGame: {
        ...game,
        strokes: strokes.slice(-250),
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async submitDrawGuess(
    code: string,
    playerId: string,
    text: string,
  ): Promise<'correct' | 'close' | 'guess' | 'ignored'> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return 'ignored';
    const existing = normalizeRoom(existingRaw);
    const game = existing.drawGame;
    if (!game || game.phase !== 'drawing') return 'ignored';

    const resolved = applyDrawGuess(existing, game, playerId, text);
    if (resolved.outcome === 'ignored' || resolved.outcome === 'close') {
      return resolved.outcome;
    }

    rooms[code] = {
      ...existing,
      drawGame: resolved.drawGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
    return resolved.outcome;
  }

  async endDrawTurn(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.drawGame;
    if (!game || game.phase !== 'drawing') return;
    const activeGuessers = Object.keys(existing.players).filter((id) => id !== game.drawerId);
    const allGuessersGuessed =
      activeGuessers.length > 0 &&
      activeGuessers.every((id) => Boolean(game.guessedPlayerIds?.[id]));
    const drawerMissing = !existing.players[game.drawerId];
    const timedOut = typeof game.turnEndsAt === 'number' && Date.now() >= game.turnEndsAt;
    const untimed = game.turnEndsAt === null || existing.timerEnabled === false;
    if (
      actorId !== game.drawerId &&
      !(actorId === existing.hostId && (drawerMissing || timedOut || allGuessersGuessed || untimed))
    ) {
      return;
    }

    rooms[code] = {
      ...existing,
      drawGame: applyEndDrawTurn(game),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async nextDrawTurn(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.drawGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'turn-summary') return;

    rooms[code] = {
      ...existing,
      drawGame: applyNextDrawTurn(existing, game),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartDrawGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createDrawGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      drawGame: patch.drawGame,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async simulateDemoDrawAction(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.drawGame;
    if (existing.hostId !== hostId || !game) return;

    if (game.phase === 'choosing-word') {
      const options = game.wordOptions;
      if (options.length === 0) return;
      const chosen = options[Math.floor(Math.random() * options.length)];
      const patch = applyChooseDrawWord(existing, game, chosen.word);
      rooms[code] = {
        ...existing,
        drawGame: {
          ...patch.drawGame,
          strokes: buildDemoSketchStrokes(),
        },
        usedDrawWords: patch.usedDrawWords,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (game.phase === 'drawing' && game.currentWord) {
      const drawerIsDemo = Boolean(existing.players[game.drawerId]?.isDemo);
      if (drawerIsDemo && game.strokes.length === 0) {
        rooms[code] = {
          ...existing,
          drawGame: {
            ...game,
            strokes: buildDemoSketchStrokes(),
          },
          updatedAt: Date.now(),
        };
        this.writeAllRooms(rooms, code);
        return;
      }

      const pendingDemoGuessers = Object.values(existing.players).filter(
        (p) => p.isDemo && p.id !== game.drawerId && !game.guessedPlayerIds[p.id],
      );
      if (pendingDemoGuessers.length === 0) return;

      const demoPlayer =
        pendingDemoGuessers[Math.floor(Math.random() * pendingDemoGuessers.length)];
      const wrongCount = game.messages.filter((m) => m.kind === 'guess').length;
      const shouldGuessCorrect = wrongCount >= 2 || Math.random() < 0.6;

      let guessText = game.currentWord.word;
      if (!shouldGuessCorrect) {
        const sameCategoryDecoys = DRAW_WORDS.filter(
          (w) =>
            w.category === game.currentWord?.category &&
            w.word !== game.currentWord?.word,
        );
        const decoyPool =
          sameCategoryDecoys.length > 0
            ? sameCategoryDecoys
            : DRAW_WORDS.filter((w) => w.word !== game.currentWord?.word);
        guessText =
          decoyPool[Math.floor(Math.random() * decoyPool.length)]?.word ?? 'تفاحة';
      }

      const resolved = applyDrawGuess(existing, game, demoPlayer.id, guessText);
      if (resolved.outcome === 'ignored') return;

      rooms[code] = {
        ...existing,
        drawGame: resolved.drawGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
    }
  }

  // ---------- Telephone (تليفون قديم) ----------

  async submitTelephoneText(
    code: string,
    playerId: string,
    text: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.telephoneGame;
    if (!game || game.phase !== 'playing-step') return;

    const patch = applyTelephoneTextSubmission(existing, game, playerId, text);
    rooms[code] = {
      ...existing,
      telephoneGame: patch.telephoneGame,
      usedTelephonePrompts: patch.usedTelephonePrompts,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async submitTelephoneDrawing(
    code: string,
    playerId: string,
    strokes: DrawStroke[],
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.telephoneGame;
    if (!game || game.phase !== 'playing-step') return;

    const cleanStrokes = strokes.slice(-180).map(sanitizeDrawStroke);
    const patch = applyTelephoneDrawingSubmission(existing, game, playerId, cleanStrokes);
    rooms[code] = {
      ...existing,
      telephoneGame: patch.telephoneGame,
      usedTelephonePrompts: patch.usedTelephonePrompts,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async advanceTelephoneStep(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.telephoneGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'playing-step') return;
    const allSubmitted = haveAllActivePlayersSubmitted(existing.players, game);
    const timedOut = typeof game.stepEndsAt === 'number' && Date.now() >= game.stepEndsAt;
    const untimed = game.stepEndsAt === null || existing.timerEnabled === false;
    if (!allSubmitted && !timedOut && !untimed) return;

    const patch = finalizeCurrentTelephoneStep(existing, game);
    rooms[code] = {
      ...existing,
      telephoneGame: patch.telephoneGame,
      usedTelephonePrompts: patch.usedTelephonePrompts,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async setTelephoneGalleryChain(
    code: string,
    hostId: string,
    chainIndex: number,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.telephoneGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'gallery') return;

    const clamped = Math.max(0, Math.min(game.seatOrder.length - 1, chainIndex));
    rooms[code] = {
      ...existing,
      telephoneGame: {
        ...game,
        activeChainIndex: clamped,
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async voteTelephoneAward(
    code: string,
    voterId: string,
    awardType: 'funny' | 'drawing',
    targetKey: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.telephoneGame;
    if (!game || game.phase !== 'gallery' || !existing.players[voterId]) return;

    rooms[code] = {
      ...existing,
      telephoneGame: applyTelephoneAwardVote(game, voterId, awardType, targetKey),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async revealTelephoneAwards(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.telephoneGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'gallery') return;

    const resolved = resolveTelephoneAwards(existing, game);
    rooms[code] = {
      ...existing,
      telephoneGame: resolved.telephoneGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async startNextTelephoneRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const prevGame = existing.telephoneGame;
    const isFreshMatch = !prevGame || prevGame.roundNumber >= prevGame.totalRounds;
    const nextRound = isFreshMatch ? 1 : prevGame.roundNumber + 1;
    const prevScores = isFreshMatch ? undefined : prevGame.matchScores;

    const patch = createTelephoneGamePatch(existing, nextRound, prevScores);
    rooms[code] = {
      ...existing,
      status: 'playing',
      telephoneGame: patch.telephoneGame,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async simulateDemoTelephoneStep(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    let workingRoom = normalizeRoom(existingRaw);
    let game = workingRoom.telephoneGame;
    if (workingRoom.hostId !== hostId || !game) return;

    if (game.phase === 'playing-step') {
      const stepType = getTelephoneStepType(game.currentStepIndex);
      const pendingDemos = game.seatOrder.filter(
        (id) => workingRoom.players[id]?.isDemo && !game?.stepSubmissions[id],
      );

      for (let i = 0; i < pendingDemos.length; i++) {
        const demoId = pendingDemos[i];
        if (!game || game.phase !== 'playing-step') break;
        if (stepType === 'draw') {
          const patch = applyTelephoneDrawingSubmission(
            workingRoom,
            game,
            demoId,
            buildDemoTelephoneDrawingStrokes(i + game.currentStepIndex),
          );
          game = patch.telephoneGame;
          workingRoom = {
            ...workingRoom,
            telephoneGame: game,
            usedTelephonePrompts: patch.usedTelephonePrompts,
          };
        } else {
          const prompt = pickRandomTelephonePrompt(workingRoom.usedTelephonePrompts ?? []);
          const patch = applyTelephoneTextSubmission(workingRoom, game, demoId, prompt);
          game = patch.telephoneGame;
          workingRoom = {
            ...workingRoom,
            telephoneGame: game,
            usedTelephonePrompts: patch.usedTelephonePrompts,
          };
        }
      }

      rooms[code] = { ...workingRoom, updatedAt: Date.now() };
      this.writeAllRooms(rooms, code);
      return;
    }

    if (game.phase === 'gallery') {
      const chainIds = game.seatOrder.filter((id) => Boolean(game?.chains[id]));
      const drawingKeys: string[] = [];
      for (const cid of chainIds) {
        const entries = game.chains[cid]?.entries ?? [];
        for (const e of entries) {
          if (e.type === 'draw' && (e.strokes?.length ?? 0) > 0) {
            drawingKeys.push(`${cid}:${e.stepIndex}`);
          }
        }
      }

      let nextGame = game;
      for (const p of Object.values(workingRoom.players)) {
        if (!p.isDemo) continue;
        if (!nextGame.funnyChainVotes[p.id] && chainIds.length > 0) {
          const pick = chainIds[Math.floor(Math.random() * chainIds.length)];
          nextGame = applyTelephoneAwardVote(nextGame, p.id, 'funny', pick);
        }
        if (!nextGame.bestDrawingVotes[p.id] && drawingKeys.length > 0) {
          const pick = drawingKeys[Math.floor(Math.random() * drawingKeys.length)];
          nextGame = applyTelephoneAwardVote(nextGame, p.id, 'drawing', pick);
        }
      }

      rooms[code] = {
        ...workingRoom,
        telephoneGame: nextGame,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
    }
  }

  // ---------- Would You Rather (لو خُيّرت) ----------

  async addCustomWyrQuestion(
    code: string,
    playerId: string,
    optionA: string,
    optionB: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (!existing.players[playerId]) return;

    const patch = appendCustomWyrQuestionToRoom(existing, playerId, optionA, optionB);
    rooms[code] = {
      ...existing,
      customWyrQuestions: patch.customWyrQuestions,
      wyrGame: patch.wyrGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async castWyrVote(
    code: string,
    voterId: string,
    choice: WyrChoice,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.wyrGame;
    if (!game || game.phase !== 'voting' || !existing.players[voterId]) return;

    const updatedVotes = { ...game.votes, [voterId]: choice };
    const updatedVoteSubmittedAt = {
      ...(game.voteSubmittedAt ?? {}),
      [voterId]: game.voteSubmittedAt?.[voterId] ?? Date.now(),
    };
    const updatedGame: WyrGameState = {
      ...game,
      votes: updatedVotes,
      voteSubmittedAt: updatedVoteSubmittedAt,
    };

    if (haveAllActiveWyrPlayersVoted(existing.players, updatedVotes)) {
      const resolved = resolveWyrRoundReveal(existing, updatedGame);
      rooms[code] = {
        ...existing,
        wyrGame: resolved.wyrGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      };
      this.writeAllRooms(rooms, code);
      return;
    }

    rooms[code] = {
      ...existing,
      wyrGame: updatedGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async revealWyrRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.wyrGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'voting') return;
    const allVoted = haveAllActiveWyrPlayersVoted(existing.players, game.votes);
    const timedOut = typeof game.votingEndsAt === 'number' && Date.now() >= game.votingEndsAt;
    const untimed = game.votingEndsAt === null || existing.timerEnabled === false;
    if (!allVoted && !timedOut && !untimed) return;

    const resolved = resolveWyrRoundReveal(existing, game);
    rooms[code] = {
      ...existing,
      wyrGame: resolved.wyrGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async nextWyrRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.wyrGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'round-results') return;

    rooms[code] = {
      ...existing,
      wyrGame: advanceWyrRoundState(game),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartWyrGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createWyrGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      wyrGame: patch.wyrGame,
      usedWyrQuestionIds: patch.usedWyrQuestionIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Letter Challenge (تحدي الحروف) ----------

  async submitLetterAnswers(
    code: string,
    playerId: string,
    answers: Record<string, string>,
    lockFinal: boolean,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.letterGame;
    if (!game || game.phase !== 'writing' || !existing.players[playerId]) return;

    const nextGame = applyLetterSubmission(existing, game, playerId, answers, lockFinal);
    rooms[code] = {
      ...existing,
      letterGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async endLetterWriting(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.letterGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'writing') return;
    const allSubmitted = haveAllActiveLetterPlayersSubmitted(
      existing.players,
      game.submittedPlayerIds,
    );
    const timedOut = typeof game.writingEndsAt === 'number' && Date.now() >= game.writingEndsAt;
    const untimed = game.writingEndsAt === null || existing.timerEnabled === false;
    if (!allSubmitted && !timedOut && !untimed) return;

    rooms[code] = {
      ...existing,
      letterGame: finalizeLetterWritingPhase(game),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async stopLetterBus(
    code: string,
    playerId: string,
    answers: Record<string, string>,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.letterGame;
    if (!game || game.phase !== 'writing' || !existing.players[playerId]) return;

    const nextGame = stopLetterBusPhase(existing, game, playerId, answers);
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      letterGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async setLetterReviewCategory(
    _code: string,
    _hostId: string,
    _categoryIndex: number,
  ): Promise<void> {
    return;
  }

  async toggleLetterAnswerRejection(
    code: string,
    hostId: string,
    categoryId: string,
    targetPlayerId: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.letterGame;
    if (
      existing.hostId !== hostId ||
      !game ||
      game.phase !== 'review' ||
      !existing.players[targetPlayerId] ||
      !game.categories.some((c) => c.id === categoryId)
    ) {
      return;
    }

    const rawAnswer = (game.submissions[targetPlayerId]?.[categoryId] ?? '').trim();
    if (!rawAnswer || !doesAnswerMatchLetter(rawAnswer, game.currentLetter)) {
      return;
    }

    const nextRejected = computeNextRejectedAnswersForHostToggle(
      Object.keys(existing.players),
      targetPlayerId,
      categoryId,
      game.rejectedAnswers ?? {},
      game.objections ?? {},
      existing.players,
    );

    rooms[code] = {
      ...existing,
      letterGame: {
        ...game,
        rejectedAnswers: nextRejected,
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async toggleLetterAnswerDuplicate(
    code: string,
    hostId: string,
    categoryId: string,
    targetPlayerId: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.letterGame;
    if (
      existing.hostId !== hostId ||
      !game ||
      game.phase !== 'review' ||
      !existing.players[targetPlayerId] ||
      !game.categories.some((c) => c.id === categoryId)
    ) {
      return;
    }

    const nextDuplicates = computeNextDuplicateAnswersForHostToggle(
      Object.keys(existing.players),
      targetPlayerId,
      categoryId,
      game.submissions,
      game.currentLetter,
      game.rejectedAnswers ?? {},
      game.objections ?? {},
      game.duplicateAnswers ?? {},
      existing.players,
    );

    rooms[code] = {
      ...existing,
      letterGame: {
        ...game,
        duplicateAnswers: nextDuplicates,
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async toggleLetterAnswerObjection(
    code: string,
    playerId: string,
    categoryId: string,
    targetPlayerId: string,
  ): Promise<void> {
    if (playerId === targetPlayerId) return;
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.letterGame;
    if (!game || game.phase !== 'review' || !existing.players[playerId]) return;

    const key = `${categoryId}:${targetPlayerId}`;
    const existingMap = { ...(game.objections[key] ?? {}) };
    if (existingMap[playerId]) {
      delete existingMap[playerId];
    } else {
      existingMap[playerId] = true;
    }

    const nextObjections = { ...game.objections };
    if (Object.keys(existingMap).length === 0) {
      delete nextObjections[key];
    } else {
      nextObjections[key] = existingMap;
    }

    rooms[code] = {
      ...existing,
      letterGame: {
        ...game,
        objections: nextObjections,
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async finishLetterReview(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.letterGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'review') return;

    const resolved = finalizeLetterReviewToResults(existing, game);
    rooms[code] = {
      ...existing,
      letterGame: resolved.letterGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async nextLetterRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.letterGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'round-results') return;

    const next = advanceLetterToNextRound(existing, game);
    rooms[code] = {
      ...existing,
      letterGame: next.letterGame,
      scores: next.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartLetterGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createLetterGamePatch(existing, 1);
    rooms[code] = {
      ...existing,
      status: 'playing',
      letterGame: patch.letterGame,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Snakes & Ladders (السلم والثعبان) ----------

  async rollSnakesDice(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.snakesGame;
    if (!game || game.phase !== 'playing') return;

    const resolved = applySnakesLaddersRoll(existing, game, actorId);
    if (resolved.snakesGame === game) return;

    rooms[code] = {
      ...existing,
      snakesGame: resolved.snakesGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartSnakesGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;
    if (existing.snakesGame && existing.snakesGame.phase !== 'finished') return;

    const patch = createSnakesGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      snakesGame: patch.snakesGame,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Bank Al-Haz (بنك الحظ) ----------

  async rollBankDice(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.bankGame;
    if (!game || game.phase !== 'playing') return;

    const resolved = applyBankRoll(existing, game, actorId);
    if (resolved.bankGame === game) return;

    rooms[code] = {
      ...existing,
      bankGame: resolved.bankGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async payBankJailBail(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.bankGame;
    if (!game || game.phase !== 'playing') return;

    const nextGame = applyBankPayBail(existing, game, actorId);
    if (nextGame === game) return;

    rooms[code] = {
      ...existing,
      bankGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async buyBankProperty(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.bankGame;
    if (!game || game.phase !== 'playing') return;

    const nextGame = applyBankBuyProperty(existing, game, actorId);
    if (nextGame === game) return;

    rooms[code] = {
      ...existing,
      bankGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async buildBankProperty(
    code: string,
    actorId: string,
    tileIndex: number,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.bankGame;
    if (!game || game.phase !== 'playing') return;

    const nextGame = applyBankBuildProperty(existing, game, actorId, tileIndex);
    if (nextGame === game) return;

    rooms[code] = {
      ...existing,
      bankGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async sellBankBuilding(
    code: string,
    actorId: string,
    tileIndex: number,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.bankGame;
    if (!game || game.phase !== 'playing') return;

    const nextGame = applyBankSellBuilding(existing, game, actorId, tileIndex);
    if (nextGame === game) return;

    rooms[code] = {
      ...existing,
      bankGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async toggleBankMortgage(
    code: string,
    actorId: string,
    tileIndex: number,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.bankGame;
    if (!game || game.phase !== 'playing') return;

    const nextGame = applyBankToggleMortgage(existing, game, actorId, tileIndex);
    if (nextGame === game) return;

    rooms[code] = {
      ...existing,
      bankGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async proposeBankTrade(
    code: string,
    actorId: string,
    offer: {
      toPlayerId: string;
      offerCash: number;
      requestCash: number;
      offerPropertyIndices: number[];
      requestPropertyIndices: number[];
    },
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.bankGame;
    if (!game || game.phase !== 'playing') return;

    const nextGame = applyBankProposeTrade(existing, game, actorId, offer);
    if (nextGame === game) return;

    rooms[code] = {
      ...existing,
      bankGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async respondBankTrade(
    code: string,
    actorId: string,
    accept: boolean,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.bankGame;
    if (!game || game.phase !== 'playing') return;

    const nextGame = applyBankRespondTrade(existing, game, actorId, accept);
    if (nextGame === game) return;

    rooms[code] = {
      ...existing,
      bankGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async cancelBankTrade(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.bankGame;
    if (!game || game.phase !== 'playing') return;

    const nextGame = applyBankCancelTrade(existing, game, actorId);
    if (nextGame === game) return;

    rooms[code] = {
      ...existing,
      bankGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async endBankTurn(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.bankGame;
    if (!game || game.phase !== 'playing') return;

    const resolved = applyBankEndTurn(existing, game, actorId);
    if (resolved.bankGame === game) return;

    rooms[code] = {
      ...existing,
      bankGame: resolved.bankGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async declareBankBankruptcy(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.bankGame;
    if (!game || game.phase !== 'playing') return;

    const resolved = applyBankBankruptcy(existing, game, actorId);
    if (resolved.bankGame === game) return;

    rooms[code] = {
      ...existing,
      bankGame: resolved.bankGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartBankGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;
    if (existing.bankGame && existing.bankGame.phase !== 'finished') return;

    const patch = createBankGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      bankSettings: patch.bankSettings,
      bankGame: patch.bankGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Ludo (لودو) ----------

  async rollLudoDice(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.ludoGame;
    if (!game || game.phase !== 'playing') return;

    const resolved = applyLudoRoll(existing, game, actorId);
    if (resolved.ludoGame === game) return;

    rooms[code] = {
      ...existing,
      ludoGame: resolved.ludoGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async moveLudoPiece(code: string, actorId: string, pieceIndex: number): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.ludoGame;
    if (!game || game.phase !== 'playing') return;

    const resolved = applyLudoMovePiece(existing, game, actorId, pieceIndex);
    if (resolved.ludoGame === game) return;

    rooms[code] = {
      ...existing,
      ludoGame: resolved.ludoGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartLudoGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;
    if (existing.ludoGame && existing.ludoGame.phase !== 'finished') return;

    const patch = createLudoGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      ludoGame: patch.ludoGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Domino (دومينو) ----------

  async playDominoTile(
    code: string,
    actorId: string,
    tileId: string,
    side: DominoSide,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.dominoGame;
    if (!game || game.phase !== 'playing') return;

    const resolved = applyDominoPlay(existing, game, actorId, tileId, side);
    if (resolved.dominoGame === game) return;

    rooms[code] = {
      ...existing,
      dominoGame: resolved.dominoGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async drawDominoTile(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.dominoGame;
    if (!game || game.phase !== 'playing') return;

    const nextGame = applyDominoDraw(existing, game, actorId);
    if (nextGame === game) return;

    rooms[code] = {
      ...existing,
      dominoGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async passDominoTurn(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.dominoGame;
    if (!game || game.phase !== 'playing') return;

    const resolved = applyDominoPass(existing, game, actorId);
    if (resolved.dominoGame === game) return;

    rooms[code] = {
      ...existing,
      dominoGame: resolved.dominoGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async startNextDominoRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId || !existing.dominoGame) return;

    const prev = existing.dominoGame;
    const patch = createDominoGamePatch(existing, {
      roundNumber: prev.roundNumber + 1,
      scores: prev.scores,
      teamScores: prev.teamScores,
      previousWinnerId: prev.roundSummary?.winnerIds[0] ?? null,
      previousTurnOrder: prev.turnOrder,
    });
    rooms[code] = {
      ...existing,
      status: 'playing',
      dominoSettings: patch.dominoSettings,
      dominoGame: patch.dominoGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartDominoGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;
    if (existing.dominoGame && existing.dominoGame.phase !== 'finished') return;

    const patch = createDominoGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      dominoSettings: patch.dominoSettings,
      dominoGame: patch.dominoGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Shayeb (الشايب) ----------

  async drawShayebCard(
    code: string,
    actorId: string,
    cardIndex: number,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.shayebGame;
    if (!game || game.phase !== 'playing') return;

    const resolved = applyShayebDraw(existing, game, actorId, cardIndex);
    if (resolved.shayebGame === game) return;

    rooms[code] = {
      ...existing,
      shayebGame: resolved.shayebGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async dropShayebPair(
    code: string,
    actorId: string,
    cardIds: [string, string],
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.shayebGame;
    if (!game || game.phase !== 'playing') return;

    const resolved = applyShayebDropPair(existing, game, actorId, cardIds);
    if (resolved.shayebGame === game) return;

    rooms[code] = {
      ...existing,
      shayebGame: resolved.shayebGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartShayebGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;
    if (existing.shayebGame && existing.shayebGame.phase !== 'finished') return;

    const patch = createShayebGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      shayebGame: patch.shayebGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Spades (سبيدس) ----------

  async submitSpadesBid(
    code: string,
    actorId: string,
    bid: number,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.spadesGame;
    if (!game || game.phase !== 'bidding') return;

    const nextGame = applySpadesBid(game, actorId, bid);
    if (nextGame === game) return;

    rooms[code] = {
      ...existing,
      spadesGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async playSpadesCard(
    code: string,
    actorId: string,
    cardId: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.spadesGame;
    if (!game || game.phase !== 'playing') return;

    const resolved = applySpadesPlayCard(existing, game, actorId, cardId);
    if (resolved.spadesGame === game) return;

    rooms[code] = {
      ...existing,
      spadesGame: resolved.spadesGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async startNextSpadesRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId || !existing.spadesGame) return;

    const prev = existing.spadesGame;
    const filled = ensureFourPlayersForSpades(existing);
    const patch = createSpadesGamePatch(filled.roomForSpades, {
      roundNumber: prev.roundNumber + 1,
      dealerIndex: (prev.dealerIndex + 1) % 4,
      teamScores: prev.teamScores,
      teamBags: prev.teamBags,
      previousTurnOrder: prev.turnOrder,
    });
    rooms[code] = {
      ...existing,
      status: 'playing',
      players: filled.players,
      scores: filled.scores,
      spadesSettings: patch.spadesSettings,
      spadesGame: patch.spadesGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartSpadesGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;
    if (existing.spadesGame && existing.spadesGame.phase !== 'finished') return;

    const filled = ensureFourPlayersForSpades(existing);
    const patch = createSpadesGamePatch(filled.roomForSpades);
    rooms[code] = {
      ...existing,
      status: 'playing',
      players: filled.players,
      scores: filled.scores,
      spadesSettings: patch.spadesSettings,
      spadesGame: patch.spadesGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Ikhdaahom (اخدعهم) ----------

  async submitIkhdaahomBluff(
    code: string,
    playerId: string,
    bluffText: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.ikhdaahomGame;
    if (!game || game.phase !== 'writing-bluff' || !existing.players[playerId]) return;

    const nextGame = applyIkhdaahomBluffSubmission(existing, game, playerId, bluffText);
    rooms[code] = {
      ...existing,
      ikhdaahomGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async advanceIkhdaahomToVoting(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.ikhdaahomGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'writing-bluff') return;
    const allBluffs = haveAllActiveIkhdaahomBluffsSubmitted(existing.players, game);
    const timedOut = typeof game.phaseEndsAt === 'number' && Date.now() >= game.phaseEndsAt;
    const untimed = game.phaseEndsAt === null || existing.timerEnabled === false;
    if (!allBluffs && !timedOut && !untimed) return;

    rooms[code] = {
      ...existing,
      ikhdaahomGame: transitionIkhdaahomToVoting(game),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async castIkhdaahomVote(
    code: string,
    voterId: string,
    optionId: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.ikhdaahomGame;
    if (!game || game.phase !== 'voting' || !existing.players[voterId]) return;

    const resolved = applyIkhdaahomVote(existing, game, voterId, optionId);
    rooms[code] = {
      ...existing,
      ikhdaahomGame: resolved.ikhdaahomGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async revealIkhdaahomRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.ikhdaahomGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'voting') return;
    const allVoted = haveAllActiveIkhdaahomVotesCast(existing.players, game);
    const timedOut = typeof game.phaseEndsAt === 'number' && Date.now() >= game.phaseEndsAt;
    const untimed = game.phaseEndsAt === null || existing.timerEnabled === false;
    if (!allVoted && !timedOut && !untimed) return;

    const resolved = resolveIkhdaahomRound(existing, game);
    rooms[code] = {
      ...existing,
      ikhdaahomGame: resolved.ikhdaahomGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async nextIkhdaahomRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.ikhdaahomGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'round-results') return;

    rooms[code] = {
      ...existing,
      ikhdaahomGame: advanceIkhdaahomRound(game),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartIkhdaahomGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createIkhdaahomGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      ikhdaahomSettings: patch.ikhdaahomSettings,
      ikhdaahomGame: patch.ikhdaahomGame,
      usedIkhdaahomQuestionIds: patch.usedIkhdaahomQuestionIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Mafia (مافيا) ----------

  async submitMafiaNightAction(
    code: string,
    actorId: string,
    targetPlayerId: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.mafiaGame;
    if (!game || game.phase !== 'night') return;

    const resolved = applyMafiaNightAction(existing, game, actorId, targetPlayerId);
    if (resolved.mafiaGame === game) return;

    rooms[code] = {
      ...existing,
      mafiaGame: resolved.mafiaGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async resolveMafiaNight(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.mafiaGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'night') return;
    const allActed = haveAllActiveNightRolesActed(existing.players, game);
    const timedOut = typeof game.phaseEndsAt === 'number' && Date.now() >= game.phaseEndsAt;
    const untimed = game.phaseEndsAt === null || existing.timerEnabled === false;
    if (!allActed && !timedOut && !untimed) return;

    const resolved = resolveMafiaNightTransition(existing, game);
    rooms[code] = {
      ...existing,
      mafiaGame: resolved.mafiaGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async castMafiaDayVote(
    code: string,
    voterId: string,
    targetOrSkip: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.mafiaGame;
    if (!game || game.phase !== 'day') return;

    const resolved = applyMafiaDayVote(existing, game, voterId, targetOrSkip);
    if (resolved.mafiaGame === game) return;

    rooms[code] = {
      ...existing,
      mafiaGame: resolved.mafiaGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async resolveMafiaDay(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.mafiaGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'day') return;
    const allVoted = haveAllAliveDayPlayersVoted(existing.players, game);
    const timedOut = typeof game.phaseEndsAt === 'number' && Date.now() >= game.phaseEndsAt;
    const untimed = game.phaseEndsAt === null || existing.timerEnabled === false;
    if (!allVoted && !timedOut && !untimed) return;

    const resolved = resolveMafiaDayTransition(existing, game);
    rooms[code] = {
      ...existing,
      mafiaGame: resolved.mafiaGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async advanceMafiaToNextNight(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.mafiaGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'day-results') return;

    rooms[code] = {
      ...existing,
      mafiaGame: transitionMafiaToNextNight(game),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartMafiaGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createMafiaGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      mafiaSettings: patch.mafiaSettings,
      mafiaGame: patch.mafiaGame,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Meen El-Aqrab (مين الأقرب) ----------

  async submitMeenElaqrabGuess(
    code: string,
    playerId: string,
    guess: number,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.meenElaqrabGame;
    if (!game || game.phase !== 'guessing' || !existing.players[playerId]) return;

    const resolved = applyMeenElaqrabGuess(existing, game, playerId, guess);
    if (resolved.meenElaqrabGame === game) return;
    rooms[code] = {
      ...existing,
      meenElaqrabGame: resolved.meenElaqrabGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async revealMeenElaqrabRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.meenElaqrabGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'guessing') return;
    const allGuessed = haveAllActiveMeenElaqrabPlayersGuessed(existing.players, game.guesses);
    const timedOut = typeof game.phaseEndsAt === 'number' && Date.now() >= game.phaseEndsAt;
    const untimed = game.phaseEndsAt === null || existing.timerEnabled === false;
    if (!allGuessed && !timedOut && !untimed) return;

    const resolved = resolveMeenElaqrabRound(existing, game);
    if (resolved.meenElaqrabGame === game) return;
    rooms[code] = {
      ...existing,
      meenElaqrabGame: resolved.meenElaqrabGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async nextMeenElaqrabRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.meenElaqrabGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'round-results') return;

    rooms[code] = {
      ...existing,
      meenElaqrabGame: advanceMeenElaqrabRound(game),
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartMeenElaqrabGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createMeenElaqrabGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      meenElaqrabSettings: patch.meenElaqrabSettings,
      meenElaqrabGame: patch.meenElaqrabGame,
      usedMeenElaqrabQuestionIds: patch.usedMeenElaqrabQuestionIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Who Am I (من أنا؟) ----------

  async revealWhoAmIHint(
    code: string,
    actorId: string,
    forceManual = false,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.whoAmIGame;
    if (!game || game.phase !== 'playing-turn') return;

    const nextGame = applyWhoAmIRevealHint(existing, game, actorId, forceManual);
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      whoAmIGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async submitWhoAmIGuess(
    code: string,
    actorId: string,
    guessText: string,
  ): Promise<'correct' | 'close' | 'wrong' | 'ignored'> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return 'ignored';
    const existing = normalizeRoom(existingRaw);
    const game = existing.whoAmIGame;
    if (!game || game.phase !== 'playing-turn') return 'ignored';

    const resolved = applyWhoAmIGuess(existing, game, actorId, guessText);
    if (resolved.whoAmIGame === game) return resolved.outcome;
    rooms[code] = {
      ...existing,
      whoAmIGame: resolved.whoAmIGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
    return resolved.outcome;
  }

  async sendWhoAmIChatMessage(
    code: string,
    actorId: string,
    text: string,
  ): Promise<'sent' | 'blocked-spoiler' | 'ignored'> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return 'ignored';
    const existing = normalizeRoom(existingRaw);
    const game = existing.whoAmIGame;
    if (!game || game.phase === 'final-results') return 'ignored';

    const resolved = applyWhoAmIChatMessage(existing, game, actorId, text);
    if (resolved.whoAmIGame === game) return resolved.outcome;
    rooms[code] = {
      ...existing,
      whoAmIGame: resolved.whoAmIGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
    return resolved.outcome;
  }

  async askWhoAmIQuestion(
    code: string,
    actorId: string,
    questionText: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.whoAmIGame;
    if (!game || game.phase !== 'playing-turn') return;

    const nextGame = applyWhoAmIAskQuestion(existing, game, actorId, questionText);
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      whoAmIGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async answerWhoAmIQuestion(
    code: string,
    responderId: string,
    questionId: string,
    answer: WhoAmIAnswerValue,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.whoAmIGame;
    if (!game || game.phase !== 'playing-turn') return;

    const nextGame = applyWhoAmIAnswerQuestion(
      existing,
      game,
      responderId,
      questionId,
      answer,
    );
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      whoAmIGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async endWhoAmITurn(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.whoAmIGame;
    if (!game || game.phase !== 'playing-turn') return;

    const isHostActor = existing.hostId === actorId;
    const timedOut =
      typeof game.turnEndsAt === 'number' && Date.now() >= game.turnEndsAt;
    const untimed = game.turnEndsAt === null || existing.timerEnabled === false;
    if (
      !canActorControlWhoAmITurn(existing, game, actorId) &&
      !(isHostActor && (timedOut || untimed))
    ) {
      return;
    }

    const reason = timedOut ? 'timeout' : 'skipped';
    const finalized = finalizeWhoAmITurn(existing, game, reason, null);
    rooms[code] = {
      ...existing,
      whoAmIGame: finalized.whoAmIGame,
      scores: finalized.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async nextWhoAmITurn(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.whoAmIGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'turn-summary') return;

    const next = advanceWhoAmITurn(existing, game);
    rooms[code] = {
      ...existing,
      whoAmIGame: next.whoAmIGame,
      usedWhoAmICharacterIds: next.usedWhoAmICharacterIds,
      usedQuizPrompts: next.usedQuizPrompts,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartWhoAmIGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createWhoAmIGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      whoAmISettings: patch.whoAmISettings,
      whoAmIGame: patch.whoAmIGame,
      usedWhoAmICharacterIds: patch.usedWhoAmICharacterIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Mazad (مزاد) ----------

  async placeMazadBid(code: string, actorId: string, amount: number): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.mazadGame;
    if (!game || game.phase !== 'bidding') return;

    const nextGame = applyMazadBid(existing, game, actorId, amount);
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      mazadGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async passMazadBid(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.mazadGame;
    if (!game || game.phase !== 'bidding') return;

    const nextGame = applyMazadPass(existing, game, actorId);
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      mazadGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async lockMazadBidding(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.mazadGame;
    if (!game || game.phase !== 'bidding') return;

    const timedOut =
      typeof game.biddingEndsAt === 'number' && Date.now() >= game.biddingEndsAt;
    if (existing.hostId !== actorId && !timedOut) return;

    const nextGame = transitionMazadToProving(existing, game);
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      mazadGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async submitMazadAnswer(
    code: string,
    actorId: string,
    answerText: string,
  ): Promise<'accepted' | 'duplicate' | 'invalid' | 'ignored'> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return 'ignored';
    const existing = normalizeRoom(existingRaw);
    const game = existing.mazadGame;
    if (!game || game.phase !== 'proving') return 'ignored';

    const resolved = applyMazadAnswerSubmission(existing, game, actorId, answerText);
    if (resolved.mazadGame === game) return resolved.outcome;
    rooms[code] = {
      ...existing,
      mazadGame: resolved.mazadGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
    return resolved.outcome;
  }

  async finishMazadProving(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.mazadGame;
    if (!game || game.phase !== 'proving') return;

    const timedOut =
      typeof game.proofEndsAt === 'number' && Date.now() >= game.proofEndsAt;
    const isBidder = game.highestBidderId === actorId;
    const isHostActor = existing.hostId === actorId;
    if (!isBidder && !isHostActor && !timedOut) return;

    const reason = timedOut ? 'timeout' : 'completed';
    const resolved = transitionFromMazadProving(existing, game, reason);
    rooms[code] = {
      ...existing,
      mazadGame: resolved.mazadGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async toggleMazadAnswerRejection(
    code: string,
    actorId: string,
    answerId: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.mazadGame;
    if (!game || game.phase !== 'review') return;

    const nextGame = applyMazadToggleAnswerRejection(existing, game, actorId, answerId);
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      mazadGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async finalizeMazadReview(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.mazadGame;
    if (!game || game.phase !== 'review') return;

    const timedOut =
      typeof game.reviewEndsAt === 'number' && Date.now() >= game.reviewEndsAt;
    const isHostActor = existing.hostId === actorId;
    const isOtherHuman =
      actorId !== game.highestBidderId && Boolean(existing.players?.[actorId]);
    if (!isHostActor && !isOtherHuman && !timedOut) return;

    const resolved = resolveMazadRound(existing, game, 'reviewed');
    rooms[code] = {
      ...existing,
      mazadGame: resolved.mazadGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async nextMazadRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.mazadGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'round-results') return;

    const nextGame = applyNextMazadRound(existing, game);
    rooms[code] = {
      ...existing,
      mazadGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartMazadGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createMazadGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      mazadSettings: patch.mazadSettings,
      mazadGame: patch.mazadGame,
      usedMazadPromptIds: patch.usedMazadPromptIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Trivia (معلومات عامة) ----------

  async submitTriviaAnswer(
    code: string,
    playerId: string,
    optionIndex: number,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.triviaGame;
    if (!game || game.phase !== 'question') return;

    const resolved = applyTriviaAnswer(existing, game, playerId, optionIndex);
    if (resolved.triviaGame === game) return;
    rooms[code] = {
      ...existing,
      triviaGame: resolved.triviaGame,
      scores: resolved.scores ?? existing.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async revealTriviaRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.triviaGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'question') return;

    const resolved = resolveTriviaRound(existing, game);
    rooms[code] = {
      ...existing,
      triviaGame: resolved.triviaGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async nextTriviaRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.triviaGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'round-results') return;

    const nextGame = applyNextTriviaRound(game);
    rooms[code] = {
      ...existing,
      triviaGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartTriviaGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createTriviaGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      triviaSettings: patch.triviaSettings,
      triviaGame: patch.triviaGame,
      usedTriviaQuestionIds: patch.usedTriviaQuestionIds,
      usedQuestionIds: patch.usedQuestionIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Buzzer (الجرس) ----------

  async pressBuzzer(code: string, playerId: string): Promise<boolean> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return false;
    const existing = normalizeRoom(existingRaw);
    const game = existing.buzzerGame;
    if (!game || game.phase !== 'open-buzz') return false;

    const res = applyBuzzerPress(existing, game, playerId);
    if (!res.claimed) return false;
    rooms[code] = {
      ...existing,
      buzzerGame: res.buzzerGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
    return true;
  }

  async submitBuzzerAnswer(
    code: string,
    playerId: string,
    payload: number | { optionIndex?: number | null; text?: string },
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.buzzerGame;
    if (!game || game.phase !== 'answering') return;

    const resolved = applyBuzzerAnswer(existing, game, playerId, payload);
    if (resolved.buzzerGame === game) return;
    rooms[code] = {
      ...existing,
      buzzerGame: resolved.buzzerGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async resolveBuzzerTimeout(code: string, actorId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.buzzerGame;
    if (!game || (game.phase !== 'open-buzz' && game.phase !== 'answering')) return;

    const isHost = existing.hostId === actorId;
    const isActiveBuzzer = game.activeBuzzerId === actorId;
    if (!isHost && !isActiveBuzzer) return;

    const resolved = applyBuzzerTimeout(existing, game, false);
    if (resolved.buzzerGame === game) return;
    rooms[code] = {
      ...existing,
      buzzerGame: resolved.buzzerGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async reviewBuzzerAttempt(
    code: string,
    hostId: string,
    attemptId: string,
    decision: 'accept' | 'reject',
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.buzzerGame;
    if (
      existing.hostId !== hostId ||
      !game ||
      game.phase !== 'round-results'
    ) {
      return;
    }

    const resolved = applyBuzzerHostJudgeAttempt(
      existing,
      game,
      hostId,
      attemptId,
      decision,
    );
    if (resolved.buzzerGame === game) return;
    rooms[code] = {
      ...existing,
      buzzerGame: resolved.buzzerGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async nextBuzzerRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.buzzerGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'round-results') return;

    const nextGame = applyNextBuzzerRound(game);
    rooms[code] = {
      ...existing,
      buzzerGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartBuzzerGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createBuzzerGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      buzzerSettings: patch.buzzerSettings,
      buzzerGame: patch.buzzerGame,
      usedBuzzerQuestionIds: patch.usedBuzzerQuestionIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Flags (أعلام) ----------

  async submitFlagsAnswer(
    code: string,
    playerId: string,
    payload: { optionIndex?: number | null; text?: string },
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.flagsGame;
    if (!game || game.phase !== 'question') return;

    const resolved = applyFlagsAnswer(existing, game, playerId, payload);
    if (resolved.flagsGame === game) return;
    rooms[code] = {
      ...existing,
      flagsGame: resolved.flagsGame,
      scores: resolved.scores ?? existing.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async revealFlagsRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.flagsGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'question') return;

    const resolved = resolveFlagsRound(existing, game);
    rooms[code] = {
      ...existing,
      flagsGame: resolved.flagsGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async adjustFlagsPlayerScore(
    code: string,
    hostId: string,
    targetPlayerId: string,
    action: 'toggle-correct' | 'add-10' | 'sub-10',
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.flagsGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'round-results') return;

    const resolved = applyFlagsHostAdjustEntry(
      existing,
      game,
      hostId,
      targetPlayerId,
      action,
    );
    if (resolved.flagsGame === game) return;
    rooms[code] = {
      ...existing,
      flagsGame: resolved.flagsGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async nextFlagsRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.flagsGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'round-results') return;

    const nextGame = applyNextFlagsRound(game);
    rooms[code] = {
      ...existing,
      flagsGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartFlagsGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createFlagsGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      flagsSettings: patch.flagsSettings,
      flagsGame: patch.flagsGame,
      usedFlagIds: patch.usedFlagIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Proverbs (أكمل المثل) ----------

  async submitProverbsAnswer(
    code: string,
    playerId: string,
    payload: { optionIndex?: number | null; text?: string },
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.proverbsGame;
    if (!game || game.phase !== 'question') return;

    const resolved = applyProverbsAnswer(existing, game, playerId, payload);
    if (resolved.proverbsGame === game) return;
    rooms[code] = {
      ...existing,
      proverbsGame: resolved.proverbsGame,
      scores: resolved.scores ?? existing.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async revealProverbsRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.proverbsGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'question') return;

    const resolved = resolveProverbsRound(existing, game);
    rooms[code] = {
      ...existing,
      proverbsGame: resolved.proverbsGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async adjustProverbsPlayerScore(
    code: string,
    hostId: string,
    targetPlayerId: string,
    action: 'toggle-correct' | 'add-10' | 'sub-10',
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.proverbsGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'round-results') return;

    const resolved = applyProverbsHostAdjustEntry(
      existing,
      game,
      hostId,
      targetPlayerId,
      action,
    );
    if (resolved.proverbsGame === game) return;
    rooms[code] = {
      ...existing,
      proverbsGame: resolved.proverbsGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async nextProverbsRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.proverbsGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'round-results') return;

    const nextGame = applyNextProverbsRound(game);
    rooms[code] = {
      ...existing,
      proverbsGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartProverbsGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createProverbsGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      proverbsSettings: patch.proverbsSettings,
      proverbsGame: patch.proverbsGame,
      usedProverbIds: patch.usedProverbIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Royal Rumble (الرويال رامبل) ----------

  async submitRoyalRumbleAnswer(
    code: string,
    playerId: string,
    text: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.royalRumbleGame;
    if (!game || game.phase !== 'writing') return;

    const resolved = applyRoyalRumbleAnswer(existing, game, playerId, text);
    if (resolved.royalRumbleGame === game) return;
    rooms[code] = {
      ...existing,
      royalRumbleGame: resolved.royalRumbleGame,
      scores: resolved.scores ?? existing.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async revealRoyalRumbleRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.royalRumbleGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'writing') return;

    const resolved = resolveRoyalRumbleRound(existing, game);
    rooms[code] = {
      ...existing,
      royalRumbleGame: resolved.royalRumbleGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async judgeRoyalRumbleRound(
    code: string,
    hostId: string,
    action: RoyalRumbleJudgeAction,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.royalRumbleGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'review') return;

    const resolved = applyRoyalRumbleHostJudge(existing, game, hostId, action);
    if (resolved.royalRumbleGame === game) return;
    rooms[code] = {
      ...existing,
      royalRumbleGame: resolved.royalRumbleGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async nextRoyalRumbleRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.royalRumbleGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'review') return;

    const nextPatch = buildRoyalRumbleNextRoundPatch(existing, game, Date.now());
    rooms[code] = {
      ...existing,
      royalRumbleGame: nextPatch.royalRumbleGame,
      usedRoyalRumblePromptIds: nextPatch.usedRoyalRumblePromptIds,
      usedQuizPrompts: nextPatch.usedQuizPrompts,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartRoyalRumbleGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createRoyalRumbleGamePatch(existing, Date.now());
    rooms[code] = {
      ...existing,
      status: 'playing',
      royalRumbleSettings: patch.royalRumbleSettings,
      royalRumbleGame: patch.royalRumbleGame,
      usedRoyalRumblePromptIds: patch.usedRoyalRumblePromptIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Word Rush (لعبة الكلمات) ----------

  async startWordRushLetterRound(
    code: string,
    hostId: string,
    letter: string,
    durationSec?: number,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.wordRushGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'letter-setup') return;

    const nextGame = applyStartWordRushLetterRound(
      existing,
      game,
      letter,
      durationSec,
    );
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      wordRushSettings: normalizeWordRushSettings({
        ...(existing.wordRushSettings ?? DEFAULT_WORD_RUSH_SETTINGS),
        roundDurationSec: nextGame.roundDurationSec,
      }),
      wordRushGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async addWordRushWord(
    code: string,
    playerId: string,
    text: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.wordRushGame;
    if (!game || game.phase !== 'writing') return;

    const nextGame = applyAddWordRushWord(existing, game, playerId, text);
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      wordRushGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async removeWordRushWord(
    code: string,
    playerId: string,
    wordId: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.wordRushGame;
    if (!game || game.phase !== 'writing') return;

    const nextGame = applyRemoveWordRushWord(existing, game, playerId, wordId);
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      wordRushGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async endWordRushWriting(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.wordRushGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'writing') return;

    const nextGame = applyEndWordRushWriting(existing, game);
    rooms[code] = {
      ...existing,
      wordRushGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async toggleWordRushWordApproval(
    code: string,
    hostId: string,
    targetPlayerId: string,
    wordId: string,
    approved?: boolean,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.wordRushGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'review') return;

    const nextGame = applyToggleWordRushWordApproval(
      game,
      targetPlayerId,
      wordId,
      approved,
    );
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      wordRushGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async bulkSetWordRushPlayerWords(
    code: string,
    hostId: string,
    targetPlayerId: string,
    mode: 'approve-all' | 'reject-flagged',
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.wordRushGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'review') return;

    const nextGame = applyBulkWordRushPlayerWords(game, targetPlayerId, mode);
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      wordRushGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async finalizeWordRushRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.wordRushGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'review') return;

    const resolved = applyFinalizeWordRushRound(existing, game);
    rooms[code] = {
      ...existing,
      wordRushGame: resolved.wordRushGame,
      scores: resolved.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async nextWordRushRound(
    code: string,
    hostId: string,
    options?: { nextDurationSec?: number; nextLetter?: string },
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.wordRushGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'round-results') return;

    const nextGame = applyNextWordRushRound(existing, game, options);
    rooms[code] = {
      ...existing,
      wordRushSettings: normalizeWordRushSettings({
        ...(existing.wordRushSettings ?? DEFAULT_WORD_RUSH_SETTINGS),
        roundDurationSec: nextGame.roundDurationSec,
      }),
      wordRushGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async restartWordRushGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createWordRushGamePatch(existing);
    rooms[code] = {
      ...existing,
      status: 'playing',
      wordRushSettings: patch.wordRushSettings,
      wordRushGame: patch.wordRushGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Reversed Words (الكلمات المعكوسة) ----------

  async submitReversedWordsGuess(
    code: string,
    playerId: string,
    text: string,
  ): Promise<'won' | 'wrong' | 'locked' | 'ignored'> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return 'ignored';
    const existing = normalizeRoom(existingRaw);
    const game = existing.reversedWordsGame;
    if (!game || game.phase !== 'playing') return 'ignored';

    const now = Date.now();
    const res = applyReversedWordsGuess(existing, game, playerId, text, now);
    if (res.reversedWordsGame === game) return res.status;

    rooms[code] = {
      ...existing,
      reversedWordsGame: res.reversedWordsGame,
      scores: res.scores ?? existing.scores,
      updatedAt: now,
    };
    this.writeAllRooms(rooms, code);
    return res.status;
  }

  async revealReversedWordsRound(
    code: string,
    actorId: string,
    timedOut = true,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.reversedWordsGame;
    if (!game || game.phase !== 'playing') return;

    const now = Date.now();
    const canTimeoutResolve =
      timedOut &&
      Boolean(existing.players?.[actorId]) &&
      typeof game.roundEndsAt === 'number' &&
      now >= game.roundEndsAt;
    if (existing.hostId !== actorId && !canTimeoutResolve) return;

    const res = resolveReversedWordsRound(existing, game, timedOut);
    rooms[code] = {
      ...existing,
      reversedWordsGame: res.reversedWordsGame,
      updatedAt: now,
    };
    this.writeAllRooms(rooms, code);
  }

  async nextReversedWordsRound(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.reversedWordsGame;
    if (existing.hostId !== hostId || !game || game.phase !== 'round-results') {
      return;
    }

    const now = Date.now();
    rooms[code] = {
      ...existing,
      reversedWordsGame: applyNextReversedWordsRound(game, now),
      updatedAt: now,
    };
    this.writeAllRooms(rooms, code);
  }

  async restartReversedWordsGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const patch = createReversedWordsGamePatch(existing, Date.now());
    rooms[code] = {
      ...existing,
      status: 'playing',
      reversedWordsSettings: patch.reversedWordsSettings,
      reversedWordsGame: patch.reversedWordsGame,
      usedReversedWordIds: patch.usedReversedWordIds,
      usedQuizPrompts: patch.usedQuizPrompts,
      scores: patch.scores,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Billiards (بلياردو) ----------

  async setBilliardsPlayerTeam(
    code: string,
    actorId: string,
    targetPlayerId: string,
    team: BilliardsTeamId | null,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.status !== 'lobby') return;
    const nextSettings = applyBilliardsTeamAssignment(
      existing,
      actorId,
      targetPlayerId,
      team,
    );
    rooms[code] = {
      ...existing,
      billiardsSettings: nextSettings,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async placeBilliardsCueBall(
    code: string,
    playerId: string,
    x: number,
    y: number,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.billiardsGame;
    if (!game || game.phase !== 'playing') return;
    const nextGame = applyBilliardsCueBallPlacement(game, playerId, x, y);
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      billiardsGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async syncBilliardsAim(
    code: string,
    playerId: string,
    aim: {
      angle: number;
      pullPower: number;
      cueX?: number;
      cueY?: number;
    } | null,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.billiardsGame;
    if (!game || game.phase !== 'playing' || game.activeShot) return;
    if (game.turnPlayerId !== playerId) return;
    rooms[code] = {
      ...existing,
      billiardsGame: {
        ...game,
        liveAim: aim
          ? {
              playerId,
              angle: Number.isFinite(aim.angle) ? Math.round(aim.angle * 1000) / 1000 : 0,
              pullPower: Number.isFinite(aim.pullPower)
                ? Math.max(0, Math.min(1, Math.round(aim.pullPower * 100) / 100))
                : 0,
              ...(typeof aim.cueX === 'number' && Number.isFinite(aim.cueX)
                ? { cueX: Math.round(aim.cueX * 10) / 10 }
                : {}),
              ...(typeof aim.cueY === 'number' && Number.isFinite(aim.cueY)
                ? { cueY: Math.round(aim.cueY * 10) / 10 }
                : {}),
              updatedAt: Date.now(),
            }
          : null,
      },
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async takeBilliardsShot(
    code: string,
    playerId: string,
    payload: {
      angle: number;
      power: number;
      cueStartX: number;
      cueStartY: number;
      spinX?: number;
      spinY?: number;
    },
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.billiardsGame;
    if (!game || game.phase !== 'playing') return;
    const nextGame = applyBilliardsShotStart(
      existing,
      game,
      playerId,
      payload,
      Date.now(),
    );
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      billiardsGame: nextGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async commitBilliardsShot(
    code: string,
    actorId: string,
    shotId: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.billiardsGame;
    if (!game || game.phase !== 'playing' || !game.activeShot) return;
    const now = Date.now();
    const canCommit =
      game.activeShot.shooterId === actorId ||
      (existing.hostId === actorId &&
        now >=
          game.activeShot.firedAt +
            (game.activeShot.windupMs ?? 0) +
            game.activeShot.simDurationMs);
    if (!canCommit) return;
    const res = applyBilliardsShotCommit(existing, game, shotId, now);
    if (res.billiardsGame === game) return;
    rooms[code] = {
      ...existing,
      billiardsGame: res.billiardsGame,
      scores: res.scores ?? existing.scores,
      updatedAt: now,
    };
    this.writeAllRooms(rooms, code);
  }

  async passBilliardsTurnTimeout(
    code: string,
    actorId: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.billiardsGame;
    if (!game || game.phase !== 'playing' || game.activeShot) return;
    if (
      existing.hostId !== actorId &&
      game.turnPlayerId !== actorId &&
      !existing.players?.[actorId]
    ) {
      return;
    }
    const now = Date.now();
    const nextGame = applyBilliardsTurnTimeout(existing, game, now);
    if (nextGame === game) return;
    rooms[code] = {
      ...existing,
      billiardsGame: nextGame,
      updatedAt: now,
    };
    this.writeAllRooms(rooms, code);
  }

  async finishBilliardsSpeedTimer(
    code: string,
    actorId: string,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    const game = existing.billiardsGame;
    if (!game || game.phase !== 'playing' || game.mode !== 'speed-pool') return;
    const now = Date.now();
    const expired = typeof game.endsAt === 'number' && now >= game.endsAt;
    if (existing.hostId !== actorId && !(expired && existing.players?.[actorId])) {
      return;
    }
    const res = resolveBilliardsSpeedTimeout(existing, game, now);
    rooms[code] = {
      ...existing,
      billiardsGame: res.billiardsGame,
      scores: res.scores ?? existing.scores,
      updatedAt: now,
    };
    this.writeAllRooms(rooms, code);
  }

  async restartBilliardsGame(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    assertBilliardsMatchPlayerCount(existing);
    const patch = createBilliardsGamePatch(existing, Date.now());
    rooms[code] = {
      ...existing,
      status: 'playing',
      billiardsSettings: patch.billiardsSettings,
      billiardsGame: patch.billiardsGame,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  // ---------- Lobby & Moderation ----------

  async returnToLobby(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    rooms[code] = {
      ...existing,
      status: 'lobby',
      players: stripTemporaryBots(existing.players),
      baraGame: null,
      meenGame: null,
      codenamesGame: null,
      drawGame: null,
      telephoneGame: null,
      wyrGame: null,
      letterGame: null,
      snakesGame: null,
      bankGame: null,
      ludoGame: null,
      dominoGame: null,
      shayebGame: null,
      spadesGame: null,
      ikhdaahomGame: null,
      mafiaGame: null,
      meenElaqrabGame: null,
      whoAmIGame: null,
      mazadGame: null,
      triviaGame: null,
      buzzerGame: null,
      flagsGame: null,
      proverbsGame: null,
      royalRumbleGame: null,
      wordRushGame: null,
      reversedWordsGame: null,
      billiardsGame: null,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async resetScores(code: string, hostId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const resetScoresMap: Record<string, number> = {};
    for (const pid of Object.keys(existing.scores ?? {})) {
      resetScoresMap[pid] = 0;
    }
    for (const pid of Object.keys(existing.players ?? {})) {
      resetScoresMap[pid] = 0;
    }
    rooms[code] = {
      ...existing,
      scores: resetScoresMap,
      updatedAt: Date.now(),
    };
    this.writeAllRooms(rooms, code);
  }

  async kickPlayer(code: string, hostId: string, targetPlayerId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId || targetPlayerId === hostId) return;

    const targetPlayer = existing.players[targetPlayerId];
    const targetDeviceId = targetPlayer?.deviceId;
    const now = Date.now();

    const updatedPlayers: Record<string, Player> = {};
    for (const [id, p] of Object.entries(existing.players)) {
      if (id === targetPlayerId) continue;
      if (targetDeviceId && p.deviceId === targetDeviceId && id !== hostId) continue;
      updatedPlayers[id] = p;
    }

    const nextRoomBase: RoomState = {
      ...existing,
      updatedAt: now,
      players: updatedPlayers,
      kickedPlayerIds: {
        ...(existing.kickedPlayerIds ?? {}),
        [targetPlayerId]: now,
      },
      kickedDeviceIds: {
        ...(existing.kickedDeviceIds ?? {}),
        ...(targetDeviceId ? { [targetDeviceId]: now } : {}),
      },
    };
    const recoveryPatch = sanitizeActiveGamesAfterPlayerRemoval(
      nextRoomBase,
      targetPlayerId,
    );
    const nextScores: Record<string, number> = {
      ...(recoveryPatch.scores ?? existing.scores ?? {}),
    };
    delete nextScores[targetPlayerId];
    for (const id of Object.keys(nextScores)) {
      if (!updatedPlayers[id]) {
        delete nextScores[id];
      }
    }

    rooms[code] = {
      ...nextRoomBase,
      ...recoveryPatch,
      scores: nextScores,
    };
    this.writeAllRooms(rooms, code);
  }

  async banPlayer(code: string, hostId: string, targetPlayerId: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId || targetPlayerId === hostId) return;

    const targetPlayer = existing.players[targetPlayerId];
    const targetDeviceId = targetPlayer?.deviceId;
    const now = Date.now();

    const updatedPlayers: Record<string, Player> = {};
    for (const [id, p] of Object.entries(existing.players)) {
      if (id === targetPlayerId) continue;
      if (targetDeviceId && p.deviceId === targetDeviceId && id !== hostId) continue;
      updatedPlayers[id] = p;
    }

    const nextRoomBase: RoomState = {
      ...existing,
      updatedAt: now,
      players: updatedPlayers,
      bannedPlayerIds: {
        ...(existing.bannedPlayerIds ?? {}),
        [targetPlayerId]: now,
      },
      bannedDeviceIds: {
        ...(existing.bannedDeviceIds ?? {}),
        ...(targetDeviceId ? { [targetDeviceId]: now } : {}),
      },
    };
    const recoveryPatch = sanitizeActiveGamesAfterPlayerRemoval(
      nextRoomBase,
      targetPlayerId,
    );
    const nextScores: Record<string, number> = {
      ...(recoveryPatch.scores ?? existing.scores ?? {}),
    };
    delete nextScores[targetPlayerId];
    for (const id of Object.keys(nextScores)) {
      if (!updatedPlayers[id]) {
        delete nextScores[id];
      }
    }

    rooms[code] = {
      ...nextRoomBase,
      ...recoveryPatch,
      scores: nextScores,
    };
    this.writeAllRooms(rooms, code);
  }

  async addBotPlayer(
    code: string,
    hostId: string,
    difficulty: BotDifficulty,
  ): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId) return;

    const maxAllowed = getRoomMaxPlayersLimit(existing);
    if (Object.keys(existing.players).length >= maxAllowed) {
      throw new Error(getRoomFullErrorForLimit(existing));
    }

    const bot = createBotPlayerRecord(existing.players, difficulty);
    rooms[code] = {
      ...existing,
      updatedAt: Date.now(),
      players: {
        ...existing.players,
        [bot.id]: bot,
      },
      scores: {
        ...existing.scores,
        [bot.id]: 0,
      },
    };
    this.writeAllRooms(rooms, code);
  }

  async runBotTick(code: string, hostId: string): Promise<boolean> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return false;
    const existing = normalizeRoom(existingRaw);
    if (existing.hostId !== hostId || existing.status !== 'playing') {
      return false;
    }

    const result = applySingleBotTick(existing);
    if (!result.changed) return false;

    rooms[code] = result.nextRoom;
    this.writeAllRooms(rooms, code);
    return true;
  }

  async addDemoPlayer(code: string): Promise<void> {
    const rooms = this.readAllRooms();
    const existingRaw = rooms[code];
    if (!existingRaw) return;
    const existing = normalizeRoom(existingRaw);

    const currentPlayers = Object.values(existing.players);
    if (currentPlayers.length >= getRoomMaxPlayersLimit(existing)) return;

    const usedNames = new Set(currentPlayers.map((p) => p.name));
    const usedAvatars = new Set(currentPlayers.map((p) => p.avatarId));

    const availableName =
      DEMO_ARABIC_NAMES.find((name) => !usedNames.has(name)) ||
      `ضيف ${currentPlayers.length + 1}`;
    const availableAvatar =
      AVATARS.find((a) => !usedAvatars.has(a.id)) ||
      AVATARS[currentPlayers.length % AVATARS.length];

    const demoId = `demo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = Date.now();

    rooms[code] = {
      ...existing,
      updatedAt: now,
      players: {
        ...existing.players,
        [demoId]: {
          id: demoId,
          name: availableName,
          avatarId: availableAvatar.id,
          joinedAt: now,
          isDemo: true,
        },
      },
      scores: {
        ...existing.scores,
        [demoId]: 0,
      },
    };
    this.writeAllRooms(rooms, code);
  }

  subscribeToRoom(
    code: string,
    onUpdate: (room: RoomState | null) => void,
  ): () => void {
    let subs = this.listeners.get(code);
    if (!subs) {
      subs = new Set();
      this.listeners.set(code, subs);
    }
    subs.add(onUpdate);

    const rooms = this.readAllRooms();
    onUpdate(rooms[code] ? normalizeRoom(rooms[code]) : null);

    return () => {
      subs?.delete(onUpdate);
      if (subs && subs.size === 0) {
        this.listeners.delete(code);
      }
    };
  }
}

let singletonService: RoomService | null = null;

export function getRoomService(): RoomService {
  if (singletonService) return singletonService;

  const db = getFirebaseDatabase();
  if (db) {
    singletonService = new FirebaseRoomService(db);
  } else {
    singletonService = new LocalRoomService();
  }

  return singletonService;
}
