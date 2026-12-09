import {
  DEFAULT_TELEPHONE_SETTINGS,
  pickRandomTelephonePrompt,
} from '../data/telephonePrompts';
import type {
  DrawStroke,
  Player,
  RoomState,
  TelephoneAwardsResult,
  TelephoneChain,
  TelephoneEntry,
  TelephoneGameState,
  TelephoneSettings,
  TelephoneStepType,
} from '../types/game';

export const TELEPHONE_MIN_PLAYERS = 3;
export const TELEPHONE_AWARD_POINTS = 50;

export function getEffectiveTelephoneSettings(room: RoomState): TelephoneSettings {
  return {
    totalRounds:
      room.telephoneSettings?.totalRounds ?? DEFAULT_TELEPHONE_SETTINGS.totalRounds,
    writeDurationSec:
      room.telephoneSettings?.writeDurationSec ??
      DEFAULT_TELEPHONE_SETTINGS.writeDurationSec,
    drawDurationSec:
      room.telephoneSettings?.drawDurationSec ??
      DEFAULT_TELEPHONE_SETTINGS.drawDurationSec,
  };
}

export function getTelephoneStepType(stepIndex: number): TelephoneStepType {
  if (stepIndex === 0) return 'write';
  return stepIndex % 2 === 1 ? 'draw' : 'guess';
}

export function getTelephoneStepDurationSec(
  game: Pick<TelephoneGameState, 'writeDurationSec' | 'drawDurationSec'>,
  stepIndex: number,
): number {
  return getTelephoneStepType(stepIndex) === 'draw'
    ? game.drawDurationSec
    : game.writeDurationSec;
}

/**
 * Deterministic bijection mapping each player to a unique chain per step:
 * Step 0: seat[i] writes on chain seat[i]
 * Step 1: seat[i] draws chain seat[(i - 1 + N) % N]
 * Step 2: seat[i] guesses chain seat[(i - 2 + N) % N]
 */
export function getAssignedChainOwnerId(
  seatOrder: string[],
  playerId: string,
  stepIndex: number,
): string | null {
  const n = seatOrder.length;
  if (n === 0) return null;
  const seatIdx = seatOrder.indexOf(playerId);
  if (seatIdx === -1) return null;
  const chainIdx = ((seatIdx - stepIndex) % n + n) % n;
  return seatOrder[chainIdx] ?? null;
}

/** Inverse lookup: which seat player owns the task for `chainOwnerId` at `stepIndex` */
export function getAssignedAuthorIdForChain(
  seatOrder: string[],
  chainOwnerId: string,
  stepIndex: number,
): string | null {
  const n = seatOrder.length;
  if (n === 0) return null;
  const chainIdx = seatOrder.indexOf(chainOwnerId);
  if (chainIdx === -1) return null;
  const authorIdx = (chainIdx + stepIndex) % n;
  return seatOrder[authorIdx] ?? null;
}

/**
 * Disconnect-safe readiness check: only waits for players in seatOrder
 * who are STILL currently in the room.
 */
export function haveAllActivePlayersSubmitted(
  players: Record<string, Player>,
  game: TelephoneGameState,
): boolean {
  const activeSeatIds = game.seatOrder.filter((id) => Boolean(players[id]));
  if (activeSeatIds.length === 0) return true;
  return activeSeatIds.every((id) => Boolean(game.stepSubmissions[id]));
}

