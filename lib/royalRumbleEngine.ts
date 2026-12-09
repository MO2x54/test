import {
  DEFAULT_ROYAL_RUMBLE_SETTINGS,
  normalizeRoyalRumbleCategoryId,
  ROYAL_RUMBLE_PROMPTS,
} from '../data/royalRumbleData';
import type {
  AiRoundEvaluation,
  BotDifficulty,
  Player,
  RoomState,
  RoyalRumbleAnswer,
  RoyalRumbleEntryStatus,
  RoyalRumbleGameState,
  RoyalRumbleHostAction,
  RoyalRumbleJudgeAction,
  RoyalRumblePrompt,
  RoyalRumbleRoundEntry,
  RoyalRumbleRoundSummary,
  RoyalRumbleSettings,
} from '../types/game';
import { normalizeAutoAdvanceSec } from './autoAdvance';
import { mergeUsedQuizPrompts, normalizeQuizPromptText } from './quizDedupe';

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function normalizeRoyalRumbleAnswer(text: string): string {
  const cleaned = text
    .trim()
    .toLowerCase()
    // Remove Arabic diacritics & tatweel
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    // Unify Arabic alef / hamza / teh marbuta / alef maqsura
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    // Normalize punctuation to spaces
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  // Strip Arabic definite article "ال" on leading words for better collision detection
  // (e.g. "الأهلي" === "أهلي", "ريال مدريد" === "الريال مدريد")
  return cleaned
    .split(' ')
    .map((token) =>
      token.length > 3 && token.startsWith('ال') ? token.slice(2) : token,
    )
    .join(' ')
    .trim();
}

export function normalizeRoyalRumbleSettings(
  raw?: Partial<RoyalRumbleSettings> | null,
): RoyalRumbleSettings {
  const base = raw ?? DEFAULT_ROYAL_RUMBLE_SETTINGS;
  const totalRounds = Math.min(
    25,
    Math.max(3, Math.round(Number(base.totalRounds) || DEFAULT_ROYAL_RUMBLE_SETTINGS.totalRounds)),
  );
  const rawDuration =
    typeof base.roundDurationSec === 'number' && Number.isFinite(base.roundDurationSec)
      ? Math.round(base.roundDurationSec)
      : DEFAULT_ROYAL_RUMBLE_SETTINGS.roundDurationSec;
  // 0 = flexible / open timer; otherwise clamp 10..120 sec
  const roundDurationSec =
    rawDuration <= 0 ? 0 : Math.min(120, Math.max(10, rawDuration));

  return {
    category: normalizeRoyalRumbleCategoryId(base.category),
    totalRounds,
    roundDurationSec,
    autoAdvanceSec: normalizeAutoAdvanceSec(base.autoAdvanceSec),
  };
}

function buildPromptDeck(
  category: RoyalRumbleSettings['category'],
  totalRounds: number,
  previouslyUsedIds: string[],
): { deck: RoyalRumblePrompt[]; updatedUsedIds: string[] } {
  const pool =
    category === 'mixed'
      ? ROYAL_RUMBLE_PROMPTS
      : ROYAL_RUMBLE_PROMPTS.filter((p) => p.category === category);

  const usedSet = new Set(previouslyUsedIds);
  const fresh = pool.filter((p) => !usedSet.has(p.id));
  const recycled = pool.filter((p) => usedSet.has(p.id));

  let ordered: RoyalRumblePrompt[] = [];

  if (category === 'mixed') {
    // Interleave across categories in mixed mode so consecutive rounds feel varied & exciting
    const byCat: Record<string, RoyalRumblePrompt[]> = {
      gamers: shuffleArray(fresh.filter((p) => p.category === 'gamers')),
      football: shuffleArray(fresh.filter((p) => p.category === 'football')),
      daily: shuffleArray(fresh.filter((p) => p.category === 'daily')),
      general: shuffleArray(fresh.filter((p) => p.category === 'general')),
    };
    const catKeys = shuffleArray(['gamers', 'football', 'daily', 'general']);
    let added = true;
    while (added && ordered.length < totalRounds) {
      added = false;
      for (const k of catKeys) {
        const next = byCat[k].shift();
        if (next) {
          ordered.push(next);
          added = true;
          if (ordered.length >= totalRounds) break;
        }
      }
    }
    if (ordered.length < totalRounds) {
      ordered = [...ordered, ...shuffleArray(recycled)];
    }
  } else {
    ordered = [...shuffleArray(fresh), ...shuffleArray(recycled)];
  }

  // Fallback safeguard if totalRounds exceeds category size
  while (ordered.length < totalRounds && pool.length > 0) {
    ordered = [...ordered, ...shuffleArray(pool)];
  }

  const deck = ordered.slice(0, totalRounds);
  const nextUsedSet = new Set(previouslyUsedIds);
  for (const item of deck) {
    nextUsedSet.add(item.id);
  }
  // Keep history bounded so recycling works cleanly after exhausting the whole bank
  const updatedUsedIds =
    nextUsedSet.size >= pool.length
      ? deck.map((d) => d.id)
      : Array.from(nextUsedSet);

  return { deck, updatedUsedIds };
}

