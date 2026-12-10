import { isPlayerOffline } from './playerPresence';
import type {
  BotDifficulty,
  MafiaDayDurationOption,
  MafiaDaySummary,
  MafiaGameState,
  MafiaNightDurationOption,
  MafiaNightSummary,
  MafiaRole,
  MafiaSettings,
  MafiaTeam,
  Player,
  RoomState,
} from '../types/game';

export const MAFIA_MIN_PLAYERS = 5;
export const MAFIA_MAX_PLAYERS = 14;

export const DEFAULT_MAFIA_SETTINGS: MafiaSettings = {
  nightDurationSec: 45,
  dayDurationSec: 90,
  doctorCanSelfHeal: true,
};

export const MAFIA_NIGHT_DURATION_OPTIONS: {
  value: MafiaNightDurationOption;
  label: string;
}[] = [
  { value: 30, label: '٣٠ ثانية' },
  { value: 45, label: '٤٥ ثانية' },
  { value: 60, label: '٦٠ ثانية' },
];

export const MAFIA_DAY_DURATION_OPTIONS: {
  value: MafiaDayDurationOption;
  label: string;
}[] = [
  { value: 60, label: '٦٠ ثانية' },
  { value: 90, label: '٩٠ ثانية' },
  { value: 120, label: '١٢٠ ثانية' },
];

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getMafiaRoleLabel(role: MafiaRole): string {
  switch (role) {
    case 'mafia':
      return 'مافيا';
    case 'doctor':
      return 'طبيب';
    case 'detective':
      return 'محقق';
    case 'villager':
    default:
      return 'مواطن';
  }
}

export function getMafiaRoleDescription(role: MafiaRole, doctorCanSelfHeal: boolean): string {
  switch (role) {
    case 'mafia':
      return 'أنت من عصابة المافيا! اتفق مع شركائك في الليل على ضحية، وموّه في النهار حتى لا يكتشفوك.';
    case 'doctor':
      return doctorCanSelfHeal
        ? 'أنت الطبيب! اختر في كل ليلة لاعباً (أو نفسك) لحمايته من هجوم المافيا دون أن تنكشف هويتك.'
        : 'أنت الطبيب! اختر في كل ليلة لاعباً آخر لحمايته من هجوم المافيا (لا يمكنك حماية نفسك).';
    case 'detective':
      return 'أنت المحقق! افحص هوية لاعب واحد في كل ليلة لتكتشف سراً إن كان مافيا أم بريئاً.';
    case 'villager':
    default:
      return 'أنت مواطن شريف! استرح في الليل، وراقب النقاش والتصويت في النهار لكشف المافيا وطردهم.';
  }
}

export function computeMafiaRoleCounts(playerCount: number): {
  mafia: number;
  doctor: number;
  detective: number;
  villagers: number;
} {
  let mafiaCount = 1;
  if (playerCount >= 13) mafiaCount = 4;
  else if (playerCount >= 10) mafiaCount = 3;
  else if (playerCount >= 7) mafiaCount = 2;

  const doctorCount = playerCount >= 3 ? 1 : 0;
  const detectiveCount = playerCount >= 4 ? 1 : 0;
  const villagers = Math.max(0, playerCount - mafiaCount - doctorCount - detectiveCount);

  return {
    mafia: mafiaCount,
    doctor: doctorCount,
    detective: detectiveCount,
    villagers,
  };
}

export function getAliveConnectedPlayers(
  roomPlayers: Record<string, Player>,
  game: MafiaGameState,
): string[] {
  return game.turnOrder.filter(
    (id) => Boolean(game.aliveIds[id]) && Boolean(roomPlayers[id]),
  );
}

export function getAlivePlayers(game: MafiaGameState): string[] {
  return game.turnOrder.filter((id) => Boolean(game.aliveIds[id]));
}

export function getMafiaTeammateIds(
  game: MafiaGameState,
  playerId: string,
): string[] {
  if (game.roles[playerId] !== 'mafia') return [];
  return game.turnOrder.filter((id) => game.roles[id] === 'mafia');
}

