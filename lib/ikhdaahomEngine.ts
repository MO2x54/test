import {
  DEFAULT_IKHDAAHOM_SETTINGS,
  pickIkhdaahomDeck,
} from '../data/ikhdaahomQuestions';
import { normalizeSharedQuizCategoryId } from '../data/quizCategories';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { filterFreshQuizItems, mergeUsedQuizPromptsMap } from './quizDedupe';
import {
  sanitizeIkhdaahomQuestion,
  stripParentheticalExtras,
} from './quizOptionSanitizer';
import type {
  BotDifficulty,
  IkhdaahomGameState,
  IkhdaahomOption,
  IkhdaahomQuestion,
  IkhdaahomRoundSummary,
  IkhdaahomSettings,
  Player,
  RoomState,
} from '../types/game';

export const IKHDAAHOM_MIN_PLAYERS = 3;
export const IKHDAAHOM_MAX_PLAYERS = 10;
export const IKHDAAHOM_TRUTH_POINTS = 100;
export const IKHDAAHOM_FOOL_POINTS = 50;
export const IKHDAAHOM_MAX_SPEED_BONUS = 30;

const ARABIC_DIGIT_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

export function normalizeIkhdaahomAnswer(raw: string): string {
  const digitsNormalized = raw
    .trim()
    .replace(/[٠-٩]/g, (ch) => ARABIC_DIGIT_MAP[ch] ?? ch);

  return digitsNormalized
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function shuffleList<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function getEffectiveIkhdaahomSettings(room: RoomState): IkhdaahomSettings {
  const raw = room.ikhdaahomSettings;
  const totalRounds =
    typeof raw?.totalRounds === 'number' && Number.isFinite(raw.totalRounds)
      ? Math.max(5, Math.min(50, Math.round(raw.totalRounds)))
      : DEFAULT_IKHDAAHOM_SETTINGS.totalRounds;
  const bluffDurationSec =
    typeof raw?.bluffDurationSec === 'number' && Number.isFinite(raw.bluffDurationSec)
      ? Math.max(15, Math.min(60, Math.round(raw.bluffDurationSec)))
      : DEFAULT_IKHDAAHOM_SETTINGS.bluffDurationSec;
  const voteDurationSec =
    typeof raw?.voteDurationSec === 'number' && Number.isFinite(raw.voteDurationSec)
      ? Math.max(10, Math.min(60, Math.round(raw.voteDurationSec)))
      : DEFAULT_IKHDAAHOM_SETTINGS.voteDurationSec;
  return {
    totalRounds,
    bluffDurationSec,
    voteDurationSec,
    category: normalizeSharedQuizCategoryId(
      raw?.category ?? DEFAULT_IKHDAAHOM_SETTINGS.category,
    ),
    speedBonus: typeof raw?.speedBonus === 'boolean' ? raw.speedBonus : true,
    autoAdvanceSec: normalizeAutoAdvanceSec(raw?.autoAdvanceSec),
  };
}

/**
 * Disconnect-safe readiness check: only waits for players currently in room.players.
 */
export function haveAllActiveIkhdaahomBluffsSubmitted(
  players: Record<string, Player>,
  game: IkhdaahomGameState,
): boolean {
  const ids = Object.keys(players);
  if (ids.length === 0) return false;
  return ids.every((id) => Boolean(game.bluffs[id]?.trim()));
}

/**
 * Disconnect-safe readiness check for voting phase.
 */
export function haveAllActiveIkhdaahomVotesCast(
  players: Record<string, Player>,
  game: IkhdaahomGameState,
): boolean {
  const ids = Object.keys(players);
  if (ids.length === 0) return false;
  return ids.every((id) => {
    const hasEligibleChoice = game.options.some((opt) => !opt.authorIds.includes(id));
    if (!hasEligibleChoice) return true;
    return Boolean(game.votes[id]);
  });
}

export function createIkhdaahomGamePatch(
  room: RoomState,
  aiDeckOverride?: IkhdaahomQuestion[],
): {
  ikhdaahomGame: IkhdaahomGameState;
  ikhdaahomSettings: IkhdaahomSettings;
  usedIkhdaahomQuestionIds: string[];
  usedQuizPrompts: Partial<Record<import('../types/game').GameId, string[]>>;
  scores: Record<string, number>;
} {
  const players = Object.values(room.players || {});
  if (players.length < IKHDAAHOM_MIN_PLAYERS) {
    throw new Error('تحتاج لعبة اخدعهم إلى ٣ لاعبين على الأقل للبدء.');
  }

  const settings = getEffectiveIkhdaahomSettings(room);
  const priorPrompts = room.usedQuizPrompts?.ikhdaahom ?? [];
  const freshAi = Array.isArray(aiDeckOverride)
    ? filterFreshQuizItems(aiDeckOverride, priorPrompts, (q) => q.prompt)
    : [];

  let deck: IkhdaahomQuestion[];
  let nextUsedIds: string[];
  if (freshAi.length >= settings.totalRounds) {
    deck = freshAi.slice(0, settings.totalRounds);
    nextUsedIds = room.usedIkhdaahomQuestionIds ?? [];
  } else if (freshAi.length > 0) {
    const picked = pickIkhdaahomDeck(
      settings.totalRounds - freshAi.length,
      room.usedIkhdaahomQuestionIds ?? [],
      settings.category,
      [...priorPrompts, ...freshAi.map((q) => q.prompt)],
    );
    deck = [...freshAi, ...picked.deck].slice(0, settings.totalRounds);
    nextUsedIds = picked.nextUsedIds;
  } else {
    const picked = pickIkhdaahomDeck(
      settings.totalRounds,
      room.usedIkhdaahomQuestionIds ?? [],
      settings.category,
      priorPrompts,
    );
    deck = picked.deck;
    nextUsedIds = picked.nextUsedIds;
  }

  deck = deck.map(sanitizeIkhdaahomQuestion);

  const matchScores: Record<string, number> = {};
  const roomScores: Record<string, number> = { ...(room.scores ?? {}) };

  for (const p of players) {
    matchScores[p.id] = 0;
    if (typeof roomScores[p.id] !== 'number') {
      roomScores[p.id] = 0;
    }
  }

  const now = Date.now();
  const timerEnabled = room.timerEnabled !== false;
  const ikhdaahomGame: IkhdaahomGameState = {
    roundNumber: 1,
    totalRounds: deck.length,
    bluffDurationSec: settings.bluffDurationSec,
    voteDurationSec: settings.voteDurationSec,
    timerEnabled,
    category: settings.category,
    speedBonus: settings.speedBonus !== false,
    autoAdvanceSec: settings.autoAdvanceSec,
    phase: 'writing-bluff',
    questionDeck: deck,
    currentQuestion: deck[0],
    phaseEndsAt: timerEnabled ? now + settings.bluffDurationSec * 1000 : null,
    votingStartedAt: null,
    bluffs: {},
    options: [],
    votes: {},
    voteSubmittedAt: {},
    roundSummary: null,
    matchScores,
    startedAt: now,
  };

  return {
    ikhdaahomGame,
    ikhdaahomSettings: settings,
    usedIkhdaahomQuestionIds: nextUsedIds,
    usedQuizPrompts: mergeUsedQuizPromptsMap(
      room.usedQuizPrompts,
      'ikhdaahom',
      deck.map((q) => q.prompt),
    ),
    scores: roomScores,
  };
}

export function transitionIkhdaahomToVoting(
  game: IkhdaahomGameState,
): IkhdaahomGameState {
  if (game.phase !== 'writing-bluff') return game;

  const truthNorm = normalizeIkhdaahomAnswer(game.currentQuestion.correctAnswer);
  const mergedByNorm = new Map<
    string,
    { text: string; authorIds: string[] }
  >();

  for (const [playerId, rawText] of Object.entries(game.bluffs)) {
    const trimmed = rawText.trim().slice(0, 70);
    if (!trimmed) continue;
    const norm = normalizeIkhdaahomAnswer(trimmed);
    if (!norm || norm === truthNorm) continue;

    const existing = mergedByNorm.get(norm);
    if (existing) {
      if (!existing.authorIds.includes(playerId)) {
        existing.authorIds.push(playerId);
      }
    } else {
      mergedByNorm.set(norm, {
        text: trimmed,
        authorIds: [playerId],
      });
    }
  }

  const options: IkhdaahomOption[] = [
    {
      id: 'truth',
      text: stripParentheticalExtras(game.currentQuestion.correctAnswer),
      isTruth: true,
      authorIds: [],
    },
  ];

  let bluffCounter = 0;
  for (const entry of mergedByNorm.values()) {
    options.push({
      id: `bluff_${bluffCounter++}`,
      text: entry.text,
      isTruth: false,
      authorIds: entry.authorIds,
    });
  }

  // Pad with unused sample lies if too few unique lies were written (e.g. timer expired or duplicates)
  const seenNorms = new Set<string>([truthNorm, ...mergedByNorm.keys()]);
  const decoyPool = shuffleList(game.currentQuestion.sampleLies ?? []);
  let decoyCounter = 0;
  for (const lie of decoyPool) {
    if (options.length >= 4 && mergedByNorm.size >= 2) break;
    if (options.length >= 3 && mergedByNorm.size >= 2) break;
    const norm = normalizeIkhdaahomAnswer(lie);
    if (!norm || seenNorms.has(norm)) continue;
    seenNorms.add(norm);
    options.push({
      id: `decoy_${decoyCounter++}`,
      text: lie,
      isTruth: false,
      authorIds: [],
    });
    if (options.length >= 3 && mergedByNorm.size > 0) break;
    if (options.length >= 4) break;
  }

  const now = Date.now();
  const timerEnabled = game.timerEnabled !== false;
  return {
    ...game,
    phase: 'voting',
    options: shuffleList(options),
    votes: {},
    voteSubmittedAt: {},
    votingStartedAt: now,
    phaseEndsAt: timerEnabled ? now + game.voteDurationSec * 1000 : null,
  };
}

export function applyIkhdaahomBluffSubmission(
  room: RoomState,
  game: IkhdaahomGameState,
  playerId: string,
  rawBluffText: string,
): IkhdaahomGameState {
  if (game.phase !== 'writing-bluff' || !room.players[playerId]) {
    return game;
  }

  const trimmed = rawBluffText.trim().slice(0, 70);
  if (trimmed.length === 0) {
    throw new Error('اكتب إجابة كاذبة أولاً قبل الإرسال!');
  }

  const submittedNorm = normalizeIkhdaahomAnswer(trimmed);
  const truthNorm = normalizeIkhdaahomAnswer(game.currentQuestion.correctAnswer);

  if (!submittedNorm || submittedNorm === truthNorm) {
    throw new Error('أوه! هذه هي الإجابة الصحيحة فعلاً — اكتب كذبة من تأليفك!');
  }

  const nextGame: IkhdaahomGameState = {
    ...game,
    bluffs: {
      ...game.bluffs,
      [playerId]: trimmed,
    },
  };

  if (haveAllActiveIkhdaahomBluffsSubmitted(room.players, nextGame)) {
    return transitionIkhdaahomToVoting(nextGame);
  }

  return nextGame;
}

export function resolveIkhdaahomRound(
  room: RoomState,
  game: IkhdaahomGameState,
): {
  ikhdaahomGame: IkhdaahomGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'voting') {
    return { ikhdaahomGame: game, scores: room.scores ?? {} };
  }

  const optionMap = new Map<string, IkhdaahomOption>();
  let correctOptionId = 'truth';
  for (const opt of game.options) {
    optionMap.set(opt.id, opt);
    if (opt.isTruth) {
      correctOptionId = opt.id;
    }
  }

  const pointsEarned: Record<string, number> = {};
  const truthFinders: string[] = [];
  const fooledByPlayer: Record<string, string[]> = {};

  const nextMatchScores: Record<string, number> = { ...game.matchScores };
  const nextRoomScores: Record<string, number> = { ...(room.scores ?? {}) };

  const grantPoints = (playerId: string, delta: number) => {
    pointsEarned[playerId] = (pointsEarned[playerId] ?? 0) + delta;
    nextMatchScores[playerId] = (nextMatchScores[playerId] ?? 0) + delta;
    nextRoomScores[playerId] = (nextRoomScores[playerId] ?? 0) + delta;
  };

  const voteDurationMs = Math.max(1000, game.voteDurationSec * 1000);
  const votingStartedAt = game.votingStartedAt ?? game.startedAt;
  const speedBonusEnabled = game.speedBonus !== false;

  for (const [voterId, optionId] of Object.entries(game.votes)) {
    const opt = optionMap.get(optionId);
    if (!opt) continue;

    if (opt.isTruth) {
      if (!truthFinders.includes(voterId)) {
        truthFinders.push(voterId);
      }
      let bonus = 0;
      if (speedBonusEnabled) {
        const votedAt = game.voteSubmittedAt?.[voterId];
        if (typeof votedAt === 'number') {
          const elapsed = Math.max(250, Math.min(voteDurationMs, votedAt - votingStartedAt));
          bonus = Math.round(
            Math.max(0, 1 - elapsed / voteDurationMs) * IKHDAAHOM_MAX_SPEED_BONUS,
          );
        }
      }
      grantPoints(voterId, IKHDAAHOM_TRUTH_POINTS + bonus);
    } else if (opt.authorIds.length > 0) {
      for (const authorId of opt.authorIds) {
        if (authorId === voterId) continue;
        const currentVictims = fooledByPlayer[authorId] ?? [];
        if (!currentVictims.includes(voterId)) {
          fooledByPlayer[authorId] = [...currentVictims, voterId];
          grantPoints(authorId, IKHDAAHOM_FOOL_POINTS);
        }
      }
    }
  }

  const roundSummary: IkhdaahomRoundSummary = {
    roundNumber: game.roundNumber,
    correctOptionId,
    pointsEarned,
    truthFinders,
    fooledByPlayer,
  };

  return {
    ikhdaahomGame: {
      ...game,
      phase: 'round-results',
      phaseEndsAt: null,
      roundSummary,
      matchScores: nextMatchScores,
    },
    scores: nextRoomScores,
  };
}