export function createRoyalRumbleGamePatch(
  room: RoomState,
  now = Date.now(),
  customDeck?: RoyalRumblePrompt[],
): {
  royalRumbleSettings: RoyalRumbleSettings;
  royalRumbleGame: RoyalRumbleGameState;
  usedRoyalRumblePromptIds: string[];
  usedQuizPrompts: RoomState['usedQuizPrompts'];
} {
  const settings = normalizeRoyalRumbleSettings(room.royalRumbleSettings);
  const prevUsed = Array.isArray(room.usedRoyalRumblePromptIds)
    ? room.usedRoyalRumblePromptIds
    : [];
  const { deck: localDeck, updatedUsedIds } = buildPromptDeck(
    settings.category,
    settings.totalRounds,
    prevUsed,
  );

  let deck: RoyalRumblePrompt[] = localDeck;
  if (Array.isArray(customDeck) && customDeck.length > 0) {
    const seen = new Set<string>();
    const combined: RoyalRumblePrompt[] = [];
    for (const item of [...customDeck, ...localDeck]) {
      if (!item?.prompt) continue;
      const key = normalizeQuizPromptText(item.prompt);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      combined.push(item);
      if (combined.length >= settings.totalRounds) break;
    }
    if (combined.length > 0) {
      deck = combined;
    }
  }

  const firstPrompt = deck[0] ?? ROYAL_RUMBLE_PROMPTS[0];
  const players = Object.values(room.players ?? {});
  const matchScores: Record<string, number> = {};
  const uniqueCounts: Record<string, number> = {};
  const duplicateCounts: Record<string, number> = {};
  for (const p of players) {
    matchScores[p.id] = 0;
    uniqueCounts[p.id] = 0;
    duplicateCounts[p.id] = 0;
  }

  const writingEndsAt =
    room.timerEnabled === false || settings.roundDurationSec <= 0
      ? null
      : now + settings.roundDurationSec * 1000;

  return {
    royalRumbleSettings: settings,
    usedRoyalRumblePromptIds: updatedUsedIds,
    usedQuizPrompts: mergeUsedQuizPrompts(
      room.usedQuizPrompts,
      'royal-rumble',
      deck.map((d) => d.prompt),
    ),
    royalRumbleGame: {
      phase: 'writing',
      roundNumber: 1,
      totalRounds: deck.length,
      roundDurationSec: settings.roundDurationSec,
      category: settings.category,
      currentPrompt: firstPrompt,
      promptDeck: deck,
      usedPromptIds: [firstPrompt.id],
      writingStartedAt: now,
      writingEndsAt,
      answers: {},
      roundSummary: null,
      matchScores,
      uniqueCounts,
      duplicateCounts,
      aiReview: null,
      startedAt: now,
    },
  };
}

/**
 * Evaluates a set of raw round entries (including any host overrides or merged group keys)
 * into final statuses (`unique` = +1, `duplicate` = 0, `invalid` = 0, `empty` = 0).
 */