export function checkMafiaWinCondition(
  roomPlayers: Record<string, Player>,
  game: MafiaGameState,
): MafiaTeam | null {
  const alive = getAliveConnectedPlayers(roomPlayers, game);
  let aliveMafia = 0;
  let aliveTown = 0;

  for (const id of alive) {
    if (game.roles[id] === 'mafia') aliveMafia += 1;
    else aliveTown += 1;
  }

  if (aliveMafia === 0) return 'town';
  if (aliveMafia >= aliveTown) return 'mafia';
  return null;
}

function getAliveOnlineOrBotPlayers(
  roomPlayers: Record<string, Player>,
  game: MafiaGameState,
): string[] {
  const alive = getAliveConnectedPlayers(roomPlayers, game);
  const online = alive.filter((id) => {
    const p = roomPlayers[id];
    return Boolean(p && (p.isBot || !isPlayerOffline(p)));
  });
  return online.length > 0 ? online : alive;
}

export function haveAllActiveNightRolesActed(
  roomPlayers: Record<string, Player>,
  game: MafiaGameState,
): boolean {
  const alive = getAliveOnlineOrBotPlayers(roomPlayers, game);
  const aliveMafia = alive.filter((id) => game.roles[id] === 'mafia');
  const aliveDoctor = alive.find((id) => game.roles[id] === 'doctor');
  const aliveDetective = alive.find((id) => game.roles[id] === 'detective');

  const mafiaReady =
    aliveMafia.length === 0 ||
    aliveMafia.every((id) => {
      const target = game.mafiaVotes[id];
      return Boolean(target && game.aliveIds[target] && game.roles[target] !== 'mafia');
    });

  const doctorReady =
    !aliveDoctor ||
    Boolean(game.doctorTargetId && game.aliveIds[game.doctorTargetId]);

  const detectiveReady =
    !aliveDetective ||
    Boolean(game.detectiveTargetId && game.aliveIds[game.detectiveTargetId]);

  return mafiaReady && doctorReady && detectiveReady;
}

export function haveAllAliveDayPlayersVoted(
  roomPlayers: Record<string, Player>,
  game: MafiaGameState,
): boolean {
  const alive = getAliveOnlineOrBotPlayers(roomPlayers, game);
  if (alive.length === 0) return true;
  return alive.every((id) => {
    const vote = game.dayVotes[id];
    if (!vote) return false;
    return vote === 'skip' || Boolean(game.aliveIds[vote]);
  });
}

export function createMafiaGamePatch(room: RoomState): {
  mafiaSettings: MafiaSettings;
  mafiaGame: MafiaGameState;
  scores: Record<string, number>;
} {
  const settings: MafiaSettings = {
    nightDurationSec: room.mafiaSettings?.nightDurationSec ?? DEFAULT_MAFIA_SETTINGS.nightDurationSec,
    dayDurationSec: room.mafiaSettings?.dayDurationSec ?? DEFAULT_MAFIA_SETTINGS.dayDurationSec,
    doctorCanSelfHeal:
      typeof room.mafiaSettings?.doctorCanSelfHeal === 'boolean'
        ? room.mafiaSettings.doctorCanSelfHeal
        : DEFAULT_MAFIA_SETTINGS.doctorCanSelfHeal,
  };

  const orderedPlayers = shuffleArray(Object.values(room.players ?? {})).slice(
    0,
    MAFIA_MAX_PLAYERS,
  );

  const turnOrder = orderedPlayers.map((p) => p.id);
  const counts = computeMafiaRoleCounts(turnOrder.length);

  const rolePool: MafiaRole[] = [
    ...Array<MafiaRole>(counts.mafia).fill('mafia'),
    ...Array<MafiaRole>(counts.doctor).fill('doctor'),
    ...Array<MafiaRole>(counts.detective).fill('detective'),
    ...Array<MafiaRole>(counts.villagers).fill('villager'),
  ];
  const shuffledRoles = shuffleArray(rolePool);
  const roles: Record<string, MafiaRole> = {};
  const aliveIds: Record<string, boolean> = {};
  const scores: Record<string, number> = { ...(room.scores ?? {}) };

  turnOrder.forEach((id, idx) => {
    roles[id] = shuffledRoles[idx] ?? 'villager';
    aliveIds[id] = true;
    scores[id] = scores[id] ?? 0;
  });

  const now = Date.now();
  const timerEnabled = room.timerEnabled !== false;
  return {
    mafiaSettings: settings,
    mafiaGame: {
      cycleNumber: 1,
      phase: 'night',
      nightDurationSec: settings.nightDurationSec,
      dayDurationSec: settings.dayDurationSec,
      timerEnabled,
      doctorCanSelfHeal: settings.doctorCanSelfHeal,
      turnOrder,
      roles,
      aliveIds,
      eliminatedBy: {},
      phaseEndsAt: timerEnabled ? now + settings.nightDurationSec * 1000 : null,
      mafiaVotes: {},
      doctorTargetId: null,
      detectiveTargetId: null,
      detectiveInspections: {},
      dayVotes: {},
      lastNightSummary: null,
      lastDaySummary: null,
      winnerTeam: null,
      pointsAwarded: {},
      startedAt: now,
    },
    scores,
  };
}

