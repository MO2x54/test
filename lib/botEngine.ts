import { AVATARS } from '../data/avatars';
import { DRAW_WORDS } from '../data/drawWords';
import {
  pickRandomTelephonePrompt,
  TELEPHONE_PROMPTS,
} from '../data/telephonePrompts';
import type {
  BotDifficulty,
  DrawStroke,
  Player,
  RoomState,
} from '../types/game';
import {
  haveAllPlayersVoted,
  resolveOutsiderGuessTransition,
  resolveVotingTransition,
} from './baraEngine';
import {
  haveAllActiveMeenPlayersVoted,
  resolveMeenRoundReveal,
} from './meenEngine';
import {
  applyCodenamesClue,
  applyCodenamesEndTurn,
  applyCodenamesGuess,
  getTeamSpymasterId,
  pickDemoClueForTeam,
  teamHasRealOperative,
} from './codenamesEngine';
import {
  applyChooseDrawWord,
  applyDrawGuess,
} from './drawEngine';
import {
  applyTelephoneAwardVote,
  applyTelephoneDrawingSubmission,
  applyTelephoneTextSubmission,
  getAssignedChainOwnerId,
  getTelephoneStepType,
} from './telephoneEngine';
import {
  haveAllActiveWyrPlayersVoted,
  resolveWyrRoundReveal,
} from './wyrEngine';
import {
  applyLetterSubmission,
  buildBotLetterAnswers,
} from './letterEngine';
import {
  applySnakesLaddersRoll,
  getActiveSnakesTurnPlayerId,
} from './snakesLaddersEngine';
import {
  applyBankBotStep,
  getActiveBankTurnPlayerId,
} from './bankEngine';
import {
  applyLudoMovePiece,
  applyLudoRoll,
  chooseBestLudoMove,
  getActiveLudoTurnPlayerId,
} from './ludoEngine';
import {
  applyDominoDraw,
  applyDominoPass,
  applyDominoPlay,
  chooseBestDominoBotAction,
  getActiveDominoTurnPlayerId,
} from './dominoEngine';
import {
  applyShayebDraw,
  applyShayebDropPair,
  chooseBotShayebDrawIndex,
  findShayebPairsInHand,
  getActiveShayebTurnPlayerId,
} from './shayebEngine';
import {
  applySpadesBid,
  applySpadesPlayCard,
  chooseSpadesBotBid,
  chooseSpadesBotCard,
  getActiveSpadesTurnPlayerId,
} from './spadesEngine';
import {
  applyIkhdaahomBluffSubmission,
  applyIkhdaahomVote,
  chooseIkhdaahomBotBluff,
  chooseIkhdaahomBotVote,
} from './ikhdaahomEngine';
import {
  applyMafiaDayVote,
  applyMafiaNightAction,
  chooseMafiaBotDayVote,
  chooseMafiaBotNightTarget,
} from './mafiaEngine';
import {
  applyMeenElaqrabGuess,
  chooseMeenElaqrabBotGuess,
} from './meenElaqrabEngine';
import {
  applyWhoAmIGuess,
  chooseWhoAmIBotGuess,
  WHO_AM_I_MAX_GUESSES,
} from './whoAmIEngine';
import {
  applyMazadAnswerSubmission,
  applyMazadBid,
  applyMazadPass,
  chooseMazadBotBidDecision,
  chooseMazadBotNextAnswer,
  resolveMazadRound,
} from './mazadEngine';
import {
  applyTriviaAnswer,
  chooseTriviaBotAnswer,
} from './triviaEngine';
import {
  applyBuzzerAnswer,
  applyBuzzerPress,
  chooseBuzzerBotAnswer,
  shouldBuzzerBotPressNow,
} from './buzzerEngine';
import {
  applyFlagsAnswer,
  chooseFlagsBotAnswer,
} from './flagsEngine';
import {
  applyProverbsAnswer,
  chooseProverbsBotAnswer,
} from './proverbsEngine';
import {
  applyRoyalRumbleAnswer,
  pickBotRoyalRumbleAnswer,
} from './royalRumbleEngine';
import {
  applyAddWordRushWord,
  pickBotWordRushWord,
} from './wordRushEngine';
import {
  applyReversedWordsGuess,
  chooseReversedWordsBotGuess,
  getReversedWordsSubmitUnlockAt,
} from './reversedWordsEngine';
import {
  applyBilliardsShotCommit,
  applyBilliardsShotStart,
  applyBilliardsTurnTimeout,
  chooseBilliardsBotShot,
} from './billiardsEngine';
import { getServerNow } from './serverTime';

export interface BotDifficultyOption {
  id: BotDifficulty;
  label: string;
  shortHint: string;
}

export const BOT_DIFFICULTY_OPTIONS: BotDifficultyOption[] = [
  { id: 'easy', label: 'ضعيف', shortHint: 'رسم بسيط وتخمينات عشوائية مضحكة' },
  { id: 'medium', label: 'متوسط', shortHint: 'توازن ممتع بين الذكاء والطرافة' },
  { id: 'hard', label: 'قوي', shortHint: 'رسومات أوضح وتخمينات ذكية وسريعة' },
];

export const BOT_ARABIC_NAMES: string[] = [
  'بوت زكي',
  'بوت فهيم',
  'بوت لبيب',
  'بوت شاطر',
  'بوت فنان',
  'بوت نبيه',
  'بوت ظريف',
  'بوت ماهر',
  'بوت سريع',
  'بوت عبقري',
  'بوت حكيم',
  'بوت صبور',
  'بوت جريء',
  'بوت أمين',
  'بوت واثق',
  'بوت خبير',
];

export function getBotDifficultyLabel(difficulty?: BotDifficulty): string {
  switch (difficulty) {
    case 'easy':
      return 'ضعيف';
    case 'hard':
      return 'قوي';
    case 'medium':
    default:
      return 'متوسط';
  }
}

export function isAutomatedPlayer(player: Player | undefined | null): boolean {
  return Boolean(player?.isBot || player?.isDemo);
}

export function getEffectiveBotDifficulty(player: Player | undefined | null): BotDifficulty {
  return player?.botDifficulty ?? 'medium';
}