export function evaluateRoyalRumbleEntries(
  rawEntries: Array<{
    playerId: string;
    rawText: string;
    normalizedText: string;
    hostOverride?: 'accept' | 'reject' | null;
    mergedWithGroupKey?: string | null;
  }>,
): {
  entries: RoyalRumbleRoundEntry[];
  uniqueCount: number;
  duplicateCount: number;
} {
  // Compute effective groupKey for non-empty, non-rejected entries
  const groupCounts: Record<string, number> = {};
  const prepared = rawEntries.map((item) => {
    const hasText = Boolean(item.normalizedText);
    const effectiveGroupKey = hasText
      ? item.mergedWithGroupKey || item.normalizedText
      : '';
    if (hasText && item.hostOverride !== 'reject') {
      groupCounts[effectiveGroupKey] = (groupCounts[effectiveGroupKey] ?? 0) + 1;
    }
    return {
      ...item,
      hasText,
      effectiveGroupKey,
    };
  });

  let uniqueCount = 0;
  let duplicateCount = 0;

  const entries: RoyalRumbleRoundEntry[] = prepared.map((item) => {
    let status: RoyalRumbleEntryStatus;
    let pointsEarned = 0;

    if (item.hostOverride === 'accept') {
      status = 'unique';
      pointsEarned = 1;
      uniqueCount += 1;
    } else if (item.hostOverride === 'reject') {
      status = 'invalid';
      pointsEarned = 0;
    } else if (!item.hasText) {
      status = 'empty';
      pointsEarned = 0;
    } else if ((groupCounts[item.effectiveGroupKey] ?? 0) >= 2) {
      status = 'duplicate';
      pointsEarned = 0;
      duplicateCount += 1;
    } else {
      status = 'unique';
      pointsEarned = 1;
      uniqueCount += 1;
    }

    return {
      playerId: item.playerId,
      rawText: item.rawText,
      normalizedText: item.normalizedText,
      groupKey: item.effectiveGroupKey,
      status,
      pointsEarned,
      hostOverride: item.hostOverride ?? null,
      mergedWithGroupKey: item.mergedWithGroupKey ?? null,
    };
  });

  // Sort nicely: unique first, then colliding groups grouped together, then invalid/empty
  entries.sort((a, b) => {
    const rank = (s: RoyalRumbleEntryStatus) => {
      if (s === 'unique') return 0;
      if (s === 'duplicate') return 1;
      if (s === 'invalid') return 2;
      return 3;
    };
    const ra = rank(a.status);
    const rb = rank(b.status);
    if (ra !== rb) return ra - rb;
    if (a.status === 'duplicate' && b.status === 'duplicate') {
      return a.groupKey.localeCompare(b.groupKey);
    }
    return a.playerId.localeCompare(b.playerId);
  });

  return { entries, uniqueCount, duplicateCount };
}

export function resolveRoyalRumbleRound(
  room: RoomState,
  game: RoyalRumbleGameState,
): {
  royalRumbleGame: RoyalRumbleGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'writing') {
    return { royalRumbleGame: game, scores: room.scores ?? {} };
  }

  const players = Object.values(room.players ?? {});
  const answers = game.answers ?? {};

  const rawEntries = players.map((p) => {
    const rawText = (answers[p.id]?.text ?? '').trim();
    const normalizedText = normalizeRoyalRumbleAnswer(rawText);
    return {
      playerId: p.id,
      rawText,
      normalizedText,
      hostOverride: null as 'accept' | 'reject' | null,
      mergedWithGroupKey: null as string | null,
    };
  });

  const { entries, uniqueCount, duplicateCount } =
    evaluateRoyalRumbleEntries(rawEntries);

  const nextMatchScores = { ...(game.matchScores ?? {}) };
  const nextUniqueCounts = { ...(game.uniqueCounts ?? {}) };
  const nextDuplicateCounts = { ...(game.duplicateCounts ?? {}) };
  const nextRoomScores = { ...(room.scores ?? {}) };

  for (const entry of entries) {
    nextMatchScores[entry.playerId] =
      (nextMatchScores[entry.playerId] ?? 0) + entry.pointsEarned;
    nextRoomScores[entry.playerId] =
      (nextRoomScores[entry.playerId] ?? 0) + entry.pointsEarned;
    if (entry.status === 'unique') {
      nextUniqueCounts[entry.playerId] =
        (nextUniqueCounts[entry.playerId] ?? 0) + 1;
    } else if (entry.status === 'duplicate') {
      nextDuplicateCounts[entry.playerId] =
        (nextDuplicateCounts[entry.playerId] ?? 0) + 1;
    }
  }

  const roundSummary: RoyalRumbleRoundSummary = {
    roundNumber: game.roundNumber,
    prompt: game.currentPrompt,
    entries,
    uniqueCount,
    duplicateCount,
    lastHostAction: null,
  };

  return {
    royalRumbleGame: {
      ...game,
      phase: 'review',
      writingEndsAt: null,
      roundSummary,
      matchScores: nextMatchScores,
      uniqueCounts: nextUniqueCounts,
      duplicateCounts: nextDuplicateCounts,
    },
    scores: nextRoomScores,
  };
}