function finalizeMafiaVictory(
  room: RoomState,
  game: MafiaGameState,
  winnerTeam: MafiaTeam,
): {
  mafiaGame: MafiaGameState;
  scores: Record<string, number>;
} {
  const pointsAwarded: Record<string, number> = {};
  const nextScores: Record<string, number> = { ...(room.scores ?? {}) };

  for (const id of game.turnOrder) {
    const isMafia = game.roles[id] === 'mafia';
    const won =
      (winnerTeam === 'mafia' && isMafia) || (winnerTeam === 'town' && !isMafia);
    if (won) {
      pointsAwarded[id] = 100;
      nextScores[id] = (nextScores[id] ?? 0) + 100;
    } else {
      pointsAwarded[id] = 0;
    }
  }

  return {
    mafiaGame: {
      ...game,
      phase: 'finished',
      phaseEndsAt: null,
      winnerTeam,
      pointsAwarded,
    },
    scores: nextScores,
  };
}

export function resolveMafiaNightTransition(
  room: RoomState,
  game: MafiaGameState,
): {
  mafiaGame: MafiaGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'night') {
    return { mafiaGame: game, scores: room.scores ?? {} };
  }

  const players = room.players ?? {};
  const aliveConnected = getAliveConnectedPlayers(players, game);
  const aliveMafia = aliveConnected.filter((id) => game.roles[id] === 'mafia');

  // Determine Mafia victim from alive Mafia votes
  const voteCounts: Record<string, number> = {};
  for (const mid of aliveMafia) {
    const target = game.mafiaVotes[mid];
    if (
      target &&
      game.aliveIds[target] &&
      Boolean(players[target]) &&
      game.roles[target] !== 'mafia'
    ) {
      voteCounts[target] = (voteCounts[target] ?? 0) + 1;
    }
  }

  let selectedTargetId: string | null = null;
  const rankedTargets = Object.entries(voteCounts).sort((a, b) => b[1] - a[1]);
  if (rankedTargets.length > 0) {
    const topCount = rankedTargets[0][1];
    const tiedTop = rankedTargets.filter(([, count]) => count === topCount);
    selectedTargetId = tiedTop[Math.floor(Math.random() * tiedTop.length)][0];
  }

  const aliveDoctor = aliveConnected.find((id) => game.roles[id] === 'doctor');
  const doctorProtectedId =
    aliveDoctor && game.doctorTargetId && game.aliveIds[game.doctorTargetId]
      ? game.doctorTargetId
      : null;

  const nextAliveIds = { ...game.aliveIds };
  const nextEliminatedBy = { ...game.eliminatedBy };
  let summary: MafiaNightSummary;

  if (!selectedTargetId) {
    summary = {
      cycleNumber: game.cycleNumber,
      killedPlayerId: null,
      savedByDoctor: false,
      noKillReason: 'no-target',
      message: 'مرّت الليلة بهدوء دون أي ضحايا — لم تحسم المافيا هدفها!',
    };
  } else if (doctorProtectedId && doctorProtectedId === selectedTargetId) {
    summary = {
      cycleNumber: game.cycleNumber,
      killedPlayerId: null,
      savedByDoctor: true,
      noKillReason: 'saved',
      message:
        'ليلة عصيبة! استهدفت المافيا أحد المواطنين لكن الطبيب أنقذه في اللحظة الأخيرة!',
    };
  } else {
    nextAliveIds[selectedTargetId] = false;
    nextEliminatedBy[selectedTargetId] = 'night';
    const victimName = players[selectedTargetId]?.name ?? 'أحد اللاعبين';
    summary = {
      cycleNumber: game.cycleNumber,
      killedPlayerId: selectedTargetId,
      savedByDoctor: false,
      noKillReason: 'killed',
      message: `مع بزوغ الفجر، عُثر على ${victimName} مقتولاً في ظروف غامضة!`,
    };
  }

  const updatedGame: MafiaGameState = {
    ...game,
    aliveIds: nextAliveIds,
    eliminatedBy: nextEliminatedBy,
    dayVotes: {},
    lastNightSummary: summary,
  };

  const winner = checkMafiaWinCondition(players, updatedGame);
  if (winner) {
    return finalizeMafiaVictory(room, updatedGame, winner);
  }

  return {
    mafiaGame: {
      ...updatedGame,
      phase: 'day',
      phaseEndsAt: game.timerEnabled !== false ? Date.now() + game.dayDurationSec * 1000 : null,
    },
    scores: room.scores ?? {},
  };
}

