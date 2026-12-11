import type {
  BilliardsActiveShot,
  BilliardsBallState,
  BilliardsGameState,
  BilliardsGroup,
  BilliardsLiveAim,
  BilliardsMode,
  BilliardsPlayFormat,
  BilliardsSettings,
  BilliardsShotSummary,
  BilliardsSpeedDuration,
  BilliardsTeamId,
  BilliardsTurnDuration,
  BotDifficulty,
  Player,
  RoomState,
} from '../types/game';
import {
  BILLIARDS_BALL_RADIUS,
  BILLIARDS_HEAD_STRING_X,
  BILLIARDS_POCKETS,
  BILLIARDS_TABLE_H,
  BILLIARDS_TABLE_W,
  clampBallCoordX,
  clampBallCoordY,
  createInitialBallsForMode,
  findSpotForResottedBall,
  findValidCueBallSpot,
  isValidCueBallPlacement,
  roundCoord,
  safeFinite,
  simulateBilliardsShot,
} from './billiardsPhysics';

export const DEFAULT_BILLIARDS_SETTINGS: BilliardsSettings = {
  mode: 'eight-ball',
  playFormat: 'one-vs-one',
  speedDurationSec: 90,
  turnDurationSec: 30,
};

export interface BilliardsPlayFormatMeta {
  id: BilliardsPlayFormat;
  label: string;
  shortDesc: string;
  maxPlayers: number;
}

export const BILLIARDS_PLAY_FORMATS: BilliardsPlayFormatMeta[] = [
  {
    id: 'one-vs-one',
    label: 'فردي (١ ضد ١)',
    shortDesc: 'لاعب ضد لاعب (أو ضد بوت) — حد أقصى ٢',
    maxPlayers: 2,
  },
  {
    id: 'teams',
    label: 'تيم (٢ ضد ٢)',
    shortDesc: 'فريقين متنافسين — ٤ لاعبين كحد أقصى',
    maxPlayers: 4,
  },
];

export interface BilliardsModeMeta {
  id: BilliardsMode;
  label: string;
  shortDesc: string;
  minPlayers: number;
}

export const BILLIARDS_MODES: BilliardsModeMeta[] = [
  {
    id: 'eight-ball',
    label: '8-Ball (كلاسيك)',
    shortDesc: 'كاملة ومخططة ثم الكرة السوداء رقم 8',
    minPlayers: 2,
  },
  {
    id: 'nine-ball',
    label: '9-Ball',
    shortDesc: 'لمس الكرة الأقل رقماً والفوز بالكرة 9',
    minPlayers: 2,
  },
  {
    id: 'speed-pool',
    label: 'تحدي النقاط / الوقت',
    shortDesc: 'أكبر عدد كرات قبل انتهاء الوقت بأقل ضربات',
    minPlayers: 1,
  },
];

export const BILLIARDS_SPEED_DURATIONS: BilliardsSpeedDuration[] = [60, 90, 120];

export const BILLIARDS_TURN_DURATIONS: BilliardsTurnDuration[] = [
  15,
  20,
  30,
  45,
  0,
];

export function normalizeBilliardsPlayFormat(raw: unknown): BilliardsPlayFormat {
  return raw === 'teams' ? 'teams' : 'one-vs-one';
}

export function getBilliardsMinPlayers(
  settings?: Partial<BilliardsSettings> | null,
): number {
  const playFormat = normalizeBilliardsPlayFormat(settings?.playFormat);
  if (playFormat === 'teams') return 4;
  return settings?.mode === 'speed-pool' ? 1 : 2;
}

export function getBilliardsMaxPlayers(
  settings?: Partial<BilliardsSettings> | null,
): number {
  const playFormat = normalizeBilliardsPlayFormat(settings?.playFormat);
  return playFormat === 'teams' ? 4 : 2;
}

export function normalizeBilliardsTurnDuration(
  raw: unknown,
): BilliardsTurnDuration {
  if (raw === 0 || raw === 15 || raw === 20 || raw === 30 || raw === 45) {
    return raw;
  }
  return 30;
}

export function sanitizeBilliardsTeamAssignments(
  raw: unknown,
  allowedPlayerIds?: Iterable<string>,
): Record<string, BilliardsTeamId> {
  if (!raw || typeof raw !== 'object') return {};
  const allowedSet = allowedPlayerIds ? new Set(allowedPlayerIds) : null;
  const cleaned: Record<string, BilliardsTeamId> = {};
  let countA = 0;
  let countB = 0;

  for (const [playerId, rawTeam] of Object.entries(
    raw as Record<string, unknown>,
  )) {
    if (!playerId) continue;
    if (allowedSet && !allowedSet.has(playerId)) continue;
    if (rawTeam === 'A' && countA < 2) {
      cleaned[playerId] = 'A';
      countA++;
    } else if (rawTeam === 'B' && countB < 2) {
      cleaned[playerId] = 'B';
      countB++;
    }
  }
  return cleaned;
}

export function normalizeBilliardsSettings(
  raw?: Partial<BilliardsSettings> | null,
): BilliardsSettings {
  const mode: BilliardsMode =
    raw?.mode === 'nine-ball' || raw?.mode === 'speed-pool'
      ? raw.mode
      : 'eight-ball';
  const playFormat = normalizeBilliardsPlayFormat(raw?.playFormat);
  const speedDurationSec: BilliardsSpeedDuration =
    raw?.speedDurationSec === 60 || raw?.speedDurationSec === 120
      ? raw.speedDurationSec
      : 90;
  const turnDurationSec = normalizeBilliardsTurnDuration(raw?.turnDurationSec);
  const teamAssignments = sanitizeBilliardsTeamAssignments(raw?.teamAssignments);
  return {
    mode,
    playFormat,
    speedDurationSec,
    turnDurationSec,
    ...(Object.keys(teamAssignments).length > 0 ? { teamAssignments } : {}),
  };
}

function coerceBilliardsBalls(
  rawBalls: unknown,
  mode: BilliardsMode,
): BilliardsBallState[] {
  const rawList: unknown[] = Array.isArray(rawBalls)
    ? rawBalls
    : rawBalls && typeof rawBalls === 'object'
      ? Object.values(rawBalls as Record<string, unknown>)
      : [];

  const valid: BilliardsBallState[] = [];
  const seen = new Set<number>();

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i] as Partial<BilliardsBallState> | null | undefined;
    if (!item || typeof item !== 'object') continue;
    if (typeof item.number !== 'number' || !Number.isFinite(item.number)) continue;
    const num = Math.round(item.number);
    if (num < 0 || num > 15 || seen.has(num)) continue;
    seen.add(num);
    valid.push({
      number: num,
      x: roundCoord(clampBallCoordX(safeFinite(item.x, BILLIARDS_HEAD_STRING_X))),
      y: roundCoord(clampBallCoordY(safeFinite(item.y, BILLIARDS_TABLE_H / 2))),
      pocketed: Boolean(item.pocketed),
    });
  }

  if (valid.length === 0) {
    return createInitialBallsForMode(mode);
  }

  if (!seen.has(0)) {
    const spot = findValidCueBallSpot(valid);
    valid.unshift({
      number: 0,
      x: spot.x,
      y: spot.y,
      pocketed: false,
    });
  }

  return valid.sort((a, b) => a.number - b.number);
}

function coerceActiveShot(
  rawShot: unknown,
  balls: BilliardsBallState[],
): BilliardsActiveShot | null {
  if (!rawShot || typeof rawShot !== 'object') return null;
  const s = rawShot as Partial<BilliardsActiveShot>;
  if (typeof s.id !== 'string' || !s.id || typeof s.shooterId !== 'string' || !s.shooterId) {
    return null;
  }
  const cueBall = balls.find((b) => b.number === 0);
  const fallbackCueX = cueBall ? cueBall.x : BILLIARDS_HEAD_STRING_X;
  const fallbackCueY = cueBall ? cueBall.y : BILLIARDS_TABLE_H / 2;

  return {
    id: s.id,
    shooterId: s.shooterId,
    angle: safeFinite(s.angle, 0),
    power: Math.max(0.05, Math.min(1, safeFinite(s.power, 0.5))),
    cueStartX: roundCoord(clampBallCoordX(safeFinite(s.cueStartX, fallbackCueX))),
    cueStartY: roundCoord(clampBallCoordY(safeFinite(s.cueStartY, fallbackCueY))),
    spinX: Math.max(-1, Math.min(1, safeFinite(s.spinX, 0))),
    spinY: Math.max(-1, Math.min(1, safeFinite(s.spinY, 0))),
    firedAt: safeFinite(s.firedAt, Date.now()),
    windupMs:
      typeof s.windupMs === 'number' && Number.isFinite(s.windupMs)
        ? Math.max(0, Math.min(2000, s.windupMs))
        : 0,
    simDurationMs: Math.max(380, Math.min(18000, safeFinite(s.simDurationMs, 2500))),
  };
}