export function applyRoyalRumbleAiEvaluation(
  room: RoomState,
  game: RoyalRumbleGameState,
  hostId: string,
  evaluation: AiRoundEvaluation,
  applyRulings: boolean,
  now = Date.now(),
): {
  royalRumbleGame: RoyalRumbleGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'review' || !game.roundSummary) {
    return { royalRumbleGame: game, scores: room.scores ?? {} };
  }

  const savedReview: AiRoundEvaluation = {
    ...evaluation,
    appliedByHost: applyRulings,
  };

  if (!applyRulings) {
    return {
      royalRumbleGame: {
        ...game,
        aiReview: savedReview,
      },
      scores: room.scores ?? {},
    };
  }

  const prevEntries = game.roundSummary.entries ?? [];
  const prevByPlayer: Record<string, RoyalRumbleRoundEntry> = {};
  for (const e of prevEntries) {
    prevByPlayer[e.playerId] = e;
  }

  // Count how many valid entries share each AI duplicateGroup
  const dupCounts: Record<string, number> = {};
  for (const e of prevEntries) {
    const v = evaluation.verdicts?.[e.playerId];
    const grp = v?.isValid && v.duplicateGroup ? v.duplicateGroup.trim() : '';
    if (grp) {
      dupCounts[grp] = (dupCounts[grp] ?? 0) + 1;
    }
  }

  const mutable = prevEntries.map((e) => {
    const v = evaluation.verdicts?.[e.playerId];
    if (!e.normalizedText || !v) {
      return {
        playerId: e.playerId,
        rawText: e.rawText,
        normalizedText: e.normalizedText,
        hostOverride: e.hostOverride ?? null,
        mergedWithGroupKey: e.mergedWithGroupKey ?? null,
      };
    }

    if (!v.isValid) {
      return {
        playerId: e.playerId,
        rawText: e.rawText,
        normalizedText: e.normalizedText,
        hostOverride: 'reject' as const,
        mergedWithGroupKey: null,
      };
    }

    const grp = v.duplicateGroup ? v.duplicateGroup.trim() : '';
    const sharedKey = grp && (dupCounts[grp] ?? 0) >= 2 ? `ai_grp_${grp}` : null;
    return {
      playerId: e.playerId,
      rawText: e.rawText,
      normalizedText: e.normalizedText,
      hostOverride: null as 'accept' | 'reject' | null,
      mergedWithGroupKey: sharedKey,
    };
  });

  const { entries, uniqueCount, duplicateCount } = evaluateRoyalRumbleEntries(mutable);

  const nextMatchScores = { ...(game.matchScores ?? {}) };
  const nextUniqueCounts = { ...(game.uniqueCounts ?? {}) };
  const nextDuplicateCounts = { ...(game.duplicateCounts ?? {}) };
  const nextRoomScores = { ...(room.scores ?? {}) };

  for (const nextEntry of entries) {
    const prev = prevByPlayer[nextEntry.playerId];
    const prevPts = prev?.pointsEarned ?? 0;
    const ptsDelta = nextEntry.pointsEarned - prevPts;
    if (ptsDelta !== 0) {
      nextMatchScores[nextEntry.playerId] = Math.max(
        0,
        (nextMatchScores[nextEntry.playerId] ?? 0) + ptsDelta,
      );
      nextRoomScores[nextEntry.playerId] = Math.max(
        0,
        (nextRoomScores[nextEntry.playerId] ?? 0) + ptsDelta,
      );
    }

    const wasUnique = prev?.status === 'unique' ? 1 : 0;
    const isUnique = nextEntry.status === 'unique' ? 1 : 0;
    if (wasUnique !== isUnique) {
      nextUniqueCounts[nextEntry.playerId] = Math.max(
        0,
        (nextUniqueCounts[nextEntry.playerId] ?? 0) + (isUnique - wasUnique),
      );
    }

    const wasDup = prev?.status === 'duplicate' ? 1 : 0;
    const isDup = nextEntry.status === 'duplicate' ? 1 : 0;
    if (wasDup !== isDup) {
      nextDuplicateCounts[nextEntry.playerId] = Math.max(
        0,
        (nextDuplicateCounts[nextEntry.playerId] ?? 0) + (isDup - wasDup),
      );
    }
  }

  const hostName = room.players?.[hostId]?.name ?? 'الهوست';
  const lastHostAction: RoyalRumbleHostAction = {
    id: `rr-ai-judge-${now}-${Math.random().toString(36).slice(2, 6)}`,
    actorName: hostName,
    summary: `طبّق ${hostName} مراجعة الذكاء الاصطناعي على إجابات الجولة (ويمكن التعديل اليدوي في أي وقت)`,
    at: now,
  };

  return {
    royalRumbleGame: {
      ...game,
      aiReview: savedReview,
      roundSummary: {
        ...game.roundSummary,
        entries,
        uniqueCount,
        duplicateCount,
        lastHostAction,
      },
      matchScores: nextMatchScores,
      uniqueCounts: nextUniqueCounts,
      duplicateCounts: nextDuplicateCounts,
    },
    scores: nextRoomScores,
  };
}