export function createTelephoneGamePatch(
  room: RoomState,
  roundNumber = 1,
  existingMatchScores?: Record<string, number>,
): {
  telephoneGame: TelephoneGameState;
  scores: Record<string, number>;
} {
  const players = Object.values(room.players || {}).sort(
    (a, b) => a.joinedAt - b.joinedAt,
  );
  if (players.length < TELEPHONE_MIN_PLAYERS) {
    throw new Error('تحتاج لعبة تليفون قديم إلى ٣ لاعبين على الأقل للبدء.');
  }

  const settings = getEffectiveTelephoneSettings(room);
  const seatOrder = players.map((p) => p.id);
  // Cap steps at 5 so large rooms stay crisp, funny, and never drag
  const totalSteps = Math.min(seatOrder.length, 5);

  const chains: Record<string, TelephoneChain> = {};
  const matchScores: Record<string, number> = { ...(existingMatchScores ?? {}) };
  const roomScores: Record<string, number> = { ...(room.scores ?? {}) };

  for (const p of players) {
    chains[p.id] = {
      ownerId: p.id,
      ownerName: p.name,
      ownerAvatarId: p.avatarId,
      entries: [],
    };
    if (typeof matchScores[p.id] !== 'number') {
      matchScores[p.id] = 0;
    }
    if (typeof roomScores[p.id] !== 'number') {
      roomScores[p.id] = 0;
    }
  }

  const now = Date.now();
  const telephoneGame: TelephoneGameState = {
    roundNumber,
    totalRounds: settings.totalRounds,
    phase: 'playing-step',
    writeDurationSec: settings.writeDurationSec,
    drawDurationSec: settings.drawDurationSec,
    seatOrder,
    totalSteps,
    currentStepIndex: 0,
    timerEnabled: room.timerEnabled !== false,
    stepEndsAt:
      room.timerEnabled !== false ? now + settings.writeDurationSec * 1000 : null,
    stepSubmissions: {},
    chains,
    activeChainIndex: 0,
    funnyChainVotes: {},
    bestDrawingVotes: {},
    awardsResult: null,
    matchScores,
  };

  return {
    telephoneGame,
    scores: roomScores,
  };
}

function upsertEntryOnChain(
  chain: TelephoneChain,
  entry: TelephoneEntry,
): TelephoneChain {
  const filtered = chain.entries.filter((e) => e.stepIndex !== entry.stepIndex);
  const nextEntries = [...filtered, entry].sort((a, b) => a.stepIndex - b.stepIndex);
  return {
    ...chain,
    entries: nextEntries,
  };
}

export function finalizeCurrentTelephoneStep(
  room: RoomState,
  game: TelephoneGameState,
): { telephoneGame: TelephoneGameState; usedTelephonePrompts: string[] } {
  if (game.phase !== 'playing-step') {
    return {
      telephoneGame: game,
      usedTelephonePrompts: room.usedTelephonePrompts ?? [],
    };
  }

  const stepIndex = game.currentStepIndex;
  const stepType = getTelephoneStepType(stepIndex);
  const nextChains: Record<string, TelephoneChain> = { ...game.chains };
  const usedPrompts = [...(room.usedTelephonePrompts ?? [])];

  // Fill any missing entries (timed-out or disconnected players) gracefully so chains never break
  for (const ownerId of game.seatOrder) {
    const chain = nextChains[ownerId];
    if (!chain) continue;
    const alreadyHasStep = chain.entries.some((e) => e.stepIndex === stepIndex);
    if (alreadyHasStep) continue;

    const assignedAuthorId =
      getAssignedAuthorIdForChain(game.seatOrder, ownerId, stepIndex) ?? ownerId;
    const authorPlayer = room.players[assignedAuthorId];
    const fallbackChainInfo = game.chains[assignedAuthorId];
    const authorName = authorPlayer?.name ?? fallbackChainInfo?.ownerName ?? 'لاعب غادر';
    const authorAvatarId =
      authorPlayer?.avatarId ?? fallbackChainInfo?.ownerAvatarId ?? 'fox';

    if (stepType === 'write') {
      const prompt = pickRandomTelephonePrompt(usedPrompts);
      usedPrompts.push(prompt);
      nextChains[ownerId] = upsertEntryOnChain(chain, {
        stepIndex,
        type: 'write',
        authorId: assignedAuthorId,
        authorName,
        authorAvatarId,
        text: prompt,
        autoFilled: true,
      });
    } else if (stepType === 'draw') {
      nextChains[ownerId] = upsertEntryOnChain(chain, {
        stepIndex,
        type: 'draw',
        authorId: assignedAuthorId,
        authorName,
        authorAvatarId,
        strokes: [],
        autoFilled: true,
      });
    } else {
      const prompt = pickRandomTelephonePrompt(usedPrompts);
      nextChains[ownerId] = upsertEntryOnChain(chain, {
        stepIndex,
        type: 'guess',
        authorId: assignedAuthorId,
        authorName,
        authorAvatarId,
        text: prompt,
        autoFilled: true,
      });
    }
  }

  const nextStepIndex = stepIndex + 1;

  if (nextStepIndex >= game.totalSteps) {
    return {
      telephoneGame: {
        ...game,
        phase: 'gallery',
        stepEndsAt: null,
        stepSubmissions: {},
        chains: nextChains,
        activeChainIndex: 0,
      },
      usedTelephonePrompts: usedPrompts.slice(-80),
    };
  }

  const nextDurationSec = getTelephoneStepDurationSec(game, nextStepIndex);
  return {
    telephoneGame: {
      ...game,
      currentStepIndex: nextStepIndex,
      stepEndsAt:
        game.timerEnabled !== false && room.timerEnabled !== false
          ? Date.now() + nextDurationSec * 1000
          : null,
      stepSubmissions: {},
      chains: nextChains,
    },
    usedTelephonePrompts: usedPrompts.slice(-80),
  };
}