function coerceLiveAim(rawAim: unknown): BilliardsLiveAim | null {
  if (!rawAim || typeof rawAim !== 'object') return null;
  const a = rawAim as Partial<BilliardsLiveAim>;
  if (typeof a.playerId !== 'string' || !a.playerId) return null;
  if (typeof a.angle !== 'number' || !Number.isFinite(a.angle)) return null;
  const pullPower =
    typeof a.pullPower === 'number' && Number.isFinite(a.pullPower)
      ? Math.max(0, Math.min(1, a.pullPower))
      : 0;
  return {
    playerId: a.playerId,
    angle: a.angle,
    pullPower,
    ...(typeof a.cueX === 'number' && Number.isFinite(a.cueX)
      ? { cueX: clampBallCoordX(a.cueX) }
      : {}),
    ...(typeof a.cueY === 'number' && Number.isFinite(a.cueY)
      ? { cueY: clampBallCoordY(a.cueY) }
      : {}),
    updatedAt: safeFinite(a.updatedAt, Date.now()),
  };
}

function toNumberArray(raw: unknown): number[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];
  return list.filter(
    (n): n is number => typeof n === 'number' && Number.isFinite(n),
  );
}

function toStringArray(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];
  return list.filter((s): s is string => typeof s === 'string' && s.length > 0);
}

function toSafeRecord<T>(raw: unknown): Record<string, T> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return raw as Record<string, T>;
}

function normalizeShotSummary(raw: unknown): BilliardsShotSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<BilliardsShotSummary>;
  if (typeof s.id !== 'string' || !s.id) return null;
  return {
    id: s.id,
    shooterId: typeof s.shooterId === 'string' ? s.shooterId : '',
    shooterName: typeof s.shooterName === 'string' ? s.shooterName : 'لاعب',
    pocketedNumbers: toNumberArray(s.pocketedNumbers),
    foul: Boolean(s.foul),
    foulReason: typeof s.foulReason === 'string' ? s.foulReason : null,
    pointsDelta: safeFinite(s.pointsDelta, 0),
    nextTurnId: typeof s.nextTurnId === 'string' ? s.nextTurnId : '',
    assignedGroup:
      s.assignedGroup === 'solids' || s.assignedGroup === 'stripes'
        ? s.assignedGroup
        : null,
    at: safeFinite(s.at, Date.now()),
  };
}

export function normalizeBilliardsGame(
  raw: Partial<BilliardsGameState> | null | undefined,
): BilliardsGameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const mode: BilliardsMode =
    raw.mode === 'nine-ball' || raw.mode === 'speed-pool'
      ? raw.mode
      : 'eight-ball';
  const playerOrder = toStringArray(raw.playerOrder);
  const inferredFormat: BilliardsPlayFormat =
    raw.playFormat === 'teams' ||
    (raw.playFormat !== 'one-vs-one' && playerOrder.length > 2)
      ? 'teams'
      : 'one-vs-one';
  const speedDurationSec: BilliardsSpeedDuration =
    raw.speedDurationSec === 60 || raw.speedDurationSec === 120
      ? raw.speedDurationSec
      : 90;
  const turnDurationSec = normalizeBilliardsTurnDuration(raw.turnDurationSec);
  const balls = coerceBilliardsBalls(raw.balls, mode);
  const pocketedOrder =
    raw.pocketedOrder !== undefined && raw.pocketedOrder !== null
      ? toNumberArray(raw.pocketedOrder)
      : balls.filter((b) => b.number !== 0 && b.pocketed).map((b) => b.number);

  let playerTeams: Record<string, BilliardsTeamId> | undefined =
    raw.playerTeams && typeof raw.playerTeams === 'object' && !Array.isArray(raw.playerTeams)
      ? raw.playerTeams
      : undefined;
  if (inferredFormat === 'teams' && (!playerTeams || Object.keys(playerTeams).length === 0)) {
    playerTeams = {};
    playerOrder.forEach((pid, idx) => {
      playerTeams![pid] = idx % 2 === 0 ? 'A' : 'B';
    });
  }

  return {
    mode,
    playFormat: inferredFormat,
    speedDurationSec,
    turnDurationSec,
    phase: raw.phase === 'finished' ? 'finished' : 'playing',
    playerOrder,
    ...(playerTeams ? { playerTeams } : {}),
    turnPlayerId: raw.turnPlayerId ?? '',
    turnStartedAt:
      typeof raw.turnStartedAt === 'number' ? raw.turnStartedAt : null,
    turnEndsAt: typeof raw.turnEndsAt === 'number' ? raw.turnEndsAt : null,
    matchPointsReward:
      typeof raw.matchPointsReward === 'number' && raw.matchPointsReward > 0
        ? raw.matchPointsReward
        : mode === 'speed-pool'
          ? 150
          : 100,
    isBreakShot: Boolean(raw.isBreakShot),
    ballInHand: Boolean(raw.ballInHand),
    balls,
    pocketedOrder,
    playerGroups: toSafeRecord<BilliardsGroup>(raw.playerGroups),
    playerScores: toSafeRecord<number>(raw.playerScores),
    playerShots: toSafeRecord<number>(raw.playerShots),
    playerPottedCount: toSafeRecord<number>(raw.playerPottedCount),
    playerStreaks: toSafeRecord<number>(raw.playerStreaks),
    activeShot: coerceActiveShot(raw.activeShot, balls),
    liveAim: coerceLiveAim(raw.liveAim),
    lastShotSummary: normalizeShotSummary(raw.lastShotSummary),
    timerEnabled:
      typeof raw.timerEnabled === 'boolean'
        ? raw.timerEnabled
        : mode === 'speed-pool' || turnDurationSec > 0,
    endsAt: typeof raw.endsAt === 'number' ? raw.endsAt : null,
    winnerId: raw.winnerId ?? null,
    winnerTeam: raw.winnerTeam ?? null,
    winReason: raw.winReason ?? null,
    shotCount: typeof raw.shotCount === 'number' ? raw.shotCount : 0,
    startedAt: typeof raw.startedAt === 'number' ? raw.startedAt : Date.now(),
  };
}

export function getBallGroup(ballNumber: number): BilliardsGroup | null {
  if (ballNumber >= 1 && ballNumber <= 7) return 'solids';
  if (ballNumber >= 9 && ballNumber <= 15) return 'stripes';
  return null;
}

export function getLowestObjectBallNumber(
  balls: BilliardsBallState[],
  maxBall = 15,
): number | null {
  const safeBalls = Array.isArray(balls) ? balls : [];
  let min: number | null = null;
  for (let i = 0; i < safeBalls.length; i++) {
    const b = safeBalls[i];
    if (!b || b.number === 0 || b.pocketed || b.number > maxBall) continue;
    if (min === null || b.number < min) {
      min = b.number;
    }
  }
  return min;
}

export function getEightBallTargetNumbers(
  game: BilliardsGameState,
  playerId: string,
): number[] {
  const group = game.playerGroups?.[playerId];
  const safeBalls = Array.isArray(game.balls) ? game.balls : [];
  const unpocketed = safeBalls.filter((b) => b.number !== 0 && !b.pocketed);

  if (!group) {
    // Open table: any non-8 ball is legal
    const nonEight = unpocketed.filter((b) => b.number !== 8).map((b) => b.number);
    return nonEight.length > 0 ? nonEight : [8];
  }

  const ownBalls = unpocketed
    .filter((b) => getBallGroup(b.number) === group)
    .map((b) => b.number);
  if (ownBalls.length > 0) {
    return ownBalls;
  }
  // Group is cleared -> 8-ball is the legal target!
  return unpocketed.some((b) => b.number === 8) ? [8] : [];
}