export function applyRoyalRumbleAnswer(
  room: RoomState,
  game: RoyalRumbleGameState,
  playerId: string,
  rawText: string,
  now = Date.now(),
): {
  royalRumbleGame: RoyalRumbleGameState;
  scores?: Record<string, number>;
} {
  if (game.phase !== 'writing') return { royalRumbleGame: game };
  const players = room.players ?? {};
  if (!players[playerId]) return { royalRumbleGame: game };

  const trimmed = rawText.trim().slice(0, 60);
  if (!trimmed) return { royalRumbleGame: game };

  const answer: RoyalRumbleAnswer = {
    playerId,
    text: trimmed,
    submittedAt: now,
  };

  const nextAnswers: Record<string, RoyalRumbleAnswer> = {
    ...(game.answers ?? {}),
    [playerId]: answer,
  };

  const updatedGame: RoyalRumbleGameState = {
    ...game,
    answers: nextAnswers,
  };

  // Auto-reveal once every player in the room has submitted an answer
  const playerIds = Object.keys(players);
  const allSubmitted =
    playerIds.length > 0 && playerIds.every((pid) => Boolean(nextAnswers[pid]));

  if (allSubmitted) {
    return resolveRoyalRumbleRound(room, updatedGame);
  }

  return { royalRumbleGame: updatedGame };
}