export function applyIkhdaahomVote(
  room: RoomState,
  game: IkhdaahomGameState,
  voterId: string,
  optionId: string,
): {
  ikhdaahomGame: IkhdaahomGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'voting' || !room.players[voterId]) {
    return { ikhdaahomGame: game, scores: room.scores ?? {} };
  }

  const chosen = game.options.find((opt) => opt.id === optionId);
  if (!chosen) {
    return { ikhdaahomGame: game, scores: room.scores ?? {} };
  }

  if (chosen.authorIds.includes(voterId)) {
    throw new Error('لا يمكنك التصويت لكذبتك! اختر إجابة أخرى.');
  }

  const nextGame: IkhdaahomGameState = {
    ...game,
    votes: {
      ...game.votes,
      [voterId]: optionId,
    },
    voteSubmittedAt: {
      ...(game.voteSubmittedAt ?? {}),
      [voterId]: Date.now(),
    },
  };

  if (haveAllActiveIkhdaahomVotesCast(room.players, nextGame)) {
    return resolveIkhdaahomRound(room, nextGame);
  }

  return {
    ikhdaahomGame: nextGame,
    scores: room.scores ?? {},
  };
}

export function advanceIkhdaahomRound(
  game: IkhdaahomGameState,
): IkhdaahomGameState {
  if (game.phase !== 'round-results') return game;

  const nextRound = game.roundNumber + 1;
  const nextQuestion = game.questionDeck[nextRound - 1];

  if (nextRound > game.totalRounds || !nextQuestion) {
    return {
      ...game,
      phase: 'final-results',
      phaseEndsAt: null,
    };
  }

  const timerEnabled = game.timerEnabled !== false;
  return {
    ...game,
    roundNumber: nextRound,
    phase: 'writing-bluff',
    currentQuestion: nextQuestion,
    phaseEndsAt: timerEnabled ? Date.now() + game.bluffDurationSec * 1000 : null,
    votingStartedAt: null,
    bluffs: {},
    options: [],
    votes: {},
    voteSubmittedAt: {},
    roundSummary: null,
  };
}