function pickNextTurnPlayerId(
  playerOrder: string[],
  currentPlayerId: string,
  players?: Record<string, Player>,
): string {
  const safeOrder = Array.isArray(playerOrder) ? playerOrder : [];
  const active = players
    ? safeOrder.filter((id) => Boolean(players[id]))
    : safeOrder;
  const list = active.length > 0 ? active : safeOrder;
  if (list.length === 0) return currentPlayerId;
  const idx = list.indexOf(currentPlayerId);
  if (idx === -1) return list[0];
  return list[(idx + 1) % list.length];
}

export function getBilliardsTeamLabel(team: BilliardsTeamId): string {
  return team === 'A' ? 'الفريق أ' : 'الفريق ب';
}

export function getBilliardsTeamMemberIds(
  game: Pick<BilliardsGameState, 'playerOrder' | 'playerTeams' | 'playFormat'>,
  team: BilliardsTeamId,
): string[] {
  if (game.playFormat !== 'teams') return [];
  const safeOrder = Array.isArray(game.playerOrder) ? game.playerOrder : [];
  return safeOrder.filter((id) => game.playerTeams?.[id] === team);
}

export interface ResolvedBilliardsTeams {
  explicitAssignments: Record<string, BilliardsTeamId>;
  teamAExplicitIds: string[];
  teamBExplicitIds: string[];
  unassignedIds: string[];
  playerTeams: Record<string, BilliardsTeamId>;
  playerOrder: string[];
  teamAFinalIds: string[];
  teamBFinalIds: string[];
}

/**
 * Resolves manual 2v2 team picks (max 2 per team) and fairly auto-balances
 * any unassigned players into remaining slots, interleaving turns A1 -> B1 -> A2 -> B2.
 */
export function resolveBilliardsTeamAssignments(
  players: Player[],
  rawAssignments?: Record<string, BilliardsTeamId>,
): ResolvedBilliardsTeams {
  const sorted = [...players].sort((a, b) => a.joinedAt - b.joinedAt).slice(0, 4);
  const candidateIds = sorted.map((p) => p.id);
  const explicitAssignments = sanitizeBilliardsTeamAssignments(
    rawAssignments,
    candidateIds,
  );

  const teamAExplicitIds: string[] = [];
  const teamBExplicitIds: string[] = [];
  const unassignedIds: string[] = [];

  for (const id of candidateIds) {
    const picked = explicitAssignments[id];
    if (picked === 'A' && teamAExplicitIds.length < 2) {
      teamAExplicitIds.push(id);
    } else if (picked === 'B' && teamBExplicitIds.length < 2) {
      teamBExplicitIds.push(id);
    } else {
      unassignedIds.push(id);
    }
  }

  const teamAFinalIds = [...teamAExplicitIds];
  const teamBFinalIds = [...teamBExplicitIds];

  for (const id of unassignedIds) {
    if (teamAFinalIds.length <= teamBFinalIds.length && teamAFinalIds.length < 2) {
      teamAFinalIds.push(id);
    } else if (teamBFinalIds.length < 2) {
      teamBFinalIds.push(id);
    } else if (teamAFinalIds.length < 2) {
      teamAFinalIds.push(id);
    }
  }

  const playerTeams: Record<string, BilliardsTeamId> = {};
  for (const id of teamAFinalIds) playerTeams[id] = 'A';
  for (const id of teamBFinalIds) playerTeams[id] = 'B';

  const playerOrder: string[] = [];
  const maxSlots = Math.max(teamAFinalIds.length, teamBFinalIds.length);
  for (let i = 0; i < maxSlots; i++) {
    if (teamAFinalIds[i]) playerOrder.push(teamAFinalIds[i]);
    if (teamBFinalIds[i]) playerOrder.push(teamBFinalIds[i]);
  }

  return {
    explicitAssignments,
    teamAExplicitIds,
    teamBExplicitIds,
    unassignedIds,
    playerTeams,
    playerOrder,
    teamAFinalIds,
    teamBFinalIds,
  };
}

export function applyBilliardsTeamAssignment(
  room: RoomState,
  actorId: string,
  targetPlayerId: string,
  team: BilliardsTeamId | null,
): BilliardsSettings {
  if (!room.players?.[actorId] || !room.players?.[targetPlayerId]) {
    throw new Error('اللاعب غير موجود في الغرفة.');
  }
  const canEdit = actorId === targetPlayerId || room.hostId === actorId;
  if (!canEdit) {
    throw new Error('يمكنك اختيار فريقك فقط أو الطلب من صاحب الغرفة التبديل.');
  }

  const settings = normalizeBilliardsSettings(room.billiardsSettings);
  const activeIds = Object.keys(room.players ?? {});
  const nextAssignments = sanitizeBilliardsTeamAssignments(
    settings.teamAssignments,
    activeIds,
  );

  if (team === null) {
    delete nextAssignments[targetPlayerId];
  } else {
    const otherCount = Object.entries(nextAssignments).filter(
      ([pid, t]) => pid !== targetPlayerId && t === team,
    ).length;
    if (otherCount >= 2) {
      throw new Error(
        `${getBilliardsTeamLabel(team)} ممتلئ بالفعل (الحد الأقصى لاعبان لكل فريق).`,
      );
    }
    nextAssignments[targetPlayerId] = team;
  }

  return normalizeBilliardsSettings({
    ...settings,
    teamAssignments: nextAssignments,
  });
}

export function createBilliardsGamePatch(
  room: RoomState,
  nowMs = Date.now(),
): {
  billiardsSettings: BilliardsSettings;
  billiardsGame: BilliardsGameState;
} {
  const settings = normalizeBilliardsSettings(room.billiardsSettings);
  const maxPlayers = getBilliardsMaxPlayers(settings);
  const allPlayers = Object.values(room.players ?? {})
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .slice(0, maxPlayers);

  let playerOrder = allPlayers.map((p) => p.id);
  let playerTeams: Record<string, BilliardsTeamId> | undefined;

  if (settings.playFormat === 'teams') {
    const resolved = resolveBilliardsTeamAssignments(
      allPlayers,
      settings.teamAssignments,
    );
    playerOrder = resolved.playerOrder;
    playerTeams = resolved.playerTeams;
  }

  const playerScores: Record<string, number> = {};
  const playerShots: Record<string, number> = {};
  const playerPottedCount: Record<string, number> = {};
  const playerStreaks: Record<string, number> = {};
  for (const id of playerOrder) {
    playerScores[id] = 0;
    playerShots[id] = 0;
    playerPottedCount[id] = 0;
    playerStreaks[id] = 0;
  }

  const isSpeed = settings.mode === 'speed-pool';
  const hasTurnTimer =
    settings.turnDurationSec > 0 && playerOrder.length > 1;
  const matchPointsReward = isSpeed ? 150 : 100;

  const billiardsGame: BilliardsGameState = {
    mode: settings.mode,
    playFormat: settings.playFormat,
    speedDurationSec: settings.speedDurationSec,
    turnDurationSec: settings.turnDurationSec,
    phase: 'playing',
    playerOrder,
    ...(playerTeams ? { playerTeams } : {}),
    turnPlayerId: playerOrder[0] ?? room.hostId,
    turnStartedAt: hasTurnTimer ? nowMs : null,
    turnEndsAt: hasTurnTimer ? nowMs + settings.turnDurationSec * 1000 : null,
    matchPointsReward,
    isBreakShot: true,
    ballInHand: false,
    balls: createInitialBallsForMode(settings.mode),
    pocketedOrder: [],
    playerGroups: {},
    playerScores,
    playerShots,
    playerPottedCount,
    playerStreaks,
    activeShot: null,
    lastShotSummary: null,
    timerEnabled: isSpeed || hasTurnTimer,
    endsAt: isSpeed ? nowMs + settings.speedDurationSec * 1000 : null,
    winnerId: null,
    winnerTeam: null,
    winReason: null,
    shotCount: 0,
    startedAt: nowMs,
  };

  return {
    billiardsSettings: settings,
    billiardsGame,
  };
}