export function applyRoyalRumbleHostJudge(
  room: RoomState,
  game: RoyalRumbleGameState,
  hostId: string,
  action: RoyalRumbleJudgeAction,
  now = Date.now(),
): {
  royalRumbleGame: RoyalRumbleGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'review' || !game.roundSummary) {
    return { royalRumbleGame: game, scores: room.scores ?? {} };
  }

  const prevEntries = game.roundSummary.entries ?? [];
  const players = room.players ?? {};
  const hostName = players[hostId]?.name ?? 'الهوست';

  // Keep previous points/statuses per player so we apply exact deltas!
  const prevByPlayer: Record<string, RoyalRumbleRoundEntry> = {};
  for (const e of prevEntries) {
    prevByPlayer[e.playerId] = e;
  }

  let summaryText = '';
  const mutable = prevEntries.map((e) => ({
    playerId: e.playerId,
    rawText: e.rawText,
    normalizedText: e.normalizedText,
    hostOverride: e.hostOverride ?? null,
    mergedWithGroupKey: e.mergedWithGroupKey ?? null,
  }));

  if (action.type === 'award') {
    const target = mutable.find((e) => e.playerId === action.targetPlayerId);
    if (!target) return { royalRumbleGame: game, scores: room.scores ?? {} };
    target.hostOverride = 'accept';
    target.mergedWithGroupKey = null;
    const pName = players[action.targetPlayerId]?.name ?? 'اللاعب';
    summaryText = `احتسب ${hostName} نقطة (+1) لإجابة ${pName}`;
  } else if (action.type === 'reject') {
    const target = mutable.find((e) => e.playerId === action.targetPlayerId);
    if (!target) return { royalRumbleGame: game, scores: room.scores ?? {} };
    target.hostOverride = 'reject';
    target.mergedWithGroupKey = null;
    const pName = players[action.targetPlayerId]?.name ?? 'اللاعب';
    summaryText = `ألغى ${hostName} نقطة إجابة ${pName} (0 نقطة)`;
  } else if (action.type === 'merge') {
    if (action.sourcePlayerId === action.targetPlayerId) {
      return { royalRumbleGame: game, scores: room.scores ?? {} };
    }
    const source = mutable.find((e) => e.playerId === action.sourcePlayerId);
    const target = mutable.find((e) => e.playerId === action.targetPlayerId);
    if (!source || !target || !source.normalizedText || !target.normalizedText) {
      return { royalRumbleGame: game, scores: room.scores ?? {} };
    }
    const sharedKey =
      target.mergedWithGroupKey ||
      target.normalizedText ||
      source.mergedWithGroupKey ||
      source.normalizedText;
    // Merge source & target (plus anyone previously in source's custom group) into sharedKey
    const oldSourceGroup = source.mergedWithGroupKey;
    for (const item of mutable) {
      if (
        item.playerId === source.playerId ||
        item.playerId === target.playerId ||
        (oldSourceGroup && item.mergedWithGroupKey === oldSourceGroup)
      ) {
        item.mergedWithGroupKey = sharedKey;
        item.hostOverride = null; // let duplicate collision evaluate to 0 points
      }
    }
    const sName = players[action.sourcePlayerId]?.name ?? 'لاعب';
    const tName = players[action.targetPlayerId]?.name ?? 'لاعب';
    summaryText = `دمج ${hostName} إجابة ${sName} مع ${tName} كإجابة مكررة (0 نقطة)`;
  } else if (action.type === 'unmerge') {
    const target = mutable.find((e) => e.playerId === action.targetPlayerId);
    if (!target) return { royalRumbleGame: game, scores: room.scores ?? {} };
    const oldGroup = target.mergedWithGroupKey;
    target.mergedWithGroupKey = null;
    target.hostOverride = null;
    // If only 1 item remains with that custom mergedWithGroupKey, clear it too
    if (oldGroup) {
      const remaining = mutable.filter((m) => m.mergedWithGroupKey === oldGroup);
      if (remaining.length <= 1) {
        for (const r of remaining) {
          r.mergedWithGroupKey = null;
        }
      }
    }
    const pName = players[action.targetPlayerId]?.name ?? 'اللاعب';
    summaryText = `فصل ${hostName} إجابة ${pName} وأعاد تقييمها`;
  } else if (action.type === 'reset-auto') {
    for (const item of mutable) {
      item.hostOverride = null;
      item.mergedWithGroupKey = null;
    }
    summaryText = `أعاد ${hostName} التحكيم التلقائي لإجابات الجولة`;
  }

  const { entries, uniqueCount, duplicateCount } =
    evaluateRoyalRumbleEntries(mutable);

  const nextMatchScores = { ...(game.matchScores ?? {}) };
  const nextUniqueCounts = { ...(game.uniqueCounts ?? {}) };
  const nextDuplicateCounts = { ...(game.duplicateCounts ?? {}) };
  const nextRoomScores = { ...(room.scores ?? {}) };

  for (const nextEntry of entries) {
    const prev = prevByPlayer[nextEntry.playerId];
    const prevPts = prev?.pointsEarned ?? 0;
    const ptsDelta = nextEntry.pointsEarned - prevPts;
    if (ptsDelta !== 0) {
      nextMatchScores[nextEntry.playerId] = Math.max(
        0,
        (nextMatchScores[nextEntry.playerId] ?? 0) + ptsDelta,
      );
      nextRoomScores[nextEntry.playerId] = Math.max(
        0,
        (nextRoomScores[nextEntry.playerId] ?? 0) + ptsDelta,
      );
    }

    const wasUnique = prev?.status === 'unique' ? 1 : 0;
    const isUnique = nextEntry.status === 'unique' ? 1 : 0;
    if (wasUnique !== isUnique) {
      nextUniqueCounts[nextEntry.playerId] = Math.max(
        0,
        (nextUniqueCounts[nextEntry.playerId] ?? 0) + (isUnique - wasUnique),
      );
    }

    const wasDup = prev?.status === 'duplicate' ? 1 : 0;
    const isDup = nextEntry.status === 'duplicate' ? 1 : 0;
    if (wasDup !== isDup) {
      nextDuplicateCounts[nextEntry.playerId] = Math.max(
        0,
        (nextDuplicateCounts[nextEntry.playerId] ?? 0) + (isDup - wasDup),
      );
    }
  }

  const lastHostAction: RoyalRumbleHostAction = {
    id: `rr-judge-${now}-${Math.random().toString(36).slice(2, 6)}`,
    actorName: hostName,
    summary: summaryText,
    at: now,
  };

  return {
    royalRumbleGame: {
      ...game,
      roundSummary: {
        ...game.roundSummary,
        entries,
        uniqueCount,
        duplicateCount,
        lastHostAction,
      },
      matchScores: nextMatchScores,
      uniqueCounts: nextUniqueCounts,
      duplicateCounts: nextDuplicateCounts,
    },
    scores: nextRoomScores,
  };
}