const BOT_FALLBACK_LIES = [
  'أمر غريب لم يتوقعه أحد',
  'عادة قديمة منسية',
  'معلومة غير مؤكدة',
  'ظاهرة موسمية نادرة',
  'تجربة علمية سرية',
];

export function chooseIkhdaahomBotBluff(
  game: IkhdaahomGameState,
  difficulty: BotDifficulty,
): string {
  const truthNorm = normalizeIkhdaahomAnswer(game.currentQuestion.correctAnswer);
  const existingNorms = new Set<string>(
    Object.values(game.bluffs).map((b) => normalizeIkhdaahomAnswer(b)),
  );
  existingNorms.add(truthNorm);

  const unusedSampleLies = game.currentQuestion.sampleLies.filter((lie) => {
    const norm = normalizeIkhdaahomAnswer(lie);
    return norm && !existingNorms.has(norm);
  });

  if (unusedSampleLies.length > 0) {
    if (difficulty === 'hard') {
      return unusedSampleLies[0];
    }
    return unusedSampleLies[Math.floor(Math.random() * unusedSampleLies.length)];
  }

  const unusedFallback = BOT_FALLBACK_LIES.find(
    (lie) => !existingNorms.has(normalizeIkhdaahomAnswer(lie)),
  );
  if (unusedFallback) return unusedFallback;

  return `خيار آخر ${Object.keys(game.bluffs).length + 1}`;
}

export function chooseIkhdaahomBotVote(
  game: IkhdaahomGameState,
  botId: string,
  difficulty: BotDifficulty,
): string | null {
  const eligible = game.options.filter((opt) => !opt.authorIds.includes(botId));
  if (eligible.length === 0) return null;

  const truthOpt = eligible.find((opt) => opt.isTruth);
  const nonTruth = eligible.filter((opt) => !opt.isTruth);

  const truthChance =
    difficulty === 'hard' ? 0.52 : difficulty === 'medium' ? 0.34 : 0.2;

  if (truthOpt && Math.random() < truthChance) {
    return truthOpt.id;
  }

  if (nonTruth.length > 0) {
    return nonTruth[Math.floor(Math.random() * nonTruth.length)].id;
  }

  return eligible[Math.floor(Math.random() * eligible.length)].id;
}
