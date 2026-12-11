import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Bot,
  Check,
  Clock,
  Copy,
  Crown,
  Flag,
  Gamepad2,
  Hash,
  Info,
  Layers,
  Link2,
  Moon,
  Play,
  Plus,
  RotateCcw,
  ScrollText,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Swords,
  Timer,
  Type,
  UserX,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AVATARS, getAvatarById, isAvatarTakenInRoom } from '../data/avatars';
import {
  BARA_CATEGORIES,
  BARA_DURATION_OPTIONS,
  DEFAULT_BARA_SETTINGS,
  getBaraCategoryLabel,
} from '../data/baraWords';
import {
  DEFAULT_DRAW_SETTINGS,
  DRAW_CATEGORIES,
  DRAW_DURATION_OPTIONS,
  DRAW_ROUNDS_OPTIONS,
  getDrawCategoryLabel,
} from '../data/drawWords';
import { GAMES, getGameById } from '../data/games';
import {
  DEFAULT_MEEN_SETTINGS,
  getMeenCategoryLabel,
  MEEN_CATEGORIES,
  MEEN_ROUNDS_OPTIONS,
} from '../data/meenQuestions';
import {
  DEFAULT_TELEPHONE_SETTINGS,
  TELEPHONE_DRAW_DURATION_OPTIONS,
  TELEPHONE_ROUNDS_OPTIONS,
  TELEPHONE_WRITE_DURATION_OPTIONS,
} from '../data/telephonePrompts';
import {
  DEFAULT_WYR_SETTINGS,
  getWyrCategoryLabel,
  WYR_CATEGORIES,
} from '../data/wyrQuestions';
import {
  BUILTIN_LETTER_CATEGORIES,
  DEFAULT_LETTER_SETTINGS,
  getPresetCategories,
  LETTER_PRESET_PACKS,
} from '../data/letterCategories';
import {
  DEFAULT_SNAKES_SETTINGS,
  SNAKES_SPEED_OPTIONS,
} from '../data/snakesLaddersBoard';
import {
  BANK_MAX_TURNS_OPTIONS,
  BANK_STARTING_CASH_OPTIONS,
  DEFAULT_BANK_SETTINGS,
} from '../data/bankBoard';
import { BANK_MIN_PLAYERS } from '../lib/bankEngine';
import { BARA_MIN_PLAYERS } from '../lib/baraEngine';
import {
  BOT_DIFFICULTY_OPTIONS,
  getBotDifficultyLabel,
} from '../lib/botEngine';
import { CODENAMES_MIN_PLAYERS } from '../lib/codenamesEngine';
import {
  DEFAULT_DOMINO_SETTINGS,
  DOMINO_MIN_PLAYERS,
  DOMINO_TARGET_SCORE_OPTIONS,
} from '../lib/dominoEngine';
import { DRAW_MIN_PLAYERS } from '../lib/drawEngine';
import { LETTER_MIN_PLAYERS } from '../lib/letterEngine';
import { LUDO_MIN_PLAYERS } from '../lib/ludoEngine';
import { MEEN_MIN_PLAYERS } from '../lib/meenEngine';
import { SHAYEB_MIN_PLAYERS } from '../lib/shayebEngine';
import { SNAKES_MIN_PLAYERS } from '../lib/snakesLaddersEngine';
import {
  DEFAULT_SPADES_SETTINGS,
  SPADES_MIN_PLAYERS,
  SPADES_TARGET_SCORE_OPTIONS,
} from '../lib/spadesEngine';
import { DEFAULT_IKHDAAHOM_SETTINGS } from '../data/ikhdaahomQuestions';
import { IKHDAAHOM_MIN_PLAYERS } from '../lib/ikhdaahomEngine';
import {
  computeMafiaRoleCounts,
  DEFAULT_MAFIA_SETTINGS,
  MAFIA_DAY_DURATION_OPTIONS,
  MAFIA_MAX_PLAYERS,
  MAFIA_MIN_PLAYERS,
  MAFIA_NIGHT_DURATION_OPTIONS,
} from '../lib/mafiaEngine';
import {
  DEFAULT_MEEN_ELAQRAB_SETTINGS,
  MEEN_ELAQRAB_CATEGORIES,
} from '../data/meenElaqrabQuestions';
import {
  MEEN_ELAQRAB_MAX_PLAYERS,
  MEEN_ELAQRAB_MIN_PLAYERS,
} from '../lib/meenElaqrabEngine';
import {
  DEFAULT_WHO_AM_I_SETTINGS,
  getWhoAmICategoryLabel,
  WHO_AM_I_CATEGORIES,
} from '../data/whoAmICharacters';
import {
  getSharedQuizCategoryLabel,
  SHARED_QUIZ_CATEGORIES,
} from '../data/quizCategories';
import { DEFAULT_MAZAD_SETTINGS } from '../data/mazadPrompts';
import {
  BUZZER_ANSWER_MODES,
  DEFAULT_BUZZER_SETTINGS,
  DEFAULT_TRIVIA_SETTINGS,
  getBuzzerAnswerModeLabel,
  TRIVIA_GENERAL_INFO_CATEGORIES,
} from '../data/triviaQuestions';
import { BUZZER_BELL_CATEGORIES } from '../data/bellQuestions';
import {
  DEFAULT_FLAGS_SETTINGS,
  FLAGS_ANSWER_MODES,
  FLAGS_CATEGORIES,
  getFlagsAnswerModeLabel,
  getFlagsCategoryLabel,
} from '../data/flagsData';
import {
  DEFAULT_PROVERBS_SETTINGS,
  getProverbsAnswerModeLabel,
  getProverbsCategoryLabel,
  PROVERBS_ANSWER_MODES,
  PROVERBS_CATEGORIES,
} from '../data/proverbsData';
import {
  DEFAULT_ROYAL_RUMBLE_SETTINGS,
  getRoyalRumbleCategoryLabel,
  ROYAL_RUMBLE_CATEGORIES,
} from '../data/royalRumbleData';
import {
  DEFAULT_WORD_RUSH_SETTINGS,
  getWordRushLetterModeLabel,
  getWordRushTieRuleLabel,
  WORD_RUSH_LETTER_MODES,
  WORD_RUSH_MIN_PLAYERS,
  WORD_RUSH_TIE_RULES,
} from '../data/wordRushData';
import {
  DEFAULT_REVERSED_WORDS_SETTINGS,
  getReversedWordsCategoryLabel,
  getReversedWordsLetterSpeedConfig,
  REVERSED_WORDS_CATEGORIES,
  REVERSED_WORDS_LETTER_SPEEDS,
} from '../data/reversedWordsData';
import { FLAGS_MIN_PLAYERS } from '../lib/flagsEngine';
import { PROVERBS_MIN_PLAYERS } from '../lib/proverbsEngine';
import { REVERSED_WORDS_MIN_PLAYERS } from '../lib/reversedWordsEngine';
import {
  BILLIARDS_MODES,
  BILLIARDS_PLAY_FORMATS,
  BILLIARDS_SPEED_DURATIONS,
  BILLIARDS_TURN_DURATIONS,
  DEFAULT_BILLIARDS_SETTINGS,
  getBilliardsMaxPlayers,
  getBilliardsMinPlayers,
  normalizeBilliardsSettings,
  resolveBilliardsTeamAssignments,
} from '../lib/billiardsEngine';
import { BUZZER_MIN_PLAYERS } from '../lib/buzzerEngine';
import { MAZAD_MIN_PLAYERS, MAZAD_PROOF_DURATION_SEC } from '../lib/mazadEngine';
import { TRIVIA_MIN_PLAYERS } from '../lib/triviaEngine';
import { WHO_AM_I_MIN_PLAYERS } from '../lib/whoAmIEngine';
import { TELEPHONE_MIN_PLAYERS } from '../lib/telephoneEngine';
import { WYR_MIN_PLAYERS } from '../lib/wyrEngine';
import {
  AUTO_ADVANCE_OPTIONS,
  formatAutoAdvanceSummary,
  normalizeAutoAdvanceSec,
} from '../lib/autoAdvance';
import { filterGamesByQuery } from '../lib/gameSearch';
import { sound } from '../lib/sound';
import {
  formatOfflineDurationArabic,
  getOfflineElapsedSec,
  getSyncedServerNow,
  isPlayerOffline,
} from '../services/roomService';
import { QuizRoundSettingsPanel } from './QuizRoundSettingsPanel';
import type {
  BankMaxTurnsOption,
  BankSettings,
  BankStartingCashOption,
  BaraCategoryId,
  BaraDurationMinutes,
  BaraSettings,
  BilliardsMode,
  BilliardsPlayFormat,
  BilliardsSettings,
  BilliardsSpeedDuration,
  BilliardsTeamId,
  BilliardsTurnDuration,
  BotDifficulty,
  BuzzerAnswerDurationOption,
  BuzzerAnswerMode,
  BuzzerRoundsOption,
  BuzzerSettings,
  DominoSettings,
  DominoTargetScoreOption,
  DrawCategoryId,
  DrawDurationOption,
  DrawRoundsOption,
  DrawSettings,
  FlagsAnswerMode,
  FlagsCategoryId,
  FlagsSettings,
  GameId,
  IkhdaahomBluffDurationOption,
  IkhdaahomRoundsOption,
  IkhdaahomSettings,
  IkhdaahomVoteDurationOption,
  LetterCategory,
  LetterDurationOption,
  LetterPresetPackId,
  LetterRoundsOption,
  LetterSettings,
  MafiaDayDurationOption,
  MafiaNightDurationOption,
  MafiaSettings,
  MazadRoundsOption,
  MazadSettings,
  MeenCategoryId,
  MeenElaqrabDurationOption,
  MeenElaqrabRoundsOption,
  MeenElaqrabSettings,
  MeenRoundsOption,
  MeenSettings,
  QuizDifficulty,
  Player,
  ProverbsAnswerMode,
  ProverbsCategoryId,
  ProverbsSettings,
  ReversedWordsCategoryId,
  ReversedWordsLetterSpeed,
  ReversedWordsSettings,
  RoomState,
  RoyalRumbleCategoryId,
  RoyalRumbleSettings,
  SharedQuizCategoryId,
  SnakesLaddersSettings,
  SnakesLaddersSpeed,
  SpadesSettings,
  SpadesTargetScoreOption,
  TelephoneDrawDurationOption,
  TelephoneRoundsOption,
  TelephoneSettings,
  TelephoneWriteDurationOption,
  TriviaDurationOption,
  TriviaRoundsOption,
  TriviaSettings,
  WhoAmICategoryId,
  WhoAmIDurationOption,
  WhoAmIRoundsOption,
  WhoAmISettings,
  WordRushLetterMode,
  WordRushSettings,
  WordRushTieRule,
  WyrCategoryId,
  WyrDurationOption,
  WyrRoundsOption,
  WyrSettings,
} from '../types/game';
import { BrandLogo } from './BrandLogo';
import { GameArtwork } from './GameArtwork';
import { WyrCustomQuestionForm } from './wyr/WyrCustomQuestionForm';

type LobbyCategoryFilter = 'all' | 'party' | 'quiz' | 'board';

const LOBBY_CATEGORY_FILTERS: { id: LobbyCategoryFilter; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'party', label: 'حفلة وكلام' },
  { id: 'quiz', label: 'ذكاء وتحدي' },
  { id: 'board', label: 'لوح وورق' },
];

const GAME_LOBBY_CATEGORY: Record<GameId, Exclude<LobbyCategoryFilter, 'all'>> = {
  'bara-elsalfa': 'party',
  'meen-feena': 'party',
  'draw-guess': 'party',
  telephone: 'party',
  'would-you-rather': 'party',
  ikhdaahom: 'party',
  'who-am-i': 'party',
  mafia: 'party',
  codenames: 'quiz',
  'letter-challenge': 'quiz',
  'meen-elaqrab': 'quiz',
  mazad: 'quiz',
  trivia: 'quiz',
  buzzer: 'quiz',
  flags: 'quiz',
  proverbs: 'quiz',
  'royal-rumble': 'party',
  'word-rush': 'quiz',
  'reversed-words': 'quiz',
  'snakes-ladders': 'board',
  'bank-alhaz': 'board',
  ludo: 'board',
  domino: 'board',
  shayeb: 'board',
  spades: 'board',
  billiards: 'board',
};

interface LobbyScreenProps {
  room: RoomState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  error: string | null;
  onSelectGame: (gameId: GameId) => void;
  onOpenGameGuide: (gameId: GameId) => void;
  onUpdateBaraSettings: (settings: BaraSettings) => void;
  onUpdateMeenSettings: (settings: MeenSettings) => void;
  onUpdateDrawSettings: (settings: DrawSettings) => void;
  onUpdateTelephoneSettings: (settings: TelephoneSettings) => void;
  onUpdateWyrSettings: (settings: WyrSettings) => void;
  onUpdateLetterSettings: (settings: LetterSettings) => void;
  onUpdateSnakesSettings: (settings: SnakesLaddersSettings) => void;
  onUpdateBankSettings: (settings: BankSettings) => void;
  onUpdateDominoSettings: (settings: DominoSettings) => void;
  onUpdateSpadesSettings: (settings: SpadesSettings) => void;
  onUpdateIkhdaahomSettings: (settings: IkhdaahomSettings) => void;
  onUpdateMafiaSettings: (settings: MafiaSettings) => void;
  onUpdateMeenElaqrabSettings: (settings: MeenElaqrabSettings) => void;
  onUpdateWhoAmISettings: (settings: WhoAmISettings) => void;
  onUpdateMazadSettings: (settings: MazadSettings) => void;
  onUpdateTriviaSettings: (settings: TriviaSettings) => void;
  onUpdateBuzzerSettings: (settings: BuzzerSettings) => void;
  onUpdateFlagsSettings: (settings: FlagsSettings) => void;
  onUpdateProverbsSettings: (settings: ProverbsSettings) => void;
  onUpdateRoyalRumbleSettings: (settings: RoyalRumbleSettings) => void;
  onUpdateWordRushSettings: (settings: WordRushSettings) => void;
  onUpdateReversedWordsSettings: (settings: ReversedWordsSettings) => void;
  onUpdateBilliardsSettings: (settings: BilliardsSettings) => void;
  onSetBilliardsPlayerTeam: (
    targetPlayerId: string,
    team: BilliardsTeamId | null,
  ) => void;
  onAddCustomWyrQuestion: (optionA: string, optionB: string) => Promise<boolean>;
  onStartGame: () => void;
  onKickPlayer: (targetPlayerId: string) => void;
  onBanPlayer: (targetPlayerId: string) => void;
  onTransferHost: (targetPlayerId: string) => void;
  onUpdatePlayerAvatar: (avatarId: string) => Promise<void> | void;
  onUpdateTimerEnabled: (enabled: boolean) => void;
  onResetScores: () => Promise<void> | void;
  onAddBot: (difficulty: BotDifficulty) => Promise<void> | void;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    return true;
  } catch {
    return false;
  }
}