export function applyTelephoneTextSubmission(
  room: RoomState,
  game: TelephoneGameState,
  playerId: string,
  rawText: string,
): { telephoneGame: TelephoneGameState; usedTelephonePrompts: string[] } {
  if (game.phase !== 'playing-step') {
    return {
      telephoneGame: game,
      usedTelephonePrompts: room.usedTelephonePrompts ?? [],
    };
  }

  const stepType = getTelephoneStepType(game.currentStepIndex);
  if (stepType !== 'write' && stepType !== 'guess') {
    return {
      telephoneGame: game,
      usedTelephonePrompts: room.usedTelephonePrompts ?? [],
    };
  }

  const player = room.players[playerId];
  const chainOwnerId = getAssignedChainOwnerId(
    game.seatOrder,
    playerId,
    game.currentStepIndex,
  );
  if (!player || !chainOwnerId || !game.chains[chainOwnerId]) {
    return {
      telephoneGame: game,
      usedTelephonePrompts: room.usedTelephonePrompts ?? [],
    };
  }

  const trimmed = rawText.trim().slice(0, 90);
  if (!trimmed) {
    return {
      telephoneGame: game,
      usedTelephonePrompts: room.usedTelephonePrompts ?? [],
    };
  }

  const entry: TelephoneEntry = {
    stepIndex: game.currentStepIndex,
    type: stepType,
    authorId: player.id,
    authorName: player.name,
    authorAvatarId: player.avatarId,
    text: trimmed,
  };

  const updatedGame: TelephoneGameState = {
    ...game,
    stepSubmissions: {
      ...game.stepSubmissions,
      [playerId]: true,
    },
    chains: {
      ...game.chains,
      [chainOwnerId]: upsertEntryOnChain(game.chains[chainOwnerId], entry),
    },
  };

  const usedPrompts =
    stepType === 'write'
      ? [...(room.usedTelephonePrompts ?? []).slice(-79), trimmed]
      : room.usedTelephonePrompts ?? [];

  if (haveAllActivePlayersSubmitted(room.players, updatedGame)) {
    return finalizeCurrentTelephoneStep(
      { ...room, usedTelephonePrompts: usedPrompts },
      updatedGame,
    );
  }

  return {
    telephoneGame: updatedGame,
    usedTelephonePrompts: usedPrompts,
  };
}