export function applyBilliardsCueBallPlacement(
  game: BilliardsGameState,
  playerId: string,
  x: number,
  y: number,
): BilliardsGameState {
  if (game.phase !== 'playing' || game.activeShot) return game;
  if (game.turnPlayerId !== playerId || !game.ballInHand) return game;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return game;

  const spot = isValidCueBallPlacement(game.balls, x, y)
    ? { x: roundCoord(x), y: roundCoord(y) }
    : findValidCueBallSpot(game.balls, x, y);

  const nextBalls = game.balls.map((b) =>
    b.number === 0 ? { ...b, x: spot.x, y: spot.y, pocketed: false } : b,
  );

  return {
    ...game,
    balls: nextBalls,
  };
}

export function applyBilliardsShotStart(
  room: RoomState,
  game: BilliardsGameState,
  playerId: string,
  payload: {
    angle: number;
    power: number;
    cueStartX: number;
    cueStartY: number;
    spinX?: number;
    spinY?: number;
  },
  nowMs = Date.now(),
): BilliardsGameState {
  if (game.phase !== 'playing' || game.activeShot) return game;
  if (game.turnPlayerId !== playerId) return game;
  if (!room.players?.[playerId]) return game;

  const angle = Number.isFinite(payload.angle) ? payload.angle : 0;
  const power = Number.isFinite(payload.power)
    ? Math.max(0.06, Math.min(1, payload.power))
    : 0.45;
  const rawSpinX = Number.isFinite(payload.spinX) ? (payload.spinX ?? 0) : 0;
  const rawSpinY = Number.isFinite(payload.spinY) ? (payload.spinY ?? 0) : 0;
  const spinMag = Math.hypot(rawSpinX, rawSpinY);
  const spinScale = spinMag > 1 ? 1 / spinMag : 1;
  const spinX = Math.round(rawSpinX * spinScale * 1000) / 1000;
  const spinY = Math.round(rawSpinY * spinScale * 1000) / 1000;

  const currentCue = game.balls.find((b) => b.number === 0);
  let cueX =
    currentCue && !currentCue.pocketed && Number.isFinite(currentCue.x)
      ? clampBallCoordX(currentCue.x)
      : BILLIARDS_HEAD_STRING_X;
  let cueY =
    currentCue && !currentCue.pocketed && Number.isFinite(currentCue.y)
      ? clampBallCoordY(currentCue.y)
      : BILLIARDS_TABLE_H / 2;

  if (game.ballInHand) {
    const candX = safeFinite(payload.cueStartX, cueX);
    const candY = safeFinite(payload.cueStartY, cueY);
    const valid = isValidCueBallPlacement(game.balls, candX, candY);
    const chosen = valid
      ? { x: roundCoord(candX), y: roundCoord(candY) }
      : findValidCueBallSpot(game.balls, cueX, cueY);
    cueX = chosen.x;
    cueY = chosen.y;
  }

  const normalizedBalls = (
    Array.isArray(game.balls) && game.balls.length > 0
      ? game.balls
      : createInitialBallsForMode(game.mode)
  ).map((b) =>
    b.number === 0
      ? { ...b, x: cueX, y: cueY, pocketed: false }
      : {
          ...b,
          x: roundCoord(clampBallCoordX(b.x)),
          y: roundCoord(clampBallCoordY(b.y)),
        },
  );

  const sim = simulateBilliardsShot(normalizedBalls, {
    angle,
    power,
    cueStartX: cueX,
    cueStartY: cueY,
    spinX,
    spinY,
  });

  const shooter = room.players?.[playerId];
  const isBotShooter = Boolean(shooter?.isBot || shooter?.isDemo);

  const activeShot: BilliardsActiveShot = {
    id: `shot_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
    shooterId: playerId,
    angle: Math.round(angle * 10000) / 10000,
    power: Math.round(power * 1000) / 1000,
    cueStartX: cueX,
    cueStartY: cueY,
    spinX,
    spinY,
    firedAt: nowMs,
    windupMs: isBotShooter ? 680 : 75,
    simDurationMs: sim.simDurationMs,
  };

  return {
    ...game,
    balls: normalizedBalls,
    activeShot,
    liveAim: null,
  };
}

export function applyBilliardsShotCommit(
  room: RoomState,
  game: BilliardsGameState,
  shotId: string,
  nowMs = Date.now(),
): {
  billiardsGame: BilliardsGameState;
  scores?: Record<string, number>;
} {
  if (game.phase !== 'playing' || !game.activeShot) {
    return { billiardsGame: game };
  }
  if (game.activeShot.id !== shotId) {
    return { billiardsGame: game };
  }

  const safeOrder = Array.isArray(game.playerOrder) ? game.playerOrder : [];
  const safeBalls = Array.isArray(game.balls) ? game.balls : [];

  const shot = game.activeShot;
  const shooterId = shot.shooterId;
  const shooterName = room.players?.[shooterId]?.name ?? 'لاعب';
  const sim = simulateBilliardsShot(safeBalls, {
    angle: shot.angle,
    power: shot.power,
    cueStartX: shot.cueStartX,
    cueStartY: shot.cueStartY,
    spinX: shot.spinX,
    spinY: shot.spinY,
  });

  const pocketedEvents = Array.isArray(sim.pocketedEvents) ? sim.pocketedEvents : [];
  const pocketedNumbers = pocketedEvents.map((e) => e.number);
  const cueScratched = pocketedNumbers.includes(0);
  const pocketedObjectNums = pocketedNumbers.filter((n) => n !== 0);

  const settledBalls = Array.isArray(sim.settledBalls) ? sim.settledBalls : safeBalls;
  let nextBalls = settledBalls.map((b) => ({ ...b }));
  const nextGroups: Record<string, BilliardsGroup> = {
    ...(game.playerGroups ?? {}),
  };
  const nextScores = { ...(game.playerScores ?? {}) };
  const nextShots = { ...(game.playerShots ?? {}) };
  const nextPotted = { ...(game.playerPottedCount ?? {}) };
  const nextStreaks = { ...(game.playerStreaks ?? {}) };

  nextShots[shooterId] = (nextShots[shooterId] ?? 0) + 1;

  let foul = false;
  let foulReason: string | null = null;
  let nextBallInHand = false;
  let keepTurn = false;
  let assignedGroup: BilliardsGroup | null = null;
  let winnerId: string | null = null;
  let winnerTeam: BilliardsTeamId | null = null;
  let winReason: string | null = null;
  let pointsDelta = 0;

  const isTeamMatch = game.playFormat === 'teams';
  const shooterTeam: BilliardsTeamId | null = isTeamMatch
    ? (game.playerTeams?.[shooterId] ?? null)
    : null;
  const oppTeam: BilliardsTeamId | null =
    shooterTeam === 'A' ? 'B' : shooterTeam === 'B' ? 'A' : null;

  if (game.mode === 'eight-ball') {
    const shooterGroup = nextGroups[shooterId] ?? null;
    const preShotLegalTargets = getEightBallTargetNumbers(game, shooterId);
    const eightClearedBeforeShot =
      Boolean(shooterGroup) &&
      !safeBalls.some(
        (b) => !b.pocketed && getBallGroup(b.number) === shooterGroup,
      );

    if (cueScratched) {
      foul = true;
      foulReason = 'سقطت الكرة البيضاء (فاول)';
    } else if (sim.firstHitNumber === null) {
      foul = true;
      foulReason = 'لم تلمس الكرة البيضاء أي كرة';
    } else if (!game.isBreakShot) {
      if (!preShotLegalTargets.includes(sim.firstHitNumber)) {
        foul = true;
        if (sim.firstHitNumber === 8) {
          foulReason = 'تم لمس الكرة رقم 8 قبل إنهاء المجموعة';
        } else {
          foulReason = 'تم لمس كرة الخصم أولاً (فاول)';
        }
      }
    }

    const eightPotted = pocketedObjectNums.includes(8);
    if (eightPotted) {
      if (game.isBreakShot) {
        // Re-spot 8-ball on the break so break never causes an accidental instant loss
        const spot8 = findSpotForResottedBall(nextBalls, 8);
        nextBalls = nextBalls.map((b) =>
          b.number === 8 ? { ...b, x: spot8.x, y: spot8.y, pocketed: false } : b,
        );
        if (foul) {
          nextBallInHand = true;
        } else {
          keepTurn = pocketedObjectNums.some((n) => n !== 8);
        }
      } else if (eightClearedBeforeShot && !foul) {
        // Legal 8-ball pot -> shooter (and teammate in 2v2) wins!
        winnerId = shooterId;
        winnerTeam = shooterTeam;
        nextPotted[shooterId] =
          (nextPotted[shooterId] ?? 0) + pocketedObjectNums.length;
        if (isTeamMatch && winnerTeam) {
          const teamMembers = getBilliardsTeamMemberIds(game, winnerTeam);
          for (const memberId of teamMembers) {
            nextScores[memberId] =
              (nextScores[memberId] ?? 0) + game.matchPointsReward;
          }
          pointsDelta = game.matchPointsReward;
          winReason = `فوز ${getBilliardsTeamLabel(winnerTeam)}! أسقط ${shooterName} الكرة السوداء رقم 8 بشكل قانوني`;
        } else {
          nextScores[shooterId] =
            (nextScores[shooterId] ?? 0) + game.matchPointsReward;
          pointsDelta = game.matchPointsReward;
          winReason = `أسقط ${shooterName} الكرة السوداء رقم 8 بشكل قانوني!`;
        }
      } else {
        // Illegal early 8-ball pot or scratched on the 8-ball -> opponent (or opposing team) wins!
        if (isTeamMatch && oppTeam) {
          const oppMembers = getBilliardsTeamMemberIds(game, oppTeam).filter(
            (id) => Boolean(room.players?.[id]),
          );
          winnerTeam = oppTeam;
          winnerId = oppMembers[0] ?? null;
          for (const memberId of oppMembers) {
            nextScores[memberId] =
              (nextScores[memberId] ?? 0) + game.matchPointsReward;
          }
          winReason = foul
            ? `فوز ${getBilliardsTeamLabel(oppTeam)} بسبب خطأ من ${shooterName} على الكرة رقم 8`
            : `فوز ${getBilliardsTeamLabel(oppTeam)} بعد إسقاط ${shooterName} الكرة رقم 8 مبكراً`;
        } else {
          const opponentId = pickNextTurnPlayerId(
            safeOrder,
            shooterId,
            room.players,
          );
          winnerId = opponentId !== shooterId ? opponentId : null;
          const winnerName = winnerId
            ? room.players?.[winnerId]?.name ?? 'المنافس'
            : 'المنافس';
          winReason = foul
            ? `فوز ${winnerName} بسبب خطأ على الكرة رقم 8`
            : `فوز ${winnerName} بعد إسقاط الكرة رقم 8 مبكراً`;
          if (winnerId) {
            nextScores[winnerId] =
              (nextScores[winnerId] ?? 0) + game.matchPointsReward;
          }
        }
        foul = true;
        if (!foulReason) {
          foulReason = 'إسقاط الكرة رقم 8 قبل أوانها';
        }
      }
    } else {
      // Assign Solids / Stripes on first non-break legal object pot when open
      if (!game.isBreakShot && !foul && !shooterGroup && pocketedObjectNums.length > 0) {
        const firstNonEight = pocketedObjectNums.find((n) => n !== 8);
        const pickedGroup = firstNonEight ? getBallGroup(firstNonEight) : null;
        if (pickedGroup) {
          assignedGroup = pickedGroup;
          const oppGroup: BilliardsGroup =
            pickedGroup === 'solids' ? 'stripes' : 'solids';
          for (const pid of safeOrder) {
            if (isTeamMatch && shooterTeam) {
              nextGroups[pid] =
                game.playerTeams?.[pid] === shooterTeam ? pickedGroup : oppGroup;
            } else {
              nextGroups[pid] = pid === shooterId ? pickedGroup : oppGroup;
            }
          }
        }
      }

      if (foul) {
        nextBallInHand = true;
        keepTurn = false;
      } else if (game.isBreakShot) {
        keepTurn = pocketedObjectNums.length > 0;
      } else {
        const effectiveGroup = nextGroups[shooterId] ?? null;
        if (!effectiveGroup) {
          keepTurn = pocketedObjectNums.length > 0;
        } else {
          keepTurn = pocketedObjectNums.some(
            (n) => getBallGroup(n) === effectiveGroup,
          );
        }
      }

      if (!foul && pocketedObjectNums.length > 0) {
        const effectiveGroup = nextGroups[shooterId] ?? null;
        const ownPotted = effectiveGroup
          ? pocketedObjectNums.filter((n) => getBallGroup(n) === effectiveGroup)
              .length
          : pocketedObjectNums.length;
        nextPotted[shooterId] = (nextPotted[shooterId] ?? 0) + ownPotted;
        pointsDelta = ownPotted * 15;
        nextScores[shooterId] = (nextScores[shooterId] ?? 0) + pointsDelta;
      }
    }
  } else if (game.mode === 'nine-ball') {
    const lowestTarget = getLowestObjectBallNumber(safeBalls, 9);

    if (cueScratched) {
      foul = true;
      foulReason = 'سقطت الكرة البيضاء (فاول)';
    } else if (sim.firstHitNumber === null) {
      foul = true;
      foulReason = 'لم تلمس الكرة البيضاء أي كرة';
    } else if (lowestTarget !== null && sim.firstHitNumber !== lowestTarget) {
      foul = true;
      foulReason = `كان يجب لمس الكرة رقم ${lowestTarget} أولاً`;
    }

    const ninePotted = pocketedObjectNums.includes(9);
    if (ninePotted) {
      if (!foul) {
        winnerId = shooterId;
        winnerTeam = shooterTeam;
        nextPotted[shooterId] =
          (nextPotted[shooterId] ?? 0) + pocketedObjectNums.length;
        pointsDelta = game.matchPointsReward;
        if (isTeamMatch && winnerTeam) {
          const teamMembers = getBilliardsTeamMemberIds(game, winnerTeam);
          for (const memberId of teamMembers) {
            nextScores[memberId] =
              (nextScores[memberId] ?? 0) + game.matchPointsReward;
          }
          winReason = `فوز ${getBilliardsTeamLabel(winnerTeam)}! أسقط ${shooterName} الكرة رقم 9 بشكل قانوني`;
        } else {
          nextScores[shooterId] =
            (nextScores[shooterId] ?? 0) + game.matchPointsReward;
          winReason = `أسقط ${shooterName} الكرة رقم 9 بشكل قانوني!`;
        }
      } else {
        // Re-spot 9-ball on a foul
        const spot9 = findSpotForResottedBall(nextBalls, 9);
        nextBalls = nextBalls.map((b) =>
          b.number === 9 ? { ...b, x: spot9.x, y: spot9.y, pocketed: false } : b,
        );
        nextBallInHand = true;
      }
    } else if (foul) {
      nextBallInHand = true;
      keepTurn = false;
    } else if (pocketedObjectNums.length > 0) {
      keepTurn = true;
      nextPotted[shooterId] = (nextPotted[shooterId] ?? 0) + pocketedObjectNums.length;
      pointsDelta = pocketedObjectNums.length * 15;
      nextScores[shooterId] = (nextScores[shooterId] ?? 0) + pointsDelta;
    }
  } else {
    // speed-pool
    if (cueScratched) {
      foul = true;
      foulReason = 'سقطت الكرة البيضاء (-40 نقطة)';
    } else if (sim.firstHitNumber === null) {
      foul = true;
      foulReason = 'ضربة ضائعة دون لمس أي كرة (-40 نقطة)';
    }

    if (foul) {
      nextBallInHand = true;
      nextStreaks[shooterId] = 0;
      const beforeScore = nextScores[shooterId] ?? 0;
      const afterScore = Math.max(0, beforeScore - 40);
      pointsDelta = afterScore - beforeScore;
      nextScores[shooterId] = afterScore;
      keepTurn = safeOrder.length <= 1;
    } else if (pocketedObjectNums.length > 0) {
      let earned = 0;
      let streak = nextStreaks[shooterId] ?? 0;
      for (const n of pocketedObjectNums) {
        const base = n === 8 ? 150 : 100;
        const streakBonus = Math.min(4, streak) * 25;
        earned += base + streakBonus;
        streak++;
      }
      nextStreaks[shooterId] = streak;
      nextPotted[shooterId] =
        (nextPotted[shooterId] ?? 0) + pocketedObjectNums.length;
      pointsDelta = earned;
      nextScores[shooterId] = (nextScores[shooterId] ?? 0) + earned;
      keepTurn = true;
    } else {
      nextStreaks[shooterId] = 0;
      keepTurn = safeOrder.length <= 1;
    }

    // Check if all 15 object balls are cleared
    const remainingObjectBalls = nextBalls.filter(
      (b) => b.number !== 0 && !b.pocketed,
    ).length;
    if (remainingObjectBalls === 0) {
      const timeRemainingSec =
        game.endsAt !== null ? Math.max(0, Math.round((game.endsAt - nowMs) / 1000)) : 0;
      const timeBonus = timeRemainingSec * 8;
      nextScores[shooterId] = (nextScores[shooterId] ?? 0) + timeBonus;
      pointsDelta += timeBonus;

      if (isTeamMatch) {
        const teamAIds = getBilliardsTeamMemberIds(game, 'A');
        const teamBIds = getBilliardsTeamMemberIds(game, 'B');
        const sumA = teamAIds.reduce((s, id) => s + (nextScores[id] ?? 0), 0);
        const sumB = teamBIds.reduce((s, id) => s + (nextScores[id] ?? 0), 0);
        winnerTeam = sumB > sumA ? 'B' : 'A';
        const winIds = winnerTeam === 'A' ? teamAIds : teamBIds;
        winnerId =
          [...winIds].sort(
            (a, b) => (nextScores[b] ?? 0) - (nextScores[a] ?? 0),
          )[0] ?? shooterId;
        winReason = `تم مسح الطاولة بالكامل! الفوز لـ ${getBilliardsTeamLabel(winnerTeam)} (+${timeBonus} مكافأة وقت)`;
      } else {
        const sortedByPoints = [...safeOrder].sort(
          (a, b) => (nextScores[b] ?? 0) - (nextScores[a] ?? 0),
        );
        winnerId = sortedByPoints[0] ?? shooterId;
        const topName = room.players?.[winnerId]?.name ?? shooterName;
        winReason = `تم مسح الطاولة بالكامل! الفوز من نصيب ${topName} (+${timeBonus} مكافأة وقت)`;
      }
    }
  }

  // Ensure cue ball is back on table if scratched (ready for ball-in-hand)
  if (cueScratched) {
    const validCueSpot = findValidCueBallSpot(nextBalls);
    nextBalls = nextBalls.map((b) =>
      b.number === 0
        ? { ...b, x: validCueSpot.x, y: validCueSpot.y, pocketed: false }
        : b,
    );
    nextBallInHand = true;
  }

  const nextTurnId = winnerId
    ? shooterId
    : keepTurn
      ? shooterId
      : pickNextTurnPlayerId(safeOrder, shooterId, room.players);

  const prevPocketedOrder = Array.isArray(game.pocketedOrder)
    ? game.pocketedOrder
    : [];
  const resottedSet = new Set(
    nextBalls.filter((b) => b.number !== 0 && !b.pocketed).map((b) => b.number),
  );
  const newlyPocketedForTray = pocketedObjectNums.filter(
    (n) => !resottedSet.has(n) && !prevPocketedOrder.includes(n),
  );
  const nextPocketedOrder = [...prevPocketedOrder, ...newlyPocketedForTray];

  const hasTurnTimer =
    !winnerId && game.turnDurationSec > 0 && safeOrder.length > 1;

  const summary: BilliardsShotSummary = {
    id: shot.id,
    shooterId,
    shooterName,
    pocketedNumbers: pocketedObjectNums,
    foul,
    foulReason,
    pointsDelta,
    nextTurnId,
    assignedGroup,
    at: nowMs,
  };

  const nextGame: BilliardsGameState = {
    ...game,
    phase: winnerId ? 'finished' : 'playing',
    turnPlayerId: nextTurnId,
    turnStartedAt: hasTurnTimer ? nowMs : null,
    turnEndsAt: hasTurnTimer ? nowMs + game.turnDurationSec * 1000 : null,
    isBreakShot: false,
    ballInHand: winnerId ? false : nextBallInHand,
    balls: nextBalls,
    pocketedOrder: nextPocketedOrder,
    playerGroups: nextGroups,
    playerScores: nextScores,
    playerShots: nextShots,
    playerPottedCount: nextPotted,
    playerStreaks: nextStreaks,
    activeShot: null,
    liveAim: null,
    lastShotSummary: summary,
    winnerId,
    winnerTeam,
    winReason,
    shotCount: game.shotCount + 1,
  };

  let updatedRoomScores: Record<string, number> | undefined;
  if (winnerId) {
    const nextRoomScores = { ...(room.scores ?? {}) };
    if (isTeamMatch && winnerTeam) {
      const winMembers = getBilliardsTeamMemberIds(game, winnerTeam);
      for (const memberId of winMembers) {
        nextRoomScores[memberId] =
          (nextRoomScores[memberId] ?? 0) + game.matchPointsReward;
      }
      updatedRoomScores = nextRoomScores;
    } else if (winnerId !== shooterId && game.mode === 'eight-ball') {
      nextRoomScores[winnerId] =
        (nextRoomScores[winnerId] ?? 0) + game.matchPointsReward;
      updatedRoomScores = nextRoomScores;
    } else if (pointsDelta > 0) {
      nextRoomScores[shooterId] =
        (nextRoomScores[shooterId] ?? 0) + pointsDelta;
      updatedRoomScores = nextRoomScores;
    }
  } else if (pointsDelta > 0) {
    updatedRoomScores = {
      ...(room.scores ?? {}),
      [shooterId]: (room.scores?.[shooterId] ?? 0) + pointsDelta,
    };
  }

  return {
    billiardsGame: nextGame,
    scores: updatedRoomScores,
  };
}

export function applyBilliardsTurnTimeout(
  room: RoomState,
  game: BilliardsGameState,
  nowMs = Date.now(),
): BilliardsGameState {
  if (game.phase !== 'playing' || game.activeShot) return game;
  const safeOrder = Array.isArray(game.playerOrder) ? game.playerOrder : [];
  if (game.turnDurationSec <= 0 || safeOrder.length <= 1) return game;
  if (typeof game.turnEndsAt !== 'number' || nowMs < game.turnEndsAt) return game;

  const timedOutId = game.turnPlayerId;
  const timedOutName = room.players?.[timedOutId]?.name ?? 'اللاعب';
  const nextTurnId = pickNextTurnPlayerId(
    safeOrder,
    timedOutId,
    room.players,
  );
  const nextTurnName = room.players?.[nextTurnId]?.name ?? 'اللاعب التالي';

  const summary: BilliardsShotSummary = {
    id: `timeout_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
    shooterId: timedOutId,
    shooterName: timedOutName,
    pocketedNumbers: [],
    foul: true,
    foulReason: `انتهى وقت ${timedOutName} — انتقل الدور إلى ${nextTurnName}`,
    pointsDelta: 0,
    nextTurnId,
    at: nowMs,
  };

  return {
    ...game,
    turnPlayerId: nextTurnId,
    turnStartedAt: nowMs,
    turnEndsAt: nowMs + game.turnDurationSec * 1000,
    liveAim: null,
    lastShotSummary: summary,
    shotCount: game.shotCount + 1,
  };
}