export function applyMafiaNightAction(
  room: RoomState,
  game: MafiaGameState,
  actorId: string,
  targetPlayerId: string,
): {
  mafiaGame: MafiaGameState;
  scores: Record<string, number>;
} {
  const players = room.players ?? {};
  if (
    game.phase !== 'night' ||
    !players[actorId] ||
    !game.aliveIds[actorId] ||
    !game.aliveIds[targetPlayerId] ||
    !players[targetPlayerId]
  ) {
    return { mafiaGame: game, scores: room.scores ?? {} };
  }

  const actorRole = game.roles[actorId];
  let nextGame = game;

  if (actorRole === 'mafia') {
    if (game.roles[targetPlayerId] === 'mafia') {
      return { mafiaGame: game, scores: room.scores ?? {} };
    }
    nextGame = {
      ...game,
      mafiaVotes: {
        ...game.mafiaVotes,
        [actorId]: targetPlayerId,
      },
    };
  } else if (actorRole === 'doctor') {
    if (!game.doctorCanSelfHeal && targetPlayerId === actorId) {
      return { mafiaGame: game, scores: room.scores ?? {} };
    }
    nextGame = {
      ...game,
      doctorTargetId: targetPlayerId,
    };
  } else if (actorRole === 'detective') {
    if (targetPlayerId === actorId) {
      return { mafiaGame: game, scores: room.scores ?? {} };
    }
    // Only allow inspecting once per night
    if (game.detectiveTargetId) {
      return { mafiaGame: game, scores: room.scores ?? {} };
    }
    const verdict: 'mafia' | 'innocent' =
      game.roles[targetPlayerId] === 'mafia' ? 'mafia' : 'innocent';
    const prevLog = game.detectiveInspections[actorId] ?? {};
    nextGame = {
      ...game,
      detectiveTargetId: targetPlayerId,
      detectiveInspections: {
        ...game.detectiveInspections,
        [actorId]: {
          ...prevLog,
          [targetPlayerId]: verdict,
        },
      },
    };
  } else {
    return { mafiaGame: game, scores: room.scores ?? {} };
  }

  if (haveAllActiveNightRolesActed(players, nextGame)) {
    return resolveMafiaNightTransition(room, nextGame);
  }

  return { mafiaGame: nextGame, scores: room.scores ?? {} };
}