export function applyTelephoneDrawingSubmission(
  room: RoomState,
  game: TelephoneGameState,
  playerId: string,
  strokes: DrawStroke[],
): { telephoneGame: TelephoneGameState; usedTelephonePrompts: string[] } {
  if (game.phase !== 'playing-step') {
    return {
      telephoneGame: game,
      usedTelephonePrompts: room.usedTelephonePrompts ?? [],
    };
  }

  if (getTelephoneStepType(game.currentStepIndex) !== 'draw') {
    return {
      telephoneGame: game,
      usedTelephonePrompts: room.usedTelephonePrompts ?? [],
    };
  }

  const player = room.players[playerId];
  const chainOwnerId = getAssignedChainOwnerId(
    game.seatOrder,
    playerId,
    game.currentStepIndex,
  );
  if (!player || !chainOwnerId || !game.chains[chainOwnerId]) {
    return {
      telephoneGame: game,
      usedTelephonePrompts: room.usedTelephonePrompts ?? [],
    };
  }

  const entry: TelephoneEntry = {
    stepIndex: game.currentStepIndex,
    type: 'draw',
    authorId: player.id,
    authorName: player.name,
    authorAvatarId: player.avatarId,
    strokes: strokes.slice(-180),
  };

  const updatedGame: TelephoneGameState = {
    ...game,
    stepSubmissions: {
      ...game.stepSubmissions,
      [playerId]: true,
    },
    chains: {
      ...game.chains,
      [chainOwnerId]: upsertEntryOnChain(game.chains[chainOwnerId], entry),
    },
  };

  if (haveAllActivePlayersSubmitted(room.players, updatedGame)) {
    return finalizeCurrentTelephoneStep(room, updatedGame);
  }

  return {
    telephoneGame: updatedGame,
    usedTelephonePrompts: room.usedTelephonePrompts ?? [],
  };
}

export function applyTelephoneAwardVote(
  game: TelephoneGameState,
  voterId: string,
  awardType: 'funny' | 'drawing',
  targetKey: string,
): TelephoneGameState {
  if (game.phase !== 'gallery') return game;
  if (awardType === 'funny') {
    return {
      ...game,
      funnyChainVotes: {
        ...game.funnyChainVotes,
        [voterId]: targetKey,
      },
    };
  }
  return {
    ...game,
    bestDrawingVotes: {
      ...game.bestDrawingVotes,
      [voterId]: targetKey,
    },
  };
}

export function resolveTelephoneAwards(
  room: RoomState,
  game: TelephoneGameState,
): { telephoneGame: TelephoneGameState; scores: Record<string, number> } {
  const funnyVoteCounts: Record<string, number> = {};
  const bestDrawingVoteCounts: Record<string, number> = {};

  for (const chainId of Object.values(game.funnyChainVotes)) {
    if (game.chains[chainId]) {
      funnyVoteCounts[chainId] = (funnyVoteCounts[chainId] ?? 0) + 1;
    }
  }

  for (const drawingKey of Object.values(game.bestDrawingVotes)) {
    bestDrawingVoteCounts[drawingKey] = (bestDrawingVoteCounts[drawingKey] ?? 0) + 1;
  }

  const maxFunny = Math.max(0, ...Object.values(funnyVoteCounts));
  const funnyWinnerChainIds =
    maxFunny > 0
      ? Object.entries(funnyVoteCounts)
          .filter(([, count]) => count === maxFunny)
          .map(([id]) => id)
      : [];

  const maxDrawing = Math.max(0, ...Object.values(bestDrawingVoteCounts));
  const bestDrawingWinnerKeys =
    maxDrawing > 0
      ? Object.entries(bestDrawingVoteCounts)
          .filter(([, count]) => count === maxDrawing)
          .map(([key]) => key)
      : [];

  const pointsAwarded: Record<string, number> = {};
  const nextMatchScores: Record<string, number> = { ...game.matchScores };
  const nextRoomScores: Record<string, number> = { ...(room.scores ?? {}) };

  const grantPoints = (playerId: string, pts: number) => {
    pointsAwarded[playerId] = (pointsAwarded[playerId] ?? 0) + pts;
    nextMatchScores[playerId] = (nextMatchScores[playerId] ?? 0) + pts;
    nextRoomScores[playerId] = (nextRoomScores[playerId] ?? 0) + pts;
  };

  for (const chainId of funnyWinnerChainIds) {
    grantPoints(chainId, TELEPHONE_AWARD_POINTS);
  }

  for (const drawingKey of bestDrawingWinnerKeys) {
    const [chainId, stepStr] = drawingKey.split(':');
    const stepNum = Number(stepStr);
    const entry = game.chains[chainId]?.entries.find(
      (e) => e.stepIndex === stepNum && e.type === 'draw',
    );
    if (entry) {
      grantPoints(entry.authorId, TELEPHONE_AWARD_POINTS);
    }
  }

  const awardsResult: TelephoneAwardsResult = {
    funnyVoteCounts,
    bestDrawingVoteCounts,
    funnyWinnerChainIds,
    bestDrawingWinnerKeys,
    pointsAwarded,
  };

  return {
    telephoneGame: {
      ...game,
      phase: 'awards',
      awardsResult,
      matchScores: nextMatchScores,
    },
    scores: nextRoomScores,
  };
}