export function resolveBilliardsSpeedTimeout(
  room: RoomState,
  game: BilliardsGameState,
  nowMs = Date.now(),
): {
  billiardsGame: BilliardsGameState;
  scores?: Record<string, number>;
} {
  if (game.phase !== 'playing' || game.mode !== 'speed-pool') {
    return { billiardsGame: game };
  }

  // If a shot was still animating when clock expired, commit it cleanly first
  let workingGame = game;
  let roomScores = room.scores;
  if (workingGame.activeShot) {
    const committed = applyBilliardsShotCommit(
      room,
      workingGame,
      workingGame.activeShot.id,
      nowMs,
    );
    workingGame = committed.billiardsGame;
    if (committed.scores) roomScores = committed.scores;
    if (workingGame.phase === 'finished') {
      return { billiardsGame: workingGame, scores: roomScores };
    }
  }

  const order = Array.isArray(workingGame.playerOrder)
    ? workingGame.playerOrder
    : [];
  const safeScores = workingGame.playerScores ?? {};
  const safePotted = workingGame.playerPottedCount ?? {};
  const safeShots = workingGame.playerShots ?? {};
  const isTeamMatch = workingGame.playFormat === 'teams';

  if (isTeamMatch) {
    const teamAIds = getBilliardsTeamMemberIds(workingGame, 'A');
    const teamBIds = getBilliardsTeamMemberIds(workingGame, 'B');
    const sumA = teamAIds.reduce(
      (s, id) => s + (safeScores[id] ?? 0),
      0,
    );
    const sumB = teamBIds.reduce(
      (s, id) => s + (safeScores[id] ?? 0),
      0,
    );
    const winnerTeam: BilliardsTeamId = sumB > sumA ? 'B' : 'A';
    const winMembers = winnerTeam === 'A' ? teamAIds : teamBIds;
    const winnerId =
      [...winMembers].sort(
        (a, b) =>
          (safeScores[b] ?? 0) - (safeScores[a] ?? 0),
      )[0] ?? workingGame.turnPlayerId;
    const topTeamScore = winnerTeam === 'A' ? sumA : sumB;
    const nextRoomScores = { ...(roomScores ?? {}) };
    for (const memberId of winMembers) {
      nextRoomScores[memberId] =
        (nextRoomScores[memberId] ?? 0) + workingGame.matchPointsReward;
    }

    return {
      billiardsGame: {
        ...workingGame,
        phase: 'finished',
        activeShot: null,
        ballInHand: false,
        turnStartedAt: null,
        turnEndsAt: null,
        winnerId,
        winnerTeam,
        winReason: `انتهى الوقت! الفوز لـ ${getBilliardsTeamLabel(winnerTeam)} بمجموع ${topTeamScore} نقطة`,
      },
      scores: nextRoomScores,
    };
  }

  const sorted = [...order].sort((a, b) => {
    const scoreDiff =
      (safeScores[b] ?? 0) - (safeScores[a] ?? 0);
    if (scoreDiff !== 0) return scoreDiff;
    const potDiff =
      (safePotted[b] ?? 0) -
      (safePotted[a] ?? 0);
    if (potDiff !== 0) return potDiff;
    return (safeShots[a] ?? 0) - (safeShots[b] ?? 0);
  });

  const winnerId = sorted[0] ?? workingGame.turnPlayerId;
  const winnerName = room.players?.[winnerId]?.name ?? 'اللاعب';
  const topScore = safeScores[winnerId] ?? 0;

  const finalRoomScores =
    winnerId && order.length > 1
      ? {
          ...(roomScores ?? {}),
          [winnerId]:
            (roomScores?.[winnerId] ?? 0) + workingGame.matchPointsReward,
        }
      : roomScores;

  return {
    billiardsGame: {
      ...workingGame,
      phase: 'finished',
      activeShot: null,
      ballInHand: false,
      turnStartedAt: null,
      turnEndsAt: null,
      winnerId,
      winnerTeam: null,
      winReason:
        order.length <= 1
          ? `انتهى الوقت! حققت ${topScore} نقطة`
          : `انتهى الوقت! الفائز ${winnerName} بـ ${topScore} نقطة`,
    },
    scores: finalRoomScores,
  };
}