export function createBotPlayerRecord(
  existingPlayers: Record<string, Player>,
  difficulty: BotDifficulty,
): Player {
  const list = Object.values(existingPlayers);
  const usedNames = new Set(list.map((p) => p.name));
  const usedAvatars = new Set(list.map((p) => p.avatarId));

  const name =
    BOT_ARABIC_NAMES.find((n) => !usedNames.has(n)) ?? `بوت ${list.length + 1}`;
  const avatar =
    AVATARS.find((a) => !usedAvatars.has(a.id)) ??
    AVATARS[list.length % AVATARS.length];

  const now = Date.now();
  return {
    id: `bot_${now}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    avatarId: avatar.id,
    joinedAt: now,
    isBot: true,
    botDifficulty: difficulty,
  };
}

// ============================================================================
// Procedural Vector Sketch Generator (Keyword-Aware & Difficulty-Scaled)
// ============================================================================

function makeStroke(
  color: string,
  size: number,
  points: { x: number; y: number }[],
  tag: string,
): DrawStroke {
  return {
    id: `bs_${Date.now()}_${tag}_${Math.random().toString(36).slice(2, 5)}`,
    color,
    size,
    points,
  };
}

function makeCirclePoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  segments = 16,
): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    pts.push({
      x: Math.round((cx + Math.cos(theta) * rx) * 1000) / 1000,
      y: Math.round((cy + Math.sin(theta) * ry) * 1000) / 1000,
    });
  }
  return pts;
}

/**
 * Generates recognizable Arabic-keyword-aware sketches.
 * - `easy`: minimal sketchy 2 strokes
 * - `medium`: clean 3-4 strokes
 * - `hard`: full multi-color 5-7 strokes with scene accents
 */
export function buildBotSketchStrokes(
  promptText: string,
  difficulty: BotDifficulty,
  seed = 0,
): DrawStroke[] {
  const text = (promptText || '').trim();
  const strokes: DrawStroke[] = [];

  const hasAny = (keywords: string[]) => keywords.some((k) => text.includes(k));

  if (hasAny(['قطة', 'كلب', 'أرنب', 'فأر', 'ثعلب', 'دب', 'باندا', 'قرد', 'أسد'])) {
    // Cute animal face + ears + eyes + whiskers
    strokes.push(makeStroke('#0F172A', 7, makeCirclePoints(0.5, 0.54, 0.17, 0.22), 'head'));
    strokes.push(
      makeStroke(
        '#0F172A',
        7,
        [
          { x: 0.36, y: 0.39 },
          { x: 0.33, y: 0.2 },
          { x: 0.45, y: 0.33 },
        ],
        'earL',
      ),
    );
    strokes.push(
      makeStroke(
        '#0F172A',
        7,
        [
          { x: 0.64, y: 0.39 },
          { x: 0.67, y: 0.2 },
          { x: 0.55, y: 0.33 },
        ],
        'earR',
      ),
    );
    strokes.push(makeStroke('#2563EB', 8, [{ x: 0.44, y: 0.5 }, { x: 0.445, y: 0.505 }], 'eyeL'));
    strokes.push(makeStroke('#2563EB', 8, [{ x: 0.56, y: 0.5 }, { x: 0.565, y: 0.505 }], 'eyeR'));
    strokes.push(
      makeStroke(
        '#DC2626',
        5,
        [
          { x: 0.45, y: 0.62 },
          { x: 0.5, y: 0.66 },
          { x: 0.55, y: 0.62 },
        ],
        'smile',
      ),
    );
    strokes.push(
      makeStroke(
        '#F59E0B',
        4,
        [
          { x: 0.24, y: 0.55 },
          { x: 0.37, y: 0.56 },
        ],
        'wL',
      ),
    );
  } else if (hasAny(['صاروخ', 'فضاء', 'قمر', 'نجم', 'نجوم', 'كائن'])) {
    // Rocket ship + window + flame + moon
    strokes.push(
      makeStroke(
        '#2563EB',
        7,
        [
          { x: 0.5, y: 0.16 },
          { x: 0.6, y: 0.36 },
          { x: 0.6, y: 0.68 },
          { x: 0.4, y: 0.68 },
          { x: 0.4, y: 0.36 },
          { x: 0.5, y: 0.16 },
        ],
        'body',
      ),
    );
    strokes.push(
      makeStroke(
        '#EA580C',
        8,
        [
          { x: 0.43, y: 0.7 },
          { x: 0.5, y: 0.88 },
          { x: 0.57, y: 0.7 },
        ],
        'flame',
      ),
    );
    strokes.push(makeStroke('#06B6D4', 6, makeCirclePoints(0.5, 0.46, 0.05, 0.07, 12), 'win'));
    strokes.push(makeStroke('#F59E0B', 6, makeCirclePoints(0.8, 0.24, 0.06, 0.09, 12), 'moon'));
    strokes.push(
      makeStroke(
        '#DC2626',
        6,
        [
          { x: 0.4, y: 0.56 },
          { x: 0.32, y: 0.7 },
          { x: 0.4, y: 0.68 },
        ],
        'finL',
      ),
    );
  } else if (hasAny(['شاي', 'قهوة', 'عصير', 'كوب', 'كوباية', 'مشروب'])) {
    // Mug + handle + steam + table
    strokes.push(
      makeStroke(
        '#78350F',
        7,
        [
          { x: 0.35, y: 0.42 },
          { x: 0.62, y: 0.42 },
          { x: 0.59, y: 0.74 },
          { x: 0.38, y: 0.74 },
          { x: 0.35, y: 0.42 },
        ],
        'cup',
      ),
    );
    strokes.push(
      makeStroke(
        '#78350F',
        6,
        [
          { x: 0.62, y: 0.48 },
          { x: 0.71, y: 0.52 },
          { x: 0.7, y: 0.64 },
          { x: 0.6, y: 0.67 },
        ],
        'handle',
      ),
    );
    strokes.push(
      makeStroke(
        '#06B6D4',
        5,
        [
          { x: 0.44, y: 0.36 },
          { x: 0.47, y: 0.28 },
          { x: 0.43, y: 0.21 },
        ],
        'steam1',
      ),
    );
    strokes.push(
      makeStroke(
        '#06B6D4',
        5,
        [
          { x: 0.53, y: 0.36 },
          { x: 0.56, y: 0.28 },
          { x: 0.52, y: 0.21 },
        ],
        'steam2',
      ),
    );
    strokes.push(
      makeStroke(
        '#16A34A',
        6,
        [
          { x: 0.2, y: 0.77 },
          { x: 0.8, y: 0.77 },
        ],
        'table',
      ),
    );
  } else if (hasAny(['سمكة', 'قرش', 'أخطبوط', 'بحر', 'بطريق', 'بطة', 'سلطعون'])) {
    // Fish + tail + waves + eye
    strokes.push(makeStroke('#2563EB', 7, makeCirclePoints(0.47, 0.5, 0.2, 0.14), 'fish'));
    strokes.push(
      makeStroke(
        '#2563EB',
        7,
        [
          { x: 0.66, y: 0.5 },
          { x: 0.79, y: 0.36 },
          { x: 0.79, y: 0.64 },
          { x: 0.66, y: 0.5 },
        ],
        'tail',
      ),
    );
    strokes.push(makeStroke('#0F172A', 8, [{ x: 0.36, y: 0.47 }, { x: 0.365, y: 0.475 }], 'eye'));
    strokes.push(
      makeStroke(
        '#06B6D4',
        5,
        [
          { x: 0.15, y: 0.78 },
          { x: 0.3, y: 0.73 },
          { x: 0.45, y: 0.78 },
          { x: 0.6, y: 0.73 },
          { x: 0.82, y: 0.78 },
        ],
        'wave',
      ),
    );
    strokes.push(makeStroke('#06B6D4', 4, makeCirclePoints(0.24, 0.36, 0.03, 0.04, 10), 'bub'));
  } else if (hasAny(['بيت', 'عمارة', 'مدرسة', 'بلكونة', 'أهرامات', 'محل', 'شجرة'])) {
    // House / Pyramid + roof + door + sun + tree
    strokes.push(
      makeStroke(
        '#0F172A',
        7,
        [
          { x: 0.3, y: 0.46 },
          { x: 0.7, y: 0.46 },
          { x: 0.7, y: 0.8 },
          { x: 0.3, y: 0.8 },
          { x: 0.3, y: 0.46 },
        ],
        'walls',
      ),
    );
    strokes.push(
      makeStroke(
        '#DC2626',
        7,
        [
          { x: 0.26, y: 0.46 },
          { x: 0.5, y: 0.22 },
          { x: 0.74, y: 0.46 },
        ],
        'roof',
      ),
    );
    strokes.push(
      makeStroke(
        '#78350F',
        6,
        [
          { x: 0.45, y: 0.8 },
          { x: 0.45, y: 0.6 },
          { x: 0.55, y: 0.6 },
          { x: 0.55, y: 0.8 },
        ],
        'door',
      ),
    );
    strokes.push(makeStroke('#F59E0B', 6, makeCirclePoints(0.83, 0.22, 0.06, 0.09, 12), 'sun'));
    strokes.push(makeStroke('#16A34A', 7, makeCirclePoints(0.18, 0.55, 0.07, 0.1, 12), 'tree'));
  } else if (hasAny(['بيتزا', 'برجر', 'بطيخ', 'موز', 'آيس كريم', 'كشري', 'مكرونة', 'جبنة'])) {
    // Pizza slice / food plate
    strokes.push(
      makeStroke(
        '#F59E0B',
        8,
        [
          { x: 0.5, y: 0.2 },
          { x: 0.74, y: 0.75 },
          { x: 0.26, y: 0.75 },
          { x: 0.5, y: 0.2 },
        ],
        'slice',
      ),
    );
    strokes.push(
      makeStroke(
        '#EA580C',
        9,
        [
          { x: 0.24, y: 0.76 },
          { x: 0.5, y: 0.82 },
          { x: 0.76, y: 0.76 },
        ],
        'crust',
      ),
    );
    strokes.push(makeStroke('#DC2626', 8, makeCirclePoints(0.5, 0.46, 0.04, 0.05, 10), 'pep1'));
    strokes.push(makeStroke('#DC2626', 8, makeCirclePoints(0.42, 0.62, 0.04, 0.05, 10), 'pep2'));
    strokes.push(makeStroke('#16A34A', 7, makeCirclePoints(0.58, 0.62, 0.035, 0.045, 10), 'olive'));
  } else if (hasAny(['عربية', 'سيارة', 'عجلة', 'سكوتر', 'طيارة', 'سباق'])) {
    // Car / vehicle + wheels + road
    strokes.push(
      makeStroke(
        '#DC2626',
        7,
        [
          { x: 0.2, y: 0.65 },
          { x: 0.2, y: 0.5 },
          { x: 0.34, y: 0.48 },
          { x: 0.42, y: 0.34 },
          { x: 0.64, y: 0.34 },
          { x: 0.72, y: 0.48 },
          { x: 0.82, y: 0.52 },
          { x: 0.82, y: 0.65 },
          { x: 0.2, y: 0.65 },
        ],
        'car',
      ),
    );
    strokes.push(makeStroke('#0F172A', 7, makeCirclePoints(0.34, 0.68, 0.065, 0.095, 12), 'w1'));
    strokes.push(makeStroke('#0F172A', 7, makeCirclePoints(0.68, 0.68, 0.065, 0.095, 12), 'w2'));
    strokes.push(
      makeStroke(
        '#06B6D4',
        5,
        [
          { x: 0.44, y: 0.47 },
          { x: 0.62, y: 0.47 },
        ],
        'win',
      ),
    );
    strokes.push(
      makeStroke(
        '#F59E0B',
        6,
        [
          { x: 0.1, y: 0.8 },
          { x: 0.9, y: 0.8 },
        ],
        'road',
      ),
    );
  } else {
    // Fallback playful recognizable scene depending on seed (smiling character / sun / crown)
    const variant = Math.abs(seed) % 3;
    if (variant === 0) {
      // Stick figure hero with sun
      strokes.push(makeStroke('#0F172A', 7, makeCirclePoints(0.5, 0.28, 0.08, 0.11, 14), 'head'));
      strokes.push(
        makeStroke(
          '#2563EB',
          7,
          [
            { x: 0.5, y: 0.39 },
            { x: 0.5, y: 0.66 },
          ],
          'torso',
        ),
      );
      strokes.push(
        makeStroke(
          '#2563EB',
          6,
          [
            { x: 0.34, y: 0.46 },
            { x: 0.5, y: 0.5 },
            { x: 0.66, y: 0.44 },
          ],
          'arms',
        ),
      );
      strokes.push(
        makeStroke(
          '#0F172A',
          6,
          [
            { x: 0.4, y: 0.82 },
            { x: 0.5, y: 0.66 },
            { x: 0.6, y: 0.82 },
          ],
          'legs',
        ),
      );
      strokes.push(makeStroke('#F59E0B', 6, makeCirclePoints(0.8, 0.22, 0.06, 0.09, 12), 'sun'));
    } else if (variant === 1) {
      // Sun with sunglasses + rainbow
      strokes.push(makeStroke('#F59E0B', 8, makeCirclePoints(0.5, 0.5, 0.16, 0.22, 16), 'sun'));
      strokes.push(
        makeStroke(
          '#0F172A',
          7,
          [
            { x: 0.38, y: 0.46 },
            { x: 0.47, y: 0.46 },
            { x: 0.53, y: 0.46 },
            { x: 0.62, y: 0.46 },
          ],
          'glasses',
        ),
      );
      strokes.push(
        makeStroke(
          '#DC2626',
          6,
          [
            { x: 0.43, y: 0.58 },
            { x: 0.5, y: 0.64 },
            { x: 0.57, y: 0.58 },
          ],
          'smile',
        ),
      );
      strokes.push(
        makeStroke(
          '#9333EA',
          5,
          [
            { x: 0.18, y: 0.78 },
            { x: 0.5, y: 0.14 },
            { x: 0.82, y: 0.78 },
          ],
          'arc',
        ),
      );
    } else {
      // Crown + star
      strokes.push(
        makeStroke(
          '#F59E0B',
          8,
          [
            { x: 0.28, y: 0.68 },
            { x: 0.24, y: 0.36 },
            { x: 0.4, y: 0.5 },
            { x: 0.5, y: 0.28 },
            { x: 0.6, y: 0.5 },
            { x: 0.76, y: 0.36 },
            { x: 0.72, y: 0.68 },
            { x: 0.28, y: 0.68 },
          ],
          'crown',
        ),
      );
      strokes.push(makeStroke('#DC2626', 8, makeCirclePoints(0.5, 0.56, 0.04, 0.05, 10), 'gem'));
      strokes.push(makeStroke('#2563EB', 7, makeCirclePoints(0.36, 0.58, 0.03, 0.04, 10), 'gem2'));
      strokes.push(makeStroke('#16A34A', 7, makeCirclePoints(0.64, 0.58, 0.03, 0.04, 10), 'gem3'));
    }
  }

  if (difficulty === 'easy') {
    return strokes.slice(0, 2);
  }
  if (difficulty === 'medium') {
    return strokes.slice(0, Math.min(4, strokes.length));
  }
  return strokes;
}

// ============================================================================
// Telephone Guess Generator (Difficulty-Scaled)
// ============================================================================

const FUNNY_BOT_TWISTS = [
  'شيء غريب بس شكله مبسوط',
  'كائن فضائي متخفي في البيت',
  'قطة بتحاول تسرق العشا',
  'بطل خارق في إجازة',
  'ديناصور تايه في وسط البلد',
  'بطريق بيدور على التلاجة',
  'أرنب لابس طاقية شيف',
  'صاروخ رايح يجيب شاي',
  'سمكة بتضحك على الصياد',
  'روبوت نسي الشاحن بتاعه',
];

function buildBotTelephoneGuess(
  sourceText: string | undefined,
  difficulty: BotDifficulty,
  usedPrompts: string[],
): string {
  const cleanSource = (sourceText ?? '').trim();
  const roll = Math.random();

  if (cleanSource) {
    if (difficulty === 'hard' && roll < 0.72) {
      return cleanSource;
    }
    if (difficulty === 'medium' && roll < 0.45) {
      return cleanSource;
    }
    if (difficulty === 'easy' && roll < 0.18) {
      return cleanSource;
    }

    // Playful partial twist keeping one anchor word for medium/hard comedy
    const words = cleanSource.split(/\s+/).filter((w) => w.length >= 3);
    if (words.length >= 2 && difficulty !== 'easy' && roll < 0.8) {
      const lead = words[0];
      const suffixes = [
        'في مغامرة سريعة',
        'على سطح العمارة',
        'بيشرب شاي بالنعناع',
        'لابس نظارة شمسية',
        'مستني الأتوبيس',
      ];
      return `${lead} ${suffixes[Math.floor(Math.random() * suffixes.length)]}`;
    }
  }

  if (difficulty === 'easy') {
    return FUNNY_BOT_TWISTS[Math.floor(Math.random() * FUNNY_BOT_TWISTS.length)];
  }
  return pickRandomTelephonePrompt(usedPrompts);
}

// ============================================================================
// Pending Bot Action Detector (Used by Host Scheduler)
// ============================================================================

export function hasPendingBotAction(room: RoomState | null): boolean {
  if (!room || room.status !== 'playing') return false;
  const players = room.players ?? {};
  if (room.selectedGameId === 'spades' && room.spadesGame) {
    const game = room.spadesGame;
    if (game.phase !== 'bidding' && game.phase !== 'playing') return false;
    const activeId = getActiveSpadesTurnPlayerId(game);
    if (!activeId) return false;
    return !players[activeId] || isAutomatedPlayer(players[activeId]);
  }
  if (room.selectedGameId === 'billiards' && room.billiardsGame) {
    const game = room.billiardsGame;
    if (game.phase !== 'playing') return false;
    if (game.activeShot) {
      return (
        getServerNow() >=
        game.activeShot.firedAt +
          (game.activeShot.windupMs ?? 0) +
          game.activeShot.simDurationMs +
          150
      );
    }
    const activeId = game.turnPlayerId;
    if (!activeId) return false;
    return !players[activeId] || isAutomatedPlayer(players[activeId]);
  }
  const bots = Object.values(players).filter(isAutomatedPlayer);
  if (bots.length === 0) return false;

  if (room.selectedGameId === 'telephone' && room.telephoneGame) {
    const game = room.telephoneGame;
    if (game.phase === 'playing-step') {
      return game.seatOrder.some(
        (id) => isAutomatedPlayer(players[id]) && !game.stepSubmissions[id],
      );
    }
    if (game.phase === 'gallery') {
      const hasDrawings = Object.values(game.chains).some((c) =>
        c.entries.some((e) => e.type === 'draw' && (e.strokes?.length ?? 0) > 0),
      );
      return bots.some(
        (b) =>
          !game.funnyChainVotes[b.id] || (hasDrawings && !game.bestDrawingVotes[b.id]),
      );
    }
    return false;
  }

  if (room.selectedGameId === 'bara-elsalfa' && room.baraGame) {
    const game = room.baraGame;
    if (game.phase === 'role-reveal') {
      return bots.some((b) => !game.readyPlayerIds[b.id]);
    }
    if (game.phase === 'voting') {
      return bots.some((b) => !game.votes[b.id]);
    }
    if (game.phase === 'outsider-guess') {
      return isAutomatedPlayer(players[game.outsiderId]);
    }
    return false;
  }

  if (room.selectedGameId === 'meen-feena' && room.meenGame) {
    const game = room.meenGame;
    if (game.phase === 'voting') {
      return bots.some((b) => !game.votes[b.id]);
    }
    return false;
  }

  if (room.selectedGameId === 'codenames' && room.codenamesGame) {
    const game = room.codenamesGame;
    if (game.phase !== 'playing') return false;
    if (game.turnStage === 'giving-clue') {
      const spyId = getTeamSpymasterId(game.assignments, game.currentTeam);
      return Boolean(spyId && isAutomatedPlayer(players[spyId]));
    }
    if (game.turnStage === 'guessing') {
      const hasRealOp = teamHasRealOperative(players, game.assignments, game.currentTeam);
      if (hasRealOp) return false;
      // Check if team has any bot operative, OR is a bot-only team (no human at all on that team)
      const teamEntries = Object.entries(game.assignments).filter(
        ([id, a]) => a.team === game.currentTeam && Boolean(players[id]),
      );
      const hasBotOp = teamEntries.some(
        ([id, a]) => a.role === 'operative' && isAutomatedPlayer(players[id]),
      );
      const isBotOnlyTeam =
        teamEntries.length > 0 && teamEntries.every(([id]) => isAutomatedPlayer(players[id]));
      return hasBotOp || isBotOnlyTeam;
    }
    return false;
  }

  if (room.selectedGameId === 'draw-guess' && room.drawGame) {
    const game = room.drawGame;
    if (game.phase === 'choosing-word') {
      return isAutomatedPlayer(players[game.drawerId]);
    }
    if (game.phase === 'drawing') {
      if (isAutomatedPlayer(players[game.drawerId])) {
        const drawerBot = players[game.drawerId];
        const targetStrokes = buildBotSketchStrokes(
          game.currentWord?.word ?? '',
          getEffectiveBotDifficulty(drawerBot),
          game.turnIndex,
        ).length;
        if (game.strokes.length < targetStrokes) {
          return true;
        }
      }
      // Bot guessers act once there is at least 1 stroke drawn
      if (game.strokes.length > 0) {
        const pendingBotGuessers = bots.filter(
          (b) => b.id !== game.drawerId && !game.guessedPlayerIds[b.id],
        );
        return pendingBotGuessers.length > 0;
      }
    }
    return false;
  }

  if (room.selectedGameId === 'would-you-rather' && room.wyrGame) {
    const game = room.wyrGame;
    if (game.phase === 'voting') {
      return bots.some((b) => game.votes[b.id] !== 'A' && game.votes[b.id] !== 'B');
    }
    return false;
  }

  if (room.selectedGameId === 'letter-challenge' && room.letterGame) {
    const game = room.letterGame;
    if (game.phase === 'writing') {
      return bots.some((b) => !game.submittedPlayerIds[b.id]);
    }
    return false;
  }

  if (room.selectedGameId === 'snakes-ladders' && room.snakesGame) {
    const game = room.snakesGame;
    if (game.phase !== 'playing') return false;
    const activeId = getActiveSnakesTurnPlayerId(players, game);
    return Boolean(activeId && isAutomatedPlayer(players[activeId]));
  }

  if (room.selectedGameId === 'bank-alhaz' && room.bankGame) {
    const game = room.bankGame;
    if (game.phase !== 'playing') return false;
    if (
      game.pendingTrade &&
      isAutomatedPlayer(players[game.pendingTrade.toPlayerId])
    ) {
      return true;
    }
    const activeId = getActiveBankTurnPlayerId(room, game);
    return Boolean(activeId && isAutomatedPlayer(players[activeId]));
  }

  if (room.selectedGameId === 'ludo' && room.ludoGame) {
    const game = room.ludoGame;
    if (game.phase !== 'playing') return false;
    const activeId = getActiveLudoTurnPlayerId(players, game);
    return Boolean(activeId && isAutomatedPlayer(players[activeId]));
  }

  if (room.selectedGameId === 'domino' && room.dominoGame) {
    const game = room.dominoGame;
    if (game.phase !== 'playing') return false;
    const activeId = getActiveDominoTurnPlayerId(players, game);
    return Boolean(activeId && isAutomatedPlayer(players[activeId]));
  }

  if (room.selectedGameId === 'shayeb' && room.shayebGame) {
    const game = room.shayebGame;
    if (game.phase !== 'playing') return false;
    const activeId = getActiveShayebTurnPlayerId(players, game);
    return Boolean(activeId && isAutomatedPlayer(players[activeId]));
  }

  if (room.selectedGameId === 'ikhdaahom' && room.ikhdaahomGame) {
    const game = room.ikhdaahomGame;
    if (game.phase === 'writing-bluff') {
      return bots.some((b) => !game.bluffs[b.id]?.trim());
    }
    if (game.phase === 'voting') {
      return bots.some((b) => {
        if (game.votes[b.id]) return false;
        return game.options.some((opt) => !opt.authorIds.includes(b.id));
      });
    }
    return false;
  }

  if (room.selectedGameId === 'mafia' && room.mafiaGame) {
    const game = room.mafiaGame;
    if (game.phase === 'night') {
      return bots.some((b) => {
        if (!game.aliveIds[b.id]) return false;
        const role = game.roles[b.id];
        if (role === 'mafia') return !game.mafiaVotes[b.id];
        if (role === 'doctor') return !game.doctorTargetId;
        if (role === 'detective') return !game.detectiveTargetId;
        return false;
      });
    }
    if (game.phase === 'day') {
      return bots.some((b) => Boolean(game.aliveIds[b.id]) && !game.dayVotes[b.id]);
    }
    return false;
  }

  if (room.selectedGameId === 'meen-elaqrab' && room.meenElaqrabGame) {
    const game = room.meenElaqrabGame;
    if (game.phase === 'guessing') {
      return bots.some(
        (b) =>
          typeof game.guesses[b.id] !== 'number' ||
          !Number.isFinite(game.guesses[b.id]),
      );
    }
    return false;
  }

  if (room.selectedGameId === 'who-am-i' && room.whoAmIGame) {
    const game = room.whoAmIGame;
    if (game.phase !== 'playing-turn') return false;
    return bots.some(
      (b) =>
        game.guesses.filter((g) => g.playerId === b.id).length < WHO_AM_I_MAX_GUESSES,
    );
  }

  if (room.selectedGameId === 'mazad' && room.mazadGame) {
    const game = room.mazadGame;
    if (game.phase === 'bidding') {
      return bots.some(
        (b) => !game.passedPlayerIds[b.id] && game.highestBidderId !== b.id,
      );
    }
    if (game.phase === 'proving') {
      return Boolean(
        game.highestBidderId && isAutomatedPlayer(players[game.highestBidderId]),
      );
    }
    return false;
  }

  if (room.selectedGameId === 'trivia' && room.triviaGame) {
    const game = room.triviaGame;
    if (game.phase === 'question') {
      return bots.some((b) => !game.answers?.[b.id]);
    }
    return false;
  }

  if (room.selectedGameId === 'buzzer' && room.buzzerGame) {
    const game = room.buzzerGame;
    if (game.phase === 'open-buzz') {
      return bots.some((b) => !game.lockedOutPlayerIds?.[b.id]);
    }
    if (game.phase === 'answering') {
      return Boolean(
        game.activeBuzzerId && isAutomatedPlayer(players[game.activeBuzzerId]),
      );
    }
    return false;
  }

  if (room.selectedGameId === 'flags' && room.flagsGame) {
    const game = room.flagsGame;
    if (game.phase === 'question') {
      return bots.some((b) => !game.answers?.[b.id]);
    }
    return false;
  }

  if (room.selectedGameId === 'proverbs' && room.proverbsGame) {
    const game = room.proverbsGame;
    if (game.phase === 'question') {
      return bots.some((b) => !game.answers?.[b.id]);
    }
    return false;
  }

  if (room.selectedGameId === 'royal-rumble' && room.royalRumbleGame) {
    const game = room.royalRumbleGame;
    if (game.phase === 'writing') {
      return bots.some((b) => !game.answers?.[b.id]);
    }
    return false;
  }

  if (room.selectedGameId === 'word-rush' && room.wordRushGame) {
    const game = room.wordRushGame;
    if (game.phase === 'writing' && game.currentLetter) {
      return bots.some((b) => {
        const diff = getEffectiveBotDifficulty(b);
        const existing = game.wordsByPlayer?.[b.id] ?? [];
        return Boolean(pickBotWordRushWord(game.currentLetter, diff, existing));
      });
    }
    return false;
  }

  if (room.selectedGameId === 'reversed-words' && room.reversedWordsGame) {
    const game = room.reversedWordsGame;
    return game.phase === 'playing' && bots.length > 0;
  }

  return false;
}

// ============================================================================
// Single-Step Atomic Bot Tick Processor (Runs inside Firebase Transaction / Local)
// ============================================================================

export function applySingleBotTick(room: RoomState): {
  changed: boolean;
  nextRoom: RoomState;
} {
  if (room.status !== 'playing') {
    return { changed: false, nextRoom: room };
  }

  const players = room.players ?? {};

  // ---------------- 0) SPADES (سبيدس) — Supports Bots & Disconnected Seat Fallback ----------------
  if (room.selectedGameId === 'spades' && room.spadesGame) {
    const game = room.spadesGame;
    if (game.phase !== 'bidding' && game.phase !== 'playing') {
      return { changed: false, nextRoom: room };
    }
    const activeId = getActiveSpadesTurnPlayerId(game);
    if (!activeId) return { changed: false, nextRoom: room };
    const seatPlayer = players[activeId];
    const isBotOrDisconnected = !seatPlayer || isAutomatedPlayer(seatPlayer);
    if (!isBotOrDisconnected) {
      return { changed: false, nextRoom: room };
    }

    const difficulty = seatPlayer ? getEffectiveBotDifficulty(seatPlayer) : 'medium';

    if (game.phase === 'bidding') {
      const bid = chooseSpadesBotBid(game, activeId, difficulty);
      const nextGame = applySpadesBid(game, activeId, bid);
      if (nextGame === game) return { changed: false, nextRoom: room };
      return {
        changed: true,
        nextRoom: {
          ...room,
          spadesGame: nextGame,
          updatedAt: Date.now(),
        },
      };
    }

    if (game.phase === 'playing') {
      const card = chooseSpadesBotCard(game, activeId, difficulty);
      if (!card) return { changed: false, nextRoom: room };
      const resolved = applySpadesPlayCard(room, game, activeId, card.id);
      if (resolved.spadesGame === game) return { changed: false, nextRoom: room };
      return {
        changed: true,
        nextRoom: {
          ...room,
          spadesGame: resolved.spadesGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        },
      };
    }

    return { changed: false, nextRoom: room };
  }

  // ---------------- 0b) BILLIARDS (بلياردو) — Bot Shots & Shot Commit Watchdog ----------------
  if (room.selectedGameId === 'billiards' && room.billiardsGame) {
    const game = room.billiardsGame;
    if (game.phase !== 'playing') {
      return { changed: false, nextRoom: room };
    }
    const nowMs = getServerNow();

    if (game.activeShot) {
      if (
        nowMs >=
        game.activeShot.firedAt +
          (game.activeShot.windupMs ?? 0) +
          game.activeShot.simDurationMs +
          150
      ) {
        const committed = applyBilliardsShotCommit(
          room,
          game,
          game.activeShot.id,
          nowMs,
        );
        if (committed.billiardsGame === game) {
          return { changed: false, nextRoom: room };
        }
        return {
          changed: true,
          nextRoom: {
            ...room,
            billiardsGame: committed.billiardsGame,
            scores: committed.scores ?? room.scores,
            updatedAt: Date.now(),
          },
        };
      }
      return { changed: false, nextRoom: room };
    }

    const activeId = game.turnPlayerId;
    if (!activeId) return { changed: false, nextRoom: room };
    const seatPlayer = players[activeId];
    const isBotOrMissing = !seatPlayer || isAutomatedPlayer(seatPlayer);
    if (!isBotOrMissing) {
      // Also allow host bot-tick to gracefully pass turn if a human turn expired
      if (
        game.turnDurationSec > 0 &&
        game.playerOrder.length > 1 &&
        typeof game.turnEndsAt === 'number' &&
        nowMs >= game.turnEndsAt
      ) {
        const timedOutGame = applyBilliardsTurnTimeout(room, game, nowMs);
        if (timedOutGame !== game) {
          return {
            changed: true,
            nextRoom: {
              ...room,
              billiardsGame: timedOutGame,
              updatedAt: Date.now(),
            },
          };
        }
      }
      return { changed: false, nextRoom: room };
    }

    const difficulty = seatPlayer ? getEffectiveBotDifficulty(seatPlayer) : 'medium';
    const shotPayload = chooseBilliardsBotShot(game, activeId, difficulty);
    const nextGame = applyBilliardsShotStart(
      room,
      game,
      activeId,
      shotPayload,
      nowMs,
    );
    if (nextGame === game) return { changed: false, nextRoom: room };

    return {
      changed: true,
      nextRoom: {
        ...room,
        billiardsGame: nextGame,
        updatedAt: Date.now(),
      },
    };
  }

  const bots = Object.values(players).filter(isAutomatedPlayer);
  if (bots.length === 0) {
    return { changed: false, nextRoom: room };
  }

  // ---------------- 1) TELEPHONE (تليفون قديم) ----------------
  if (room.selectedGameId === 'telephone' && room.telephoneGame) {
    const game = room.telephoneGame;

    if (game.phase === 'playing-step') {
      const pendingBotId = game.seatOrder.find(
        (id) => isAutomatedPlayer(players[id]) && !game.stepSubmissions[id],
      );
      if (!pendingBotId) return { changed: false, nextRoom: room };

      const bot = players[pendingBotId];
      const difficulty = getEffectiveBotDifficulty(bot);
      const stepIndex = game.currentStepIndex;
      const stepType = getTelephoneStepType(stepIndex);
      const chainOwnerId = getAssignedChainOwnerId(game.seatOrder, pendingBotId, stepIndex);
      const chain = chainOwnerId ? game.chains[chainOwnerId] : null;
      const prevEntry =
        chain && stepIndex > 0
          ? chain.entries.find((e) => e.stepIndex === stepIndex - 1)
          : null;

      if (stepType === 'write') {
        const pool =
          difficulty === 'easy'
            ? TELEPHONE_PROMPTS.filter((p) => p.length <= 28)
            : TELEPHONE_PROMPTS;
        const usedSet = new Set(room.usedTelephonePrompts ?? []);
        const fresh = pool.filter((p) => !usedSet.has(p));
        const pick =
          fresh.length > 0
            ? fresh[Math.floor(Math.random() * fresh.length)]
            : pickRandomTelephonePrompt(room.usedTelephonePrompts ?? []);
        const patch = applyTelephoneTextSubmission(room, game, pendingBotId, pick);
        return {
          changed: true,
          nextRoom: {
            ...room,
            telephoneGame: patch.telephoneGame,
            usedTelephonePrompts: patch.usedTelephonePrompts,
            updatedAt: Date.now(),
          },
        };
      }

      if (stepType === 'draw') {
        const promptForDrawing = prevEntry?.text ?? '';
        const strokes = buildBotSketchStrokes(
          promptForDrawing,
          difficulty,
          stepIndex + game.seatOrder.indexOf(pendingBotId),
        );
        const patch = applyTelephoneDrawingSubmission(room, game, pendingBotId, strokes);
        return {
          changed: true,
          nextRoom: {
            ...room,
            telephoneGame: patch.telephoneGame,
            usedTelephonePrompts: patch.usedTelephonePrompts,
            updatedAt: Date.now(),
          },
        };
      }

      // Guess step: look at the nearest preceding text on this chain to calibrate accuracy by difficulty
      const prevTextEntry = chain
        ? [...chain.entries]
            .filter((e) => e.stepIndex < stepIndex && (e.type === 'write' || e.type === 'guess'))
            .sort((a, b) => b.stepIndex - a.stepIndex)[0]
        : undefined;
      const guessText = buildBotTelephoneGuess(
        prevTextEntry?.text,
        difficulty,
        room.usedTelephonePrompts ?? [],
      );
      const patch = applyTelephoneTextSubmission(room, game, pendingBotId, guessText);
      return {
        changed: true,
        nextRoom: {
          ...room,
          telephoneGame: patch.telephoneGame,
          usedTelephonePrompts: patch.usedTelephonePrompts,
          updatedAt: Date.now(),
        },
      };
    }

    if (game.phase === 'gallery') {
      const chainIds = game.seatOrder.filter((id) => Boolean(game.chains[id]));
      const drawingKeys: string[] = [];
      for (const cid of chainIds) {
        const entries = game.chains[cid]?.entries ?? [];
        for (const e of entries) {
          if (e.type === 'draw' && (e.strokes?.length ?? 0) > 0) {
            drawingKeys.push(`${cid}:${e.stepIndex}`);
          }
        }
      }

      const botToVote = bots.find(
        (b) =>
          (!game.funnyChainVotes[b.id] && chainIds.length > 0) ||
          (!game.bestDrawingVotes[b.id] && drawingKeys.length > 0),
      );
      if (!botToVote) return { changed: false, nextRoom: room };

      let nextGame = game;
      if (!nextGame.funnyChainVotes[botToVote.id] && chainIds.length > 0) {
        const others = chainIds.filter((id) => id !== botToVote.id);
        const pool = others.length > 0 ? others : chainIds;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        nextGame = applyTelephoneAwardVote(nextGame, botToVote.id, 'funny', pick);
      }
      if (!nextGame.bestDrawingVotes[botToVote.id] && drawingKeys.length > 0) {
        const pick = drawingKeys[Math.floor(Math.random() * drawingKeys.length)];
        nextGame = applyTelephoneAwardVote(nextGame, botToVote.id, 'drawing', pick);
      }

      return {
        changed: true,
        nextRoom: {
          ...room,
          telephoneGame: nextGame,
          updatedAt: Date.now(),
        },
      };
    }

    return { changed: false, nextRoom: room };
  }

  // ---------------- 2) BARA EL SALFA (برا السالفة) ----------------
  if (room.selectedGameId === 'bara-elsalfa' && room.baraGame) {
    const game = room.baraGame;

    if (game.phase === 'role-reveal') {
      const unreadyBot = bots.find((b) => !game.readyPlayerIds[b.id]);
      if (!unreadyBot) return { changed: false, nextRoom: room };

      return {
        changed: true,
        nextRoom: {
          ...room,
          baraGame: {
            ...game,
            readyPlayerIds: {
              ...game.readyPlayerIds,
              [unreadyBot.id]: true,
            },
          },
          updatedAt: Date.now(),
        },
      };
    }

    if (game.phase === 'voting') {
      const unvotedBot = bots.find((b) => !game.votes[b.id]);
      if (!unvotedBot) return { changed: false, nextRoom: room };

      const candidates = Object.keys(players).filter((id) => id !== unvotedBot.id);
      if (candidates.length === 0) return { changed: false, nextRoom: room };

      const difficulty = getEffectiveBotDifficulty(unvotedBot);
      const accuracy =
        unvotedBot.id === game.outsiderId
          ? 0
          : difficulty === 'hard'
            ? 0.7
            : difficulty === 'medium'
              ? 0.45
              : 0.2;

      const targetId =
        candidates.includes(game.outsiderId) && Math.random() < accuracy
          ? game.outsiderId
          : candidates[Math.floor(Math.random() * candidates.length)];

      const updatedVotes = { ...game.votes, [unvotedBot.id]: targetId };
      if (haveAllPlayersVoted(players, updatedVotes)) {
        const resolved = resolveVotingTransition(room, game, updatedVotes);
        return {
          changed: true,
          nextRoom: {
            ...room,
            baraGame: resolved.baraGame,
            scores: resolved.scores,
            updatedAt: Date.now(),
          },
        };
      }

      return {
        changed: true,
        nextRoom: {
          ...room,
          baraGame: { ...game, votes: updatedVotes },
          updatedAt: Date.now(),
        },
      };
    }

    if (game.phase === 'outsider-guess') {
      const outsider = players[game.outsiderId];
      if (!isAutomatedPlayer(outsider)) return { changed: false, nextRoom: room };

      const difficulty = getEffectiveBotDifficulty(outsider);
      const accuracy = difficulty === 'hard' ? 0.65 : difficulty === 'medium' ? 0.4 : 0.18;
      const options = game.guessOptions.length > 0 ? game.guessOptions : [game.secretWord];
      const wrongOptions = options.filter((w) => w !== game.secretWord);
      const pickedWord =
        Math.random() < accuracy || wrongOptions.length === 0
          ? game.secretWord
          : wrongOptions[Math.floor(Math.random() * wrongOptions.length)];

      const resolved = resolveOutsiderGuessTransition(room, game, pickedWord);
      return {
        changed: true,
        nextRoom: {
          ...room,
          baraGame: resolved.baraGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        },
      };
    }

    return { changed: false, nextRoom: room };
  }

  // ---------------- 3) MEEN FEENA (مين فينا؟) ----------------
  if (room.selectedGameId === 'meen-feena' && room.meenGame) {
    const game = room.meenGame;
    if (game.phase !== 'voting') return { changed: false, nextRoom: room };

    const unvotedBot = bots.find((b) => !game.votes[b.id]);
    if (!unvotedBot) return { changed: false, nextRoom: room };

    const allIds = Object.keys(players);
    if (allIds.length === 0) return { changed: false, nextRoom: room };
    const others = allIds.filter((id) => id !== unvotedBot.id);
    const pool = others.length > 0 && Math.random() < 0.85 ? others : allIds;
    const targetId = pool[Math.floor(Math.random() * pool.length)];

    const nextVotes = {
      ...game.votes,
      [unvotedBot.id]: targetId,
    };

    if (haveAllActiveMeenPlayersVoted(players, nextVotes)) {
      const resolved = resolveMeenRoundReveal(room, {
        ...game,
        votes: nextVotes,
      });
      return {
        changed: true,
        nextRoom: {
          ...room,
          meenGame: resolved.meenGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        },
      };
    }

    return {
      changed: true,
      nextRoom: {
        ...room,
        meenGame: {
          ...game,
          votes: nextVotes,
        },
        updatedAt: Date.now(),
      },
    };
  }

  // ---------------- 4) CODENAMES (كود نيمز) ----------------
  if (room.selectedGameId === 'codenames' && room.codenamesGame) {
    const game = room.codenamesGame;
    if (game.phase !== 'playing') return { changed: false, nextRoom: room };

    if (game.turnStage === 'giving-clue') {
      const spyId = getTeamSpymasterId(game.assignments, game.currentTeam);
      if (!spyId || !isAutomatedPlayer(players[spyId])) {
        return { changed: false, nextRoom: room };
      }

      const difficulty = getEffectiveBotDifficulty(players[spyId]);
      const suggestion = pickDemoClueForTeam(game);
      const clampedCount =
        difficulty === 'easy'
          ? 1
          : difficulty === 'medium'
            ? Math.min(2, suggestion.count)
            : Math.min(3, Math.max(2, suggestion.count));
      const nextGame = applyCodenamesClue(
        game,
        players,
        spyId,
        suggestion.word,
        clampedCount,
      );
      return {
        changed: true,
        nextRoom: {
          ...room,
          codenamesGame: nextGame,
          updatedAt: Date.now(),
        },
      };
    }

    if (game.turnStage === 'guessing') {
      if (teamHasRealOperative(players, game.assignments, game.currentTeam)) {
        return { changed: false, nextRoom: room };
      }
      const teamEntries = Object.entries(game.assignments).filter(
        ([id, a]) => a.team === game.currentTeam && Boolean(players[id]),
      );
      const botOpEntry =
        teamEntries.find(
          ([id, a]) => a.role === 'operative' && isAutomatedPlayer(players[id]),
        ) ??
        (teamEntries.every(([id]) => isAutomatedPlayer(players[id]))
          ? teamEntries[0]
          : undefined);
      if (!botOpEntry) return { changed: false, nextRoom: room };

      const [botOpId] = botOpEntry;
      const difficulty = getEffectiveBotDifficulty(players[botOpId]);
      const unrevealed = game.board.filter((c) => !c.revealed);
      if (unrevealed.length === 0) {
        return {
          changed: true,
          nextRoom: {
            ...room,
            codenamesGame: applyCodenamesEndTurn(game),
            updatedAt: Date.now(),
          },
        };
      }

      const ownCards = unrevealed.filter((c) => c.color === game.currentTeam);
      const safeWrongCards = unrevealed.filter(
        (c) => c.color !== game.currentTeam && c.color !== 'assassin',
      );

      const accuracy = difficulty === 'hard' ? 0.88 : difficulty === 'medium' ? 0.68 : 0.45;
      let pickedCard = ownCards[0];
      if (ownCards.length > 0 && Math.random() < accuracy) {
        pickedCard = ownCards[Math.floor(Math.random() * ownCards.length)];
      } else if (safeWrongCards.length > 0 && (difficulty !== 'easy' || Math.random() < 0.85)) {
        pickedCard = safeWrongCards[Math.floor(Math.random() * safeWrongCards.length)];
      } else {
        pickedCard = unrevealed[Math.floor(Math.random() * unrevealed.length)];
      }

      const nextGame = applyCodenamesGuess(game, players, botOpId, pickedCard.index);
      return {
        changed: true,
        nextRoom: {
          ...room,
          codenamesGame: nextGame,
          updatedAt: Date.now(),
        },
      };
    }

    return { changed: false, nextRoom: room };
  }

  // ---------------- 5) DRAW & GUESS (رسم وتخمين) ----------------
  if (room.selectedGameId === 'draw-guess' && room.drawGame) {
    const game = room.drawGame;

    if (game.phase === 'choosing-word') {
      const drawer = players[game.drawerId];
      if (!isAutomatedPlayer(drawer) || game.wordOptions.length === 0) {
        return { changed: false, nextRoom: room };
      }
      const pick =
        game.wordOptions[Math.floor(Math.random() * game.wordOptions.length)];
      const patch = applyChooseDrawWord(room, game, pick.word);
      return {
        changed: true,
        nextRoom: {
          ...room,
          drawGame: patch.drawGame,
          usedDrawWords: patch.usedDrawWords,
          updatedAt: Date.now(),
        },
      };
    }

    if (game.phase === 'drawing' && game.currentWord) {
      const drawer = players[game.drawerId];
      if (isAutomatedPlayer(drawer)) {
        const fullSketch = buildBotSketchStrokes(
          game.currentWord.word,
          getEffectiveBotDifficulty(drawer),
          game.turnIndex,
        );
        if (game.strokes.length < fullSketch.length) {
          // Reveal 2 strokes per tick so humans watch the bot draw naturally!
          const nextCount = Math.min(fullSketch.length, game.strokes.length + 2);
          return {
            changed: true,
            nextRoom: {
              ...room,
              drawGame: {
                ...game,
                strokes: fullSketch.slice(0, nextCount),
              },
              updatedAt: Date.now(),
            },
          };
        }
      }

      // Bot guessers guess once there's something drawn
      if (game.strokes.length > 0) {
        const pendingBotGuesser = bots.find(
          (b) => b.id !== game.drawerId && !game.guessedPlayerIds[b.id],
        );
        if (!pendingBotGuesser) return { changed: false, nextRoom: room };

        const difficulty = getEffectiveBotDifficulty(pendingBotGuesser);
        const accuracy =
          difficulty === 'hard' ? 0.65 : difficulty === 'medium' ? 0.42 : 0.2;

        let guessText = game.currentWord.word;
        if (Math.random() >= accuracy) {
          const sameCategory = DRAW_WORDS.filter(
            (w) =>
              w.category === game.currentWord?.category &&
              w.word !== game.currentWord?.word,
          );
          const pool = sameCategory.length > 0 ? sameCategory : DRAW_WORDS;
          guessText = pool[Math.floor(Math.random() * pool.length)].word;
        }

        const resolved = applyDrawGuess(room, game, pendingBotGuesser.id, guessText);
        if (resolved.outcome === 'ignored') {
          return { changed: false, nextRoom: room };
        }
        return {
          changed: true,
          nextRoom: {
            ...room,
            drawGame: resolved.drawGame,
            scores: resolved.scores,
            updatedAt: Date.now(),
          },
        };
      }
    }

    return { changed: false, nextRoom: room };
  }

  // ---------------- 6) WOULD YOU RATHER (لو خُيّرت) ----------------
  if (room.selectedGameId === 'would-you-rather' && room.wyrGame) {
    const game = room.wyrGame;
    if (game.phase !== 'voting') return { changed: false, nextRoom: room };

    const unvotedBot = bots.find(
      (b) => game.votes[b.id] !== 'A' && game.votes[b.id] !== 'B',
    );
    if (!unvotedBot) return { changed: false, nextRoom: room };

    const difficulty = getEffectiveBotDifficulty(unvotedBot);

    // Count existing votes to give medium/hard bots subtle social intuition
    let existingA = 0;
    let existingB = 0;
    for (const [vid, ch] of Object.entries(game.votes)) {
      if (!players[vid]) continue;
      if (ch === 'A') existingA++;
      else if (ch === 'B') existingB++;
    }

    let picked: 'A' | 'B' = Math.random() < 0.5 ? 'A' : 'B';
    if (existingA !== existingB && difficulty !== 'easy') {
      const leading: 'A' | 'B' = existingA > existingB ? 'A' : 'B';
      const followChance = difficulty === 'hard' ? 0.72 : 0.56;
      picked = Math.random() < followChance ? leading : leading === 'A' ? 'B' : 'A';
    }

    const updatedVotes = { ...game.votes, [unvotedBot.id]: picked };
    const updatedVoteSubmittedAt = {
      ...(game.voteSubmittedAt ?? {}),
      [unvotedBot.id]: game.voteSubmittedAt?.[unvotedBot.id] ?? Date.now(),
    };
    const updatedGame = {
      ...game,
      votes: updatedVotes,
      voteSubmittedAt: updatedVoteSubmittedAt,
    };

    if (haveAllActiveWyrPlayersVoted(players, updatedVotes)) {
      const resolved = resolveWyrRoundReveal(room, updatedGame);
      return {
        changed: true,
        nextRoom: {
          ...room,
          wyrGame: resolved.wyrGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        },
      };
    }

    return {
      changed: true,
      nextRoom: {
        ...room,
        wyrGame: updatedGame,
        updatedAt: Date.now(),
      },
    };
  }

  // ---------------- 7) LETTER CHALLENGE (تحدي الحروف) ----------------
  if (room.selectedGameId === 'letter-challenge' && room.letterGame) {
    const game = room.letterGame;
    if (game.phase !== 'writing') return { changed: false, nextRoom: room };

    const pendingBot = bots.find((b) => !game.submittedPlayerIds[b.id]);
    if (!pendingBot) return { changed: false, nextRoom: room };

    const difficulty = getEffectiveBotDifficulty(pendingBot);
    const botAnswers = buildBotLetterAnswers(
      game.currentLetter,
      game.categories,
      difficulty,
    );
    const nextGame = applyLetterSubmission(room, game, pendingBot.id, botAnswers, true);

    return {
      changed: true,
      nextRoom: {
        ...room,
        letterGame: nextGame,
        updatedAt: Date.now(),
      },
    };
  }

  // ---------------- 8) SNAKES & LADDERS (السلم والثعبان) ----------------
  if (room.selectedGameId === 'snakes-ladders' && room.snakesGame) {
    const game = room.snakesGame;
    if (game.phase !== 'playing') return { changed: false, nextRoom: room };

    const activeId = getActiveSnakesTurnPlayerId(players, game);
    if (!activeId || !isAutomatedPlayer(players[activeId])) {
      return { changed: false, nextRoom: room };
    }

    const resolved = applySnakesLaddersRoll(room, game, activeId);
    return {
      changed: true,
      nextRoom: {
        ...room,
        snakesGame: resolved.snakesGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      },
    };
  }

  // ---------------- 9) BANK AL-HAZ (بنك الحظ) ----------------
  if (room.selectedGameId === 'bank-alhaz' && room.bankGame) {
    const game = room.bankGame;
    if (game.phase !== 'playing') return { changed: false, nextRoom: room };

    // Handle pending trade targeted at a bot even during a human turn
    if (
      game.pendingTrade &&
      isAutomatedPlayer(players[game.pendingTrade.toPlayerId])
    ) {
      const targetBotId = game.pendingTrade.toPlayerId;
      const difficulty = getEffectiveBotDifficulty(players[targetBotId]);
      const resolved = applyBankBotStep(room, game, targetBotId, difficulty);
      return {
        changed: true,
        nextRoom: {
          ...room,
          bankGame: resolved.bankGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        },
      };
    }

    const activeId = getActiveBankTurnPlayerId(room, game);
    if (!activeId || !isAutomatedPlayer(players[activeId])) {
      return { changed: false, nextRoom: room };
    }

    const difficulty = getEffectiveBotDifficulty(players[activeId]);
    const resolved = applyBankBotStep(room, game, activeId, difficulty);
    return {
      changed: true,
      nextRoom: {
        ...room,
        bankGame: resolved.bankGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      },
    };
  }

  // ---------------- 10) LUDO (لودو) ----------------
  if (room.selectedGameId === 'ludo' && room.ludoGame) {
    const game = room.ludoGame;
    if (game.phase !== 'playing') return { changed: false, nextRoom: room };

    const activeId = getActiveLudoTurnPlayerId(players, game);
    if (!activeId || !isAutomatedPlayer(players[activeId])) {
      return { changed: false, nextRoom: room };
    }

    if (game.turnStage === 'roll') {
      const resolved = applyLudoRoll(room, game, activeId);
      return {
        changed: true,
        nextRoom: {
          ...room,
          ludoGame: resolved.ludoGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        },
      };
    }

    if (game.turnStage === 'choose-piece') {
      const difficulty = getEffectiveBotDifficulty(players[activeId]);
      const pieceIndex = chooseBestLudoMove(room, game, activeId, difficulty);
      if (pieceIndex === null) {
        return { changed: false, nextRoom: room };
      }
      const resolved = applyLudoMovePiece(room, game, activeId, pieceIndex);
      return {
        changed: true,
        nextRoom: {
          ...room,
          ludoGame: resolved.ludoGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        },
      };
    }

    return { changed: false, nextRoom: room };
  }

  // ---------------- 11) DOMINO (دومينو) ----------------
  if (room.selectedGameId === 'domino' && room.dominoGame) {
    const game = room.dominoGame;
    if (game.phase !== 'playing') return { changed: false, nextRoom: room };

    const activeId = getActiveDominoTurnPlayerId(players, game);
    if (!activeId || !isAutomatedPlayer(players[activeId])) {
      return { changed: false, nextRoom: room };
    }

    const difficulty = getEffectiveBotDifficulty(players[activeId]);
    const action = chooseBestDominoBotAction(game, activeId, difficulty);
    if (!action) return { changed: false, nextRoom: room };

    if (action.kind === 'play') {
      const resolved = applyDominoPlay(room, game, activeId, action.tileId, action.side);
      return {
        changed: true,
        nextRoom: {
          ...room,
          dominoGame: resolved.dominoGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        },
      };
    }

    if (action.kind === 'draw') {
      const nextGame = applyDominoDraw(room, game, activeId);
      if (nextGame === game) return { changed: false, nextRoom: room };
      return {
        changed: true,
        nextRoom: {
          ...room,
          dominoGame: nextGame,
          updatedAt: Date.now(),
        },
      };
    }

    const resolved = applyDominoPass(room, game, activeId);
    return {
      changed: true,
      nextRoom: {
        ...room,
        dominoGame: resolved.dominoGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      },
    };
  }

  // ---------------- 12) SHAYEB (الشايب) ----------------
  if (room.selectedGameId === 'shayeb' && room.shayebGame) {
    const game = room.shayebGame;
    if (game.phase !== 'playing') return { changed: false, nextRoom: room };

    const activeId = getActiveShayebTurnPlayerId(players, game);
    if (!activeId || !isAutomatedPlayer(players[activeId])) {
      return { changed: false, nextRoom: room };
    }

    if ((game.turnStage ?? 'draw') === 'discard-pair') {
      const pairs = findShayebPairsInHand(game.hands[activeId] ?? []);
      if (pairs.length > 0) {
        const [c1, c2] = pairs[0];
        const resolved = applyShayebDropPair(room, game, activeId, [c1.id, c2.id]);
        return {
          changed: true,
          nextRoom: {
            ...room,
            shayebGame: resolved.shayebGame,
            scores: resolved.scores,
            updatedAt: Date.now(),
          },
        };
      }
      return {
        changed: true,
        nextRoom: {
          ...room,
          shayebGame: {
            ...game,
            turnStage: 'draw',
          },
          updatedAt: Date.now(),
        },
      };
    }

    const difficulty = getEffectiveBotDifficulty(players[activeId]);
    const pickIdx = chooseBotShayebDrawIndex(game, activeId, difficulty, players);
    if (pickIdx === null) return { changed: false, nextRoom: room };

    const resolved = applyShayebDraw(room, game, activeId, pickIdx);
    return {
      changed: true,
      nextRoom: {
        ...room,
        shayebGame: resolved.shayebGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      },
    };
  }

  // ---------------- 13) IKHDAAHOM (اخدعهم) ----------------
  if (room.selectedGameId === 'ikhdaahom' && room.ikhdaahomGame) {
    const game = room.ikhdaahomGame;

    if (game.phase === 'writing-bluff') {
      const pendingBot = bots.find((b) => !game.bluffs[b.id]?.trim());
      if (!pendingBot) return { changed: false, nextRoom: room };

      const difficulty = getEffectiveBotDifficulty(pendingBot);
      const bluffText = chooseIkhdaahomBotBluff(game, difficulty);
      const nextGame = applyIkhdaahomBluffSubmission(
        room,
        game,
        pendingBot.id,
        bluffText,
      );
      return {
        changed: true,
        nextRoom: {
          ...room,
          ikhdaahomGame: nextGame,
          updatedAt: Date.now(),
        },
      };
    }

    if (game.phase === 'voting') {
      const pendingBot = bots.find(
        (b) =>
          !game.votes[b.id] &&
          game.options.some((opt) => !opt.authorIds.includes(b.id)),
      );
      if (!pendingBot) return { changed: false, nextRoom: room };

      const difficulty = getEffectiveBotDifficulty(pendingBot);
      const optionId = chooseIkhdaahomBotVote(game, pendingBot.id, difficulty);
      if (!optionId) return { changed: false, nextRoom: room };

      const resolved = applyIkhdaahomVote(room, game, pendingBot.id, optionId);
      return {
        changed: true,
        nextRoom: {
          ...room,
          ikhdaahomGame: resolved.ikhdaahomGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        },
      };
    }

    return { changed: false, nextRoom: room };
  }

  // ---------------- 14) MAFIA (مافيا) ----------------
  if (room.selectedGameId === 'mafia' && room.mafiaGame) {
    const game = room.mafiaGame;

    if (game.phase === 'night') {
      const pendingBot = bots.find((b) => {
        if (!game.aliveIds[b.id]) return false;
        const role = game.roles[b.id];
        if (role === 'mafia') return !game.mafiaVotes[b.id];
        if (role === 'doctor') return !game.doctorTargetId;
        if (role === 'detective') return !game.detectiveTargetId;
        return false;
      });
      if (!pendingBot) return { changed: false, nextRoom: room };

      const difficulty = getEffectiveBotDifficulty(pendingBot);
      const targetId = chooseMafiaBotNightTarget(room, game, pendingBot.id, difficulty);
      if (!targetId) return { changed: false, nextRoom: room };

      const resolved = applyMafiaNightAction(room, game, pendingBot.id, targetId);
      return {
        changed: true,
        nextRoom: {
          ...room,
          mafiaGame: resolved.mafiaGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        },
      };
    }

    if (game.phase === 'day') {
      const pendingBot = bots.find(
        (b) => Boolean(game.aliveIds[b.id]) && !game.dayVotes[b.id],
      );
      if (!pendingBot) return { changed: false, nextRoom: room };

      const difficulty = getEffectiveBotDifficulty(pendingBot);
      const targetOrSkip = chooseMafiaBotDayVote(room, game, pendingBot.id, difficulty);
      const resolved = applyMafiaDayVote(room, game, pendingBot.id, targetOrSkip);
      return {
        changed: true,
        nextRoom: {
          ...room,
          mafiaGame: resolved.mafiaGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        },
      };
    }

    return { changed: false, nextRoom: room };
  }

  // ---------------- 15) MEEN ELAQRAB (مين الأقرب) ----------------
  if (room.selectedGameId === 'meen-elaqrab' && room.meenElaqrabGame) {
    const game = room.meenElaqrabGame;
    if (game.phase !== 'guessing') return { changed: false, nextRoom: room };

    const pendingBot = bots.find(
      (b) =>
        typeof game.guesses[b.id] !== 'number' ||
        !Number.isFinite(game.guesses[b.id]),
    );
    if (!pendingBot) return { changed: false, nextRoom: room };

    const question = game.currentQuestion ?? game.questionDeck[game.roundNumber - 1];
    if (!question) return { changed: false, nextRoom: room };

    const difficulty = getEffectiveBotDifficulty(pendingBot);
    const botEstimate = chooseMeenElaqrabBotGuess(question, difficulty);
    const resolved = applyMeenElaqrabGuess(room, game, pendingBot.id, botEstimate);
    if (resolved.meenElaqrabGame === game) {
      return { changed: false, nextRoom: room };
    }
    return {
      changed: true,
      nextRoom: {
        ...room,
        meenElaqrabGame: resolved.meenElaqrabGame,
        scores: resolved.scores,
        updatedAt: Date.now(),
      },
    };
  }

  // ---------------- 16) WHO AM I (من أنا؟) ----------------
  if (room.selectedGameId === 'who-am-i' && room.whoAmIGame) {
    const game = room.whoAmIGame;
    if (game.phase !== 'playing-turn') {
      return { changed: false, nextRoom: room };
    }

    const elapsedMs = game.turnStartedAt
      ? Math.max(0, Date.now() - game.turnStartedAt)
      : 0;
    const eligibleBots = bots.filter(
      (b) =>
        game.guesses.filter((g) => g.playerId === b.id).length < WHO_AM_I_MAX_GUESSES,
    );
    if (eligibleBots.length === 0) {
      return { changed: false, nextRoom: room };
    }

    for (const bot of eligibleBots) {
      const difficulty = getEffectiveBotDifficulty(bot);
      const myGuesses = game.guesses.filter((g) => g.playerId === bot.id);
      const choice = chooseWhoAmIBotGuess(
        game.currentCharacter,
        difficulty,
        game.revealedHintsCount,
        myGuesses.length,
        elapsedMs,
        myGuesses.map((g) => g.text),
        bot.id,
      );
      if (!choice.shouldGuessNow || !choice.text) continue;

      const resolved = applyWhoAmIGuess(room, game, bot.id, choice.text);
      if (resolved.whoAmIGame !== game) {
        return {
          changed: true,
          nextRoom: {
            ...room,
            whoAmIGame: resolved.whoAmIGame,
            scores: resolved.scores,
            updatedAt: Date.now(),
          },
        };
      }
    }

    return { changed: false, nextRoom: room };
  }

  // ---------------- 17) MAZAD (مزاد) ----------------
  if (room.selectedGameId === 'mazad' && room.mazadGame) {
    const game = room.mazadGame;

    if (game.phase === 'bidding') {
      const eligibleBots = bots.filter(
        (b) => !game.passedPlayerIds[b.id] && game.highestBidderId !== b.id,
      );
      if (eligibleBots.length === 0) return { changed: false, nextRoom: room };

      const bot = eligibleBots[Math.floor(Math.random() * eligibleBots.length)];
      const difficulty = getEffectiveBotDifficulty(bot);
      const decision = chooseMazadBotBidDecision(game, bot.id, difficulty);

      const nextGame =
        decision.action === 'bid'
          ? applyMazadBid(room, game, bot.id, decision.amount)
          : applyMazadPass(room, game, bot.id);

      if (nextGame === game) return { changed: false, nextRoom: room };
      return {
        changed: true,
        nextRoom: {
          ...room,
          mazadGame: nextGame,
          updatedAt: Date.now(),
        },
      };
    }

    if (game.phase === 'proving' && game.highestBidderId) {
      const bidder = players[game.highestBidderId];
      if (!isAutomatedPlayer(bidder)) {
        return { changed: false, nextRoom: room };
      }

      if (typeof game.proofEndsAt === 'number' && Date.now() >= game.proofEndsAt) {
        const resolved = resolveMazadRound(room, game, 'timeout');
        return {
          changed: true,
          nextRoom: {
            ...room,
            mazadGame: resolved.mazadGame,
            scores: resolved.scores,
            updatedAt: Date.now(),
          },
        };
      }

      const difficulty = getEffectiveBotDifficulty(bidder);
      const nextAnswer = chooseMazadBotNextAnswer(game, difficulty);
      if (!nextAnswer) {
        // Bot ran out of answers: let it stall briefly, or if near end of clock finish
        if (
          typeof game.proofEndsAt === 'number' &&
          game.proofEndsAt - Date.now() <= 4000
        ) {
          const resolved = resolveMazadRound(room, game, 'timeout');
          return {
            changed: true,
            nextRoom: {
              ...room,
              mazadGame: resolved.mazadGame,
              scores: resolved.scores,
              updatedAt: Date.now(),
            },
          };
        }
        return { changed: false, nextRoom: room };
      }

      const resolved = applyMazadAnswerSubmission(room, game, bidder.id, nextAnswer);
      if (resolved.mazadGame === game) return { changed: false, nextRoom: room };
      return {
        changed: true,
        nextRoom: {
          ...room,
          mazadGame: resolved.mazadGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        },
      };
    }

    return { changed: false, nextRoom: room };
  }

  // ---------------- 18) TRIVIA (معلومات عامة) ----------------
  if (room.selectedGameId === 'trivia' && room.triviaGame) {
    const game = room.triviaGame;
    if (game.phase !== 'question') return { changed: false, nextRoom: room };

    const pendingBots = bots.filter((b) => !game.answers?.[b.id]);
    if (pendingBots.length === 0) return { changed: false, nextRoom: room };

    // Stronger bots react slightly earlier on average
    const priorityOrder = (d: BotDifficulty) =>
      d === 'hard' ? 0 : d === 'medium' ? 1 : 2;
    const sorted = [...pendingBots].sort((a, b) => {
      const diff =
        priorityOrder(getEffectiveBotDifficulty(a)) -
        priorityOrder(getEffectiveBotDifficulty(b));
      return diff !== 0 ? diff : Math.random() - 0.5;
    });
    const bot =
      Math.random() < 0.7
        ? sorted[0]
        : pendingBots[Math.floor(Math.random() * pendingBots.length)];

    const difficulty = getEffectiveBotDifficulty(bot);
    const optionIndex = chooseTriviaBotAnswer(game.currentQuestion, difficulty);
    const resolved = applyTriviaAnswer(room, game, bot.id, optionIndex);
    if (resolved.triviaGame === game) return { changed: false, nextRoom: room };

    return {
      changed: true,
      nextRoom: {
        ...room,
        triviaGame: resolved.triviaGame,
        scores: resolved.scores ?? room.scores,
        updatedAt: Date.now(),
      },
    };
  }

  // ---------------- 19) BUZZER (الجرس) ----------------
  if (room.selectedGameId === 'buzzer' && room.buzzerGame) {
    const game = room.buzzerGame;

    if (game.phase === 'open-buzz') {
      const eligibleBots = bots.filter((b) => !game.lockedOutPlayerIds?.[b.id]);
      if (eligibleBots.length === 0) return { changed: false, nextRoom: room };

      const shuffled = [...eligibleBots].sort(() => Math.random() - 0.5);
      const now = getServerNow();
      const buzzerBot = shuffled.find((b) =>
        shouldBuzzerBotPressNow(game, getEffectiveBotDifficulty(b), now),
      );
      if (!buzzerBot) return { changed: false, nextRoom: room };

      const pressed = applyBuzzerPress(room, game, buzzerBot.id);
      if (!pressed.claimed) return { changed: false, nextRoom: room };

      return {
        changed: true,
        nextRoom: {
          ...room,
          buzzerGame: pressed.buzzerGame,
          updatedAt: Date.now(),
        },
      };
    }

    if (game.phase === 'answering' && game.activeBuzzerId) {
      const activeBot = players[game.activeBuzzerId];
      if (!isAutomatedPlayer(activeBot)) {
        return { changed: false, nextRoom: room };
      }

      const difficulty = getEffectiveBotDifficulty(activeBot);
      const answerPayload = chooseBuzzerBotAnswer(
        game.currentQuestion,
        difficulty,
        game.currentRoundMode ?? 'choices',
        game.startedAt,
      );
      const resolved = applyBuzzerAnswer(room, game, activeBot.id, answerPayload);
      if (resolved.buzzerGame === game) return { changed: false, nextRoom: room };

      return {
        changed: true,
        nextRoom: {
          ...room,
          buzzerGame: resolved.buzzerGame,
          scores: resolved.scores,
          updatedAt: Date.now(),
        },
      };
    }

    return { changed: false, nextRoom: room };
  }

  // ---------------- 20) FLAGS (أعلام) ----------------
  if (room.selectedGameId === 'flags' && room.flagsGame) {
    const game = room.flagsGame;
    if (game.phase !== 'question') return { changed: false, nextRoom: room };

    const pendingBots = bots.filter((b) => !game.answers?.[b.id]);
    if (pendingBots.length === 0) return { changed: false, nextRoom: room };

    const priorityOrder = (d: BotDifficulty) =>
      d === 'hard' ? 0 : d === 'medium' ? 1 : 2;
    const sorted = [...pendingBots].sort((a, b) => {
      const diff =
        priorityOrder(getEffectiveBotDifficulty(a)) -
        priorityOrder(getEffectiveBotDifficulty(b));
      return diff !== 0 ? diff : Math.random() - 0.5;
    });
    const bot =
      Math.random() < 0.7
        ? sorted[0]
        : pendingBots[Math.floor(Math.random() * pendingBots.length)];

    const difficulty = getEffectiveBotDifficulty(bot);
    const payload = chooseFlagsBotAnswer(game.currentQuestion, difficulty);
    const resolved = applyFlagsAnswer(room, game, bot.id, payload);
    if (resolved.flagsGame === game) return { changed: false, nextRoom: room };

    return {
      changed: true,
      nextRoom: {
        ...room,
        flagsGame: resolved.flagsGame,
        scores: resolved.scores ?? room.scores,
        updatedAt: Date.now(),
      },
    };
  }

  // ---------------- 21) PROVERBS (أكمل المثل) ----------------
  if (room.selectedGameId === 'proverbs' && room.proverbsGame) {
    const game = room.proverbsGame;
    if (game.phase !== 'question') return { changed: false, nextRoom: room };

    const pendingBots = bots.filter((b) => !game.answers?.[b.id]);
    if (pendingBots.length === 0) return { changed: false, nextRoom: room };

    const priorityOrder = (d: BotDifficulty) =>
      d === 'hard' ? 0 : d === 'medium' ? 1 : 2;
    const sorted = [...pendingBots].sort((a, b) => {
      const diff =
        priorityOrder(getEffectiveBotDifficulty(a)) -
        priorityOrder(getEffectiveBotDifficulty(b));
      return diff !== 0 ? diff : Math.random() - 0.5;
    });
    const bot =
      Math.random() < 0.7
        ? sorted[0]
        : pendingBots[Math.floor(Math.random() * pendingBots.length)];

    const difficulty = getEffectiveBotDifficulty(bot);
    const payload = chooseProverbsBotAnswer(game.currentQuestion, difficulty);
    const resolved = applyProverbsAnswer(room, game, bot.id, payload);
    if (resolved.proverbsGame === game) return { changed: false, nextRoom: room };

    return {
      changed: true,
      nextRoom: {
        ...room,
        proverbsGame: resolved.proverbsGame,
        scores: resolved.scores ?? room.scores,
        updatedAt: Date.now(),
      },
    };
  }

  // ---------------- 22) ROYAL RUMBLE (الرويال رامبل) ----------------
  if (room.selectedGameId === 'royal-rumble' && room.royalRumbleGame) {
    const game = room.royalRumbleGame;
    if (game.phase !== 'writing') return { changed: false, nextRoom: room };

    const pendingBots = bots.filter((b) => !game.answers?.[b.id]);
    if (pendingBots.length === 0) return { changed: false, nextRoom: room };

    const bot = pendingBots[Math.floor(Math.random() * pendingBots.length)];
    const difficulty = getEffectiveBotDifficulty(bot);
    const answerText = pickBotRoyalRumbleAnswer(
      game.currentPrompt,
      difficulty,
      game.answers ?? {},
    );
    const resolved = applyRoyalRumbleAnswer(room, game, bot.id, answerText);
    if (resolved.royalRumbleGame === game) {
      return { changed: false, nextRoom: room };
    }

    return {
      changed: true,
      nextRoom: {
        ...room,
        royalRumbleGame: resolved.royalRumbleGame,
        scores: resolved.scores ?? room.scores,
        updatedAt: Date.now(),
      },
    };
  }

  // ---------------- 23) WORD RUSH (لعبة الكلمات) ----------------
  if (room.selectedGameId === 'word-rush' && room.wordRushGame) {
    const game = room.wordRushGame;
    if (game.phase !== 'writing' || !game.currentLetter) {
      return { changed: false, nextRoom: room };
    }

    const eligibleBots = bots.filter((b) => {
      const diff = getEffectiveBotDifficulty(b);
      const existing = game.wordsByPlayer?.[b.id] ?? [];
      return Boolean(pickBotWordRushWord(game.currentLetter, diff, existing));
    });
    if (eligibleBots.length === 0) return { changed: false, nextRoom: room };

    const bot = eligibleBots[Math.floor(Math.random() * eligibleBots.length)];
    const diff = getEffectiveBotDifficulty(bot);
    const existing = game.wordsByPlayer?.[bot.id] ?? [];
    const word = pickBotWordRushWord(game.currentLetter, diff, existing);
    if (!word) return { changed: false, nextRoom: room };

    const nextGame = applyAddWordRushWord(room, game, bot.id, word);
    if (nextGame === game) return { changed: false, nextRoom: room };

    return {
      changed: true,
      nextRoom: {
        ...room,
        wordRushGame: nextGame,
        updatedAt: Date.now(),
      },
    };
  }

  // ---------------- 24) REVERSED WORDS (الكلمات المعكوسة) ----------------
  if (room.selectedGameId === 'reversed-words' && room.reversedWordsGame) {
    const game = room.reversedWordsGame;
    if (game.phase !== 'playing') return { changed: false, nextRoom: room };
    const nowMs = getServerNow();
    // Strict fairness lock: bots NEVER guess before letters finish revealing AND typing grace ends
    if (nowMs < getReversedWordsSubmitUnlockAt(game)) {
      return { changed: false, nextRoom: room };
    }

    const priorityOrder = (d: BotDifficulty) =>
      d === 'hard' ? 0 : d === 'medium' ? 1 : 2;
    const sorted = [...bots].sort((a, b) => {
      const diff =
        priorityOrder(getEffectiveBotDifficulty(a)) -
        priorityOrder(getEffectiveBotDifficulty(b));
      return diff !== 0 ? diff : Math.random() - 0.5;
    });
    const bot =
      Math.random() < 0.72
        ? sorted[0]
        : bots[Math.floor(Math.random() * bots.length)];

    const difficulty = getEffectiveBotDifficulty(bot);
    const guess = chooseReversedWordsBotGuess(game.currentQuestion, difficulty);
    if (!guess) return { changed: false, nextRoom: room };

    const res = applyReversedWordsGuess(room, game, bot.id, guess, nowMs);
    if (res.reversedWordsGame === game) return { changed: false, nextRoom: room };

    return {
      changed: true,
      nextRoom: {
        ...room,
        reversedWordsGame: res.reversedWordsGame,
        scores: res.scores ?? room.scores,
        updatedAt: Date.now(),
      },
    };
  }

  return { changed: false, nextRoom: room };
}