/** Playful demo sketches for Local mode testing */
export function buildDemoTelephoneDrawingStrokes(seed = 0): DrawStroke[] {
  const variant = Math.abs(seed) % 3;
  if (variant === 0) {
    // Smiling sun + cat face
    return [
      {
        id: `td_${Date.now()}_1`,
        color: '#0F172A',
        size: 6,
        points: [
          { x: 0.35, y: 0.45 },
          { x: 0.38, y: 0.25 },
          { x: 0.45, y: 0.38 },
          { x: 0.55, y: 0.38 },
          { x: 0.62, y: 0.25 },
          { x: 0.65, y: 0.45 },
          { x: 0.63, y: 0.68 },
          { x: 0.5, y: 0.74 },
          { x: 0.37, y: 0.68 },
          { x: 0.35, y: 0.45 },
        ],
      },
      {
        id: `td_${Date.now()}_2`,
        color: '#F59E0B',
        size: 7,
        points: [
          { x: 0.77, y: 0.22 },
          { x: 0.84, y: 0.22 },
          { x: 0.84, y: 0.32 },
          { x: 0.77, y: 0.32 },
          { x: 0.77, y: 0.22 },
        ],
      },
      {
        id: `td_${Date.now()}_3`,
        color: '#DC2626',
        size: 5,
        points: [
          { x: 0.44, y: 0.58 },
          { x: 0.5, y: 0.63 },
          { x: 0.56, y: 0.58 },
        ],
      },
    ];
  }
  if (variant === 1) {
    // Rocket ship
    return [
      {
        id: `td_${Date.now()}_1`,
        color: '#2563EB',
        size: 7,
        points: [
          { x: 0.5, y: 0.18 },
          { x: 0.6, y: 0.38 },
          { x: 0.6, y: 0.68 },
          { x: 0.4, y: 0.68 },
          { x: 0.4, y: 0.38 },
          { x: 0.5, y: 0.18 },
        ],
      },
      {
        id: `td_${Date.now()}_2`,
        color: '#EA580C',
        size: 8,
        points: [
          { x: 0.44, y: 0.7 },
          { x: 0.5, y: 0.86 },
          { x: 0.56, y: 0.7 },
        ],
      },
    ];
  }
  // Coffee cup on table
  return [
    {
      id: `td_${Date.now()}_1`,
      color: '#78350F',
      size: 7,
      points: [
        { x: 0.36, y: 0.42 },
        { x: 0.62, y: 0.42 },
        { x: 0.58, y: 0.72 },
        { x: 0.4, y: 0.72 },
        { x: 0.36, y: 0.42 },
      ],
    },
    {
      id: `td_${Date.now()}_2`,
      color: '#16A34A',
      size: 6,
      points: [
        { x: 0.25, y: 0.76 },
        { x: 0.75, y: 0.76 },
      ],
    },
  ];
}