export function recoverBilliardsAfterPlayerRemoval(
  roomAfterRemoval: RoomState,
  game: BilliardsGameState,
  removedPlayerId: string,
): { billiardsGame: BilliardsGameState; scores?: Record<string, number> } | null {
  if (game.phase !== 'playing') return null;

  const safeOrder = Array.isArray(game.playerOrder) ? game.playerOrder : [];
  const remainingOrder = safeOrder.filter((id) =>
    Boolean(roomAfterRemoval.players?.[id]),
  );

  if (remainingOrder.length === 0) {
    return {
      billiardsGame: {
        ...game,
        playerOrder: [],
        phase: 'finished',
        activeShot: null,
        turnStartedAt: null,
        turnEndsAt: null,
        winnerId: null,
        winnerTeam: null,
        winReason: 'انتهت المباراة لعدم وجود لاعبين',
      },
    };
  }

  // In Teams mode, forfeit only when an entire team has 0 active players
  if (game.playFormat === 'teams') {
    const teamA = remainingOrder.filter((id) => game.playerTeams?.[id] === 'A');
    const teamB = remainingOrder.filter((id) => game.playerTeams?.[id] === 'B');
    if ((teamA.length === 0 || teamB.length === 0) && game.mode !== 'speed-pool') {
      const winnerTeam: BilliardsTeamId = teamA.length > 0 ? 'A' : 'B';
      const winners = winnerTeam === 'A' ? teamA : teamB;
      const survivorId = winners[0] ?? remainingOrder[0];
      const nextRoomScores = { ...(roomAfterRemoval.scores ?? {}) };
      for (const id of winners) {
        nextRoomScores[id] =
          (nextRoomScores[id] ?? 0) + game.matchPointsReward;
      }
      return {
        billiardsGame: {
          ...game,
          playerOrder: remainingOrder,
          phase: 'finished',
          activeShot: null,
          ballInHand: false,
          turnStartedAt: null,
          turnEndsAt: null,
          turnPlayerId: survivorId,
          winnerId: survivorId,
          winnerTeam,
          winReason: `فوز ${getBilliardsTeamLabel(winnerTeam)} بعد مغادرة الفريق المنافس`,
        },
        scores: nextRoomScores,
      };
    }
  } else if (remainingOrder.length === 1 && game.mode !== 'speed-pool') {
    // 1v1 mode: award victory to remaining player
    const survivorId = remainingOrder[0];
    const survivorName = roomAfterRemoval.players?.[survivorId]?.name ?? 'اللاعب';
    return {
      billiardsGame: {
        ...game,
        playerOrder: remainingOrder,
        phase: 'finished',
        activeShot: null,
        ballInHand: false,
        turnStartedAt: null,
        turnEndsAt: null,
        turnPlayerId: survivorId,
        winnerId: survivorId,
        winnerTeam: null,
        winReason: `فوز ${survivorName} بعد مغادرة المنافس`,
      },
      scores: {
        ...(roomAfterRemoval.scores ?? {}),
        [survivorId]:
          (roomAfterRemoval.scores?.[survivorId] ?? 0) + game.matchPointsReward,
      },
    };
  }

  const wasActive = game.turnPlayerId === removedPlayerId;
  const activeWasRemoved = game.activeShot?.shooterId === removedPlayerId;

  if (!wasActive && !activeWasRemoved && remainingOrder.length === safeOrder.length) {
    return null;
  }

  const nextTurnId = wasActive
    ? remainingOrder[0]
    : remainingOrder.includes(game.turnPlayerId)
      ? game.turnPlayerId
      : remainingOrder[0];
  const nowMs = Date.now();
  const hasTurnTimer =
    game.turnDurationSec > 0 && remainingOrder.length > 1;

  return {
    billiardsGame: {
      ...game,
      playerOrder: remainingOrder,
      turnPlayerId: nextTurnId,
      turnStartedAt: wasActive && hasTurnTimer ? nowMs : game.turnStartedAt,
      turnEndsAt:
        wasActive && hasTurnTimer
          ? nowMs + game.turnDurationSec * 1000
          : hasTurnTimer
            ? game.turnEndsAt
            : null,
      activeShot: activeWasRemoved ? null : game.activeShot,
      ballInHand: activeWasRemoved ? false : game.ballInHand,
    },
  };
}