export function applyNextRoyalRumbleRound(
  room: RoomState,
  game: RoyalRumbleGameState,
  now = Date.now(),
): RoyalRumbleGameState {
  if (game.phase !== 'review') return game;

  const nextRoundNumber = game.roundNumber + 1;
  if (nextRoundNumber > game.totalRounds || nextRoundNumber > game.promptDeck.length) {
    return {
      ...game,
      phase: 'finished',
      writingEndsAt: null,
    };
  }

  const nextPrompt = game.promptDeck[nextRoundNumber - 1];
  if (!nextPrompt) {
    return {
      ...game,
      phase: 'finished',
      writingEndsAt: null,
    };
  }

  const writingEndsAt =
    room.timerEnabled === false || game.roundDurationSec <= 0
      ? null
      : now + game.roundDurationSec * 1000;

  return {
    ...game,
    phase: 'writing',
    roundNumber: nextRoundNumber,
    currentPrompt: nextPrompt,
    usedPromptIds: [...(game.usedPromptIds ?? []), nextPrompt.id],
    writingStartedAt: now,
    writingEndsAt,
    answers: {},
    roundSummary: null,
    aiReview: null,
  };
}

export function recoverRoyalRumbleAfterPlayerRemoval(
  room: RoomState,
  game: RoyalRumbleGameState,
): {
  royalRumbleGame: RoyalRumbleGameState;
  scores?: Record<string, number>;
} | null {
  if (game.phase !== 'writing') return null;
  const players = room.players ?? {};
  const playerIds = Object.keys(players);
  if (playerIds.length === 0) return null;

  // Clean up answers from removed players
  const cleanedAnswers: Record<string, RoyalRumbleAnswer> = {};
  for (const pid of playerIds) {
    if (game.answers?.[pid]) {
      cleanedAnswers[pid] = game.answers[pid];
    }
  }
  const updatedGame: RoyalRumbleGameState = {
    ...game,
    answers: cleanedAnswers,
  };

  const allSubmitted = playerIds.every((pid) => Boolean(cleanedAnswers[pid]));
  if (allSubmitted) {
    return resolveRoyalRumbleRound(room, updatedGame);
  }
  return { royalRumbleGame: updatedGame };
}