export function LobbyScreen({
  room,
  players,
  currentPlayerId,
  isHost,
  error,
  onSelectGame,
  onOpenGameGuide,
  onUpdateBaraSettings,
  onUpdateMeenSettings,
  onUpdateDrawSettings,
  onUpdateTelephoneSettings,
  onUpdateWyrSettings,
  onUpdateLetterSettings,
  onUpdateSnakesSettings,
  onUpdateBankSettings,
  onUpdateDominoSettings,
  onUpdateSpadesSettings,
  onUpdateIkhdaahomSettings,
  onUpdateMafiaSettings,
  onUpdateMeenElaqrabSettings,
  onUpdateWhoAmISettings,
  onUpdateMazadSettings,
  onUpdateTriviaSettings,
  onUpdateBuzzerSettings,
  onUpdateFlagsSettings,
  onUpdateProverbsSettings,
  onUpdateRoyalRumbleSettings,
  onUpdateWordRushSettings,
  onUpdateReversedWordsSettings,
  onUpdateBilliardsSettings,
  onSetBilliardsPlayerTeam,
  onAddCustomWyrQuestion,
  onStartGame,
  onKickPlayer,
  onBanPlayer,
  onTransferHost,
  onUpdatePlayerAvatar,
  onUpdateTimerEnabled,
  onResetScores,
  onAddBot,
}: LobbyScreenProps) {
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [selectedBotDifficulty, setSelectedBotDifficulty] =
    useState<BotDifficulty>('medium');
  const [isAddingBot, setIsAddingBot] = useState(false);
  const [customLetterCategoryInput, setCustomLetterCategoryInput] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<LobbyCategoryFilter>('all');
  const [gameSearchOpen, setGameSearchOpen] = useState(false);
  const [gameSearchQuery, setGameSearchQuery] = useState('');
  const gameSearchInputRef = useRef<HTMLInputElement>(null);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [confirmResetScores, setConfirmResetScores] = useState(false);
  const [pendingModeration, setPendingModeration] = useState<{
    playerId: string;
    mode: 'kick' | 'ban' | 'transfer-host';
  } | null>(null);
  const [mobileActiveTab, setMobileActiveTab] = useState<'games' | 'players'>('games');
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const [presenceNowMs, setPresenceNowMs] = useState(() => getSyncedServerNow());

  const offlineHumanPlayers = useMemo(
    () =>
      players.filter(
        (p) => (!p.isBot || p.isTemporaryBot) && isPlayerOffline(p, presenceNowMs),
      ),
    [players, presenceNowMs],
  );
  const offlineHumanCount = offlineHumanPlayers.length;

  useEffect(() => {
    setPresenceNowMs(getSyncedServerNow());
    const id = window.setInterval(() => setPresenceNowMs(getSyncedServerNow()), 2000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!pendingModeration) return;
    if (!players.some((p) => p.id === pendingModeration.playerId)) {
      setPendingModeration(null);
    }
  }, [players, pendingModeration]);

  useEffect(() => {
    if (!mobileSettingsOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileSettingsOpen(false);
      }
    };
    const isMobileViewport = window.innerWidth < 768;
    const prevOverflow = document.body.style.overflow;
    if (isMobileViewport) {
      document.body.style.overflow = 'hidden';
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (isMobileViewport) {
        document.body.style.overflow = prevOverflow;
      }
    };
  }, [mobileSettingsOpen]);

  useEffect(() => {
    if (error && window.innerWidth < 768) {
      setMobileSettingsOpen(true);
    }
  }, [error]);

  const timerEnabled = room.timerEnabled !== false;
  const hasAnyScore = Object.values(room.scores ?? {}).some((s) => s > 0);
  const currentPlayerAvatarId = room.players?.[currentPlayerId]?.avatarId ?? '';

  const selectedGame = getGameById(room.selectedGameId);
  const baraSettings: BaraSettings = room.baraSettings ?? DEFAULT_BARA_SETTINGS;
  const meenSettings: MeenSettings = room.meenSettings ?? DEFAULT_MEEN_SETTINGS;
  const drawSettings: DrawSettings = room.drawSettings ?? DEFAULT_DRAW_SETTINGS;
  const telephoneSettings: TelephoneSettings =
    room.telephoneSettings ?? DEFAULT_TELEPHONE_SETTINGS;
  const wyrSettings: WyrSettings = room.wyrSettings ?? DEFAULT_WYR_SETTINGS;
  const letterSettings: LetterSettings = room.letterSettings ?? DEFAULT_LETTER_SETTINGS;
  const snakesSettings: SnakesLaddersSettings =
    room.snakesSettings ?? DEFAULT_SNAKES_SETTINGS;
  const bankSettings: BankSettings = room.bankSettings ?? DEFAULT_BANK_SETTINGS;
  const dominoSettings: DominoSettings =
    room.dominoSettings ?? DEFAULT_DOMINO_SETTINGS;
  const spadesSettings: SpadesSettings =
    room.spadesSettings ?? DEFAULT_SPADES_SETTINGS;
  const ikhdaahomSettings: IkhdaahomSettings =
    room.ikhdaahomSettings ?? DEFAULT_IKHDAAHOM_SETTINGS;
  const mafiaSettings: MafiaSettings =
    room.mafiaSettings ?? DEFAULT_MAFIA_SETTINGS;
  const meenElaqrabSettings: MeenElaqrabSettings =
    room.meenElaqrabSettings ?? DEFAULT_MEEN_ELAQRAB_SETTINGS;
  const whoAmISettings: WhoAmISettings =
    room.whoAmISettings ?? DEFAULT_WHO_AM_I_SETTINGS;
  const mazadSettings: MazadSettings =
    room.mazadSettings ?? DEFAULT_MAZAD_SETTINGS;
  const triviaSettings: TriviaSettings =
    room.triviaSettings ?? DEFAULT_TRIVIA_SETTINGS;
  const buzzerSettings: BuzzerSettings =
    room.buzzerSettings ?? DEFAULT_BUZZER_SETTINGS;
  const flagsSettings: FlagsSettings =
    room.flagsSettings ?? DEFAULT_FLAGS_SETTINGS;
  const proverbsSettings: ProverbsSettings =
    room.proverbsSettings ?? DEFAULT_PROVERBS_SETTINGS;
  const royalRumbleSettings: RoyalRumbleSettings =
    room.royalRumbleSettings ?? DEFAULT_ROYAL_RUMBLE_SETTINGS;
  const wordRushSettings: WordRushSettings =
    room.wordRushSettings ?? DEFAULT_WORD_RUSH_SETTINGS;
  const reversedWordsSettings: ReversedWordsSettings =
    room.reversedWordsSettings ?? DEFAULT_REVERSED_WORDS_SETTINGS;
  const billiardsSettings: BilliardsSettings = normalizeBilliardsSettings(
    room.billiardsSettings ?? DEFAULT_BILLIARDS_SETTINGS,
  );
  const isBaraSelected = room.selectedGameId === 'bara-elsalfa';
  const isMeenSelected = room.selectedGameId === 'meen-feena';
  const isCodenamesSelected = room.selectedGameId === 'codenames';
  const isDrawSelected = room.selectedGameId === 'draw-guess';
  const isTelephoneSelected = room.selectedGameId === 'telephone';
  const isWyrSelected = room.selectedGameId === 'would-you-rather';
  const isLetterSelected = room.selectedGameId === 'letter-challenge';
  const isSnakesSelected = room.selectedGameId === 'snakes-ladders';
  const isBankSelected = room.selectedGameId === 'bank-alhaz';
  const isLudoSelected = room.selectedGameId === 'ludo';
  const isDominoSelected = room.selectedGameId === 'domino';
  const isShayebSelected = room.selectedGameId === 'shayeb';
  const isSpadesSelected = room.selectedGameId === 'spades';
  const isIkhdaahomSelected = room.selectedGameId === 'ikhdaahom';
  const isMafiaSelected = room.selectedGameId === 'mafia';
  const isMeenElaqrabSelected = room.selectedGameId === 'meen-elaqrab';
  const isWhoAmISelected = room.selectedGameId === 'who-am-i';
  const isMazadSelected = room.selectedGameId === 'mazad';
  const isTriviaSelected = room.selectedGameId === 'trivia';
  const isBuzzerSelected = room.selectedGameId === 'buzzer';
  const isFlagsSelected = room.selectedGameId === 'flags';
  const isProverbsSelected = room.selectedGameId === 'proverbs';
  const isRoyalRumbleSelected = room.selectedGameId === 'royal-rumble';
  const isWordRushSelected = room.selectedGameId === 'word-rush';
  const isReversedWordsSelected = room.selectedGameId === 'reversed-words';
  const isBilliardsSelected = room.selectedGameId === 'billiards';
  const billiardsTeamResolution = useMemo(
    () =>
      resolveBilliardsTeamAssignments(
        players,
        billiardsSettings.teamAssignments,
      ),
    [players, billiardsSettings.teamAssignments],
  );
  const requiredMinPlayers = isBaraSelected
    ? BARA_MIN_PLAYERS
    : isMeenSelected
      ? MEEN_MIN_PLAYERS
      : isCodenamesSelected
        ? CODENAMES_MIN_PLAYERS
        : isDrawSelected
          ? DRAW_MIN_PLAYERS
          : isTelephoneSelected
            ? TELEPHONE_MIN_PLAYERS
            : isWyrSelected
              ? WYR_MIN_PLAYERS
              : isLetterSelected
                ? LETTER_MIN_PLAYERS
                : isSnakesSelected
                  ? SNAKES_MIN_PLAYERS
                  : isBankSelected
                    ? BANK_MIN_PLAYERS
                    : isLudoSelected
                      ? LUDO_MIN_PLAYERS
                      : isDominoSelected
                        ? DOMINO_MIN_PLAYERS
                        : isShayebSelected
                          ? SHAYEB_MIN_PLAYERS
                          : isSpadesSelected
                            ? SPADES_MIN_PLAYERS
                            : isIkhdaahomSelected
                              ? IKHDAAHOM_MIN_PLAYERS
                              : isMafiaSelected
                                ? MAFIA_MIN_PLAYERS
                                : isMeenElaqrabSelected
                                  ? MEEN_ELAQRAB_MIN_PLAYERS
                                  : isWhoAmISelected
                                    ? WHO_AM_I_MIN_PLAYERS
                                    : isMazadSelected
                                      ? MAZAD_MIN_PLAYERS
                                      : isTriviaSelected
                                        ? TRIVIA_MIN_PLAYERS
                                        : isBuzzerSelected
                                          ? BUZZER_MIN_PLAYERS
                                          : isFlagsSelected
                                            ? FLAGS_MIN_PLAYERS
                                            : isProverbsSelected
                                              ? PROVERBS_MIN_PLAYERS
                                              : isRoyalRumbleSelected
                                                ? 2
                                                : isWordRushSelected
                                                  ? WORD_RUSH_MIN_PLAYERS
                                                  : isReversedWordsSelected
                                                    ? REVERSED_WORDS_MIN_PLAYERS
                                                    : isBilliardsSelected
                                                      ? getBilliardsMinPlayers(billiardsSettings)
                                                      : 1;
  const maxPlayersForSelectedGame = isBilliardsSelected
    ? getBilliardsMaxPlayers(billiardsSettings)
    : MEEN_ELAQRAB_MAX_PLAYERS;
  const readyPlayersCount = Math.max(0, players.length - offlineHumanCount);
  const needsMorePlayers =
    (isBaraSelected ||
      isMeenSelected ||
      isCodenamesSelected ||
      isDrawSelected ||
      isTelephoneSelected ||
      isWyrSelected ||
      isLetterSelected ||
      isSnakesSelected ||
      isBankSelected ||
      isLudoSelected ||
      isDominoSelected ||
      isShayebSelected ||
      isSpadesSelected ||
      isIkhdaahomSelected ||
      isMafiaSelected ||
      isMeenElaqrabSelected ||
      isWhoAmISelected ||
      isMazadSelected ||
      isTriviaSelected ||
      isBuzzerSelected ||
      isFlagsSelected ||
      isProverbsSelected ||
      isRoyalRumbleSelected ||
      isWordRushSelected ||
      isReversedWordsSelected ||
      isBilliardsSelected) &&
    readyPlayersCount < requiredMinPlayers;
  const exceedsMaxPlayers =
    isBilliardsSelected && readyPlayersCount > maxPlayersForSelectedGame;

  const handleCopyCode = async () => {
    const ok = await copyToClipboard(room.code);
    if (ok) {
      sound.copy();
      setCopiedType('code');
      window.setTimeout(() => setCopiedType((cur) => (cur === 'code' ? null : cur)), 2000);
    }
  };

  const handleCopyInviteLink = async () => {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = `room=${room.code}`;
    const ok = await copyToClipboard(url.toString());
    if (ok) {
      sound.copy();
      setCopiedType('link');
      window.setTimeout(() => setCopiedType((cur) => (cur === 'link' ? null : cur)), 2000);
    }
  };

  const handleCategoryChange = (category: BaraCategoryId) => {
    if (!isHost) return;
    onUpdateBaraSettings({ ...baraSettings, category });
  };

  const handleDurationChange = (discussionMinutes: BaraDurationMinutes) => {
    if (!isHost) return;
    onUpdateBaraSettings({ ...baraSettings, discussionMinutes });
  };

  const handleMeenCategoryChange = (category: MeenCategoryId) => {
    if (!isHost) return;
    onUpdateMeenSettings({ ...meenSettings, category });
  };

  const handleMeenRoundsChange = (totalRounds: MeenRoundsOption) => {
    if (!isHost) return;
    onUpdateMeenSettings({ ...meenSettings, totalRounds });
  };

  const handleMeenAutoAdvanceChange = (autoAdvanceSec: number) => {
    if (!isHost) return;
    onUpdateMeenSettings({
      ...meenSettings,
      autoAdvanceSec: normalizeAutoAdvanceSec(autoAdvanceSec),
    });
  };

  const handleDrawCategoryChange = (category: DrawCategoryId) => {
    if (!isHost) return;
    onUpdateDrawSettings({ ...drawSettings, category });
  };

  const handleDrawRoundsChange = (roundsPerPlayer: DrawRoundsOption) => {
    if (!isHost) return;
    onUpdateDrawSettings({ ...drawSettings, roundsPerPlayer });
  };

  const handleDrawDurationChange = (drawDurationSec: DrawDurationOption) => {
    if (!isHost) return;
    onUpdateDrawSettings({ ...drawSettings, drawDurationSec });
  };

  const handleTelephoneRoundsChange = (totalRounds: TelephoneRoundsOption) => {
    if (!isHost) return;
    onUpdateTelephoneSettings({ ...telephoneSettings, totalRounds });
  };

  const handleTelephoneWriteDurationChange = (
    writeDurationSec: TelephoneWriteDurationOption,
  ) => {
    if (!isHost) return;
    onUpdateTelephoneSettings({ ...telephoneSettings, writeDurationSec });
  };

  const handleTelephoneDrawDurationChange = (
    drawDurationSec: TelephoneDrawDurationOption,
  ) => {
    if (!isHost) return;
    onUpdateTelephoneSettings({ ...telephoneSettings, drawDurationSec });
  };

  const handleWyrCategoryChange = (category: WyrCategoryId) => {
    if (!isHost) return;
    onUpdateWyrSettings({ ...wyrSettings, category });
  };

  const handleWyrRoundsChange = (totalRounds: WyrRoundsOption) => {
    if (!isHost) return;
    onUpdateWyrSettings({ ...wyrSettings, totalRounds });
  };

  const handleWyrDurationChange = (votingDurationSec: WyrDurationOption) => {
    if (!isHost) return;
    onUpdateWyrSettings({ ...wyrSettings, votingDurationSec });
  };

  const handleWyrSpeedBonusChange = (speedBonus: boolean) => {
    if (!isHost) return;
    onUpdateWyrSettings({ ...wyrSettings, speedBonus });
  };

  const handleWyrAutoAdvanceChange = (autoAdvanceSec: number) => {
    if (!isHost) return;
    onUpdateWyrSettings({
      ...wyrSettings,
      autoAdvanceSec: normalizeAutoAdvanceSec(autoAdvanceSec),
    });
  };

  const handleLetterRoundsChange = (totalRounds: LetterRoundsOption) => {
    if (!isHost) return;
    onUpdateLetterSettings({ ...letterSettings, totalRounds });
  };

  const handleLetterDurationChange = (durationSec: LetterDurationOption) => {
    if (!isHost) return;
    onUpdateLetterSettings({ ...letterSettings, durationSec });
  };

  const handleLetterSpeedBonusChange = (speedBonus: boolean) => {
    if (!isHost) return;
    onUpdateLetterSettings({ ...letterSettings, speedBonus });
  };

  const handleLetterPackSelect = (packId: LetterPresetPackId) => {
    if (!isHost) return;
    onUpdateLetterSettings({
      ...letterSettings,
      categories: getPresetCategories(packId),
    });
  };

  const handleToggleLetterBuiltinCategory = (cat: LetterCategory) => {
    if (!isHost) return;
    const exists = letterSettings.categories.some((c) => c.id === cat.id);
    if (exists) {
      if (letterSettings.categories.length <= 3) return;
      onUpdateLetterSettings({
        ...letterSettings,
        categories: letterSettings.categories.filter((c) => c.id !== cat.id),
      });
    } else {
      if (letterSettings.categories.length >= 8) return;
      onUpdateLetterSettings({
        ...letterSettings,
        categories: [...letterSettings.categories, cat],
      });
    }
  };

  const handleAddCustomLetterCategory = () => {
    if (!isHost) return;
    const label = customLetterCategoryInput.trim().slice(0, 22);
    if (label.length < 2 || letterSettings.categories.length >= 8) return;
    const alreadyExists = letterSettings.categories.some((c) => c.label === label);
    if (alreadyExists) {
      setCustomLetterCategoryInput('');
      return;
    }
    const customCat: LetterCategory = {
      id: `custom_${Date.now().toString(36)}`,
      label,
      isCustom: true,
    };
    onUpdateLetterSettings({
      ...letterSettings,
      categories: [...letterSettings.categories, customCat],
    });
    setCustomLetterCategoryInput('');
  };

  const handleRemoveCustomLetterCategory = (catId: string) => {
    if (!isHost || letterSettings.categories.length <= 3) return;
    onUpdateLetterSettings({
      ...letterSettings,
      categories: letterSettings.categories.filter((c) => c.id !== catId),
    });
  };

  const handleSnakesSpeedChange = (speed: SnakesLaddersSpeed) => {
    if (!isHost) return;
    onUpdateSnakesSettings({ ...snakesSettings, speed });
  };

  const handleSnakesExactFinishChange = (exactFinish: boolean) => {
    if (!isHost) return;
    onUpdateSnakesSettings({ ...snakesSettings, exactFinish });
  };

  const handleBankStartingCashChange = (startingCash: BankStartingCashOption) => {
    if (!isHost) return;
    onUpdateBankSettings({ ...bankSettings, startingCash });
  };

  const handleBankMaxTurnsChange = (maxTurns: BankMaxTurnsOption) => {
    if (!isHost) return;
    onUpdateBankSettings({ ...bankSettings, maxTurns });
  };

  const handleDominoTargetScoreChange = (targetScore: DominoTargetScoreOption) => {
    if (!isHost) return;
    onUpdateDominoSettings({ ...dominoSettings, targetScore });
  };

  const handleDominoPartnerModeChange = (partnerMode: boolean) => {
    if (!isHost) return;
    onUpdateDominoSettings({ ...dominoSettings, partnerMode });
  };

  const handleSpadesTargetScoreChange = (targetScore: SpadesTargetScoreOption) => {
    if (!isHost) return;
    onUpdateSpadesSettings({ ...spadesSettings, targetScore });
  };

  const handleIkhdaahomCategoryChange = (category: SharedQuizCategoryId) => {
    if (!isHost) return;
    onUpdateIkhdaahomSettings({ ...ikhdaahomSettings, category });
  };

  const handleIkhdaahomRoundsChange = (totalRounds: IkhdaahomRoundsOption) => {
    if (!isHost) return;
    onUpdateIkhdaahomSettings({ ...ikhdaahomSettings, totalRounds });
  };

  const handleIkhdaahomBluffDurationChange = (
    bluffDurationSec: IkhdaahomBluffDurationOption,
  ) => {
    if (!isHost) return;
    onUpdateIkhdaahomSettings({ ...ikhdaahomSettings, bluffDurationSec });
  };

  const handleIkhdaahomVoteDurationChange = (
    voteDurationSec: IkhdaahomVoteDurationOption,
  ) => {
    if (!isHost) return;
    onUpdateIkhdaahomSettings({ ...ikhdaahomSettings, voteDurationSec });
  };

  const handleIkhdaahomSpeedBonusChange = (speedBonus: boolean) => {
    if (!isHost) return;
    onUpdateIkhdaahomSettings({ ...ikhdaahomSettings, speedBonus });
  };

  const handleIkhdaahomAutoAdvanceChange = (autoAdvanceSec: number) => {
    if (!isHost) return;
    onUpdateIkhdaahomSettings({
      ...ikhdaahomSettings,
      autoAdvanceSec: normalizeAutoAdvanceSec(autoAdvanceSec),
    });
  };

  const handleMafiaNightDurationChange = (
    nightDurationSec: MafiaNightDurationOption,
  ) => {
    if (!isHost) return;
    onUpdateMafiaSettings({ ...mafiaSettings, nightDurationSec });
  };

  const handleMafiaDayDurationChange = (
    dayDurationSec: MafiaDayDurationOption,
  ) => {
    if (!isHost) return;
    onUpdateMafiaSettings({ ...mafiaSettings, dayDurationSec });
  };

  const handleMafiaSelfHealToggle = (doctorCanSelfHeal: boolean) => {
    if (!isHost) return;
    onUpdateMafiaSettings({ ...mafiaSettings, doctorCanSelfHeal });
  };

  const handleMeenElaqrabCategoryChange = (category: SharedQuizCategoryId) => {
    if (!isHost) return;
    onUpdateMeenElaqrabSettings({ ...meenElaqrabSettings, category });
  };

  const handleMeenElaqrabDifficultyChange = (difficulty: QuizDifficulty) => {
    if (!isHost) return;
    onUpdateMeenElaqrabSettings({ ...meenElaqrabSettings, difficulty });
  };

  const handleMeenElaqrabRoundsChange = (totalRounds: MeenElaqrabRoundsOption) => {
    if (!isHost) return;
    onUpdateMeenElaqrabSettings({ ...meenElaqrabSettings, totalRounds });
  };

  const handleMeenElaqrabDurationChange = (
    guessDurationSec: MeenElaqrabDurationOption,
  ) => {
    if (!isHost) return;
    onUpdateMeenElaqrabSettings({ ...meenElaqrabSettings, guessDurationSec });
  };

  const handleMeenElaqrabSpeedBonusChange = (speedBonus: boolean) => {
    if (!isHost) return;
    onUpdateMeenElaqrabSettings({ ...meenElaqrabSettings, speedBonus });
  };

  const handleMeenElaqrabAutoAdvanceChange = (autoAdvanceSec: number) => {
    if (!isHost) return;
    onUpdateMeenElaqrabSettings({
      ...meenElaqrabSettings,
      autoAdvanceSec: normalizeAutoAdvanceSec(autoAdvanceSec),
    });
  };

  const handleWhoAmICategoryChange = (category: WhoAmICategoryId) => {
    if (!isHost) return;
    onUpdateWhoAmISettings({ ...whoAmISettings, category });
  };

  const handleWhoAmIDifficultyChange = (difficulty: QuizDifficulty) => {
    if (!isHost) return;
    onUpdateWhoAmISettings({ ...whoAmISettings, difficulty });
  };

  const handleWhoAmIRoundsChange = (roundsPerPlayer: WhoAmIRoundsOption) => {
    if (!isHost) return;
    onUpdateWhoAmISettings({ ...whoAmISettings, roundsPerPlayer });
  };

  const handleWhoAmISpeedBonusChange = (speedBonus: boolean) => {
    if (!isHost) return;
    onUpdateWhoAmISettings({ ...whoAmISettings, speedBonus });
  };

  const handleWhoAmIAutoAdvanceChange = (autoAdvanceSec: number) => {
    if (!isHost) return;
    onUpdateWhoAmISettings({
      ...whoAmISettings,
      autoAdvanceSec: normalizeAutoAdvanceSec(autoAdvanceSec),
    });
  };

  const handleMazadCategoryChange = (category: SharedQuizCategoryId) => {
    if (!isHost) return;
    onUpdateMazadSettings({ ...mazadSettings, category });
  };

  const handleMazadRoundsChange = (totalRounds: MazadRoundsOption) => {
    if (!isHost) return;
    onUpdateMazadSettings({ ...mazadSettings, totalRounds });
  };

  const handleMazadProofDurationChange = (proofDurationSec: number) => {
    if (!isHost) return;
    onUpdateMazadSettings({ ...mazadSettings, proofDurationSec });
  };

  const handleMazadSpeedBonusChange = (speedBonus: boolean) => {
    if (!isHost) return;
    onUpdateMazadSettings({ ...mazadSettings, speedBonus });
  };

  const handleMazadAutoAdvanceChange = (autoAdvanceSec: number) => {
    if (!isHost) return;
    onUpdateMazadSettings({
      ...mazadSettings,
      autoAdvanceSec: normalizeAutoAdvanceSec(autoAdvanceSec),
    });
  };

  const handleTriviaCategoryChange = (category: SharedQuizCategoryId) => {
    if (!isHost) return;
    onUpdateTriviaSettings({ ...triviaSettings, category });
  };

  const handleTriviaDifficultyChange = (difficulty: QuizDifficulty) => {
    if (!isHost) return;
    onUpdateTriviaSettings({ ...triviaSettings, difficulty });
  };

  const handleTriviaRoundsChange = (totalRounds: TriviaRoundsOption) => {
    if (!isHost) return;
    onUpdateTriviaSettings({ ...triviaSettings, totalRounds });
  };

  const handleTriviaDurationChange = (questionDurationSec: TriviaDurationOption) => {
    if (!isHost) return;
    onUpdateTriviaSettings({ ...triviaSettings, questionDurationSec });
  };

  const handleTriviaSpeedBonusChange = (speedBonus: boolean) => {
    if (!isHost) return;
    onUpdateTriviaSettings({ ...triviaSettings, speedBonus });
  };

  const handleTriviaAutoAdvanceChange = (autoAdvanceSec: number) => {
    if (!isHost) return;
    onUpdateTriviaSettings({
      ...triviaSettings,
      autoAdvanceSec: normalizeAutoAdvanceSec(autoAdvanceSec),
    });
  };

  const handleBuzzerCategoryChange = (category: SharedQuizCategoryId) => {
    if (!isHost) return;
    onUpdateBuzzerSettings({ ...buzzerSettings, category });
  };

  const handleBuzzerDifficultyChange = (difficulty: QuizDifficulty) => {
    if (!isHost) return;
    onUpdateBuzzerSettings({ ...buzzerSettings, difficulty });
  };

  const handleBuzzerRoundsChange = (totalRounds: BuzzerRoundsOption) => {
    if (!isHost) return;
    onUpdateBuzzerSettings({ ...buzzerSettings, totalRounds });
  };

  const handleBuzzerDurationChange = (
    answerDurationSec: BuzzerAnswerDurationOption,
  ) => {
    if (!isHost) return;
    onUpdateBuzzerSettings({ ...buzzerSettings, answerDurationSec });
  };

  const handleBuzzerSpeedBonusChange = (speedBonus: boolean) => {
    if (!isHost) return;
    onUpdateBuzzerSettings({ ...buzzerSettings, speedBonus });
  };

  const handleBuzzerAutoAdvanceChange = (autoAdvanceSec: number) => {
    if (!isHost) return;
    onUpdateBuzzerSettings({
      ...buzzerSettings,
      autoAdvanceSec: normalizeAutoAdvanceSec(autoAdvanceSec),
    });
  };

  const handleBuzzerAnswerModeChange = (answerMode: BuzzerAnswerMode) => {
    if (!isHost) return;
    onUpdateBuzzerSettings({ ...buzzerSettings, answerMode });
  };

  const handleFlagsCategoryChange = (category: FlagsCategoryId) => {
    if (!isHost) return;
    onUpdateFlagsSettings({ ...flagsSettings, category });
  };

  const handleFlagsDifficultyChange = (difficulty: QuizDifficulty) => {
    if (!isHost) return;
    onUpdateFlagsSettings({ ...flagsSettings, difficulty });
  };

  const handleFlagsAnswerModeChange = (answerMode: FlagsAnswerMode) => {
    if (!isHost) return;
    onUpdateFlagsSettings({ ...flagsSettings, answerMode });
  };

  const handleFlagsRoundsChange = (totalRounds: number) => {
    if (!isHost) return;
    onUpdateFlagsSettings({ ...flagsSettings, totalRounds });
  };

  const handleFlagsDurationChange = (questionDurationSec: number) => {
    if (!isHost) return;
    onUpdateFlagsSettings({ ...flagsSettings, questionDurationSec });
  };

  const handleFlagsSpeedBonusChange = (speedBonus: boolean) => {
    if (!isHost) return;
    onUpdateFlagsSettings({ ...flagsSettings, speedBonus });
  };

  const handleFlagsAutoAdvanceChange = (autoAdvanceSec: number) => {
    if (!isHost) return;
    onUpdateFlagsSettings({
      ...flagsSettings,
      autoAdvanceSec: normalizeAutoAdvanceSec(autoAdvanceSec),
    });
  };

  const handleProverbsCategoryChange = (category: ProverbsCategoryId) => {
    if (!isHost) return;
    onUpdateProverbsSettings({ ...proverbsSettings, category });
  };

  const handleProverbsDifficultyChange = (difficulty: QuizDifficulty) => {
    if (!isHost) return;
    onUpdateProverbsSettings({ ...proverbsSettings, difficulty });
  };

  const handleProverbsAnswerModeChange = (answerMode: ProverbsAnswerMode) => {
    if (!isHost) return;
    onUpdateProverbsSettings({ ...proverbsSettings, answerMode });
  };

  const handleProverbsRoundsChange = (totalRounds: number) => {
    if (!isHost) return;
    onUpdateProverbsSettings({ ...proverbsSettings, totalRounds });
  };

  const handleProverbsDurationChange = (questionDurationSec: number) => {
    if (!isHost) return;
    onUpdateProverbsSettings({ ...proverbsSettings, questionDurationSec });
  };

  const handleProverbsSpeedBonusChange = (speedBonus: boolean) => {
    if (!isHost) return;
    onUpdateProverbsSettings({ ...proverbsSettings, speedBonus });
  };

  const handleProverbsAutoAdvanceChange = (autoAdvanceSec: number) => {
    if (!isHost) return;
    onUpdateProverbsSettings({
      ...proverbsSettings,
      autoAdvanceSec: normalizeAutoAdvanceSec(autoAdvanceSec),
    });
  };

  const handleRoyalRumbleCategoryChange = (category: RoyalRumbleCategoryId) => {
    if (!isHost) return;
    onUpdateRoyalRumbleSettings({ ...royalRumbleSettings, category });
  };

  const handleRoyalRumbleRoundsChange = (totalRounds: number) => {
    if (!isHost) return;
    onUpdateRoyalRumbleSettings({
      ...royalRumbleSettings,
      totalRounds: Math.min(25, Math.max(3, Math.round(totalRounds))),
    });
  };

  const handleRoyalRumbleDurationChange = (roundDurationSec: number) => {
    if (!isHost) return;
    onUpdateRoyalRumbleSettings({
      ...royalRumbleSettings,
      roundDurationSec: roundDurationSec <= 0 ? 0 : Math.min(120, Math.max(10, Math.round(roundDurationSec))),
    });
  };

  const handleWordRushLetterModeChange = (letterMode: WordRushLetterMode) => {
    if (!isHost) return;
    onUpdateWordRushSettings({ ...wordRushSettings, letterMode });
  };

  const handleWordRushTieRuleChange = (tieRule: WordRushTieRule) => {
    if (!isHost) return;
    onUpdateWordRushSettings({ ...wordRushSettings, tieRule });
  };

  const handleWordRushRoundsChange = (totalRounds: number) => {
    if (!isHost) return;
    onUpdateWordRushSettings({
      ...wordRushSettings,
      totalRounds: Math.min(20, Math.max(2, Math.round(totalRounds))),
    });
  };

  const handleWordRushDurationChange = (roundDurationSec: number) => {
    if (!isHost) return;
    onUpdateWordRushSettings({
      ...wordRushSettings,
      roundDurationSec: Math.min(120, Math.max(15, Math.round(roundDurationSec))),
    });
  };

  const handleReversedWordsCategoryChange = (category: ReversedWordsCategoryId) => {
    if (!isHost) return;
    onUpdateReversedWordsSettings({ ...reversedWordsSettings, category });
  };

  const handleReversedWordsDifficultyChange = (difficulty: QuizDifficulty) => {
    if (!isHost) return;
    onUpdateReversedWordsSettings({ ...reversedWordsSettings, difficulty });
  };

  const handleReversedWordsLetterSpeedChange = (
    letterSpeed: ReversedWordsLetterSpeed,
  ) => {
    if (!isHost) return;
    onUpdateReversedWordsSettings({ ...reversedWordsSettings, letterSpeed });
  };

  const handleReversedWordsRoundsChange = (totalRounds: number) => {
    if (!isHost) return;
    onUpdateReversedWordsSettings({ ...reversedWordsSettings, totalRounds });
  };

  const handleReversedWordsDurationChange = (questionDurationSec: number) => {
    if (!isHost) return;
    onUpdateReversedWordsSettings({ ...reversedWordsSettings, questionDurationSec });
  };

  const handleReversedWordsAutoAdvanceChange = (autoAdvanceSec: number) => {
    if (!isHost) return;
    onUpdateReversedWordsSettings({
      ...reversedWordsSettings,
      autoAdvanceSec: normalizeAutoAdvanceSec(autoAdvanceSec),
    });
  };

  const handleBilliardsModeChange = (mode: BilliardsMode) => {
    if (!isHost) return;
    onUpdateBilliardsSettings({ ...billiardsSettings, mode });
  };

  const handleBilliardsPlayFormatChange = (playFormat: BilliardsPlayFormat) => {
    if (!isHost) return;
    onUpdateBilliardsSettings({ ...billiardsSettings, playFormat });
  };

  const handleBilliardsSpeedDurationChange = (
    speedDurationSec: BilliardsSpeedDuration,
  ) => {
    if (!isHost) return;
    onUpdateBilliardsSettings({ ...billiardsSettings, speedDurationSec });
  };

  const handleBilliardsTurnDurationChange = (
    turnDurationSec: BilliardsTurnDuration,
  ) => {
    if (!isHost) return;
    onUpdateBilliardsSettings({ ...billiardsSettings, turnDurationSec });
  };

  const handleWhoAmIDurationChange = (turnDurationSec: WhoAmIDurationOption) => {
    if (!isHost) return;
    onUpdateWhoAmISettings({ ...whoAmISettings, turnDurationSec });
  };

  const handleAddBotClick = async () => {
    if (!isHost || players.length >= maxPlayersForSelectedGame || isAddingBot) return;
    setIsAddingBot(true);
    try {
      await onAddBot(selectedBotDifficulty);
    } finally {
      setIsAddingBot(false);
    }
  };

  const handleFillBotsForGame = async () => {
    if (!isHost || isAddingBot) return;
    const targetCount = isBilliardsSelected
      ? getBilliardsMinPlayers(billiardsSettings)
      : isCodenamesSelected || isLudoSelected || isDominoSelected || isSpadesSelected
        ? 4
        : Math.max(requiredMinPlayers, 3);
    const needed = Math.min(
      maxPlayersForSelectedGame - players.length,
      Math.max(0, targetCount - players.length),
    );
    if (needed <= 0) return;
    setIsAddingBot(true);
    try {
      for (let i = 0; i < needed; i++) {
        await onAddBot(selectedBotDifficulty);
      }
    } finally {
      setIsAddingBot(false);
    }
  };

  const selectedDifficultyOption =
    BOT_DIFFICULTY_OPTIONS.find((opt) => opt.id === selectedBotDifficulty) ??
    BOT_DIFFICULTY_OPTIONS[1];

  const categoryFilteredGames = useMemo(
    () =>
      categoryFilter === 'all'
        ? GAMES
        : GAMES.filter((g) => GAME_LOBBY_CATEGORY[g.id] === categoryFilter),
    [categoryFilter],
  );

  const filteredGames = useMemo(
    () => filterGamesByQuery(categoryFilteredGames, gameSearchQuery),
    [categoryFilteredGames, gameSearchQuery],
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-[1440px] mx-auto px-3 sm:px-6 pt-3 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:pt-6 md:pb-6 space-y-3 sm:space-y-5"
    >
      {/* Compact Top Room Code & Invite Strip */}
      <section
        aria-label="معلومات الغرفة ومشاركتها"
        className="rounded-2xl sm:rounded-3xl bg-[#15171E] border border-white/[0.08] px-3 py-2.5 sm:px-5 lg:px-6 sm:py-4 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 min-w-0"
      >
        <div className="flex items-center justify-between sm:justify-start gap-2.5 sm:gap-3 flex-wrap min-w-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <BrandLogo size="xs" showWordmark={false} />
            <span className="text-xs font-semibold text-zinc-400 whitespace-nowrap">
              كود الغرفة
            </span>
            <span
              dir="ltr"
              className="font-mono text-lg sm:text-2xl lg:text-3xl font-bold tracking-[0.22em] sm:tracking-[0.24em] text-white tabular-nums select-all"
            >
              {room.code}
            </span>
          </div>
          <span className="hidden lg:inline text-xs text-zinc-400 truncate">
            شارك الكود أو الرابط مع أصحابك للانضمام
          </span>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto min-w-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleCopyCode}
            className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 rounded-xl bg-[#0F1117] border border-white/10 hover:border-red-500/45 text-zinc-100 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
          >
            {copiedType === 'code' ? (
              <>
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-emerald-300">تم نسخ الكود</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-red-400 shrink-0" />
                <span>نسخ الكود</span>
              </>
            )}
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleCopyInviteLink}
            className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 rounded-xl bg-[#C81E2B]/16 border border-[#E12D39]/40 hover:bg-[#C81E2B]/26 text-red-200 hover:text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
          >
            {copiedType === 'link' ? (
              <>
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-emerald-300">تم نسخ الرابط</span>
              </>
            ) : (
              <>
                <Link2 className="w-4 h-4 text-red-300 shrink-0" />
                <span>نسخ رابط الدعوة</span>
              </>
            )}
          </motion.button>
        </div>
      </section>

      {/* Mobile-Only Quick Switcher: Games / Players / Settings */}
      <nav
        aria-label="التنقل السريع داخل اللوبي"
        className="md:hidden grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#15171E] border border-white/[0.08]"
      >
        <button
          type="button"
          onClick={() => {
            sound.click();
            setMobileSettingsOpen(false);
            setMobileActiveTab('games');
          }}
          className={`min-h-[42px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
            mobileActiveTab === 'games' && !mobileSettingsOpen
              ? 'bg-[#C81E2B] text-white shadow-sm shadow-[#C81E2B]/30'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Gamepad2 className="w-4 h-4 shrink-0" />
          <span>الألعاب</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.click();
            setMobileSettingsOpen(false);
            setMobileActiveTab('players');
          }}
          className={`min-h-[42px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
            mobileActiveTab === 'players' && !mobileSettingsOpen
              ? 'bg-[#C81E2B] text-white shadow-sm shadow-[#C81E2B]/30'
              : offlineHumanCount > 0
                ? 'text-rose-200 bg-rose-500/10'
                : 'text-slate-300 hover:text-white'
          }`}
        >
          {offlineHumanCount > 0 ? (
            <WifiOff className="w-3.5 h-3.5 text-rose-300 shrink-0" />
          ) : (
            <Users className="w-4 h-4 shrink-0" />
          )}
          <span className="tabular-nums">اللاعبون ({players.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.click();
            setMobileSettingsOpen(true);
          }}
          className={`min-h-[42px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
            mobileSettingsOpen
              ? 'bg-[#C81E2B] text-white shadow-sm shadow-[#C81E2B]/30'
              : 'text-slate-200 hover:text-white bg-white/[0.04]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0 text-red-400" />
          <span>الإعدادات</span>
        </button>
      </nav>

      {/* Main 2-Column Lobby Workspace: Sticky Right Settings/Launch Panel (order-1) + Left Catalog/Players (order-2) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 items-start">
        {/* Left Main Workspace in RTL (order-2): Compact Players Bar + Compact Filtered Games Grid */}
        <div className="order-2 md:col-span-7 lg:col-span-8 space-y-4 sm:space-y-5 min-w-0">
          {/* Compact Players + Quick Bot Adder */}
          <section
            aria-label="اللاعبون في الغرفة"
            className={`${
              mobileActiveTab === 'players' ? 'block' : 'hidden'
            } md:block rounded-2xl sm:rounded-3xl bg-[#15171E] border border-white/[0.08] p-3.5 sm:p-5 space-y-3.5 min-w-0 overflow-hidden`}
          >
            {/* Row 1: Players Count + Personal/Score Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Users className="w-4 h-4 sm:w-5 sm:h-5 text-red-400 shrink-0" />
                <h2 className="font-display font-bold text-base sm:text-lg text-white whitespace-nowrap">
                  اللاعبون
                </h2>
                <span className="text-xs font-bold text-slate-400 tabular-nums whitespace-nowrap">
                  ({players.length} / {maxPlayersForSelectedGame})
                </span>
                {offlineHumanCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-500/12 border border-rose-400/30 text-[11px] font-bold text-rose-300 tabular-nums whitespace-nowrap">
                    <WifiOff className="w-3 h-3 shrink-0" />
                    <span>{offlineHumanCount} غير متصل</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    setAvatarPickerOpen((prev) => !prev);
                  }}
                  className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                    avatarPickerOpen
                      ? 'bg-[#C81E2B]/20 border-[#E12D39] text-red-200'
                      : 'bg-[#0F1117] border-white/10 hover:border-red-500/45 text-slate-200'
                  }`}
                >
                  <span>تغيير شخصيتي</span>
                </button>

                {isHost && hasAnyScore && !confirmResetScores && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.click();
                      setConfirmResetScores(true);
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-[#0F1117] border border-white/10 hover:border-rose-400/45 text-rose-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>تصفير النقاط</span>
                  </button>
                )}

                {isHost && hasAnyScore && confirmResetScores && (
                  <div className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/15 border border-rose-400/35 px-2.5 py-1 shrink-0">
                    <span className="text-[11px] font-bold text-rose-200 whitespace-nowrap">
                      تصفير النقاط؟
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        setConfirmResetScores(false);
                        await onResetScores();
                      }}
                      className="min-h-[28px] px-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors"
                    >
                      تأكيد
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetScores(false)}
                      className="min-h-[28px] px-2 rounded-lg bg-[#0F1117] text-slate-300 hover:text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors"
                    >
                      إلغاء
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Row 2: Host Bot Controls Bar (Wraps cleanly without overflow on tablet & mobile) */}
            {isHost && (
              <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5 min-w-0">
                <div
                  className="grid grid-cols-3 items-center rounded-xl bg-[#0F1117] border border-white/[0.08] p-1 gap-1 flex-1 min-w-[180px] lg:flex-initial"
                  role="radiogroup"
                  aria-label="اختيار مستوى البوت"
                >
                  {BOT_DIFFICULTY_OPTIONS.map((option) => {
                    const active = selectedBotDifficulty === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          sound.click();
                          setSelectedBotDifficulty(option.id);
                        }}
                        className={`min-w-0 min-h-[32px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#C81E2B]/22 text-red-200 font-bold'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={players.length >= maxPlayersForSelectedGame || isAddingBot}
                  onClick={handleAddBotClick}
                  className="flex-1 lg:flex-initial min-w-0 max-w-full min-h-[38px] px-3.5 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:bg-zinc-800 disabled:text-slate-400 text-white font-display font-extrabold text-xs inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.75] shrink-0" />
                  <Bot className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {players.length >= maxPlayersForSelectedGame
                      ? `اكتمل العدد (${maxPlayersForSelectedGame})`
                      : `أضف بوت (${selectedDifficultyOption.label})`}
                  </span>
                </motion.button>
              </div>
            )}

            <AnimatePresence initial={false}>
              {avatarPickerOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className="rounded-2xl bg-[#0F1117] border border-red-500/30 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-red-200 leading-snug">
                      اختر شخصيتك داخل الغرفة (الشخصيات المختارة لغيرك مقفلة)
                    </span>
                    <button
                      type="button"
                      onClick={() => setAvatarPickerOpen(false)}
                      aria-label="إغلاق قائمة الشخصيات"
                      className="min-h-[30px] min-w-[30px] rounded-lg text-slate-400 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2">
                    {AVATARS.map((avatar) => {
                      const isSelected = avatar.id === currentPlayerAvatarId;
                      const taken = isAvatarTakenInRoom(
                        room.players,
                        avatar.id,
                        currentPlayerId,
                      );
                      return (
                        <button
                          key={avatar.id}
                          type="button"
                          disabled={taken || isSelected}
                          title={taken ? `${avatar.label} — مختارة للاعب آخر` : avatar.label}
                          aria-label={taken ? `${avatar.label} مختارة للاعب آخر` : avatar.label}
                          onClick={async () => {
                            if (taken || isSelected) return;
                            await onUpdatePlayerAvatar(avatar.id);
                            setAvatarPickerOpen(false);
                          }}
                          className={`relative min-h-[54px] py-1 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all ${
                            isSelected
                              ? 'bg-[#C81E2B]/20 border-2 border-[#E12D39] scale-[1.03] cursor-default'
                              : taken
                                ? 'bg-[#15171E]/60 border border-white/[0.04] opacity-35 grayscale cursor-not-allowed'
                                : 'bg-[#15171E] border border-white/10 hover:border-red-500/50 cursor-pointer'
                          }`}
                        >
                          <span className="text-xl leading-none" aria-hidden="true">
                            {avatar.emoji}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-300 leading-tight truncate max-w-full">
                            {avatar.label}
                          </span>
                          {taken && (
                            <span className="absolute top-0.5 left-1 text-[8px] font-bold text-red-300">
                              محجوز
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {isHost && offlineHumanCount > 0 && (
              <div
                role="status"
                className="rounded-2xl bg-rose-500/12 border border-rose-400/35 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-rose-100 leading-relaxed"
              >
                <WifiOff className="w-4 h-4 text-rose-300 shrink-0 mt-0.5 animate-pulse" />
                <div className="min-w-0 space-y-0.5">
                  <p className="font-bold text-rose-100">
                    غير متصل حالياً ({offlineHumanCount}):{' '}
                    <span className="font-semibold text-rose-200">
                      {offlineHumanPlayers.map((p) => p.name).join('، ')}
                    </span>
                  </p>
                  <p className="text-[11px] text-rose-200/85">
                    يحتفظ اللاعب بمكانه إذا رجع عبر الرابط قبل طرده، أو يمكنك استخدام زر «طرد» من بطاقته أدناه.
                  </p>
                </div>
              </div>
            )}

            <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {players.map((player) => {
                const avatar = getAvatarById(player.avatarId);
                const playerIsHost = player.id === room.hostId;
                const isSelf = player.id === currentPlayerId;
                const isBot = Boolean(player.isBot);
                const isTempBot = Boolean(player.isTemporaryBot);
                const isPermanentBot = isBot && !isTempBot;
                const isOfflineHuman =
                  !isPermanentBot && isPlayerOffline(player, presenceNowMs);
                const offlineElapsedSec = isOfflineHuman
                  ? getOfflineElapsedSec(player, presenceNowMs)
                  : 0;
                const totalScore = room.scores?.[player.id] ?? 0;
                const isConfirmingMod = pendingModeration?.playerId === player.id;
                const confirmMode = isConfirmingMod ? pendingModeration?.mode : null;

                const botLevelColor =
                  player.botDifficulty === 'hard'
                    ? 'text-emerald-300'
                    : player.botDifficulty === 'easy'
                      ? 'text-sky-300'
                      : 'text-red-300';

                return (
                  <motion.li
                    key={player.id}
                    layout
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.16 }}
                    className={`min-w-0 rounded-2xl border px-3 py-2 flex flex-col gap-2 transition-colors ${
                      isOfflineHuman
                        ? 'bg-rose-950/20 border-rose-500/45'
                        : 'bg-[#0F1117] border-white/[0.06]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1 basis-[170px]">
                        <div
                          className={`relative w-9 h-9 rounded-xl ${avatar.bgClass} border border-white/10 flex items-center justify-center text-lg shrink-0 select-none ${
                            isOfflineHuman ? 'opacity-65 grayscale-[35%]' : ''
                          }`}
                          aria-hidden="true"
                        >
                          {avatar.emoji}
                          {isPermanentBot ? (
                            <span className="absolute -bottom-1 -left-1 w-4 h-4 rounded-md bg-[#0B0C10] border border-red-500/50 flex items-center justify-center text-red-300">
                              <Bot className="w-2.5 h-2.5" />
                            </span>
                          ) : (
                            <span
                              title={isOfflineHuman ? 'غير متصل' : 'متصل الآن'}
                              className={`absolute -bottom-0.5 -left-0.5 w-3 h-3 rounded-full ring-2 ring-[#0F1117] ${
                                isOfflineHuman
                                  ? 'bg-rose-500 animate-pulse'
                                  : 'bg-emerald-400'
                              }`}
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <span
                              className={`font-semibold text-sm truncate ${
                                isOfflineHuman ? 'text-slate-300' : 'text-white'
                              }`}
                            >
                              {player.name}
                            </span>
                            {playerIsHost && (
                              <Crown
                                className="w-3.5 h-3.5 text-red-400 shrink-0"
                                aria-label="صاحب الغرفة"
                              />
                            )}
                          </div>
                          <div className="flex items-center gap-1 text-[11px] text-slate-400 tabular-nums truncate">
                            {isOfflineHuman ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-rose-300">
                                <WifiOff className="w-3 h-3 shrink-0" />
                                <span>
                                  غير متصل · {formatOfflineDurationArabic(offlineElapsedSec)}
                                </span>
                              </span>
                            ) : (
                              <>
                                {playerIsHost && (
                                  <span className="text-amber-300/90">صاحب الغرفة</span>
                                )}
                                {playerIsHost && isSelf && <span aria-hidden="true">·</span>}
                                {isSelf && <span>أنت</span>}
                                {isTempBot ? (
                                  <span className="font-semibold text-red-300">
                                    بوت بديل مؤقت
                                  </span>
                                ) : isPermanentBot ? (
                                  <span className={`font-semibold ${botLevelColor}`}>
                                    بوت · {getBotDifficultyLabel(player.botDifficulty)}
                                  </span>
                                ) : (
                                  !playerIsHost &&
                                  !isSelf && (
                                    <span className="text-emerald-300/90">متصل</span>
                                  )
                                )}
                              </>
                            )}
                            {totalScore > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-300">{totalScore} ن</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {isHost && !isSelf && (
                        isPermanentBot ? (
                          <button
                            type="button"
                            onClick={() => onKickPlayer(player.id)}
                            aria-label={`إزالة البوت ${player.name} من الغرفة`}
                            title="إزالة البوت من الغرفة"
                            className="min-h-[32px] min-w-[32px] rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        ) : (
                          <div className="flex flex-wrap items-center justify-end gap-1 shrink-0 mr-auto">
                            {!isOfflineHuman && !isTempBot && (
                              <button
                                type="button"
                                onClick={() => {
                                  sound.click();
                                  setPendingModeration((prev) =>
                                    prev?.playerId === player.id &&
                                    prev.mode === 'transfer-host'
                                      ? null
                                      : { playerId: player.id, mode: 'transfer-host' },
                                  );
                                }}
                                aria-label={`نقل الهوست إلى ${player.name}`}
                                title="نقل صلاحية الهوست لهذا اللاعب"
                                className={`min-h-[30px] min-w-[30px] rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                                  confirmMode === 'transfer-host'
                                    ? 'bg-amber-400/25 text-amber-200 border border-amber-400/50'
                                    : 'text-zinc-400 hover:text-amber-300 hover:bg-amber-500/12'
                                }`}
                              >
                                <Crown className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                sound.click();
                                setPendingModeration((prev) =>
                                  prev?.playerId === player.id && prev.mode === 'kick'
                                    ? null
                                    : { playerId: player.id, mode: 'kick' },
                                );
                              }}
                              aria-label={`طرد ${player.name} مؤقتاً (60 ثانية)`}
                              title="طرد مؤقت (60 ثانية)"
                              className={`min-h-[30px] rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                                isOfflineHuman
                                  ? confirmMode === 'kick'
                                    ? 'px-2.5 bg-[#C81E2B] text-white border border-rose-400/60 text-[11px] font-bold'
                                    : 'px-2.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 border border-rose-400/45 text-[11px] font-bold'
                                  : confirmMode === 'kick'
                                    ? 'min-w-[30px] bg-amber-400/20 text-amber-200 border border-amber-400/40'
                                    : 'min-w-[30px] text-zinc-400 hover:text-amber-300 hover:bg-amber-500/10'
                              }`}
                            >
                              <UserX className="w-3.5 h-3.5 shrink-0" />
                              {isOfflineHuman && <span>طرد</span>}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                sound.click();
                                setPendingModeration((prev) =>
                                  prev?.playerId === player.id && prev.mode === 'ban'
                                    ? null
                                    : { playerId: player.id, mode: 'ban' },
                                );
                              }}
                              aria-label={`حظر ${player.name} من الغرفة نهائياً`}
                              title="حظر نهائي من الغرفة"
                              className={`min-h-[30px] min-w-[30px] rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                                confirmMode === 'ban'
                                  ? 'bg-rose-500/25 text-rose-200 border border-rose-400/45'
                                  : 'text-slate-400 hover:text-rose-300 hover:bg-rose-500/10'
                              }`}
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )
                      )}
                    </div>

                    {isBilliardsSelected &&
                      billiardsSettings.playFormat === 'teams' &&
                      players.slice(0, 4).some((p) => p.id === player.id) && (() => {
                        const explicitTeam =
                          billiardsTeamResolution.explicitAssignments[player.id] ?? null;
                        const canSwitchPlayerTeam = isSelf || isHost;
                        const teamAFull =
                          billiardsTeamResolution.teamAExplicitIds.length >= 2 &&
                          explicitTeam !== 'A';
                        const teamBFull =
                          billiardsTeamResolution.teamBExplicitIds.length >= 2 &&
                          explicitTeam !== 'B';
                        return (
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.05] text-[10px]">
                            <span
                              className={`px-2 py-0.5 rounded-md font-extrabold ${
                                explicitTeam === 'A'
                                  ? 'bg-rose-500/20 text-rose-200 border border-rose-500/35'
                                  : explicitTeam === 'B'
                                    ? 'bg-sky-500/20 text-sky-200 border border-sky-500/35'
                                    : 'bg-white/[0.05] text-slate-400 border border-white/[0.08]'
                              }`}
                            >
                              {explicitTeam === 'A'
                                ? 'الفريق أ'
                                : explicitTeam === 'B'
                                  ? 'الفريق ب'
                                  : 'توزيع تلقائي'}
                            </span>

                            {canSwitchPlayerTeam && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={teamAFull}
                                  onClick={() =>
                                    onSetBilliardsPlayerTeam(
                                      player.id,
                                      explicitTeam === 'A' ? null : 'A',
                                    )
                                  }
                                  className={`px-2 py-0.5 rounded-md font-bold border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                                    explicitTeam === 'A'
                                      ? 'bg-rose-500 text-white border-rose-400'
                                      : 'bg-rose-500/10 hover:bg-rose-500/25 text-rose-200 border-rose-500/30'
                                  }`}
                                >
                                  فريق أ
                                </button>
                                <button
                                  type="button"
                                  disabled={teamBFull}
                                  onClick={() =>
                                    onSetBilliardsPlayerTeam(
                                      player.id,
                                      explicitTeam === 'B' ? null : 'B',
                                    )
                                  }
                                  className={`px-2 py-0.5 rounded-md font-bold border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                                    explicitTeam === 'B'
                                      ? 'bg-sky-500 text-white border-sky-400'
                                      : 'bg-sky-500/10 hover:bg-sky-500/25 text-sky-200 border-sky-500/30'
                                  }`}
                                >
                                  فريق ب
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                    {isHost && !isSelf && isConfirmingMod && confirmMode && (
                      <div
                        className={`pt-2 border-t flex flex-wrap items-center justify-between gap-1.5 ${
                          confirmMode === 'ban'
                            ? 'border-rose-400/25'
                            : 'border-amber-400/20'
                        }`}
                      >
                        <span
                          className={`text-[11px] font-bold leading-snug ${
                            confirmMode === 'ban'
                              ? 'text-rose-200'
                              : confirmMode === 'transfer-host'
                                ? 'text-amber-300'
                                : 'text-amber-200'
                          }`}
                        >
                          {confirmMode === 'transfer-host'
                            ? `نقل الهوست إلى ${player.name}؟`
                            : confirmMode === 'ban'
                              ? 'حظر نهائي من الغرفة؟'
                              : 'طرد مؤقت (60 ثانية)؟'}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setPendingModeration(null);
                              if (confirmMode === 'transfer-host') {
                                onTransferHost(player.id);
                              } else if (confirmMode === 'ban') {
                                onBanPlayer(player.id);
                              } else {
                                onKickPlayer(player.id);
                              }
                            }}
                            className={`min-h-[26px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                              confirmMode === 'ban'
                                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                                : 'bg-amber-500 hover:bg-amber-400 text-[#0B0C10]'
                            }`}
                          >
                            {confirmMode === 'transfer-host'
                              ? 'تأكيد النقل'
                              : confirmMode === 'ban'
                                ? 'تأكيد الحظر'
                                : 'تأكيد الطرد'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingModeration(null)}
                            className="min-h-[26px] px-2 rounded-lg bg-[#15171E] text-slate-300 hover:text-white text-[11px] font-semibold cursor-pointer transition-colors"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    )}
                  </motion.li>
                );
              })}
            </ul>
          </section>

          {/* Compact Filterable Games Grid */}
          <section
            aria-label="اختر اللعبة"
            className={`${
              mobileActiveTab === 'games' ? 'block' : 'hidden'
            } md:block space-y-3 sm:space-y-3.5 min-w-0`}
          >
            <div className="space-y-2.5 sm:space-y-3">
              {/* Row 1: Section Title + Compact Quick Search Toggle/Input */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-2 min-w-0">
                  <h2 className="font-display font-bold text-base sm:text-lg lg:text-xl text-white whitespace-nowrap">
                    اختر اللعبة
                  </h2>
                  <span className="hidden sm:inline text-xs text-slate-400 truncate">
                    {isHost ? 'اضغط لتحديد اللعبة وضبطها' : 'يختارها صاحب الغرفة'}
                  </span>
                </div>

                {gameSearchOpen || gameSearchQuery ? (
                  <div className="flex items-center gap-2 w-full sm:w-64 min-h-[38px] px-3 rounded-xl bg-[#0F1117] border border-red-500/50 transition-colors">
                    <Search className="w-4 h-4 text-red-400 shrink-0" />
                    <input
                      ref={gameSearchInputRef}
                      type="text"
                      value={gameSearchQuery}
                      onChange={(e) => setGameSearchQuery(e.target.value)}
                      placeholder="ابحث عن لعبة..."
                      aria-label="ابحث عن لعبة"
                      className="flex-1 min-w-0 bg-transparent text-white placeholder:text-slate-500 text-xs sm:text-sm font-medium outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setGameSearchQuery('');
                        setGameSearchOpen(false);
                      }}
                      aria-label="إغلاق البحث"
                      className="min-h-[28px] min-w-[28px] rounded-lg text-slate-400 hover:text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      sound.click();
                      setGameSearchOpen(true);
                      window.setTimeout(() => gameSearchInputRef.current?.focus(), 40);
                    }}
                    aria-label="بحث سريع في الألعاب"
                    title="بحث سريع في الألعاب"
                    className="min-h-[36px] px-3 rounded-xl bg-[#15171E] border border-white/[0.09] hover:border-red-500/45 text-slate-300 hover:text-red-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
                  >
                    <Search className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    <span>بحث</span>
                  </button>
                )}
              </div>

              {/* Row 2: Disciplined Category Filter Tabs */}
              <div
                className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2 min-w-0"
                role="tablist"
                aria-label="تصفية الألعاب حسب التصنيف"
              >
                {LOBBY_CATEGORY_FILTERS.map((tab) => {
                  const active = categoryFilter === tab.id;
                  const count =
                    tab.id === 'all'
                      ? GAMES.length
                      : GAMES.filter((g) => GAME_LOBBY_CATEGORY[g.id] === tab.id).length;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        sound.click();
                        setCategoryFilter(tab.id);
                      }}
                      className={`min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-xl text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                        active
                          ? 'bg-[#C81E2B] text-white'
                          : 'bg-[#15171E] border border-white/[0.08] text-slate-300 hover:border-white/20'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`text-[11px] tabular-nums ${
                          active ? 'text-white/80' : 'text-slate-400'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredGames.length === 0 ? (
              <div className="rounded-2xl bg-[#15171E] border border-white/[0.08] p-6 text-center space-y-3">
                <p className="font-display font-bold text-sm sm:text-base text-slate-200">
                  لا توجد ألعاب مطابقة لـ «{gameSearchQuery}»
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {categoryFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('all')}
                      className="min-h-[36px] px-3.5 rounded-xl bg-[#C81E2B]/16 border border-[#E12D39]/40 text-red-200 hover:bg-[#C81E2B]/26 text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                    >
                      البحث في كل التصنيفات
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setGameSearchQuery('');
                      setGameSearchOpen(false);
                    }}
                    className="min-h-[36px] px-3.5 rounded-xl bg-[#0F1117] border border-white/10 hover:border-white/25 text-slate-200 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                  >
                    مسح البحث
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-2 sm:gap-3.5">
                {filteredGames.map((game) => {
                  const isSelected = game.id === room.selectedGameId;

                  return (
                    <motion.div
                      key={game.id}
                      role={isHost ? 'button' : undefined}
                      tabIndex={isHost ? 0 : undefined}
                      aria-pressed={isHost ? isSelected : undefined}
                      whileTap={isHost ? { scale: 0.985 } : undefined}
                      onClick={() => {
                        if (!isHost) return;
                        if (isSelected && window.innerWidth < 768) {
                          sound.click();
                          setMobileSettingsOpen(true);
                          return;
                        }
                        onSelectGame(game.id);
                      }}
                      onKeyDown={(e) => {
                        if (isHost && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          if (isSelected && window.innerWidth < 768) {
                            setMobileSettingsOpen(true);
                            return;
                          }
                          onSelectGame(game.id);
                        }
                      }}
                      className={`min-w-0 text-right rounded-2xl overflow-hidden flex flex-col transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                        isSelected
                          ? 'bg-[#1B171D] border-2 border-[#E12D39] shadow-lg shadow-[#C81E2B]/20'
                          : 'bg-[#15171E] border border-white/[0.08] hover:border-white/20'
                      } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      <div className="relative aspect-[16/9] sm:aspect-[16/10] w-full overflow-hidden bg-[#0F1117]">
                        <GameArtwork
                          src={game.imageUrl}
                          alt={`صورة لعبة ${game.title}`}
                          title={game.title}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#15171E] via-transparent to-transparent opacity-85" />

                        {isSelected && (
                          <div className="absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#C81E2B] text-white flex items-center justify-center shadow-md">
                            <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.75]" />
                          </div>
                        )}
                      </div>

                      <div className="p-2 pt-1.5 sm:p-3.5 sm:pt-2.5 flex-1 flex flex-col justify-between gap-1.5 sm:gap-2.5 w-full min-w-0">
                        <div className="space-y-0.5 sm:space-y-1 min-w-0">
                          <div className="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
                            <h3 className="font-display font-bold text-[13px] sm:text-base text-white truncate leading-snug">
                              {game.title}
                            </h3>
                            {isSelected && (
                              <span className="hidden sm:inline text-[11px] font-bold text-red-300 whitespace-nowrap shrink-0">
                                مختارة
                              </span>
                            )}
                          </div>
                          <p className="hidden sm:block text-xs text-slate-300/85 leading-relaxed line-clamp-1">
                            {game.tagline}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-1 sm:gap-2 pt-1.5 sm:pt-2 border-t border-white/[0.07] min-w-0">
                          <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] text-slate-400 tabular-nums min-w-0">
                            <span className="whitespace-nowrap">
                              {game.minPlayers}–{game.maxPlayers}
                              <span className="hidden min-[380px]:inline"> لاعبين</span>
                            </span>
                            <span className="hidden sm:inline" aria-hidden="true">
                              ·
                            </span>
                            <span className="hidden sm:inline truncate">
                              {game.durationLabel}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenGameGuide(game.id);
                            }}
                            aria-label={`تعليمات لعبة ${game.title}`}
                            className="min-h-[28px] sm:min-h-[30px] px-2 sm:px-2.5 rounded-lg bg-[#0F1117] border border-white/10 hover:border-red-500/50 text-red-200 hover:text-white text-[10px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                          >
                            <Info className="w-3 h-3 text-red-400 shrink-0" />
                            <span>الشرح</span>
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Mobile Backdrop for Settings Bottom Sheet */}
        {mobileSettingsOpen && (
          <div
            aria-hidden="true"
            onClick={() => setMobileSettingsOpen(false)}
            className="md:hidden fixed inset-0 z-40 bg-black/70 backdrop-blur-sm"
          />
        )}

        {/* Right-Side Settings & Launch Panel in RTL (order-1): Sticky Scrollable Workspace on Tablet/Desktop, Bottom Sheet Drawer on Mobile */}
        <aside
          aria-label="إعدادات اللعبة المختارة وبدء اللعب"
          className={`${
            mobileSettingsOpen
              ? 'fixed inset-x-0 bottom-0 z-50 max-h-[88svh] rounded-t-3xl flex'
              : 'hidden'
          } md:flex md:static md:inset-auto md:z-auto md:order-1 md:col-span-5 lg:col-span-4 md:sticky md:top-20 md:max-h-[calc(100svh-6rem)] md:rounded-3xl min-w-0 bg-[#15171E] border border-white/[0.08] overflow-hidden flex-col shadow-2xl md:shadow-xl shadow-black/40 md:shadow-black/25`}
        >
          {/* Mobile Bottom Sheet Grab Handle */}
          <div className="md:hidden pt-2.5 pb-1 flex justify-center bg-[#181B24] shrink-0">
            <span className="w-10 h-1 rounded-full bg-white/20" aria-hidden="true" />
          </div>

          {/* Settings Header */}
          <div className="px-4 py-3 sm:py-3.5 sm:px-5 border-b border-white/[0.08] flex items-center justify-between gap-2.5 sm:gap-3 bg-[#181B24] shrink-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#0F1117] border border-white/10 shrink-0">
                <GameArtwork
                  src={selectedGame.imageUrl}
                  alt={selectedGame.title}
                  title={selectedGame.title}
                />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-red-300 block">
                  إعدادات اللعبة
                </span>
                <h2 className="font-display font-extrabold text-base sm:text-lg text-white truncate">
                  {selectedGame.title}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onOpenGameGuide(selectedGame.id)}
                title="كيف تلعب؟"
                aria-label={`تعليمات لعبة ${selectedGame.title}`}
                className="min-h-[34px] px-2.5 rounded-xl bg-[#0F1117] border border-white/10 hover:border-red-500/50 text-red-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
              >
                <Info className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span>كيف تلعب؟</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setMobileSettingsOpen(false);
                }}
                aria-label="إغلاق الإعدادات"
                className="md:hidden min-h-[34px] min-w-[34px] rounded-xl bg-[#0F1117] border border-white/10 text-slate-300 hover:text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Settings Body (Mobile Sheet & Desktop Sticky Sidebar) */}
          <div className="px-4 py-4 sm:px-5 sm:py-5 flex flex-col gap-4 min-w-0 flex-1 min-h-0 overflow-y-auto overscroll-contain">
            {isCodenamesSelected && (
              <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-4 space-y-2">
                <p className="font-display font-bold text-sm text-white">
                  توزيع الفرق (٤ إلى ١٠ لاعبين)
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  عند الضغط على «ابدأ اللعبة» ستنتقلون لشاشة اختيار الفريقين (الأحمر والأزرق) وتعيين قائد الشفرات لكل فريق قبل كشف اللوحة.
                </p>
              </div>
            )}

          {/* Bara El Salfa Pre-Game Settings Panel */}
          <AnimatePresence initial={false}>
            {isBaraSelected && (
              <motion.div
                key="bara-settings-panel"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-lg text-white">
                    إعدادات لعبة برا السالفة
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Category Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Layers className="w-4 h-4 text-red-400" />
                    <span>القسم</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="اختيار قسم الكلمات"
                    >
                      {BARA_CATEGORIES.map((cat) => {
                        const active = baraSettings.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleCategoryChange(cat.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-right transition-colors flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="text-[13px] font-semibold leading-snug">{cat.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getBaraCategoryLabel(baraSettings.category)}
                    </p>
                  )}
                </div>

                {/* Discussion Duration Selector */}
                <div className="space-y-2.5 pt-2.5 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Clock className="w-4 h-4 text-red-400" />
                    <span>مدة النقاش</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-3 gap-2.5"
                      role="radiogroup"
                      aria-label="اختيار مدة النقاش"
                    >
                      {BARA_DURATION_OPTIONS.map((minutes) => {
                        const active = baraSettings.discussionMinutes === minutes;
                        return (
                          <button
                            key={minutes}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleDurationChange(minutes)}
                            className={`min-h-[38px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-colors tabular-nums cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100 font-bold'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/20'
                            }`}
                          >
                            {minutes} دقائق
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold tabular-nums">
                      {baraSettings.discussionMinutes} دقائق
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Meen Feena Pre-Game Settings Panel */}
          <AnimatePresence initial={false}>
            {isMeenSelected && (
              <motion.div
                key="meen-settings-panel"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white">
                    إعدادات لعبة مين فينا؟
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Question Type Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Sparkles className="w-4 h-4 text-red-400" />
                    <span>نوع الأسئلة</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="اختيار نوع الأسئلة"
                    >
                      {MEEN_CATEGORIES.map((cat) => {
                        const active = meenSettings.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleMeenCategoryChange(cat.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-right transition-colors flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              cat.id === 'mixed' ? 'col-span-2' : ''
                            } ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="text-[13px] font-semibold leading-snug">{cat.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getMeenCategoryLabel(meenSettings.category)}
                    </p>
                  )}
                </div>

                {/* Rounds Count Selector */}
                <div className="space-y-2.5 pt-2.5 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Hash className="w-4 h-4 text-red-400" />
                    <span>عدد الجولات</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-3 gap-2.5"
                      role="radiogroup"
                      aria-label="اختيار عدد الجولات"
                    >
                      {MEEN_ROUNDS_OPTIONS.map((rounds) => {
                        const active = meenSettings.totalRounds === rounds;
                        return (
                          <button
                            key={rounds}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleMeenRoundsChange(rounds)}
                            className={`min-h-[38px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-colors tabular-nums cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100 font-bold'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/20'
                            }`}
                          >
                            {rounds} جولات
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold tabular-nums">
                      {meenSettings.totalRounds} جولات
                    </p>
                  )}
                </div>

                {/* Auto-advance transition selector */}
                <div className="pt-2.5 border-t border-white/[0.07]">
                  <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-200">
                        <Clock className="w-4 h-4 text-red-400 shrink-0" />
                        <span>الانتقال للسؤال التالي</span>
                      </div>
                      {!isHost && (
                        <span className="text-xs text-red-300 font-bold shrink-0">
                          {formatAutoAdvanceSummary(meenSettings.autoAdvanceSec)}
                        </span>
                      )}
                    </div>
                    {isHost && (
                      <div
                        className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2"
                        role="radiogroup"
                        aria-label="طريقة الانتقال للسؤال التالي في مين فينا"
                      >
                        {AUTO_ADVANCE_OPTIONS.map((opt) => {
                          const active = normalizeAutoAdvanceSec(meenSettings.autoAdvanceSec) === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => {
                                sound.click();
                                handleMeenAutoAdvanceChange(opt.value);
                              }}
                              className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                                active
                                  ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold'
                                  : 'bg-[#15171E] border border-white/[0.08] text-slate-200 hover:border-white/25'
                              }`}
                            >
                              <span className="leading-snug min-w-0 truncate">{opt.label}</span>
                              {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Draw & Guess Pre-Game Settings Panel */}
          <AnimatePresence initial={false}>
            {isDrawSelected && (
              <motion.div
                key="draw-settings-panel"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white">
                    إعدادات لعبة رسم وتخمين
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Category Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Layers className="w-4 h-4 text-red-400" />
                    <span>قسم الكلمات</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="اختيار قسم كلمات الرسم"
                    >
                      {DRAW_CATEGORIES.map((cat) => {
                        const active = drawSettings.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleDrawCategoryChange(cat.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-right transition-colors flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="text-[13px] font-semibold leading-snug">{cat.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getDrawCategoryLabel(drawSettings.category)}
                    </p>
                  )}
                </div>

                {/* Rounds per Player Selector */}
                <div className="space-y-2.5 pt-2.5 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Hash className="w-4 h-4 text-red-400" />
                    <span>عدد الجولات لكل لاعب</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-3 gap-2.5"
                      role="radiogroup"
                      aria-label="اختيار عدد الجولات لكل لاعب"
                    >
                      {DRAW_ROUNDS_OPTIONS.map((rounds) => {
                        const active = drawSettings.roundsPerPlayer === rounds;
                        const label =
                          rounds === 1
                            ? 'جولة واحدة'
                            : rounds === 2
                              ? 'جولتان'
                              : `${rounds} جولات`;
                        return (
                          <button
                            key={rounds}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleDrawRoundsChange(rounds)}
                            className={`min-h-[38px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-colors tabular-nums cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100 font-bold'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/20'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold tabular-nums">
                      {drawSettings.roundsPerPlayer === 1
                        ? 'جولة واحدة لكل لاعب'
                        : drawSettings.roundsPerPlayer === 2
                          ? 'جولتان لكل لاعب'
                          : `${drawSettings.roundsPerPlayer} جولات لكل لاعب`}
                    </p>
                  )}
                </div>

                {/* Drawing Duration Selector */}
                <div className="space-y-2.5 pt-2.5 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Clock className="w-4 h-4 text-red-400" />
                    <span>وقت الرسم لكل جولة</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2.5"
                      role="radiogroup"
                      aria-label="اختيار وقت الرسم لكل جولة"
                    >
                      {DRAW_DURATION_OPTIONS.map((sec) => {
                        const active = drawSettings.drawDurationSec === sec;
                        return (
                          <button
                            key={sec}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleDrawDurationChange(sec)}
                            className={`min-h-[38px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-colors tabular-nums cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100 font-bold'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/20'
                            }`}
                          >
                            {sec} ثانية
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold tabular-nums">
                      {drawSettings.drawDurationSec} ثانية
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Telephone (تليفون قديم) Pre-Game Settings Panel */}
          <AnimatePresence initial={false}>
            {isTelephoneSelected && (
              <motion.div
                key="telephone-settings-panel"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-lg text-white">
                    إعدادات لعبة تليفون قديم
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Rounds Count Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Hash className="w-4 h-4 text-red-400" />
                    <span>عدد الجولات</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2.5"
                      role="radiogroup"
                      aria-label="اختيار عدد جولات تليفون قديم"
                    >
                      {TELEPHONE_ROUNDS_OPTIONS.map((rounds) => {
                        const active = telephoneSettings.totalRounds === rounds;
                        const label = rounds === 1 ? 'جولة واحدة' : 'جولتان';
                        return (
                          <button
                            key={rounds}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleTelephoneRoundsChange(rounds)}
                            className={`min-h-[38px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-colors tabular-nums cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100 font-bold'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/20'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold tabular-nums">
                      {telephoneSettings.totalRounds === 1 ? 'جولة واحدة' : 'جولتان'}
                    </p>
                  )}
                </div>

                {/* Write & Guess Duration Selector */}
                <div className="space-y-2.5 pt-2.5 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Clock className="w-4 h-4 text-red-400" />
                    <span>وقت الكتابة والتخمين</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-3 gap-2.5"
                      role="radiogroup"
                      aria-label="اختيار وقت الكتابة والتخمين"
                    >
                      {TELEPHONE_WRITE_DURATION_OPTIONS.map((sec) => {
                        const active = telephoneSettings.writeDurationSec === sec;
                        return (
                          <button
                            key={sec}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleTelephoneWriteDurationChange(sec)}
                            className={`min-h-[38px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-colors tabular-nums cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100 font-bold'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/20'
                            }`}
                          >
                            {sec} ثانية
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold tabular-nums">
                      {telephoneSettings.writeDurationSec} ثانية
                    </p>
                  )}
                </div>

                {/* Drawing Duration Selector */}
                <div className="space-y-2.5 pt-2.5 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Sparkles className="w-4 h-4 text-red-400" />
                    <span>وقت الرسم لكل مرحلة</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2.5"
                      role="radiogroup"
                      aria-label="اختيار وقت الرسم في تليفون قديم"
                    >
                      {TELEPHONE_DRAW_DURATION_OPTIONS.map((sec) => {
                        const active = telephoneSettings.drawDurationSec === sec;
                        return (
                          <button
                            key={sec}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleTelephoneDrawDurationChange(sec)}
                            className={`min-h-[38px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-colors tabular-nums cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100 font-bold'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/20'
                            }`}
                          >
                            {sec} ثانية
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold tabular-nums">
                      {telephoneSettings.drawDurationSec} ثانية
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Would You Rather (لو خُيّرت) Pre-Game Settings & Custom Questions Panel */}
          <AnimatePresence initial={false}>
            {isWyrSelected && (
              <motion.div
                key="wyr-settings-panel"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white">
                    إعدادات لعبة لو خُيّرت
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء (ويمكنك إضافة أسئلة مخصصة!)
                    </span>
                  )}
                </div>

                {/* Category Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Sparkles className="w-4 h-4 text-red-400" />
                    <span>طابع الأسئلة</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="اختيار طابع أسئلة لو خيرت"
                    >
                      {WYR_CATEGORIES.map((cat) => {
                        const active = wyrSettings.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleWyrCategoryChange(cat.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-right transition-colors flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              cat.id === 'mixed' ? 'col-span-2' : ''
                            } ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="text-[13px] font-semibold leading-snug">{cat.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getWyrCategoryLabel(wyrSettings.category)}
                    </p>
                  )}
                </div>

                <QuizRoundSettingsPanel
                  idPrefix="wyr"
                  isHost={isHost}
                  rounds={wyrSettings.totalRounds}
                  minRounds={5}
                  maxRounds={45}
                  roundsStep={1}
                  roundsLabel="عدد الأسئلة"
                  roundsUnit="سؤال"
                  roundsShortUnit="سؤال"
                  onRoundsChange={handleWyrRoundsChange}
                  durationSec={wyrSettings.votingDurationSec}
                  minDurationSec={10}
                  maxDurationSec={60}
                  durationStep={5}
                  durationLabel="وقت كل سؤال"
                  onDurationChange={handleWyrDurationChange}
                  speedBonus={wyrSettings.speedBonus !== false}
                  onSpeedBonusChange={handleWyrSpeedBonusChange}
                  autoAdvance={{
                    value: wyrSettings.autoAdvanceSec,
                    onChange: handleWyrAutoAdvanceChange,
                  }}
                />

                {/* Custom Player Questions (Open to Host AND Guests!) */}
                <div className="pt-4 border-t border-white/[0.07]">
                  <WyrCustomQuestionForm
                    customQuestions={room.customWyrQuestions ?? []}
                    onAddQuestion={onAddCustomWyrQuestion}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Letter Challenge (تحدي الحروف) Pre-Game Settings Panel */}
          <AnimatePresence initial={false}>
            {isLetterSelected && (
              <motion.div
                key="letter-settings-panel"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white">
                    إعدادات لعبة أتوبيس كومبليت
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                <QuizRoundSettingsPanel
                  idPrefix="letter"
                  isHost={isHost}
                  rounds={letterSettings.totalRounds}
                  minRounds={3}
                  maxRounds={25}
                  roundsStep={1}
                  roundsLabel="عدد الجولات"
                  roundsUnit="جولة"
                  roundsShortUnit="جولة"
                  onRoundsChange={handleLetterRoundsChange}
                  durationSec={letterSettings.durationSec}
                  minDurationSec={15}
                  maxDurationSec={120}
                  durationStep={5}
                  durationLabel="وقت كل جولة"
                  onDurationChange={handleLetterDurationChange}
                  speedBonus={letterSettings.speedBonus !== false}
                  onSpeedBonusChange={handleLetterSpeedBonusChange}
                />

                {/* Category Packs & Custom Categories */}
                <div className="space-y-3 pt-4 border-t border-white/[0.07]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                      <Layers className="w-4 h-4 text-red-400" />
                      <span>الفئات المختارة</span>
                    </div>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {letterSettings.categories.length} / 8 (الحد الأدنى 3)
                    </span>
                  </div>

                  {isHost ? (
                    <div className="space-y-3.5">
                      {/* Quick Preset Packs */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs text-slate-400">حزم جاهزة:</span>
                        {LETTER_PRESET_PACKS.map((pack) => (
                          <button
                            key={pack.id}
                            type="button"
                            onClick={() => handleLetterPackSelect(pack.id)}
                            className="min-h-[36px] px-3 rounded-xl bg-[#0F1117] border border-white/10 hover:border-red-500/50 text-xs font-semibold text-slate-200 hover:text-red-200 transition-colors cursor-pointer"
                          >
                            {pack.label}
                          </button>
                        ))}
                      </div>

                      {/* Toggleable Built-in Categories */}
                      <div className="grid grid-cols-2 xl:grid-cols-3 gap-2">
                        {BUILTIN_LETTER_CATEGORIES.map((cat) => {
                          const active = letterSettings.categories.some(
                            (c) => c.id === cat.id,
                          );
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => handleToggleLetterBuiltinCategory(cat)}
                              className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-right text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                                active
                                  ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                  : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                              }`}
                            >
                              <span className="leading-snug min-w-0 break-words">{cat.label}</span>
                              {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>

                      {/* Custom Added Categories */}
                      {letterSettings.categories.some((c) => c.isCustom) && (
                        <div className="flex items-center gap-2 flex-wrap pt-1">
                          {letterSettings.categories
                            .filter((c) => c.isCustom)
                            .map((cat) => (
                              <span
                                key={cat.id}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C81E2B]/16 border border-[#E12D39]/45 text-xs font-bold text-red-200"
                              >
                                <span>{cat.label}</span>
                                <button
                                  type="button"
                                  aria-label={`حذف فئة ${cat.label}`}
                                  onClick={() => handleRemoveCustomLetterCategory(cat.id)}
                                  className="text-red-300 hover:text-rose-300 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </span>
                            ))}
                        </div>
                      )}

                      {/* Add Custom Category Input */}
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="text"
                          value={customLetterCategoryInput}
                          maxLength={22}
                          disabled={letterSettings.categories.length >= 8}
                          onChange={(e) => setCustomLetterCategoryInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddCustomLetterCategory();
                            }
                          }}
                          placeholder="أضف فئة مخصصة (مثلاً: مهنة، مشروب، لاعب كرة)..."
                          className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-2xl bg-[#0F1117] border border-white/10 text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500 disabled:opacity-50"
                        />
                        <button
                          type="button"
                          disabled={
                            customLetterCategoryInput.trim().length < 2 ||
                            letterSettings.categories.length >= 8
                          }
                          onClick={handleAddCustomLetterCategory}
                          className="min-h-[44px] px-4 rounded-2xl bg-[#C81E2B]/18 border border-[#E12D39]/45 hover:bg-[#C81E2B]/28 disabled:opacity-40 text-red-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Plus className="w-4 h-4" />
                          <span>إضافة</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold leading-relaxed">
                      {letterSettings.categories.map((c) => c.label).join(' · ')}
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Snakes & Ladders Pre-Game Settings Panel */}
          <AnimatePresence initial={false}>
            {isSnakesSelected && (
              <motion.div
                key="snakes-settings-panel"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white">
                    إعدادات لعبة السلم والثعبان
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Game Speed */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Clock className="w-4 h-4 text-red-400" />
                    <span>سرعة اللعب والحركة</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2.5"
                      role="radiogroup"
                      aria-label="اختيار سرعة لعبة السلم والثعبان"
                    >
                      {SNAKES_SPEED_OPTIONS.map((opt) => {
                        const active = snakesSettings.speed === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleSnakesSpeedChange(opt.id)}
                            className={`min-h-[54px] px-4 py-2.5 rounded-2xl text-right transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/20'
                            }`}
                          >
                            <div className="text-sm font-bold">{opt.label}</div>
                            <div className="text-xs text-slate-400">{opt.hint}</div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {snakesSettings.speed === 'fast' ? 'سريع' : 'عادي'}
                    </p>
                  )}
                </div>

                {/* Finish Rule */}
                <div className="space-y-2.5 pt-2.5 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Sparkles className="w-4 h-4 text-red-400" />
                    <span>قاعدة الوصول للمربع ١٠٠</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-1 gap-2.5"
                      role="radiogroup"
                      aria-label="اختيار قاعدة الفوز في السلم والثعبان"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={!snakesSettings.exactFinish}
                        onClick={() => handleSnakesExactFinishChange(false)}
                        className={`min-h-[54px] px-4 py-2.5 rounded-2xl text-right transition-colors cursor-pointer ${
                          !snakesSettings.exactFinish
                            ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100'
                            : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/20'
                        }`}
                      >
                        <div className="text-sm font-bold">أي رقم يصل أو يتجاوز ١٠٠</div>
                        <div className="text-xs text-slate-400">إنهاء سريع وحماسي</div>
                      </button>

                      <button
                        type="button"
                        role="radio"
                        aria-checked={snakesSettings.exactFinish}
                        onClick={() => handleSnakesExactFinishChange(true)}
                        className={`min-h-[54px] px-4 py-2.5 rounded-2xl text-right transition-colors cursor-pointer ${
                          snakesSettings.exactFinish
                            ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100'
                            : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/20'
                        }`}
                      >
                        <div className="text-sm font-bold">رقم مطابق لـ ١٠٠ بالضبط</div>
                        <div className="text-xs text-slate-400">
                          تجاوز ١٠٠ يرتد للخلف (كلاسيكي)
                        </div>
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {snakesSettings.exactFinish
                        ? 'يتطلب رقماً مطابقاً لـ ١٠٠ بالضبط'
                        : 'أي رقم يصل أو يتجاوز ١٠٠ يفوز'}
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bank Al-Haz Pre-Game Settings Panel */}
          <AnimatePresence initial={false}>
            {isBankSelected && (
              <motion.div
                key="bank-settings-panel"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white">
                    إعدادات لعبة بنك الحظ
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Starting Cash */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Sparkles className="w-4 h-4 text-red-400" />
                    <span>رصيد البداية لكل لاعب</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2.5"
                      role="radiogroup"
                      aria-label="اختيار رصيد البداية في بنك الحظ"
                    >
                      {BANK_STARTING_CASH_OPTIONS.map((opt) => {
                        const active = bankSettings.startingCash === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleBankStartingCashChange(opt.value)}
                            className={`min-h-[38px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-colors tabular-nums cursor-pointer ${
                              active
                                ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100 font-bold'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/20'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold tabular-nums">
                      {bankSettings.startingCash}
                    </p>
                  )}
                </div>

                {/* Game Duration / Max Turns */}
                <div className="space-y-2.5 pt-2.5 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Hash className="w-4 h-4 text-red-400" />
                    <span>طول الجولة</span>
                  </div>

                  {isHost ? (
                    <div
                      className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="اختيار عدد أدوار بنك الحظ"
                    >
                      {BANK_MAX_TURNS_OPTIONS.map((opt) => {
                        const active = bankSettings.maxTurns === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleBankMaxTurnsChange(opt.value)}
                            className={`min-h-[46px] px-3.5 rounded-2xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100 font-bold'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/20'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {bankSettings.maxTurns === 0
                        ? 'مفتوح (حتى الإفلاس)'
                        : `${bankSettings.maxTurns} دور`}
                    </p>
                  )}
                </div>

                {players.length > 6 && (
                  <p className="text-xs text-red-300 pt-1">
                    ملاحظة: يدعم بنك الحظ أول ٦ لاعبين في الغرفة داخل اللوحة.
                  </p>
                )}
              </motion.div>
            )}

            {isLudoSelected && (
              <motion.div
                key="ludo-settings"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="font-display font-bold text-sm text-white">
                    إعدادات لودو
                  </p>
                  <span className="text-xs text-red-300 font-semibold">
                    من ٢ إلى ٤ لاعبين (أحمر · أخضر · أصفر · أزرق)
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  أخرج قطعك بالرقم ٦، استغل المربعات الآمنة، واضرب قطع الخصوم لتحصل على رمية إضافية وتصل للبيت أولاً.
                </p>
                {players.length > 4 && (
                  <p className="text-xs text-red-300 pt-0.5">
                    ملاحظة: تشارك أول ٤ لاعبين في الغرفة داخل لوحة لودو.
                  </p>
                )}
              </motion.div>
            )}

            {isDominoSelected && (
              <motion.div
                key="domino-settings"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-4 space-y-4"
              >
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-300">نقاط الفوز بالمباراة</p>
                  {isHost ? (
                    <div className="grid grid-cols-2 gap-2">
                      {DOMINO_TARGET_SCORE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleDominoTargetScoreChange(opt.value)}
                          className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                            dominoSettings.targetScore === opt.value
                              ? 'bg-[#C81E2B] text-white border-[#E12D39]'
                              : 'bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 border-white/[0.08]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {dominoSettings.targetScore} نقطة
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-300">
                    نمط ٤ لاعبين (في ٢ أو ٣ لاعبين يكون اللعب فردياً دائماً)
                  </p>
                  {isHost ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleDominoPartnerModeChange(true)}
                        className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          dominoSettings.partnerMode
                            ? 'bg-[#C81E2B] text-white border-[#E12D39]'
                            : 'bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 border-white/[0.08]'
                        }`}
                      >
                        شراكة (٢ ضد ٢)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDominoPartnerModeChange(false)}
                        className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          !dominoSettings.partnerMode
                            ? 'bg-[#C81E2B] text-white border-[#E12D39]'
                            : 'bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 border-white/[0.08]'
                        }`}
                      >
                        لعب فردي
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {dominoSettings.partnerMode ? 'شراكة (٢ ضد ٢) عند ٤ لاعبين' : 'لعب فردي'}
                    </p>
                  )}
                </div>

                {players.length > 4 && (
                  <p className="text-xs text-red-300 pt-0.5">
                    ملاحظة: يشارك أول ٤ لاعبين في الغرفة على طاولة الدومينو.
                  </p>
                )}
              </motion.div>
            )}

            {isShayebSelected && (
              <motion.div
                key="shayeb-settings"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-4 space-y-2"
              >
                <p className="text-xs font-semibold text-slate-300">
                  قوانين الطاولة (٢ إلى ١٢ لاعباً)
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  تُوزع ٤٩ ورقة (تحتوي على بطاقة شايب واحدة فقط) وتُستبعد الأزواج تلقائياً مع ضمان حصول كل لاعب على أوراقه عند البداية. من يفرغ أوراقه يفوز، ومن يتبقى معه الشايب في النهاية يخسر!
                </p>
                {players.length > 12 && (
                  <p className="text-xs text-red-300 pt-0.5">
                    ملاحظة: يشارك أول ١٢ لاعباً في الغرفة في لعبة الشايب.
                  </p>
                )}
              </motion.div>
            )}

            {isSpadesSelected && (
              <motion.div
                key="spades-settings"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-4 space-y-3.5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-xs font-semibold text-slate-300">
                      نقاط الفوز بالمباراة (٢ ضد ٢)
                    </p>
                    <span className="text-[11px] text-red-300 font-semibold">
                      البستوني (♠) هو الحكم دائماً
                    </span>
                  </div>
                  {isHost ? (
                    <div className="grid grid-cols-3 gap-2">
                      {SPADES_TARGET_SCORE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleSpadesTargetScoreChange(opt.value)}
                          className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                            spadesSettings.targetScore === opt.value
                              ? 'bg-[#C81E2B] text-white border-[#E12D39]'
                              : 'bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 border-white/[0.08]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {spadesSettings.targetScore} نقطة
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-white/[0.06]">
                  <p className="text-xs text-slate-400 leading-relaxed">
                    تُكمل البوتات المقاعد الناقصة إلى ٤ لاعبين تلقائياً عند البدء (٢ ضد ٢).
                  </p>
                  {isHost && players.length < 4 && (
                    <button
                      type="button"
                      disabled={isAddingBot}
                      onClick={handleFillBotsForGame}
                      className="min-h-[36px] px-3.5 rounded-xl bg-[#C81E2B]/18 hover:bg-[#C81E2B]/28 border border-[#E12D39]/45 text-red-100 font-display font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      <span>أضف بوتات لإكمال ٤ لاعبين</span>
                    </button>
                  )}
                </div>

                {players.length > 4 && (
                  <p className="text-xs text-red-300 pt-0.5">
                    ملاحظة: يشارك أول ٤ لاعبين في الغرفة على طاولة سبيدس.
                  </p>
                )}
              </motion.div>
            )}

            {isIkhdaahomSelected && (
              <motion.div
                key="ikhdaahom-settings"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white">
                    إعدادات لعبة اخدعهم
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Category Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Layers className="w-4 h-4 text-red-400" />
                    <span>فئة الأسئلة</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="فئة أسئلة اخدعهم"
                    >
                      {SHARED_QUIZ_CATEGORIES.map((cat) => {
                        const active = ikhdaahomSettings.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            title={cat.shortDesc}
                            onClick={() => handleIkhdaahomCategoryChange(cat.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="leading-snug">{cat.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getSharedQuizCategoryLabel(ikhdaahomSettings.category)}
                    </p>
                  )}
                </div>

                <QuizRoundSettingsPanel
                  idPrefix="ikhdaahom"
                  isHost={isHost}
                  rounds={ikhdaahomSettings.totalRounds}
                  minRounds={5}
                  maxRounds={50}
                  roundsStep={1}
                  roundsLabel="عدد الأسئلة"
                  roundsUnit="سؤال"
                  roundsShortUnit="سؤال"
                  onRoundsChange={handleIkhdaahomRoundsChange}
                  durationSec={ikhdaahomSettings.voteDurationSec}
                  minDurationSec={10}
                  maxDurationSec={60}
                  durationStep={5}
                  durationLabel="وقت التصويت لكل سؤال"
                  onDurationChange={handleIkhdaahomVoteDurationChange}
                  secondaryDuration={{
                    value: ikhdaahomSettings.bluffDurationSec,
                    min: 15,
                    max: 60,
                    step: 5,
                    label: 'وقت تأليف الكذبة',
                    onChange: handleIkhdaahomBluffDurationChange,
                  }}
                  speedBonus={ikhdaahomSettings.speedBonus !== false}
                  onSpeedBonusChange={handleIkhdaahomSpeedBonusChange}
                  autoAdvance={{
                    value: ikhdaahomSettings.autoAdvanceSec,
                    onChange: handleIkhdaahomAutoAdvanceChange,
                  }}
                />
              </motion.div>
            )}

            {isMafiaSelected && (
              <motion.div
                key="mafia-settings"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white">
                    إعدادات لعبة مافيا (٥ إلى ١٤ لاعباً)
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Balanced Roles Preview */}
                {(() => {
                  const effectiveCount = Math.min(
                    Math.max(players.length, MAFIA_MIN_PLAYERS),
                    MAFIA_MAX_PLAYERS,
                  );
                  const counts = computeMafiaRoleCounts(effectiveCount);
                  return (
                    <div className="rounded-2xl bg-[#0F1117] border border-white/[0.07] px-4 py-3 text-xs text-slate-300 flex flex-wrap items-center gap-2 tabular-nums">
                      <span className="font-bold text-red-300">
                        توزيع الأدوار لـ {effectiveCount} لاعبين:
                      </span>
                      <span>{counts.mafia} مافيا</span>
                      <span aria-hidden="true">·</span>
                      <span>{counts.doctor} طبيب</span>
                      <span aria-hidden="true">·</span>
                      <span>{counts.detective} محقق</span>
                      <span aria-hidden="true">·</span>
                      <span>{counts.villagers} مواطنين</span>
                    </div>
                  );
                })()}

                {/* Night Duration */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Moon className="w-4 h-4 text-indigo-300" />
                    <span>مدة الليل</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-3 gap-2.5"
                      role="radiogroup"
                      aria-label="مدة مرحلة الليل"
                    >
                      {MAFIA_NIGHT_DURATION_OPTIONS.map((opt) => {
                        const active = mafiaSettings.nightDurationSec === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleMafiaNightDurationChange(opt.value)}
                            className={`min-h-[44px] px-3 rounded-2xl text-sm font-semibold transition-colors tabular-nums cursor-pointer ${
                              active
                                ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100 font-bold'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/20'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold tabular-nums">
                      {mafiaSettings.nightDurationSec} ثانية
                    </p>
                  )}
                </div>

                {/* Day Duration */}
                <div className="space-y-2.5 pt-2.5 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Sun className="w-4 h-4 text-red-400" />
                    <span>مدة النقاش والتصويت في النهار</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-3 gap-2.5"
                      role="radiogroup"
                      aria-label="مدة مرحلة النهار"
                    >
                      {MAFIA_DAY_DURATION_OPTIONS.map((opt) => {
                        const active = mafiaSettings.dayDurationSec === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleMafiaDayDurationChange(opt.value)}
                            className={`min-h-[44px] px-3 rounded-2xl text-sm font-semibold transition-colors tabular-nums cursor-pointer ${
                              active
                                ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100 font-bold'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/20'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold tabular-nums">
                      {mafiaSettings.dayDurationSec} ثانية
                    </p>
                  )}
                </div>

                {/* Doctor Self-Heal Setting */}
                <div className="space-y-2.5 pt-2.5 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>حماية الطبيب لنفسه ليلاً</span>
                  </div>
                  {isHost ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleMafiaSelfHealToggle(true)}
                        className={`min-h-[44px] px-3 rounded-2xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                          mafiaSettings.doctorCanSelfHeal
                            ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-200 font-bold'
                            : 'bg-[#0F1117] border border-white/[0.08] text-slate-300 hover:border-white/20'
                        }`}
                      >
                        مسموح للطبيب حماية نفسه
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMafiaSelfHealToggle(false)}
                        className={`min-h-[44px] px-3 rounded-2xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                          !mafiaSettings.doctorCanSelfHeal
                            ? 'bg-[#C81E2B]/18 border border-[#E12D39] text-red-100 font-bold'
                            : 'bg-[#0F1117] border border-white/[0.08] text-slate-300 hover:border-white/20'
                        }`}
                      >
                        حماية الآخرين فقط
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm text-emerald-300 font-semibold">
                      {mafiaSettings.doctorCanSelfHeal
                        ? 'مسموح للطبيب حماية نفسه'
                        : 'حماية الآخرين فقط'}
                    </p>
                  )}
                </div>
              </motion.div>
            )}

            {isMeenElaqrabSelected && (
              <motion.div
                key="meen-elaqrab-settings"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white">
                    إعدادات لعبة مين الأقرب (٢ إلى ١٦ لاعباً)
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Category Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Layers className="w-4 h-4 text-red-400" />
                    <span>فئة الأسئلة</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="فئة أسئلة مين الأقرب"
                    >
                      {MEEN_ELAQRAB_CATEGORIES.map((cat) => {
                        const active = meenElaqrabSettings.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            title={cat.shortDesc}
                            onClick={() => handleMeenElaqrabCategoryChange(cat.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="leading-snug">{cat.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getSharedQuizCategoryLabel(meenElaqrabSettings.category)}
                    </p>
                  )}
                </div>

                <QuizRoundSettingsPanel
                  idPrefix="meen-elaqrab"
                  isHost={isHost}
                  rounds={meenElaqrabSettings.totalRounds}
                  minRounds={5}
                  maxRounds={50}
                  roundsStep={1}
                  roundsLabel="عدد الأسئلة"
                  roundsUnit="سؤال"
                  roundsShortUnit="سؤال"
                  onRoundsChange={handleMeenElaqrabRoundsChange}
                  durationSec={meenElaqrabSettings.guessDurationSec}
                  minDurationSec={10}
                  maxDurationSec={60}
                  durationStep={5}
                  durationLabel="وقت كل سؤال"
                  onDurationChange={handleMeenElaqrabDurationChange}
                  speedBonus={meenElaqrabSettings.speedBonus !== false}
                  onSpeedBonusChange={handleMeenElaqrabSpeedBonusChange}
                  difficulty={{
                    value: meenElaqrabSettings.difficulty,
                    onChange: handleMeenElaqrabDifficultyChange,
                  }}
                  autoAdvance={{
                    value: meenElaqrabSettings.autoAdvanceSec,
                    onChange: handleMeenElaqrabAutoAdvanceChange,
                  }}
                />

                <p className="text-xs text-slate-400 pt-2 border-t border-white/[0.06]">
                  الأقرب للرقم الصحيح يحصل على +١٠٠ نقطة، والإصابة الدقيقة تمنح +٥٠ نقطة إضافية!
                </p>
              </motion.div>
            )}

            {isWhoAmISelected && (
              <motion.div
                key="who-am-i-settings"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white">
                    إعدادات لعبة من أنا؟ (٢ إلى ١٦ لاعباً)
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Category Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Sparkles className="w-4 h-4 text-red-400" />
                    <span>تصنيف الأسئلة</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="تصنيف لعبة من أنا؟"
                    >
                      {WHO_AM_I_CATEGORIES.map((cat) => {
                        const active = whoAmISettings.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleWhoAmICategoryChange(cat.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="leading-snug">{cat.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getWhoAmICategoryLabel(whoAmISettings.category)}
                    </p>
                  )}
                </div>

                <QuizRoundSettingsPanel
                  idPrefix="who-am-i"
                  isHost={isHost}
                  rounds={whoAmISettings.roundsPerPlayer}
                  minRounds={1}
                  maxRounds={15}
                  roundsStep={1}
                  roundsLabel="عدد الجولات"
                  roundsUnit="جولة"
                  roundsShortUnit="جولة"
                  onRoundsChange={handleWhoAmIRoundsChange}
                  durationSec={whoAmISettings.turnDurationSec}
                  minDurationSec={15}
                  maxDurationSec={120}
                  durationStep={5}
                  durationLabel="مدة كل جولة"
                  onDurationChange={handleWhoAmIDurationChange}
                  speedBonus={whoAmISettings.speedBonus !== false}
                  onSpeedBonusChange={handleWhoAmISpeedBonusChange}
                  difficulty={{
                    value: whoAmISettings.difficulty,
                    onChange: handleWhoAmIDifficultyChange,
                  }}
                  autoAdvance={{
                    value: whoAmISettings.autoAdvanceSec,
                    label: 'الانتقال للجولة التالية',
                    onChange: handleWhoAmIAutoAdvanceChange,
                  }}
                />

                <p className="text-xs text-slate-400 pt-2 border-t border-white/[0.06]">
                  تبدأ الجولة بالتلميح الأول وتتوالى التلميحات حتى ٤ تلميحات (٤٠٠←١٠٠ نقطة)، ولكل لاعب ٣ تخمينات فقط مع إشارة «قريب جداً!» ومنع كشف الإجابة في الدردشة.
                </p>
              </motion.div>
            )}

            {isMazadSelected && (
              <motion.div
                key="mazad-settings"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white">
                    إعدادات لعبة مزاد (٢ إلى ١٦ لاعباً)
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Shared Quiz Category Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Sparkles className="w-4 h-4 text-red-400" />
                    <span>فئة التحديات</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="فئة تحديات مزاد"
                    >
                      {SHARED_QUIZ_CATEGORIES.map((cat) => {
                        const active = mazadSettings.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            title={cat.shortDesc}
                            onClick={() => handleMazadCategoryChange(cat.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="leading-snug">{cat.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getSharedQuizCategoryLabel(mazadSettings.category)}
                    </p>
                  )}
                </div>

                <QuizRoundSettingsPanel
                  idPrefix="mazad"
                  isHost={isHost}
                  rounds={mazadSettings.totalRounds}
                  minRounds={3}
                  maxRounds={30}
                  roundsStep={1}
                  roundsLabel="عدد الجولات"
                  roundsUnit="جولة"
                  roundsShortUnit="جولة"
                  onRoundsChange={handleMazadRoundsChange}
                  durationSec={mazadSettings.proofDurationSec ?? MAZAD_PROOF_DURATION_SEC}
                  minDurationSec={10}
                  maxDurationSec={60}
                  durationStep={5}
                  durationLabel="وقت الإثبات لكل جولة"
                  onDurationChange={handleMazadProofDurationChange}
                  speedBonus={mazadSettings.speedBonus !== false}
                  onSpeedBonusChange={handleMazadSpeedBonusChange}
                  autoAdvance={{
                    value: mazadSettings.autoAdvanceSec,
                    label: 'الانتقال للجولة التالية',
                    onChange: handleMazadAutoAdvanceChange,
                  }}
                />

                <p className="text-xs text-slate-400 pt-2 border-t border-white/[0.06]">
                  تُعرض فئة في كل جولة، زايد برقم أعلى ثم أثبت إجاباتك خلال{' '}
                  <span className="tabular-nums">
                    {mazadSettings.proofDurationSec ?? MAZAD_PROOF_DURATION_SEC}
                  </span>{' '}
                  ثانية دون تكرار!
                </p>
              </motion.div>
            )}

            {isTriviaSelected && (
              <motion.div
                key="trivia-settings"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white">
                    إعدادات معلومات عامة (٢ إلى ١٦ لاعباً)
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Shared Quiz Category Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Sparkles className="w-4 h-4 text-red-400" />
                    <span>فئة الأسئلة</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="فئة أسئلة معلومات عامة"
                    >
                      {TRIVIA_GENERAL_INFO_CATEGORIES.map((cat) => {
                        const active = triviaSettings.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            title={cat.shortDesc}
                            onClick={() => handleTriviaCategoryChange(cat.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="leading-snug">{cat.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getSharedQuizCategoryLabel(triviaSettings.category)}
                    </p>
                  )}
                </div>

                <QuizRoundSettingsPanel
                  idPrefix="trivia"
                  isHost={isHost}
                  rounds={triviaSettings.totalRounds}
                  minRounds={5}
                  maxRounds={50}
                  roundsStep={1}
                  roundsLabel="عدد الأسئلة"
                  roundsUnit="سؤال"
                  roundsShortUnit="سؤال"
                  onRoundsChange={handleTriviaRoundsChange}
                  durationSec={triviaSettings.questionDurationSec}
                  minDurationSec={10}
                  maxDurationSec={60}
                  durationStep={5}
                  durationLabel="وقت كل سؤال"
                  onDurationChange={handleTriviaDurationChange}
                  speedBonus={triviaSettings.speedBonus !== false}
                  onSpeedBonusChange={handleTriviaSpeedBonusChange}
                  difficulty={{
                    value: triviaSettings.difficulty,
                    onChange: handleTriviaDifficultyChange,
                  }}
                  autoAdvance={{
                    value: triviaSettings.autoAdvanceSec,
                    onChange: handleTriviaAutoAdvanceChange,
                  }}
                />

                <p className="text-xs text-slate-400 pt-2 border-t border-white/[0.06]">
                  أجب بدقة لتتصدر الترتيب مع مضاعفة السلسلة، واكتشف الإجابة الصحيحة وترتيب السرعة بعد كل سؤال!
                </p>
              </motion.div>
            )}

            {isBuzzerSelected && (
              <motion.div
                key="buzzer-settings"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white">
                    إعدادات لعبة الجرس (٢ إلى ١٦ لاعباً)
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Shared Quiz Category Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Sparkles className="w-4 h-4 text-red-400" />
                    <span>فئة الأسئلة</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="فئة أسئلة لعبة الجرس"
                    >
                      {BUZZER_BELL_CATEGORIES.map((cat) => {
                        const active = buzzerSettings.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            title={cat.shortDesc}
                            onClick={() => handleBuzzerCategoryChange(cat.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="leading-snug">{cat.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getSharedQuizCategoryLabel(buzzerSettings.category)}
                    </p>
                  )}
                </div>

                {/* Buzzer Answer Mode Selector */}
                <div className="space-y-2.5 pt-3 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Layers className="w-4 h-4 text-red-400" />
                    <span>نمط الإجابة</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="نمط الإجابة في لعبة الجرس"
                    >
                      {BUZZER_ANSWER_MODES.map((modeOpt) => {
                        const active =
                          (buzzerSettings.answerMode ?? 'mixed') === modeOpt.id;
                        return (
                          <button
                            key={modeOpt.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            title={modeOpt.shortDesc}
                            onClick={() => handleBuzzerAnswerModeChange(modeOpt.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              modeOpt.id === 'mixed' ? 'col-span-2' : ''
                            } ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="leading-snug">{modeOpt.label}</span>
                            {active && (
                              <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getBuzzerAnswerModeLabel(buzzerSettings.answerMode)}
                    </p>
                  )}
                </div>

                <QuizRoundSettingsPanel
                  idPrefix="buzzer"
                  isHost={isHost}
                  rounds={buzzerSettings.totalRounds}
                  minRounds={5}
                  maxRounds={50}
                  roundsStep={1}
                  roundsLabel="عدد الأسئلة"
                  roundsUnit="سؤال"
                  roundsShortUnit="سؤال"
                  onRoundsChange={handleBuzzerRoundsChange}
                  durationSec={buzzerSettings.answerDurationSec}
                  minDurationSec={10}
                  maxDurationSec={60}
                  durationStep={5}
                  durationLabel="وقت الإجابة بعد الجرس"
                  onDurationChange={handleBuzzerDurationChange}
                  speedBonus={buzzerSettings.speedBonus !== false}
                  onSpeedBonusChange={handleBuzzerSpeedBonusChange}
                  difficulty={{
                    value: buzzerSettings.difficulty,
                    onChange: handleBuzzerDifficultyChange,
                  }}
                  autoAdvance={{
                    value: buzzerSettings.autoAdvanceSec,
                    onChange: handleBuzzerAutoAdvanceChange,
                  }}
                />

                <p className="text-xs text-slate-400 pt-2 border-t border-white/[0.06]">
                  تبدأ كل جولة بلحظة قراءة قصيرة للعدالة قبل تفعيل الجرس؛ أول من يضغط يجيب بالاختيارات أو الكتابة، والخطأ يخصم نقاطاً ويفتح فرصة الخطف!
                </p>
              </motion.div>
            )}

            {isFlagsSelected && (
              <motion.div
                key="flags-settings"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white flex items-center gap-2">
                    <Flag className="w-5 h-5 text-red-400" />
                    <span>إعدادات لعبة أعلام (٢ إلى ١٦ لاعباً)</span>
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Flags Scope Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Sparkles className="w-4 h-4 text-red-400" />
                    <span>نطاق الأعلام</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="نطاق أعلام الدول"
                    >
                      {FLAGS_CATEGORIES.map((cat) => {
                        const active = flagsSettings.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleFlagsCategoryChange(cat.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              cat.id === 'all' ? 'col-span-2' : ''
                            } ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="leading-snug">{cat.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getFlagsCategoryLabel(flagsSettings.category)}
                    </p>
                  )}
                </div>

                {/* Flags Answer Mode Selector */}
                <div className="space-y-2.5 pt-3 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Layers className="w-4 h-4 text-red-400" />
                    <span>طريقة الإجابة</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="طريقة الإجابة في لعبة أعلام"
                    >
                      {FLAGS_ANSWER_MODES.map((modeOpt) => {
                        const active = flagsSettings.answerMode === modeOpt.id;
                        return (
                          <button
                            key={modeOpt.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleFlagsAnswerModeChange(modeOpt.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              modeOpt.id === 'mixed' ? 'col-span-2' : ''
                            } ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="leading-snug">{modeOpt.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getFlagsAnswerModeLabel(flagsSettings.answerMode)}
                    </p>
                  )}
                </div>

                <QuizRoundSettingsPanel
                  idPrefix="flags"
                  isHost={isHost}
                  rounds={flagsSettings.totalRounds}
                  minRounds={5}
                  maxRounds={50}
                  roundsStep={1}
                  roundsLabel="عدد الأعلام"
                  roundsUnit="علم"
                  roundsShortUnit="علم"
                  onRoundsChange={handleFlagsRoundsChange}
                  durationSec={flagsSettings.questionDurationSec}
                  minDurationSec={10}
                  maxDurationSec={60}
                  durationStep={5}
                  durationLabel="وقت كل علم"
                  onDurationChange={handleFlagsDurationChange}
                  speedBonus={flagsSettings.speedBonus !== false}
                  onSpeedBonusChange={handleFlagsSpeedBonusChange}
                  difficulty={{
                    value: flagsSettings.difficulty,
                    onChange: handleFlagsDifficultyChange,
                  }}
                  autoAdvance={{
                    value: flagsSettings.autoAdvanceSec,
                    label: 'الانتقال للعلم التالي',
                    onChange: handleFlagsAutoAdvanceChange,
                  }}
                />

                <p className="text-xs text-slate-400 pt-2 border-t border-white/[0.06]">
                  يظهر العلم بوضوح للجميع؛ خمن اسم الدولة بالاختيار السريع أو الكتابة مع نقاط السرعة والسلسلة ومعلومة جغرافية بعد كل جولة!
                </p>
              </motion.div>
            )}

            {isProverbsSelected && (
              <motion.div
                key="proverbs-settings"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white flex items-center gap-2">
                    <ScrollText className="w-5 h-5 text-red-400" />
                    <span>إعدادات أكمل المثل (٢ إلى ١٦ لاعباً)</span>
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Proverbs Category Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Sparkles className="w-4 h-4 text-red-400" />
                    <span>فئة الأمثال والحكم</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="فئة لعبة أكمل المثل"
                    >
                      {PROVERBS_CATEGORIES.map((cat) => {
                        const active = proverbsSettings.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleProverbsCategoryChange(cat.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              cat.id === 'mixed' || cat.id === 'life' ? 'col-span-2' : ''
                            } ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="leading-snug">{cat.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getProverbsCategoryLabel(proverbsSettings.category)}
                    </p>
                  )}
                </div>

                {/* Proverbs Answer Mode Selector */}
                <div className="space-y-2.5 pt-3 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Layers className="w-4 h-4 text-red-400" />
                    <span>نمط الإجابة</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="نمط الإجابة في لعبة أكمل المثل"
                    >
                      {PROVERBS_ANSWER_MODES.map((modeOpt) => {
                        const active = proverbsSettings.answerMode === modeOpt.id;
                        return (
                          <button
                            key={modeOpt.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleProverbsAnswerModeChange(modeOpt.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              modeOpt.id === 'mixed' ? 'col-span-2' : ''
                            } ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="leading-snug">{modeOpt.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getProverbsAnswerModeLabel(proverbsSettings.answerMode)}
                    </p>
                  )}
                </div>

                <QuizRoundSettingsPanel
                  idPrefix="proverbs"
                  isHost={isHost}
                  rounds={proverbsSettings.totalRounds}
                  minRounds={5}
                  maxRounds={50}
                  roundsStep={1}
                  roundsLabel="عدد الأمثال"
                  roundsUnit="مثل"
                  roundsShortUnit="مثل"
                  onRoundsChange={handleProverbsRoundsChange}
                  durationSec={proverbsSettings.questionDurationSec}
                  minDurationSec={10}
                  maxDurationSec={60}
                  durationStep={5}
                  durationLabel="وقت كل مثل"
                  onDurationChange={handleProverbsDurationChange}
                  speedBonus={proverbsSettings.speedBonus !== false}
                  onSpeedBonusChange={handleProverbsSpeedBonusChange}
                  difficulty={{
                    value: proverbsSettings.difficulty,
                    onChange: handleProverbsDifficultyChange,
                  }}
                  autoAdvance={{
                    value: proverbsSettings.autoAdvanceSec,
                    label: 'الانتقال للمثل التالي',
                    onChange: handleProverbsAutoAdvanceChange,
                  }}
                />

                <p className="text-xs text-slate-400 pt-2 border-t border-white/[0.06]">
                  يظهر بداية المثل ويُطلب إكمال الجزء الناقص بالاختيار الذكي أو الكتابة السريعة مع كشف المثل الكامل ومعناه بعد كل جولة!
                </p>
              </motion.div>
            )}

            {isRoyalRumbleSelected && (
              <motion.div
                key="royal-rumble-settings"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Swords className="w-4 h-4 text-red-400" />
                    <h3 className="text-sm font-bold text-white">إعدادات الرويال رامبل</h3>
                  </div>
                  {!isHost && (
                    <span className="text-[11px] text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Category Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Sparkles className="w-4 h-4 text-red-400" />
                    <span>تصنيف الأسئلة</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="تصنيف أسئلة الرويال رامبل"
                    >
                      {ROYAL_RUMBLE_CATEGORIES.map((cat) => {
                        const active = royalRumbleSettings.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleRoyalRumbleCategoryChange(cat.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              cat.id === 'mixed' ? 'col-span-2' : ''
                            } ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="leading-snug">{cat.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getRoyalRumbleCategoryLabel(royalRumbleSettings.category)}
                    </p>
                  )}
                </div>

                {/* Stacked Rounds & Duration Cards (Single Column for Clean Breathing Room) */}
                <div className="grid grid-cols-1 gap-3 pt-3 border-t border-white/[0.07]">
                  {/* Rounds Card */}
                  <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-bold text-slate-200">
                        عدد الجولات
                      </span>
                      <span className="text-xs sm:text-sm font-black text-red-300 tabular-nums">
                        {royalRumbleSettings.totalRounds} جولة
                      </span>
                    </div>
                    {isHost && (
                      <>
                        <input
                          type="range"
                          min={3}
                          max={20}
                          step={1}
                          value={royalRumbleSettings.totalRounds}
                          onChange={(e) =>
                            handleRoyalRumbleRoundsChange(Number(e.target.value))
                          }
                          aria-label="عدد جولات الرويال رامبل"
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                        <div className="grid grid-cols-2 min-[380px]:grid-cols-4 gap-1.5">
                          {[5, 8, 10, 15].map((preset) => {
                            const active = royalRumbleSettings.totalRounds === preset;
                            return (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => handleRoyalRumbleRoundsChange(preset)}
                                className={`min-h-[34px] px-2 rounded-xl text-xs font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap min-w-0 ${
                                  active
                                    ? 'bg-[#C81E2B] text-white'
                                    : 'bg-[#15171E] border border-white/10 text-slate-300 hover:border-red-500/50'
                                }`}
                              >
                                {preset} جولات
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Round Duration Card (Supports Open/Flexible Timer) */}
                  <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-bold text-slate-200">
                        مدة التفكير والكتابة
                      </span>
                      <span className="text-xs sm:text-sm font-black text-red-300 tabular-nums">
                        {royalRumbleSettings.roundDurationSec <= 0
                          ? 'مفتوح / مرن'
                          : `${royalRumbleSettings.roundDurationSec} ثانية`}
                      </span>
                    </div>
                    {isHost && (
                      <>
                        <input
                          type="range"
                          min={0}
                          max={90}
                          step={5}
                          value={royalRumbleSettings.roundDurationSec}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            handleRoyalRumbleDurationChange(v < 10 ? 0 : v);
                          }}
                          aria-label="مدة الجولة في الرويال رامبل"
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                        <div className="grid grid-cols-3 min-[380px]:grid-cols-5 gap-1.5">
                          {[
                            { value: 0, label: 'مفتوح' },
                            { value: 15, label: '15 ث' },
                            { value: 30, label: '30 ث' },
                            { value: 45, label: '45 ث' },
                            { value: 60, label: '60 ث' },
                          ].map((preset) => {
                            const active =
                              royalRumbleSettings.roundDurationSec === preset.value;
                            return (
                              <button
                                key={preset.value}
                                type="button"
                                onClick={() =>
                                  handleRoyalRumbleDurationChange(preset.value)
                                }
                                className={`min-h-[34px] px-1.5 rounded-xl text-xs font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                                  active
                                    ? 'bg-[#C81E2B] text-white'
                                    : 'bg-[#15171E] border border-white/10 text-slate-300 hover:border-red-500/50'
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-400 pt-2 border-t border-white/[0.06]">
                  كل إجابة فريدة ومختلفة عن البقية تمنحك +١ نقطة، والإجابات المتشابهة تتصادم وتخرج بصفر — مع أدوات تحكيم فورية للهوست بعد كل كشف!
                </p>
              </motion.div>
            )}

            {isWordRushSelected && (
              <motion.div
                key="word-rush-settings"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Type className="w-4 h-4 text-red-400" />
                    <h3 className="text-sm font-bold text-white">إعدادات لعبة الكلمات</h3>
                  </div>
                  {!isHost && (
                    <span className="text-[11px] text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Letter Selection Mode */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Sparkles className="w-4 h-4 text-red-400" />
                    <span>طريقة اختيار الحرف</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-1 gap-2"
                      role="radiogroup"
                      aria-label="طريقة اختيار حرف الجولة"
                    >
                      {WORD_RUSH_LETTER_MODES.map((opt) => {
                        const active = wordRushSettings.letterMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleWordRushLetterModeChange(opt.id)}
                            className={`w-full px-3 py-2.5 rounded-xl text-right transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <div>
                              <div className="text-[13px] font-bold leading-snug">
                                {opt.label}
                              </div>
                              <div className="text-[11px] text-slate-400 font-normal mt-0.5">
                                {opt.description}
                              </div>
                            </div>
                            {active && (
                              <Check className="w-4 h-4 text-red-300 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getWordRushLetterModeLabel(wordRushSettings.letterMode)}
                    </p>
                  )}
                </div>

                {/* Tie Rule Selector */}
                <div className="space-y-2.5 pt-3 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Crown className="w-4 h-4 text-amber-400" />
                    <span>قاعدة التعادل في الصدارة</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="قاعدة التعادل في لعبة الكلمات"
                    >
                      {WORD_RUSH_TIE_RULES.map((rule) => {
                        const active = wordRushSettings.tieRule === rule.id;
                        return (
                          <button
                            key={rule.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleWordRushTieRuleChange(rule.id)}
                            className={`w-full px-3 py-2.5 rounded-xl text-right transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <div>
                              <div className="text-xs font-bold leading-snug">
                                {rule.label}
                              </div>
                              <div className="text-[11px] text-slate-400 font-normal mt-0.5">
                                {rule.description}
                              </div>
                            </div>
                            {active && (
                              <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getWordRushTieRuleLabel(wordRushSettings.tieRule)}
                    </p>
                  )}
                </div>

                {/* Stacked Rounds & Duration Cards (Single Column for Clean Breathing Room) */}
                <div className="grid grid-cols-1 gap-3 pt-3 border-t border-white/[0.07]">
                  {/* Rounds Card */}
                  <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-bold text-slate-200">
                        عدد الجولات
                      </span>
                      <span className="text-xs sm:text-sm font-black text-red-300 tabular-nums">
                        {wordRushSettings.totalRounds} جولة
                      </span>
                    </div>
                    {isHost && (
                      <>
                        <input
                          type="range"
                          min={2}
                          max={20}
                          step={1}
                          value={wordRushSettings.totalRounds}
                          onChange={(e) =>
                            handleWordRushRoundsChange(Number(e.target.value))
                          }
                          aria-label="عدد جولات لعبة الكلمات"
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                        <div className="grid grid-cols-2 min-[380px]:grid-cols-4 gap-1.5">
                          {[3, 5, 8, 10].map((preset) => {
                            const active = wordRushSettings.totalRounds === preset;
                            return (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => handleWordRushRoundsChange(preset)}
                                className={`min-h-[34px] px-2 rounded-xl text-xs font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap min-w-0 ${
                                  active
                                    ? 'bg-[#C81E2B] text-white'
                                    : 'bg-[#15171E] border border-white/10 text-slate-300 hover:border-red-500/50'
                                }`}
                              >
                                {preset} جولات
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Round Duration Card */}
                  <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-bold text-slate-200">
                        مدة كل جولة
                      </span>
                      <span className="text-xs sm:text-sm font-black text-red-300 tabular-nums">
                        {wordRushSettings.roundDurationSec} ثانية
                      </span>
                    </div>
                    {isHost && (
                      <>
                        <input
                          type="range"
                          min={15}
                          max={120}
                          step={5}
                          value={wordRushSettings.roundDurationSec}
                          onChange={(e) =>
                            handleWordRushDurationChange(Number(e.target.value))
                          }
                          aria-label="مدة الجولة في لعبة الكلمات"
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                        <div className="grid grid-cols-3 min-[380px]:grid-cols-5 gap-1.5">
                          {[20, 30, 45, 60, 90].map((sec) => {
                            const active =
                              wordRushSettings.roundDurationSec === sec;
                            return (
                              <button
                                key={sec}
                                type="button"
                                onClick={() => handleWordRushDurationChange(sec)}
                                className={`min-h-[34px] px-1.5 rounded-xl text-xs font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                                  active
                                    ? 'bg-[#C81E2B] text-white'
                                    : 'bg-[#15171E] border border-white/10 text-slate-300 hover:border-red-500/50'
                                }`}
                              >
                                {sec} ث
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-400 pt-2 border-t border-white/[0.06]">
                  اكتب أكبر عدد من الكلمات التي تبدأ بحرف الجولة، ثم يراجع الهوست كلمات الجميع ويعتمدها بضغطة واحدة — وصاحب أعلى عدد كلمات مقبولة يكسب +١ نقطة!
                </p>
              </motion.div>
            )}

            {isReversedWordsSelected && (
              <motion.div
                key="reversed-words-settings"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base sm:text-lg text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-red-400" />
                    <span>إعدادات الكلمات المعكوسة (٢ إلى ١٦ لاعباً)</span>
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-slate-400">
                      يحددها صاحب الغرفة قبل البدء
                    </span>
                  )}
                </div>

                {/* Category Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <Layers className="w-4 h-4 text-red-400" />
                    <span>فئة الكلمات</span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="فئة لعبة الكلمات المعكوسة"
                    >
                      {REVERSED_WORDS_CATEGORIES.map((cat) => {
                        const active = reversedWordsSettings.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleReversedWordsCategoryChange(cat.id)}
                            className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              cat.id === 'mixed' ? 'col-span-2' : ''
                            } ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="leading-snug">{cat.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {getReversedWordsCategoryLabel(reversedWordsSettings.category)}
                    </p>
                  )}
                </div>

                {/* Letter Flash Speed Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-200">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-red-400" />
                      <span>سرعة ظهور الحروف</span>
                    </div>
                    <span className="text-xs font-bold text-amber-300 tabular-nums">
                      {
                        getReversedWordsLetterSpeedConfig(
                          reversedWordsSettings.letterSpeed,
                        ).hint
                      }
                    </span>
                  </div>
                  {isHost ? (
                    <div
                      className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2"
                      role="radiogroup"
                      aria-label="سرعة ظهور الحروف في الكلمات المعكوسة"
                    >
                      {REVERSED_WORDS_LETTER_SPEEDS.map((opt) => {
                        const active =
                          (reversedWordsSettings.letterSpeed ?? 'medium') ===
                          opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() =>
                              handleReversedWordsLetterSpeedChange(opt.id)
                            }
                            className={`min-h-[48px] px-2.5 py-2 rounded-xl transition-colors flex flex-col items-center justify-center gap-0.5 text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold shadow-sm shadow-amber-500/10'
                                : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25 font-semibold'
                            }`}
                          >
                            <span className="text-xs sm:text-[13px] leading-tight">
                              {opt.label}
                            </span>
                            <span className="text-[10px] text-slate-400 tabular-nums leading-snug">
                              {opt.hint}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {
                        getReversedWordsLetterSpeedConfig(
                          reversedWordsSettings.letterSpeed,
                        ).label
                      }
                    </p>
                  )}
                </div>

                <QuizRoundSettingsPanel
                  idPrefix="reversed-words"
                  isHost={isHost}
                  rounds={reversedWordsSettings.totalRounds}
                  minRounds={3}
                  maxRounds={30}
                  roundsStep={1}
                  roundsLabel="عدد الكلمات"
                  roundsUnit="كلمة"
                  roundsShortUnit="كلمة"
                  onRoundsChange={handleReversedWordsRoundsChange}
                  durationSec={reversedWordsSettings.questionDurationSec}
                  minDurationSec={10}
                  maxDurationSec={60}
                  durationStep={5}
                  durationLabel="وقت الإجابة بعد اختفاء الحروف"
                  onDurationChange={handleReversedWordsDurationChange}
                  hideSpeedBonus
                  difficulty={{
                    value: reversedWordsSettings.difficulty,
                    onChange: handleReversedWordsDifficultyChange,
                  }}
                  autoAdvance={{
                    value: reversedWordsSettings.autoAdvanceSec,
                    label: 'الانتقال للكلمة التالية',
                    onChange: handleReversedWordsAutoAdvanceChange,
                  }}
                />

                <p className="text-xs text-slate-400 pt-2 border-t border-white/[0.06]">
                  يظهر كل حرف معكوساً على حدة ثم يختفي قبل التالي ويبقى الإدخال مقفلاً للجميع؛ وبعد اختفاء آخر حرف تختفي الكلمة ويُفتح السباق لأسرع إجابة صحيحة!
                </p>
              </motion.div>
            )}

            {isBilliardsSelected && (
              <motion.div
                key="billiards"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-4"
              >
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-300 block">
                    نظام اللعب (عدد اللاعبين)
                  </label>
                  {isHost ? (
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="نظام لعب البلياردو"
                    >
                      {BILLIARDS_PLAY_FORMATS.map((fmt) => {
                        const active = billiardsSettings.playFormat === fmt.id;
                        return (
                          <button
                            key={fmt.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleBilliardsPlayFormatChange(fmt.id)}
                            className={`px-3 py-2.5 rounded-xl border text-right transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/20 border-[#E12D39] text-white'
                                : 'bg-[#0F1117] border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="block text-xs sm:text-sm font-bold leading-snug">
                              {fmt.label}
                            </span>
                            <span className="block text-[10px] sm:text-[11px] text-slate-400 mt-0.5 leading-snug">
                              {fmt.shortDesc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {BILLIARDS_PLAY_FORMATS.find(
                        (f) => f.id === billiardsSettings.playFormat,
                      )?.label ?? 'فردي (١ ضد ١)'}
                    </p>
                  )}
                </div>

                {billiardsSettings.playFormat === 'teams' && (() => {
                  const playerById = new Map(players.map((p) => [p.id, p]));
                  const teamAMembers = billiardsTeamResolution.teamAExplicitIds
                    .map((id) => playerById.get(id))
                    .filter((p): p is Player => Boolean(p));
                  const teamBMembers = billiardsTeamResolution.teamBExplicitIds
                    .map((id) => playerById.get(id))
                    .filter((p): p is Player => Boolean(p));
                  const unassignedPlayers = billiardsTeamResolution.unassignedIds
                    .map((id) => playerById.get(id))
                    .filter((p): p is Player => Boolean(p));
                  const myTeam =
                    billiardsTeamResolution.explicitAssignments[currentPlayerId] ?? null;
                  const canSelfJoinA = myTeam !== 'A' && teamAMembers.length < 2;
                  const canSelfJoinB = myTeam !== 'B' && teamBMembers.length < 2;
                  const mySeatEligible = players
                    .slice(0, 4)
                    .some((p) => p.id === currentPlayerId);

                  const renderTeamPanel = (
                    teamId: BilliardsTeamId,
                    title: string,
                    members: Player[],
                    canJoinSelf: boolean,
                  ) => {
                    const isRose = teamId === 'A';
                    const isMyTeam = myTeam === teamId;
                    const isFull = members.length >= 2;
                    return (
                      <div
                        className={`rounded-xl border p-2.5 space-y-2 ${
                          isRose
                            ? 'bg-rose-500/10 border-rose-500/25'
                            : 'bg-sky-500/10 border-sky-500/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className={`text-xs font-extrabold ${
                              isRose ? 'text-rose-300' : 'text-sky-300'
                            }`}
                          >
                            {title}
                          </span>
                          <span
                            className={`text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                              isFull
                                ? 'bg-emerald-500/20 text-emerald-200'
                                : 'bg-white/[0.06] text-slate-300'
                            }`}
                          >
                            {members.length} / 2
                          </span>
                        </div>

                        <div className="space-y-1.5 min-h-[58px]">
                          {[0, 1].map((slotIdx) => {
                            const m = members[slotIdx];
                            if (!m) {
                              return (
                                <div
                                  key={`empty-${teamId}-${slotIdx}`}
                                  className="px-2 py-1.5 rounded-lg border border-dashed border-white/10 text-[10px] text-slate-400 text-center"
                                >
                                  مقعد متاح
                                </div>
                              );
                            }
                            const canRemove = m.id === currentPlayerId || isHost;
                            return (
                              <div
                                key={m.id}
                                className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-[#0B0C10]/70 border border-white/[0.07]"
                              >
                                <span className="text-[11px] font-semibold text-white truncate">
                                  {m.name}
                                  {m.id === currentPlayerId ? ' (أنت)' : ''}
                                </span>
                                {canRemove && (
                                  <button
                                    type="button"
                                    onClick={() => onSetBilliardsPlayerTeam(m.id, null)}
                                    title="إخراج من الفريق"
                                    aria-label={`إخراج ${m.name} من ${title}`}
                                    className="w-5 h-5 rounded-md bg-white/[0.06] hover:bg-rose-500/25 text-slate-300 hover:text-rose-200 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {mySeatEligible && (
                          <button
                            type="button"
                            disabled={!isMyTeam && !canJoinSelf}
                            onClick={() =>
                              onSetBilliardsPlayerTeam(
                                currentPlayerId,
                                isMyTeam ? null : teamId,
                              )
                            }
                            className={`w-full min-h-[32px] px-2 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              isMyTeam
                                ? isRose
                                  ? 'bg-rose-500/25 border-rose-400/60 text-rose-100 hover:bg-rose-500/35'
                                  : 'bg-sky-500/25 border-sky-400/60 text-sky-100 hover:bg-sky-500/35'
                                : isRose
                                  ? 'bg-rose-500 hover:bg-rose-600 border-rose-400 text-white'
                                  : 'bg-sky-500 hover:bg-sky-600 border-sky-400 text-white'
                            }`}
                          >
                            {isMyTeam
                              ? 'مغادرة الفريق'
                              : isFull
                                ? 'الفريق مكتمل (٢/٢)'
                                : `انضمام إلى ${title}`}
                          </button>
                        )}
                      </div>
                    );
                  };

                  return (
                    <div className="rounded-xl bg-[#0F1117] border border-white/[0.08] p-2.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-slate-200">
                          اختيار الفريقين (٢ ضد ٢)
                        </span>
                        <span className="text-slate-400 tabular-nums">
                          {Math.min(4, players.length)} / 4 لاعبين
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {renderTeamPanel('A', 'الفريق أ', teamAMembers, canSelfJoinA)}
                        {renderTeamPanel('B', 'الفريق ب', teamBMembers, canSelfJoinB)}
                      </div>

                      {unassignedPlayers.length > 0 && (
                        <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-2 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                            <span>لاعبون بدون فريق (سيُوزّعون تلقائياً عند البدء)</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {unassignedPlayers.map((p) => {
                              const canAssign = p.id === currentPlayerId || isHost;
                              return (
                                <div
                                  key={p.id}
                                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#0B0C10] border border-white/[0.08] text-[11px]"
                                >
                                  <span className="text-slate-200 font-semibold truncate max-w-[100px]">
                                    {p.name}
                                  </span>
                                  {canAssign && (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={teamAMembers.length >= 2}
                                        onClick={() => onSetBilliardsPlayerTeam(p.id, 'A')}
                                        className="px-1.5 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 font-bold text-[10px] disabled:opacity-35 cursor-pointer"
                                      >
                                        أ
                                      </button>
                                      <button
                                        type="button"
                                        disabled={teamBMembers.length >= 2}
                                        onClick={() => onSetBilliardsPlayerTeam(p.id, 'B')}
                                        className="px-1.5 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 font-bold text-[10px] disabled:opacity-35 cursor-pointer"
                                      >
                                        ب
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-300 block">
                    نمط لعبة البلياردو
                  </label>
                  {isHost ? (
                    <div
                      className="grid grid-cols-1 gap-2"
                      role="radiogroup"
                      aria-label="نمط البلياردو"
                    >
                      {BILLIARDS_MODES.map((m) => {
                        const active = billiardsSettings.mode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleBilliardsModeChange(m.id)}
                            className={`px-3.5 py-2.5 rounded-xl border text-right transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/20 border-[#E12D39] text-white'
                                : 'bg-[#0F1117] border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="block text-sm font-bold leading-snug">
                              {m.label}
                            </span>
                            <span className="block text-[11px] text-slate-400 mt-0.5 leading-snug">
                              {m.shortDesc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-red-300 font-semibold">
                      {BILLIARDS_MODES.find((m) => m.id === billiardsSettings.mode)?.label ??
                        '8-Ball (كلاسيك)'}
                    </p>
                  )}
                </div>

                {billiardsSettings.mode === 'speed-pool' && (
                  <div className="space-y-2 pt-1">
                    <label className="text-xs font-bold text-slate-300 block">
                      مدة التحدي
                    </label>
                    {isHost ? (
                      <div
                        className="grid grid-cols-3 gap-2"
                        role="radiogroup"
                        aria-label="مدة تحدي السرعة"
                      >
                        {BILLIARDS_SPEED_DURATIONS.map((sec) => {
                          const active = billiardsSettings.speedDurationSec === sec;
                          return (
                            <button
                              key={sec}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => handleBilliardsSpeedDurationChange(sec)}
                              className={`min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-bold tabular-nums transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                                active
                                  ? 'bg-[#C81E2B]/20 border-[#E12D39] text-red-200'
                                  : 'bg-[#0F1117] border-white/[0.08] text-slate-200 hover:border-white/25'
                              }`}
                            >
                              {sec} ثانية
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-sm text-amber-300 font-bold tabular-nums">
                        {billiardsSettings.speedDurationSec} ثانية
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <label className="text-xs font-bold text-slate-300 block">
                    مدة الدور (تايمر الضربة)
                  </label>
                  {isHost ? (
                    <div
                      className="grid grid-cols-3 sm:grid-cols-5 gap-2"
                      role="radiogroup"
                      aria-label="مدة الدور"
                    >
                      {BILLIARDS_TURN_DURATIONS.map((sec) => {
                        const active = billiardsSettings.turnDurationSec === sec;
                        const label = sec === 0 ? 'غير محدود' : `${sec} ث`;
                        return (
                          <button
                            key={sec}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleBilliardsTurnDurationChange(sec)}
                            className={`min-h-[40px] px-2 py-2 rounded-xl border text-xs font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                              active
                                ? 'bg-[#C81E2B]/20 border-[#E12D39] text-red-200'
                                : 'bg-[#0F1117] border-white/[0.08] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-emerald-300 font-bold tabular-nums">
                      {billiardsSettings.turnDurationSec === 0
                        ? 'غير محدود'
                        : `${billiardsSettings.turnDurationSec} ثانية لكل ضربة`}
                    </p>
                  )}
                </div>

                <p className="text-xs text-slate-400 pt-2 border-t border-white/[0.06]">
                  {billiardsSettings.playFormat === 'teams'
                    ? 'وضع التيم (٢ ضد ٢ بحد أقصى ٤ لاعبين): يتناوب أعضاء الفريقين على التسديد بمجموعة كرات مشتركة وتُضاف نقاط الفوز لعضوي الفريق الفائز.'
                    : billiardsSettings.mode === 'speed-pool'
                      ? 'يمكن اللعب منفرداً أو ١ ضد ١ (حد أقصى ٢) لإسقاط أكبر عدد من الكرات قبل انتهاء الوقت.'
                      : 'العب ١ ضد ١ (مع صديق أو ضد البوت) بحد أقصى لاعبين — يكسب الفائز +١٠٠ نقطة تُضاف تلقائياً لنقاط الغرفة.'}
                </p>
              </motion.div>
            )}
          </AnimatePresence>

            {/* General Room Toggle (Timer) */}
            <div className="pt-3.5 border-t border-white/[0.08] space-y-2.5">
              <p className="text-xs font-bold text-slate-300">خيارات الغرفة والمؤقت</p>

              <div className="grid grid-cols-1 gap-2.5">
                <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] px-3.5 py-3 flex items-center justify-between gap-3.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Timer className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div className="min-w-0 space-y-0.5">
                      <span className="text-xs sm:text-[13px] font-bold text-white block leading-snug">
                        المؤقت (التايمر)
                      </span>
                      <span className="text-[11px] text-slate-400 block leading-snug">
                        {timerEnabled ? 'مفعّل لكل جولة' : 'مُلغى — اللعب بدون عد تنازلي'}
                      </span>
                    </div>
                  </div>

                  {isHost ? (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={timerEnabled}
                      onClick={() => onUpdateTimerEnabled(!timerEnabled)}
                      className={`min-h-[34px] min-w-[74px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                        timerEnabled
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                          : 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                      }`}
                    >
                      <span>{timerEnabled ? 'مفعّل' : 'مُلغى'}</span>
                    </button>
                  ) : (
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                        timerEnabled
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {timerEnabled ? 'مفعّل' : 'مُلغى'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Launch Bar: Alerts + Primary Start Game CTA */}
          <div className="px-4 py-3.5 sm:px-5 sm:py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-white/[0.08] bg-[#101218] flex flex-col gap-3 shrink-0">
            {(error || (isHost && (needsMorePlayers || exceedsMaxPlayers))) && (
              <div
                role="alert"
                className="rounded-2xl bg-amber-400/10 border border-amber-400/30 p-2.5 space-y-2 text-xs text-amber-100"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    {error ??
                      (exceedsMaxPlayers
                        ? `الحد الأقصى لعدد اللاعبين في هذا النمط هو ${maxPlayersForSelectedGame} لاعبين (يوجد حالياً ${readyPlayersCount}). قم بطرد اللاعبين الزائدين أو غيّر نظام اللعب إلى التيم (٢ ضد ٢).`
                        : offlineHumanCount > 0
                          ? `تحتاج لعبة ${selectedGame.title} إلى ${requiredMinPlayers} لاعبين متصلين على الأقل (المتصلون حالياً ${readyPlayersCount}، و${offlineHumanCount} غير متصل).`
                          : `تحتاج لعبة ${selectedGame.title} إلى ${requiredMinPlayers} لاعبين على الأقل (يوجد حالياً ${players.length}).`)}
                  </span>
                </div>

                {isHost && needsMorePlayers && (
                  <button
                    type="button"
                    disabled={isAddingBot}
                    onClick={handleFillBotsForGame}
                    className="w-full min-h-[36px] px-3 rounded-xl bg-[#C81E2B]/20 hover:bg-[#C81E2B]/30 border border-[#E12D39]/45 disabled:opacity-50 text-red-100 font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>أضف بوتات للبدء فوراً</span>
                  </button>
                )}

                {isHost &&
                  exceedsMaxPlayers &&
                  isBilliardsSelected &&
                  billiardsSettings.playFormat === 'one-vs-one' &&
                  readyPlayersCount <= 4 && (
                    <button
                      type="button"
                      onClick={() => handleBilliardsPlayFormatChange('teams')}
                      className="w-full min-h-[36px] px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-sky-100 font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>التبديل إلى نظام التيم (٢ ضد ٢)</span>
                    </button>
                  )}
              </div>
            )}

            {isHost &&
              offlineHumanCount > 0 &&
              !needsMorePlayers &&
              !exceedsMaxPlayers &&
              !error && (
                <div className="rounded-2xl bg-rose-500/10 border border-rose-400/25 px-3 py-2 flex items-start gap-2 text-[11px] text-rose-200 leading-relaxed">
                  <WifiOff className="w-3.5 h-3.5 text-rose-300 shrink-0 mt-0.5" />
                  <span>
                    يوجد {offlineHumanCount} غير متصل حالياً — يحتفظ بمكانه إذا عاد عبر الرابط قبل طرده، ولن يدخل الجولة إذا بدأت الآن.
                  </span>
                </div>
              )}

            {isHost ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={needsMorePlayers || exceedsMaxPlayers}
                onClick={onStartGame}
                className="w-full min-h-[46px] px-6 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] active:bg-[#B01723] disabled:bg-zinc-800 disabled:text-zinc-400 text-white font-display font-extrabold text-base inline-flex items-center justify-center gap-2.5 transition-colors shadow-lg shadow-[#C81E2B]/30 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>ابدأ اللعبة</span>
              </motion.button>
            ) : (
              <div className="rounded-2xl bg-[#0F1117] border border-white/[0.07] px-4 py-2.5 text-center text-xs text-zinc-300">
                بانتظار صاحب الغرفة للضغط على «ابدأ اللعبة»...
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile-Only Fixed Bottom Quick Bar: Instant Access to Settings & Start From Anywhere */}
      {!mobileSettingsOpen && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#12141B]/95 backdrop-blur-md border-t border-white/[0.1] px-2.5 min-[380px]:px-3 pt-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.45)]">
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                sound.click();
                setMobileSettingsOpen(true);
              }}
              aria-label={`فتح إعدادات لعبة ${selectedGame.title}`}
              className="flex items-center gap-2 min-w-0 flex-1 text-right cursor-pointer"
            >
              <div className="w-9 h-9 min-[380px]:w-10 min-[380px]:h-10 rounded-xl overflow-hidden bg-[#0F1117] border border-white/12 shrink-0">
                <GameArtwork
                  src={selectedGame.imageUrl}
                  alt={selectedGame.title}
                  title={selectedGame.title}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display font-extrabold text-xs text-white truncate leading-tight">
                  {selectedGame.title}
                </p>
                <p
                  className={`text-[11px] truncate leading-tight mt-0.5 tabular-nums ${
                    needsMorePlayers
                      ? 'text-amber-300 font-semibold'
                      : 'text-slate-400'
                  }`}
                >
                  {needsMorePlayers
                    ? `ينقص ${Math.max(1, requiredMinPlayers - readyPlayersCount)} للبدء`
                    : isHost
                      ? 'اضغط لضبط الإعدادات'
                      : 'بانتظار صاحب الغرفة'}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setMobileSettingsOpen(true);
                }}
                className="min-h-[42px] px-2.5 min-[380px]:px-3 rounded-xl bg-[#1D202B] hover:bg-[#252938] border border-white/12 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4 text-red-400 shrink-0" />
                <span>الإعدادات</span>
              </button>

              {isHost && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={(needsMorePlayers && isAddingBot) || exceedsMaxPlayers}
                  onClick={() => {
                    if (needsMorePlayers) {
                      sound.click();
                      const targetCount = isBilliardsSelected
                        ? getBilliardsMinPlayers(billiardsSettings)
                        : isCodenamesSelected ||
                            isLudoSelected ||
                            isDominoSelected ||
                            isSpadesSelected
                          ? 4
                          : Math.max(requiredMinPlayers, 3);
                      if (
                        players.length < targetCount &&
                        players.length < maxPlayersForSelectedGame
                      ) {
                        void handleFillBotsForGame();
                      } else {
                        setMobileSettingsOpen(true);
                      }
                      return;
                    }
                    if (exceedsMaxPlayers) {
                      setMobileSettingsOpen(true);
                      return;
                    }
                    onStartGame();
                  }}
                  className={`min-h-[42px] px-2.5 min-[380px]:px-3.5 rounded-xl font-display font-extrabold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60 ${
                    needsMorePlayers
                      ? 'bg-amber-500/20 border border-amber-400/45 text-amber-200 hover:bg-amber-500/30'
                      : exceedsMaxPlayers
                        ? 'bg-zinc-800 border border-white/10 text-zinc-400 cursor-not-allowed'
                        : 'bg-[#C81E2B] hover:bg-[#DC2626] text-white shadow-md shadow-[#C81E2B]/30'
                  }`}
                >
                  {needsMorePlayers ? (
                    <>
                      <Bot className="w-4 h-4 shrink-0" />
                      <span>{isAddingBot ? 'جاري...' : 'إضافة بوت'}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current shrink-0" />
                      <span>ابدأ اللعبة</span>
                    </>
                  )}
                </motion.button>
              )}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