// ============================================================================
// Smart Billiards Bot AI (Easy / Medium / Hard)
// ============================================================================

function distancePointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const c1 = wx * vx + wy * vy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const b = c1 / c2;
  const pbx = ax + b * vx;
  const pby = ay + b * vy;
  return Math.hypot(px - pbx, py - pby);
}

function isSegmentObstructed(
  balls: BilliardsBallState[],
  ignoreNumbers: number[],
  ax: number,
  ay: number,
  bx: number,
  by: number,
): boolean {
  const safeBalls = Array.isArray(balls) ? balls : [];
  const clearance = BILLIARDS_BALL_RADIUS * 2 - 1.5;
  for (let i = 0; i < safeBalls.length; i++) {
    const b = safeBalls[i];
    if (!b || b.pocketed || ignoreNumbers.includes(b.number)) continue;
    const dist = distancePointToSegment(b.x, b.y, ax, ay, bx, by);
    if (dist < clearance) return true;
  }
  return false;
}

export function chooseBilliardsBotShot(
  game: BilliardsGameState,
  botId: string,
  difficulty: BotDifficulty,
): {
  angle: number;
  power: number;
  cueStartX: number;
  cueStartY: number;
} {
  const safeBalls = Array.isArray(game.balls) ? game.balls : [];
  const cueBall = safeBalls.find((b) => b.number === 0);
  let cueX = cueBall && !cueBall.pocketed ? cueBall.x : BILLIARDS_HEAD_STRING_X;
  let cueY = cueBall && !cueBall.pocketed ? cueBall.y : BILLIARDS_TABLE_H / 2;

  // Break shot: aim briskly at apex ball with slight variation
  if (game.isBreakShot) {
    const apex = safeBalls.find((b) => !b.pocketed && b.number !== 0);
    const baseAngle = apex ? Math.atan2(apex.y - cueY, apex.x - cueX) : 0;
    const breakNoise =
      difficulty === 'easy'
        ? (Math.random() - 0.5) * 0.14
        : (Math.random() - 0.5) * 0.04;
    return {
      angle: baseAngle + breakNoise,
      power: difficulty === 'easy' ? 0.72 : 0.92,
      cueStartX: cueX,
      cueStartY: cueY,
    };
  }

  // Determine legal target balls
  let targetNums: number[] = [];
  if (game.mode === 'eight-ball') {
    targetNums = getEightBallTargetNumbers(game, botId);
  } else if (game.mode === 'nine-ball') {
    const low = getLowestObjectBallNumber(safeBalls, 9);
    targetNums = low !== null ? [low] : [];
  } else {
    targetNums = safeBalls
      .filter((b) => b.number !== 0 && !b.pocketed)
      .map((b) => b.number);
  }

  const targetBalls = safeBalls.filter(
    (b) => !b.pocketed && targetNums.includes(b.number),
  );

  // If Ball-in-Hand, try placing cue ball cleanly behind an easy straight-in shot
  if (game.ballInHand && targetBalls.length > 0 && difficulty !== 'easy') {
    let bestPlacement: { x: number; y: number; score: number } | null = null;
    for (const tb of targetBalls) {
      for (const pocket of BILLIARDS_POCKETS) {
        const dx = pocket.x - tb.x;
        const dy = pocket.y - tb.y;
        const distP = Math.hypot(dx, dy);
        if (distP < 5) continue;
        const ux = dx / distP;
        const uy = dy / distP;
        if (isSegmentObstructed(game.balls, [0, tb.number], tb.x, tb.y, pocket.x, pocket.y)) {
          continue;
        }
        const ghostX = tb.x - ux * (BILLIARDS_BALL_RADIUS * 2);
        const ghostY = tb.y - uy * (BILLIARDS_BALL_RADIUS * 2);
        const placeDist = difficulty === 'hard' ? 115 : 155;
        const candX = ghostX - ux * placeDist;
        const candY = ghostY - uy * placeDist;
        if (isValidCueBallPlacement(game.balls, candX, candY)) {
          const score = 1000 - distP;
          if (!bestPlacement || score > bestPlacement.score) {
            bestPlacement = { x: roundCoord(candX), y: roundCoord(candY), score };
          }
        }
      }
    }
    if (bestPlacement) {
      cueX = bestPlacement.x;
      cueY = bestPlacement.y;
    } else {
      const fallbackSpot = findValidCueBallSpot(game.balls, cueX, cueY);
      cueX = fallbackSpot.x;
      cueY = fallbackSpot.y;
    }
  } else if (game.ballInHand) {
    const fallbackSpot = findValidCueBallSpot(game.balls, cueX, cueY);
    cueX = fallbackSpot.x;
    cueY = fallbackSpot.y;
  }

  // Evaluate ghost-ball pocket shots across all legal target balls x 6 pockets
  interface ShotCandidate {
    angle: number;
    power: number;
    score: number;
  }
  const candidates: ShotCandidate[] = [];

  for (const tb of targetBalls) {
    for (const pocket of BILLIARDS_POCKETS) {
      const pDx = pocket.x - tb.x;
      const pDy = pocket.y - tb.y;
      const pDist = Math.hypot(pDx, pDy);
      if (pDist < 5) continue;
      const pux = pDx / pDist;
      const puy = pDy / pDist;

      // Ghost cue ball impact position
      const ghostX = tb.x - pux * (BILLIARDS_BALL_RADIUS * 2);
      const ghostY = tb.y - puy * (BILLIARDS_BALL_RADIUS * 2);

      // Ensure ghost position is inside playable table
      if (
        ghostX < BILLIARDS_BALL_RADIUS ||
        ghostX > BILLIARDS_TABLE_W - BILLIARDS_BALL_RADIUS ||
        ghostY < BILLIARDS_BALL_RADIUS ||
        ghostY > BILLIARDS_TABLE_H - BILLIARDS_BALL_RADIUS
      ) {
        continue;
      }

      const cDx = ghostX - cueX;
      const cDy = ghostY - cueY;
      const cDist = Math.hypot(cDx, cDy);
      if (cDist < 4) continue;
      const cux = cDx / cDist;
      const cuy = cDy / cDist;

      // Alignment dot product (> 0.25 means workable cut <= ~75 deg)
      const cutCos = cux * pux + cuy * puy;
      if (cutCos < 0.22) continue;

      const cuePathBlocked = isSegmentObstructed(
        game.balls,
        [0, tb.number],
        cueX,
        cueY,
        ghostX,
        ghostY,
      );
      const objPathBlocked = isSegmentObstructed(
        game.balls,
        [0, tb.number],
        tb.x,
        tb.y,
        pocket.x,
        pocket.y,
      );

      if (cuePathBlocked || objPathBlocked) continue;

      const shotAngle = Math.atan2(cDy, cDx);
      const totalDist = cDist + pDist;
      const idealPower = Math.max(
        0.28,
        Math.min(0.76, 0.24 + totalDist / 1450 + (1 - cutCos) * 0.12),
      );
      const qualityScore =
        cutCos * 260 - totalDist * 0.22 + (tb.number === 9 ? 40 : 0);

      candidates.push({
        angle: shotAngle,
        power: idealPower,
        score: qualityScore,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  const angularJitter =
    difficulty === 'hard'
      ? (Math.random() - 0.5) * 0.016
      : difficulty === 'medium'
        ? (Math.random() - 0.5) * 0.065
        : (Math.random() - 0.5) * 0.17;

  if (candidates.length > 0) {
    const pickIdx =
      difficulty === 'easy' && candidates.length > 1
        ? Math.min(candidates.length - 1, Math.floor(Math.random() * 3))
        : 0;
    const chosen = candidates[pickIdx];
    return {
      angle: chosen.angle + angularJitter,
      power: Math.max(0.24, Math.min(0.84, chosen.power)),
      cueStartX: cueX,
      cueStartY: cueY,
    };
  }

  // Safety / direct contact fallback: hit closest legal target ball directly
  if (targetBalls.length > 0) {
    let bestTarget = targetBalls[0];
    let bestDist = Infinity;
    for (const tb of targetBalls) {
      const d = Math.hypot(tb.x - cueX, tb.y - cueY);
      const blocked = isSegmentObstructed(
        game.balls,
        [0, tb.number],
        cueX,
        cueY,
        tb.x,
        tb.y,
      );
      const effDist = blocked ? d + 500 : d;
      if (effDist < bestDist) {
        bestDist = effDist;
        bestTarget = tb;
      }
    }
    const directAngle = Math.atan2(bestTarget.y - cueY, bestTarget.x - cueX);
    return {
      angle: directAngle + angularJitter * 0.7,
      power: difficulty === 'hard' ? 0.56 : 0.62,
      cueStartX: cueX,
      cueStartY: cueY,
    };
  }

  return {
    angle: 0,
    power: 0.5,
    cueStartX: cueX,
    cueStartY: cueY,
  };
}