export function resolveMafiaDayTransition(
  room: RoomState,
  game: MafiaGameState,
): {
  mafiaGame: MafiaGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'day') {
    return { mafiaGame: game, scores: room.scores ?? {} };
  }

  const players = room.players ?? {};
  const aliveConnected = getAliveConnectedPlayers(players, game);
  const voteCounts: Record<string, number> = {};
  let skipCount = 0;

  for (const voterId of aliveConnected) {
    const choice = game.dayVotes[voterId];
    if (!choice) continue;
    if (choice === 'skip') {
      skipCount += 1;
    } else if (game.aliveIds[choice] && players[choice]) {
      voteCounts[choice] = (voteCounts[choice] ?? 0) + 1;
    }
  }

  const ranked = Object.entries(voteCounts).sort((a, b) => b[1] - a[1]);
  const topVotes = ranked[0]?.[1] ?? 0;
  const tiedTop = ranked.filter(([, count]) => count === topVotes);

  let nextAliveIds = { ...game.aliveIds };
  let nextEliminatedBy = { ...game.eliminatedBy };
  let summary: MafiaDaySummary;

  if (topVotes === 0 || skipCount >= topVotes) {
    summary = {
      cycleNumber: game.cycleNumber,
      eliminatedPlayerId: null,
      revealedRole: null,
      outcome: 'skipped',
      voteCounts,
      skipCount,
      message: 'قررت المدينة التريث وتخطي الإعدام اليوم — لم يُطرد أحد!',
    };
  } else if (tiedTop.length > 1) {
    summary = {
      cycleNumber: game.cycleNumber,
      eliminatedPlayerId: null,
      revealedRole: null,
      outcome: 'tie',
      voteCounts,
      skipCount,
      message: 'تساوت الأصوات بين أكثر من مشتبه به — نجا الجميع من الطرد اليوم!',
    };
  } else {
    const eliminatedId = tiedTop[0][0];
    const eliminatedName = players[eliminatedId]?.name ?? 'اللاعب';
    const revealedRole = game.roles[eliminatedId] ?? 'villager';
    nextAliveIds = { ...game.aliveIds, [eliminatedId]: false };
    nextEliminatedBy = { ...game.eliminatedBy, [eliminatedId]: 'day' };
    summary = {
      cycleNumber: game.cycleNumber,
      eliminatedPlayerId: eliminatedId,
      revealedRole,
      outcome: 'eliminated',
      voteCounts,
      skipCount,
      message: `تم التصويت على طرد ${eliminatedName} — اتضح أنه كان «${getMafiaRoleLabel(revealedRole)}»!`,
    };
  }

  const updatedGame: MafiaGameState = {
    ...game,
    aliveIds: nextAliveIds,
    eliminatedBy: nextEliminatedBy,
    lastDaySummary: summary,
  };

  const winner = checkMafiaWinCondition(players, updatedGame);
  if (winner) {
    return finalizeMafiaVictory(room, updatedGame, winner);
  }

  return {
    mafiaGame: {
      ...updatedGame,
      phase: 'day-results',
      phaseEndsAt: null,
    },
    scores: room.scores ?? {},
  };
}

export function applyMafiaDayVote(
  room: RoomState,
  game: MafiaGameState,
  voterId: string,
  targetOrSkip: string,
): {
  mafiaGame: MafiaGameState;
  scores: Record<string, number>;
} {
  const players = room.players ?? {};
  if (game.phase !== 'day' || !players[voterId] || !game.aliveIds[voterId]) {
    return { mafiaGame: game, scores: room.scores ?? {} };
  }

  if (
    targetOrSkip !== 'skip' &&
    (!game.aliveIds[targetOrSkip] || !players[targetOrSkip] || targetOrSkip === voterId)
  ) {
    return { mafiaGame: game, scores: room.scores ?? {} };
  }

  const nextGame: MafiaGameState = {
    ...game,
    dayVotes: {
      ...game.dayVotes,
      [voterId]: targetOrSkip,
    },
  };

  if (haveAllAliveDayPlayersVoted(players, nextGame)) {
    return resolveMafiaDayTransition(room, nextGame);
  }

  return { mafiaGame: nextGame, scores: room.scores ?? {} };
}

export function transitionMafiaToNextNight(game: MafiaGameState): MafiaGameState {
  if (game.phase !== 'day-results') return game;
  return {
    ...game,
    cycleNumber: game.cycleNumber + 1,
    phase: 'night',
    phaseEndsAt: game.timerEnabled !== false ? Date.now() + game.nightDurationSec * 1000 : null,
    mafiaVotes: {},
    doctorTargetId: null,
    detectiveTargetId: null,
    dayVotes: {},
  };
}