export function pickBotRoyalRumbleAnswer(
  prompt: RoyalRumblePrompt,
  difficulty: BotDifficulty,
  existingAnswers: Record<string, RoyalRumbleAnswer>,
): string {
  const examples = prompt.examples.length > 0 ? prompt.examples : ['إجابة مميزة'];

  // Hard bots try to pick a less common example (later in the list) to avoid colliding!
  // Easy bots lean toward the first 3 most obvious examples (higher chance of fun collisions!).
  if (difficulty === 'easy') {
    const pool = examples.slice(0, Math.min(4, examples.length));
    return pool[Math.floor(Math.random() * pool.length)];
  }

  if (difficulty === 'hard') {
    const usedNorm = new Set(
      Object.values(existingAnswers).map((a) => normalizeRoyalRumbleAnswer(a.text)),
    );
    const tailPool = examples.slice(Math.floor(examples.length / 3));
    const unseen = tailPool.filter((ex) => !usedNorm.has(normalizeRoyalRumbleAnswer(ex)));
    if (unseen.length > 0 && Math.random() < 0.72) {
      return unseen[Math.floor(Math.random() * unseen.length)];
    }
    return tailPool[Math.floor(Math.random() * tailPool.length)] ?? examples[0];
  }

  return examples[Math.floor(Math.random() * examples.length)];
}

export function normalizeRoyalRumbleGame(
  raw: unknown,
): RoyalRumbleGameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Partial<RoyalRumbleGameState>;
  if (!g.currentPrompt || !g.phase) return null;

  const promptDeck = Array.isArray(g.promptDeck)
    ? g.promptDeck.filter(Boolean)
    : [g.currentPrompt];

  const roundSummary = g.roundSummary
    ? {
        ...g.roundSummary,
        entries: Array.isArray(g.roundSummary.entries)
          ? g.roundSummary.entries
          : [],
        lastHostAction: g.roundSummary.lastHostAction ?? null,
      }
    : null;

  return {
    phase:
      g.phase === 'writing' || g.phase === 'review' || g.phase === 'finished'
        ? g.phase
        : 'writing',
    roundNumber: Math.max(1, Number(g.roundNumber) || 1),
    totalRounds: Math.max(1, Number(g.totalRounds) || promptDeck.length || 8),
    roundDurationSec:
      typeof g.roundDurationSec === 'number' && Number.isFinite(g.roundDurationSec)
        ? Math.max(0, Math.round(g.roundDurationSec))
        : DEFAULT_ROYAL_RUMBLE_SETTINGS.roundDurationSec,
    category: normalizeRoyalRumbleCategoryId(g.category),
    currentPrompt: {
      ...g.currentPrompt,
      examples: Array.isArray(g.currentPrompt.examples)
        ? g.currentPrompt.examples
        : [],
    },
    promptDeck,
    usedPromptIds: Array.isArray(g.usedPromptIds) ? g.usedPromptIds : [],
    writingStartedAt: Number(g.writingStartedAt) || Date.now(),
    writingEndsAt:
      typeof g.writingEndsAt === 'number' && Number.isFinite(g.writingEndsAt)
        ? g.writingEndsAt
        : null,
    answers: g.answers && typeof g.answers === 'object' ? g.answers : {},
    roundSummary,
    matchScores:
      g.matchScores && typeof g.matchScores === 'object' ? g.matchScores : {},
    uniqueCounts:
      g.uniqueCounts && typeof g.uniqueCounts === 'object' ? g.uniqueCounts : {},
    duplicateCounts:
      g.duplicateCounts && typeof g.duplicateCounts === 'object'
        ? g.duplicateCounts
        : {},
    aiReview: g.aiReview && typeof g.aiReview === 'object' ? g.aiReview : null,
    startedAt: Number(g.startedAt) || Date.now(),
  };
}