// ============================================================================
// Bot Decision Helpers for Mafia
// ============================================================================

export function chooseMafiaBotNightTarget(
  room: RoomState,
  game: MafiaGameState,
  botId: string,
  difficulty: BotDifficulty,
): string | null {
  const players = room.players ?? {};
  const alive = getAliveConnectedPlayers(players, game);
  const role = game.roles[botId];

  if (role === 'mafia') {
    const targets = alive.filter((id) => game.roles[id] !== 'mafia');
    if (targets.length === 0) return null;

    // Coordinate with any partner mafia vote on medium/hard
    const partnerVote = Object.entries(game.mafiaVotes).find(
      ([mid, tid]) => mid !== botId && game.aliveIds[mid] && targets.includes(tid),
    )?.[1];
    if (partnerVote && (difficulty === 'hard' || (difficulty === 'medium' && Math.random() < 0.75))) {
      return partnerVote;
    }

    // Hard Mafia bots slightly prioritize Detective/Doctor targets
    if (difficulty === 'hard' && Math.random() < 0.45) {
      const powerRoles = targets.filter(
        (id) => game.roles[id] === 'detective' || game.roles[id] === 'doctor',
      );
      if (powerRoles.length > 0) {
        return powerRoles[Math.floor(Math.random() * powerRoles.length)];
      }
    }

    return targets[Math.floor(Math.random() * targets.length)];
  }

  if (role === 'doctor') {
    const candidates = game.doctorCanSelfHeal
      ? alive
      : alive.filter((id) => id !== botId);
    if (candidates.length === 0) return null;

    if (difficulty === 'hard' && game.doctorCanSelfHeal && Math.random() < 0.45) {
      return botId;
    }
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  if (role === 'detective') {
    const alreadyChecked = game.detectiveInspections[botId] ?? {};
    const unchecked = alive.filter((id) => id !== botId && !alreadyChecked[id]);
    const pool = unchecked.length > 0 ? unchecked : alive.filter((id) => id !== botId);
    if (pool.length === 0) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  return null;
}

export function chooseMafiaBotDayVote(
  room: RoomState,
  game: MafiaGameState,
  botId: string,
  difficulty: BotDifficulty,
): string {
  const players = room.players ?? {};
  const alive = getAliveConnectedPlayers(players, game);
  const others = alive.filter((id) => id !== botId);
  if (others.length === 0) return 'skip';

  const role = game.roles[botId];

  // Detective bots vote for confirmed Mafia immediately (medium/hard)
  if (role === 'detective') {
    const inspections = game.detectiveInspections[botId] ?? {};
    const knownMafia = others.filter((id) => inspections[id] === 'mafia');
    if (knownMafia.length > 0 && difficulty !== 'easy') {
      return knownMafia[0];
    }
    const safeChoices = others.filter((id) => inspections[id] !== 'innocent');
    if (safeChoices.length > 0) {
      return safeChoices[Math.floor(Math.random() * safeChoices.length)];
    }
  }

  // Mafia bots target non-mafia players (and join momentum on hard/medium)
  if (role === 'mafia') {
    const nonMafia = others.filter((id) => game.roles[id] !== 'mafia');
    if (nonMafia.length > 0) {
      const counts: Record<string, number> = {};
      for (const vote of Object.values(game.dayVotes)) {
        if (nonMafia.includes(vote)) counts[vote] = (counts[vote] ?? 0) + 1;
      }
      const leading = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
      if (leading && difficulty !== 'easy' && Math.random() < 0.7) {
        return leading;
      }
      return nonMafia[Math.floor(Math.random() * nonMafia.length)];
    }
  }

  // Town / Villager / Doctor: slight chance to skip on Round 1 or join suspicion
  if (game.cycleNumber === 1 && Math.random() < 0.25) {
    return 'skip';
  }

  if (difficulty === 'hard' && Math.random() < 0.45) {
    const realMafia = others.filter((id) => game.roles[id] === 'mafia');
    if (realMafia.length > 0) {
      return realMafia[Math.floor(Math.random() * realMafia.length)];
    }
  }

  return others[Math.floor(Math.random() * others.length)];
}
