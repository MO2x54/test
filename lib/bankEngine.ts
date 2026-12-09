import {
  BANK_BOARD_SIZE,
  BANK_CHANCE_CARDS,
  BANK_CHEST_CARDS,
  BANK_GOTO_JAIL_TILE,
  BANK_JAIL_BAIL,
  BANK_JAIL_MAX_TURNS,
  BANK_JAIL_TILE,
  BANK_PARKING_TILE,
  BANK_START_BONUS,
  BANK_STATION_RENTS,
  BANK_TILES,
  DEFAULT_BANK_SETTINGS,
  getBankTile,
  getGroupTileIndices,
  isBuyableTile,
  type BankCardDefinition,
  type BankTileDefinition,
} from '../data/bankBoard';
import type {
  BankCardSnapshot,
  BankGameState,
  BankLogEntry,
  BankPropertyState,
  BankSettings,
  BankTradeOffer,
  BotDifficulty,
  RoomState,
} from '../types/game';

export const BANK_MIN_PLAYERS = 2;
export const BANK_MAX_PLAYERS = 6;

const MAX_LOG_ENTRIES = 18;

function rollDie(): number {
  return Math.floor(Math.random() * 6) + 1;
}

function appendLog(
  logs: BankLogEntry[],
  text: string,
  tone: BankLogEntry['tone'],
  timestamp: number,
): BankLogEntry[] {
  const entry: BankLogEntry = {
    id: `bl_${timestamp}_${Math.random().toString(36).slice(2, 6)}`,
    text,
    tone,
    timestamp,
  };
  return [entry, ...(logs ?? [])].slice(0, MAX_LOG_ENTRIES);
}

/** Returns ordered active (connected & non-bankrupt) player IDs in turn order */
export function getActiveBankTurnOrder(
  room: RoomState,
  game: BankGameState,
): string[] {
  const players = room.players ?? {};
  const bankrupt = game.bankruptIds ?? {};
  const ordered = (game.turnOrder ?? []).filter(
    (id) => Boolean(players[id]) && !bankrupt[id],
  );
  const missing = Object.keys(players).filter(
    (id) => !ordered.includes(id) && !bankrupt[id],
  );
  return [...ordered, ...missing];
}

/** Disconnect-safe active turn player resolver */
export function getActiveBankTurnPlayerId(
  room: RoomState,
  game: BankGameState,
): string | null {
  if (game.phase !== 'playing') return null;
  const active = getActiveBankTurnOrder(room, game);
  if (active.length === 0) return null;
  const currentId = game.turnOrder[game.currentTurnIndex];
  if (currentId && active.includes(currentId)) {
    return currentId;
  }
  const safeIdx =
    ((game.currentTurnIndex % active.length) + active.length) % active.length;
  return active[safeIdx] ?? active[0];
}

export function ownsFullColorGroup(
  game: BankGameState,
  playerId: string,
  tile: BankTileDefinition,
): boolean {
  if (tile.kind !== 'city' || !tile.colorGroup) return false;
  const indices = getGroupTileIndices(tile.colorGroup);
  return indices.every((idx) => {
    const prop = game.properties[String(idx)];
    return prop && prop.ownerId === playerId && !prop.mortgaged;
  });
}

export function hasBuildingsInColorGroup(
  game: BankGameState,
  tile: BankTileDefinition,
): boolean {
  if (tile.kind !== 'city' || !tile.colorGroup) return false;
  const indices = getGroupTileIndices(tile.colorGroup);
  return indices.some((idx) => (game.properties[String(idx)]?.level ?? 0) > 0);
}

export function computeTileRent(
  game: BankGameState,
  tileIndex: number,
  diceSum: number,
): number {
  const tile = getBankTile(tileIndex);
  const prop = game.properties[String(tileIndex)];
  if (!prop || prop.mortgaged) return 0;

  if (tile.kind === 'city' && tile.rents) {
    const clampedLevel = Math.max(0, Math.min(4, prop.level || 0));
    const baseRent = tile.rents[clampedLevel];
    if (clampedLevel === 0 && ownsFullColorGroup(game, prop.ownerId, tile)) {
      return Math.round(baseRent * 1.5);
    }
    return baseRent;
  }

  if (tile.kind === 'station') {
    const ownedStations = BANK_TILES.filter(
      (t) =>
        t.kind === 'station' &&
        game.properties[String(t.index)]?.ownerId === prop.ownerId &&
        !game.properties[String(t.index)]?.mortgaged,
    ).length;
    return BANK_STATION_RENTS[
      Math.max(0, Math.min(BANK_STATION_RENTS.length - 1, ownedStations - 1))
    ];
  }

  if (tile.kind === 'utility') {
    const ownedUtilities = BANK_TILES.filter(
      (t) =>
        t.kind === 'utility' &&
        game.properties[String(t.index)]?.ownerId === prop.ownerId &&
        !game.properties[String(t.index)]?.mortgaged,
    ).length;
    const multiplier = ownedUtilities >= 2 ? 14 : 6;
    return Math.max(20, diceSum * multiplier);
  }

  return 0;
}

export type BuildBlockedReason = 'max' | 'monopoly' | 'uneven' | 'cash' | 'frozen' | null;

export function getBuildBlockedReason(
  game: BankGameState,
  playerId: string,
  tileIndex: number,
): BuildBlockedReason {
  const tile = getBankTile(tileIndex);
  if (tile.kind !== 'city' || !tile.colorGroup || !tile.houseCost) return 'monopoly';
  const prop = game.properties[String(tileIndex)];
  if (!prop || prop.ownerId !== playerId) return 'monopoly';
  if (prop.mortgaged) return 'frozen';
  if (prop.level >= 4) return 'max';
  if (!ownsFullColorGroup(game, playerId, tile)) return 'monopoly';

  // Official even-building rule: must build house-by-house across the whole color group
  const indices = getGroupTileIndices(tile.colorGroup);
  const minLevel = Math.min(
    ...indices.map((idx) => game.properties[String(idx)]?.level ?? 0),
  );
  if (prop.level > minLevel) return 'uneven';

  if ((game.cash[playerId] ?? 0) < tile.houseCost) return 'cash';
  return null;
}

export function canBuildOnTile(
  game: BankGameState,
  playerId: string,
  tileIndex: number,
): boolean {
  return getBuildBlockedReason(game, playerId, tileIndex) === null;
}

export function canSellBuildingOnTile(
  game: BankGameState,
  playerId: string,
  tileIndex: number,
): boolean {
  const tile = getBankTile(tileIndex);
  if (tile.kind !== 'city' || !tile.colorGroup || !tile.houseCost) return false;
  const prop = game.properties[String(tileIndex)];
  if (!prop || prop.ownerId !== playerId || prop.level <= 0) return false;

  // Official even-selling rule: must sell from the highest-developed properties in the group first
  const indices = getGroupTileIndices(tile.colorGroup);
  const maxLevel = Math.max(
    ...indices.map((idx) => game.properties[String(idx)]?.level ?? 0),
  );
  return prop.level >= maxLevel;
}

export function getBuildingSellValue(tile: BankTileDefinition): number {
  return Math.round((tile.houseCost ?? 0) * 0.5);
}

export function canFreezeTile(
  game: BankGameState,
  playerId: string,
  tileIndex: number,
): boolean {
  const prop = game.properties[String(tileIndex)];
  if (!prop || prop.ownerId !== playerId || prop.mortgaged) return false;
  const tile = getBankTile(tileIndex);
  if (!tile.price) return false;
  return !hasBuildingsInColorGroup(game, tile);
}

export function canTradeTile(
  game: BankGameState,
  playerId: string,
  tileIndex: number,
): boolean {
  const prop = game.properties[String(tileIndex)];
  if (!prop || prop.ownerId !== playerId) return false;
  const tile = getBankTile(tileIndex);
  if (!isBuyableTile(tile)) return false;
  return !hasBuildingsInColorGroup(game, tile);
}

export function getMortgageValue(tile: BankTileDefinition): number {
  return Math.round((tile.price ?? 0) * 0.5);
}

export function getUnmortgageCost(tile: BankTileDefinition): number {
  return Math.round((tile.price ?? 0) * 0.55);
}

export function computeBankNetWorth(game: BankGameState, playerId: string): number {
  if (game.bankruptIds[playerId]) return -1;
  let total = game.cash[playerId] ?? 0;
  for (const [idxStr, prop] of Object.entries(game.properties ?? {})) {
    if (prop.ownerId !== playerId) continue;
    const tile = getBankTile(Number(idxStr));
    const baseValue = prop.mortgaged
      ? Math.round((tile.price ?? 0) * 0.45)
      : (tile.price ?? 0);
    const buildValue = (prop.level || 0) * (tile.houseCost ?? 0);
    total += baseValue + buildValue;
  }
  return total;
}

function checkGameVictory(
  room: RoomState,
  game: BankGameState,
  now: number,
): {
  bankGame: BankGameState;
  scores: Record<string, number>;
} {
  const active = getActiveBankTurnOrder(room, game);
  const reachedTurnCap = game.maxTurns > 0 && game.turnCount >= game.maxTurns;

  if (active.length <= 1 || reachedTurnCap) {
    let winnerId: string | null = active[0] ?? null;
    if (active.length > 1) {
      const sorted = [...active].sort(
        (a, b) => computeBankNetWorth(game, b) - computeBankNetWorth(game, a),
      );
      winnerId = sorted[0] ?? null;
    }

    const nextScores: Record<string, number> = { ...(room.scores ?? {}) };
    if (winnerId) {
      nextScores[winnerId] = (nextScores[winnerId] ?? 0) + 5;
    }

    const winnerName = winnerId ? room.players[winnerId]?.name ?? 'لاعب' : '';
    const finishText = reachedTurnCap
      ? `انتهت الأدوار! ${winnerName} يتوّج بأعلى ثروة في بنك الحظ 🏆`
      : `${winnerName} هو المليونير الوحيد الصامد ويفوز ببنك الحظ 🏆`;

    return {
      bankGame: {
        ...game,
        phase: 'finished',
        winnerId,
        pendingTrade: null,
        eventsLog: appendLog(game.eventsLog, finishText, 'good', now),
      },
      scores: nextScores,
    };
  }

  return {
    bankGame: game,
    scores: { ...(room.scores ?? {}) },
  };
}

export function createBankGamePatch(
  room: RoomState,
  customSettings?: BankSettings,
): {
  bankGame: BankGameState;
  bankSettings: BankSettings;
} {
  const settings: BankSettings = {
    ...DEFAULT_BANK_SETTINGS,
    ...(room.bankSettings ?? {}),
    ...(customSettings ?? {}),
  };

  const rawPlayers = Object.values(room.players ?? {});
  for (let i = rawPlayers.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rawPlayers[i], rawPlayers[j]] = [rawPlayers[j], rawPlayers[i]];
  }
  const playerList = rawPlayers.slice(0, BANK_MAX_PLAYERS);

  const turnOrder = playerList.map((p) => p.id);
  const positions: Record<string, number> = {};
  const cash: Record<string, number> = {};
  const jailTurns: Record<string, number> = {};
  const bankruptIds: Record<string, boolean> = {};

  for (const id of turnOrder) {
    positions[id] = 0;
    cash[id] = settings.startingCash;
    jailTurns[id] = 0;
    bankruptIds[id] = false;
  }

  const now = Date.now();
  return {
    bankSettings: settings,
    bankGame: {
      phase: 'playing',
      startingCash: settings.startingCash,
      maxTurns: settings.maxTurns,
      turnOrder,
      currentTurnIndex: 0,
      turnStage: 'roll',
      positions,
      cash,
      jailTurns,
      bankruptIds,
      properties: {},
      parkingPot: 100,
      consecutiveDoubles: 0,
      hasPendingExtraRoll: false,
      debtCreditorId: null,
      pendingTrade: null,
      lastMove: null,
      eventsLog: [
        {
          id: `bl_start_${now}`,
          text: `بدأت جولة بنك الحظ برصيد ${settings.startingCash} لكل لاعب!`,
          tone: 'neutral',
          timestamp: now,
        },
      ],
      winnerId: null,
      turnCount: 0,
      startedAt: now,
    },
  };
}

function resolveTileLanding(
  room: RoomState,
  game: BankGameState,
  playerId: string,
  tileIndex: number,
  diceSum: number,
  depth = 0,
): {
  positions: Record<string, number>;
  cash: Record<string, number>;
  jailTurns: Record<string, number>;
  parkingPot: number;
  sentToJail: boolean;
  passedStart: boolean;
  debtCreditorId: string | null;
  cardDrawn: BankCardSnapshot | null;
  summary: string;
  tone: 'neutral' | 'good' | 'bad' | 'card';
} {
  const playerName = room.players[playerId]?.name ?? 'لاعب';
  const tile = getBankTile(tileIndex);
  const positions = { ...game.positions, [playerId]: tileIndex };
  const cash = { ...game.cash };
  const jailTurns = { ...game.jailTurns };
  let parkingPot = game.parkingPot ?? 0;
  let sentToJail = false;
  let passedStart = false;
  let debtCreditorId: string | null = null;
  let cardDrawn: BankCardSnapshot | null = null;
  let summary = `${playerName} وصل إلى ${tile.name}`;
  let tone: 'neutral' | 'good' | 'bad' | 'card' = 'neutral';

  if (tile.kind === 'start') {
    cash[playerId] = (cash[playerId] ?? 0) + 100;
    summary = `${playerName} هبط مباشرة على البداية وحصل على مكافأة إضافية +١٠٠!`;
    tone = 'good';
  } else if (tile.kind === 'parking') {
    if (parkingPot > 0) {
      cash[playerId] = (cash[playerId] ?? 0) + parkingPot;
      summary = `${playerName} استراح في الاستراحة المجانية وربح صندوق الضرائب (+${parkingPot})!`;
      parkingPot = 0;
      tone = 'good';
    } else {
      summary = `${playerName} أخذ قسطاً من الراحة في الاستراحة المجانية.`;
      tone = 'neutral';
    }
  } else if (tile.kind === 'tax') {
    const amount = tile.taxAmount ?? 150;
    cash[playerId] = (cash[playerId] ?? 0) - amount;
    parkingPot += amount;
    summary = `${playerName} دفع ${tile.name} بقيمة ${amount} (تُضاف لصندوق الاستراحة).`;
    tone = 'bad';
  } else if (tile.kind === 'goto-jail') {
    positions[playerId] = BANK_JAIL_TILE;
    jailTurns[playerId] = BANK_JAIL_MAX_TURNS;
    sentToJail = true;
    summary = `${playerName} دخل السجن مباشرة! ادفع كفالة ${BANK_JAIL_BAIL} أو حاول رمي دبل خلال ٣ أدوار.`;
    tone = 'bad';
  } else if (tile.kind === 'jail') {
    summary = `${playerName} في زيارة عابرة للسجن.`;
    tone = 'neutral';
  } else if (isBuyableTile(tile)) {
    const prop = game.properties[String(tileIndex)];
    if (!prop) {
      summary = `${tile.name} متاحة للشراء مقابل ${tile.price}!`;
      tone = 'neutral';
    } else if (prop.ownerId === playerId) {
      summary = `${playerName} يزور ممتلكاته في ${tile.name}.`;
      tone = 'good';
    } else if (prop.mortgaged) {
      summary = `${tile.name} مجمّد مؤقتاً لدى البنك — لا يوجد إيجار!`;
      tone = 'neutral';
    } else {
      const ownerActive = !game.bankruptIds[prop.ownerId] && Boolean(room.players[prop.ownerId]);
      if (ownerActive) {
        const rent = computeTileRent(game, tileIndex, diceSum);
        const ownerName = room.players[prop.ownerId]?.name ?? 'المالك';
        cash[playerId] = (cash[playerId] ?? 0) - rent;
        cash[prop.ownerId] = (cash[prop.ownerId] ?? 0) + rent;
        if ((cash[playerId] ?? 0) < 0) {
          debtCreditorId = prop.ownerId;
        }
        summary = `${playerName} دفع إيجار ${rent} إلى ${ownerName} مقابل ${tile.name}.`;
        tone = 'bad';
      } else {
        summary = `${playerName} مرّ على ${tile.name} بدون إيجار.`;
      }
    }
  } else if ((tile.kind === 'chance' || tile.kind === 'chest') && depth < 1) {
    const deck: BankCardDefinition[] =
      tile.kind === 'chance' ? BANK_CHANCE_CARDS : BANK_CHEST_CARDS;
    const card = deck[Math.floor(Math.random() * deck.length)];
    cardDrawn = {
      deck: card.deck,
      title: card.title,
      description: card.description,
    };
    tone = 'card';

    if (card.effect.type === 'cash') {
      const amt = card.effect.amount;
      cardDrawn.deltaCash = amt;
      cash[playerId] = (cash[playerId] ?? 0) + amt;
      if (amt < 0) {
        parkingPot += Math.abs(amt);
      }
      summary = `${card.title}: ${card.description}`;
      tone = amt >= 0 ? 'good' : 'bad';
    } else if (card.effect.type === 'collect-from-all') {
      const others = getActiveBankTurnOrder(room, game).filter((id) => id !== playerId);
      const total = others.length * card.effect.amount;
      for (const oid of others) {
        cash[oid] = (cash[oid] ?? 0) - card.effect.amount;
      }
      cash[playerId] = (cash[playerId] ?? 0) + total;
      cardDrawn.deltaCash = total;
      summary = `${card.title}: جمع ${playerName} مبلغ ${total} من اللاعبين!`;
      tone = 'good';
    } else if (card.effect.type === 'pay-all') {
      const others = getActiveBankTurnOrder(room, game).filter((id) => id !== playerId);
      const total = others.length * card.effect.amount;
      for (const oid of others) {
        cash[oid] = (cash[oid] ?? 0) + card.effect.amount;
      }
      cash[playerId] = (cash[playerId] ?? 0) - total;
      cardDrawn.deltaCash = -total;
      summary = `${card.title}: دفع ${playerName} إجمالي ${total} للاعبين.`;
      tone = 'bad';
    } else if (card.effect.type === 'go-to-jail') {
      positions[playerId] = BANK_JAIL_TILE;
      jailTurns[playerId] = BANK_JAIL_MAX_TURNS;
      sentToJail = true;
      summary = `${card.title}: توجه ${playerName} إلى السجن!`;
      tone = 'bad';
    } else if (card.effect.type === 'move-to' || card.effect.type === 'move-steps') {
      const targetTile =
        card.effect.type === 'move-to'
          ? card.effect.tileIndex
          : (tileIndex + card.effect.steps + BANK_BOARD_SIZE) % BANK_BOARD_SIZE;
      if (
        card.effect.type === 'move-to' &&
        card.effect.collectStartBonus &&
        (targetTile <= tileIndex || targetTile === 0)
      ) {
        cash[playerId] = (cash[playerId] ?? 0) + BANK_START_BONUS;
        passedStart = true;
      }
      const nextGameSnapshot: BankGameState = {
        ...game,
        positions,
        cash,
        jailTurns,
        parkingPot,
      };
      const follow = resolveTileLanding(
        room,
        nextGameSnapshot,
        playerId,
        targetTile,
        diceSum,
        depth + 1,
      );
      return {
        ...follow,
        passedStart: passedStart || follow.passedStart,
        cardDrawn,
        summary: `${card.title} — ${follow.summary}`,
      };
    }
  }

  return {
    positions,
    cash,
    jailTurns,
    parkingPot,
    sentToJail,
    passedStart,
    debtCreditorId,
    cardDrawn,
    summary,
    tone,
  };
}

export function applyBankPayBail(
  room: RoomState,
  game: BankGameState,
  actorId: string,
): BankGameState {
  if (game.phase !== 'playing' || game.turnStage !== 'roll') return game;
  const activeId = getActiveBankTurnPlayerId(room, game);
  if (!activeId || activeId !== actorId) return game;
  if ((game.jailTurns[actorId] ?? 0) <= 0) return game;
  if ((game.cash[actorId] ?? 0) < BANK_JAIL_BAIL) return game;

  const now = Date.now();
  const playerName = room.players[actorId]?.name ?? 'لاعب';
  return {
    ...game,
    cash: {
      ...game.cash,
      [actorId]: (game.cash[actorId] ?? 0) - BANK_JAIL_BAIL,
    },
    jailTurns: {
      ...game.jailTurns,
      [actorId]: 0,
    },
    parkingPot: (game.parkingPot ?? 0) + BANK_JAIL_BAIL,
    eventsLog: appendLog(
      game.eventsLog,
      `${playerName} دفع كفالة ${BANK_JAIL_BAIL} وخرج من السجن!`,
      'neutral',
      now,
    ),
  };
}

export function applyBankRoll(
  room: RoomState,
  game: BankGameState,
  actorId: string,
): {
  bankGame: BankGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'playing' || game.turnStage !== 'roll') {
    return { bankGame: game, scores: { ...(room.scores ?? {}) } };
  }
  const activeId = getActiveBankTurnPlayerId(room, game);
  if (!activeId || activeId !== actorId) {
    return { bankGame: game, scores: { ...(room.scores ?? {}) } };
  }

  // Must resolve any pre-existing negative cash before rolling
  if ((game.cash[actorId] ?? 0) < 0) {
    return { bankGame: game, scores: { ...(room.scores ?? {}) } };
  }

  const now = Date.now();
  const playerName = room.players[actorId]?.name ?? 'لاعب';
  const d1 = rollDie();
  const d2 = rollDie();
  const diceSum = d1 + d2;
  const isDoubles = d1 === d2;
  const fromTile = game.positions[actorId] ?? 0;
  const currentJailTurns = game.jailTurns[actorId] ?? 0;
  const inJail = currentJailTurns > 0;

  // Handle jailed player roll (official: max 3 attempts; 3rd failure pays bail 50 and moves!)
  if (inJail) {
    if (isDoubles) {
      const freedGame: BankGameState = {
        ...game,
        jailTurns: { ...game.jailTurns, [actorId]: 0 },
      };
      const rawNext = fromTile + diceSum;
      const toTile = rawNext % BANK_BOARD_SIZE;
      const landed = resolveTileLanding(room, freedGame, actorId, toTile, diceSum);
      const summary = `حرية! ${playerName} رمى (${d1}+${d2}) دبل متطابق وخرج من السجن! ${landed.summary}`;
      return {
        bankGame: {
          ...freedGame,
          turnStage: 'action',
          positions: landed.positions,
          cash: landed.cash,
          jailTurns: landed.jailTurns,
          parkingPot: landed.parkingPot,
          consecutiveDoubles: 0,
          hasPendingExtraRoll: false,
          debtCreditorId:
            (landed.cash[actorId] ?? 0) < 0 ? landed.debtCreditorId : null,
          lastMove: {
            id: `bm_${now}_${Math.random().toString(36).slice(2, 6)}`,
            playerId: actorId,
            dice: [d1, d2],
            fromTile,
            toTile: landed.positions[actorId] ?? toTile,
            passedStart: landed.passedStart,
            isDoubles: true,
            sentToJail: landed.sentToJail,
            cardDrawn: landed.cardDrawn,
            summary,
            tone: 'good',
            timestamp: now,
          },
          eventsLog: appendLog(game.eventsLog, summary, 'good', now),
        },
        scores: { ...(room.scores ?? {}) },
      };
    }

    if (currentJailTurns > 1) {
      const remaining = currentJailTurns - 1;
      const summary = `${playerName} رمى (${d1}+${d2}) ولم يحصل على دبل — تبقّت ${remaining} محاولة في السجن.`;
      return {
        bankGame: {
          ...game,
          turnStage: 'action',
          jailTurns: { ...game.jailTurns, [actorId]: remaining },
          consecutiveDoubles: 0,
          hasPendingExtraRoll: false,
          lastMove: {
            id: `bm_${now}_${Math.random().toString(36).slice(2, 6)}`,
            playerId: actorId,
            dice: [d1, d2],
            fromTile,
            toTile: fromTile,
            passedStart: false,
            isDoubles: false,
            sentToJail: false,
            cardDrawn: null,
            summary,
            tone: 'neutral',
            timestamp: now,
          },
          eventsLog: appendLog(game.eventsLog, summary, 'neutral', now),
        },
        scores: { ...(room.scores ?? {}) },
      };
    }

    // 3rd failed attempt in jail: mandatory bail (50) & move by dice roll!
    const rawNext = fromTile + diceSum;
    const passedStart = rawNext >= BANK_BOARD_SIZE;
    const toTile = rawNext % BANK_BOARD_SIZE;
    const postBailCash = {
      ...game.cash,
      [actorId]:
        (game.cash[actorId] ?? 0) -
        BANK_JAIL_BAIL +
        (passedStart ? BANK_START_BONUS : 0),
    };
    const freedGame: BankGameState = {
      ...game,
      cash: postBailCash,
      jailTurns: { ...game.jailTurns, [actorId]: 0 },
      parkingPot: (game.parkingPot ?? 0) + BANK_JAIL_BAIL,
      positions: { ...game.positions, [actorId]: toTile },
    };
    const landed = resolveTileLanding(room, freedGame, actorId, toTile, diceSum);
    const summary = `انتهت محاولات السجن (${d1}+${d2})! دفع ${playerName} كفالة ${BANK_JAIL_BAIL} وتحرك. ${landed.summary}`;
    return {
      bankGame: {
        ...freedGame,
        turnStage: 'action',
        positions: landed.positions,
        cash: landed.cash,
        jailTurns: landed.jailTurns,
        parkingPot: landed.parkingPot,
        consecutiveDoubles: 0,
        hasPendingExtraRoll: false,
        debtCreditorId:
          (landed.cash[actorId] ?? 0) < 0 ? landed.debtCreditorId : null,
        lastMove: {
          id: `bm_${now}_${Math.random().toString(36).slice(2, 6)}`,
          playerId: actorId,
          dice: [d1, d2],
          fromTile,
          toTile: landed.positions[actorId] ?? toTile,
          passedStart: passedStart || landed.passedStart,
          isDoubles: false,
          sentToJail: landed.sentToJail,
          cardDrawn: landed.cardDrawn,
          summary,
          tone: landed.tone === 'good' ? 'good' : 'bad',
          timestamp: now,
        },
        eventsLog: appendLog(
          game.eventsLog,
          summary,
          landed.tone === 'good' ? 'good' : 'bad',
          now,
        ),
      },
      scores: { ...(room.scores ?? {}) },
    };
  }

  // Three consecutive doubles -> straight to jail!
  const nextDoubles = isDoubles ? (game.consecutiveDoubles ?? 0) + 1 : 0;
  if (nextDoubles >= 3) {
    const summary = `${playerName} رمى دبل ٣ مرات متتالية (${d1}+${d2}) ودخل السجن بتهمة السرعة!`;
    return {
      bankGame: {
        ...game,
        turnStage: 'action',
        positions: { ...game.positions, [actorId]: BANK_JAIL_TILE },
        jailTurns: { ...game.jailTurns, [actorId]: BANK_JAIL_MAX_TURNS },
        consecutiveDoubles: 0,
        hasPendingExtraRoll: false,
        lastMove: {
          id: `bm_${now}_${Math.random().toString(36).slice(2, 6)}`,
          playerId: actorId,
          dice: [d1, d2],
          fromTile,
          toTile: BANK_JAIL_TILE,
          passedStart: false,
          isDoubles: true,
          sentToJail: true,
          cardDrawn: null,
          summary,
          tone: 'bad',
          timestamp: now,
        },
        eventsLog: appendLog(game.eventsLog, summary, 'bad', now),
      },
      scores: { ...(room.scores ?? {}) },
    };
  }

  // Standard movement
  const rawNext = fromTile + diceSum;
  const passedStart = rawNext >= BANK_BOARD_SIZE;
  const toTile = rawNext % BANK_BOARD_SIZE;

  const preCash = { ...game.cash };
  if (passedStart) {
    preCash[actorId] = (preCash[actorId] ?? 0) + BANK_START_BONUS;
  }

  const movedGame: BankGameState = {
    ...game,
    cash: preCash,
    positions: { ...game.positions, [actorId]: toTile },
  };

  const landed = resolveTileLanding(room, movedGame, actorId, toTile, diceSum);
  const startPrefix = passedStart ? `مرّ بالبداية (+${BANK_START_BONUS})! ` : '';
  const summary = `${startPrefix}${landed.summary}`;
  const grantsExtraRoll =
    isDoubles && !landed.sentToJail && toTile !== BANK_GOTO_JAIL_TILE;

  return {
    bankGame: {
      ...movedGame,
      turnStage: 'action',
      positions: landed.positions,
      cash: landed.cash,
      jailTurns: landed.jailTurns,
      parkingPot: landed.parkingPot,
      consecutiveDoubles: grantsExtraRoll ? nextDoubles : 0,
      hasPendingExtraRoll: grantsExtraRoll,
      debtCreditorId:
        (landed.cash[actorId] ?? 0) < 0 ? landed.debtCreditorId : null,
      lastMove: {
        id: `bm_${now}_${Math.random().toString(36).slice(2, 6)}`,
        playerId: actorId,
        dice: [d1, d2],
        fromTile,
        toTile: landed.positions[actorId] ?? toTile,
        passedStart: passedStart || landed.passedStart,
        isDoubles,
        sentToJail: landed.sentToJail,
        cardDrawn: landed.cardDrawn,
        summary,
        tone: landed.tone,
        timestamp: now,
      },
      eventsLog: appendLog(game.eventsLog, summary, landed.tone, now),
    },
    scores: { ...(room.scores ?? {}) },
  };
}

export function applyBankBuyProperty(
  room: RoomState,
  game: BankGameState,
  actorId: string,
): BankGameState {
  if (game.phase !== 'playing' || game.turnStage !== 'action') return game;
  const activeId = getActiveBankTurnPlayerId(room, game);
  if (!activeId || activeId !== actorId) return game;

  const tileIndex = game.positions[actorId] ?? 0;
  const tile = getBankTile(tileIndex);
  if (!isBuyableTile(tile) || !tile.price) return game;
  if (game.properties[String(tileIndex)]) return game;
  if ((game.cash[actorId] ?? 0) < tile.price) return game;

  const now = Date.now();
  const playerName = room.players[actorId]?.name ?? 'لاعب';
  const nextProp: BankPropertyState = {
    ownerId: actorId,
    level: 0,
    mortgaged: false,
  };

  return {
    ...game,
    cash: {
      ...game.cash,
      [actorId]: (game.cash[actorId] ?? 0) - tile.price,
    },
    properties: {
      ...game.properties,
      [String(tileIndex)]: nextProp,
    },
    eventsLog: appendLog(
      game.eventsLog,
      `${playerName} اشترى ${tile.name} مقابل ${tile.price}!`,
      'good',
      now,
    ),
  };
}

export function applyBankBuildProperty(
  room: RoomState,
  game: BankGameState,
  actorId: string,
  tileIndex: number,
): BankGameState {
  if (game.phase !== 'playing') return game;
  const activeId = getActiveBankTurnPlayerId(room, game);
  if (!activeId || activeId !== actorId) return game;
  if (!canBuildOnTile(game, actorId, tileIndex)) return game;

  const tile = getBankTile(tileIndex);
  const prop = game.properties[String(tileIndex)];
  if (!prop || !tile.houseCost) return game;

  const now = Date.now();
  const nextLevel = prop.level + 1;
  const playerName = room.players[actorId]?.name ?? 'لاعب';
  const buildLabel = nextLevel === 4 ? 'فندقاً فاخراً 🏨' : `بيتاً رقم ${nextLevel} 🏠`;

  return {
    ...game,
    cash: {
      ...game.cash,
      [actorId]: (game.cash[actorId] ?? 0) - tile.houseCost,
    },
    properties: {
      ...game.properties,
      [String(tileIndex)]: {
        ...prop,
        level: nextLevel,
      },
    },
    eventsLog: appendLog(
      game.eventsLog,
      `${playerName} بنى ${buildLabel} في ${tile.name} (-${tile.houseCost}).`,
      'good',
      now,
    ),
  };
}

export function applyBankSellBuilding(
  room: RoomState,
  game: BankGameState,
  actorId: string,
  tileIndex: number,
): BankGameState {
  if (game.phase !== 'playing') return game;
  const activeId = getActiveBankTurnPlayerId(room, game);
  if (!activeId || activeId !== actorId) return game;
  if (!canSellBuildingOnTile(game, actorId, tileIndex)) return game;

  const tile = getBankTile(tileIndex);
  const prop = game.properties[String(tileIndex)];
  if (!prop || !tile.houseCost) return game;

  const now = Date.now();
  const refund = getBuildingSellValue(tile);
  const nextLevel = prop.level - 1;
  const nextCashVal = (game.cash[actorId] ?? 0) + refund;
  const playerName = room.players[actorId]?.name ?? 'لاعب';
  const soldLabel = prop.level >= 4 ? 'الفندق' : 'بيتاً';

  return {
    ...game,
    cash: {
      ...game.cash,
      [actorId]: nextCashVal,
    },
    debtCreditorId: nextCashVal >= 0 ? null : game.debtCreditorId ?? null,
    properties: {
      ...game.properties,
      [String(tileIndex)]: {
        ...prop,
        level: nextLevel,
      },
    },
    eventsLog: appendLog(
      game.eventsLog,
      `${playerName} باع ${soldLabel} في ${tile.name} واسترد +${refund}.`,
      'neutral',
      now,
    ),
  };
}

export function applyBankToggleMortgage(
  room: RoomState,
  game: BankGameState,
  actorId: string,
  tileIndex: number,
): BankGameState {
  if (game.phase !== 'playing') return game;
  const activeId = getActiveBankTurnPlayerId(room, game);
  if (!activeId || activeId !== actorId) return game;

  const prop = game.properties[String(tileIndex)];
  if (!prop || prop.ownerId !== actorId) return game;
  const tile = getBankTile(tileIndex);
  if (!tile.price) return game;

  const now = Date.now();
  const playerName = room.players[actorId]?.name ?? 'لاعب';

  if (!prop.mortgaged) {
    // Official rule: must sell all buildings in the color group before freezing a property
    if (hasBuildingsInColorGroup(game, tile)) return game;

    const freezeCredit = getMortgageValue(tile);
    const nextCashVal = (game.cash[actorId] ?? 0) + freezeCredit;
    return {
      ...game,
      cash: {
        ...game.cash,
        [actorId]: nextCashVal,
      },
      debtCreditorId: nextCashVal >= 0 ? null : game.debtCreditorId ?? null,
      properties: {
        ...game.properties,
        [String(tileIndex)]: {
          ...prop,
          mortgaged: true,
        },
      },
      eventsLog: appendLog(
        game.eventsLog,
        `${playerName} جمّد ${tile.name} (تسليم مؤقت للبنك) واستلم +${freezeCredit}.`,
        'neutral',
        now,
      ),
    };
  } else {
    const cost = getUnmortgageCost(tile);
    if ((game.cash[actorId] ?? 0) < cost) return game;
    return {
      ...game,
      cash: {
        ...game.cash,
        [actorId]: (game.cash[actorId] ?? 0) - cost,
      },
      properties: {
        ...game.properties,
        [String(tileIndex)]: {
          ...prop,
          mortgaged: false,
        },
      },
      eventsLog: appendLog(
        game.eventsLog,
        `${playerName} استرد ${tile.name} من البنك مقابل ${cost}.`,
        'good',
        now,
      ),
    };
  }
}

export interface ProposeTradeInput {
  toPlayerId: string;
  offerCash: number;
  requestCash: number;
  offerPropertyIndices: number[];
  requestPropertyIndices: number[];
}

export function applyBankProposeTrade(
  room: RoomState,
  game: BankGameState,
  actorId: string,
  input: ProposeTradeInput,
): BankGameState {
  if (game.phase !== 'playing') return game;
  if (game.pendingTrade) return game;
  if (game.bankruptIds[actorId] || !room.players[actorId]) return game;

  const toPlayerId = input.toPlayerId;
  if (!toPlayerId || toPlayerId === actorId) return game;
  if (game.bankruptIds[toPlayerId] || !room.players[toPlayerId]) return game;

  const offerCash = Math.max(0, Math.floor(input.offerCash || 0));
  const requestCash = Math.max(0, Math.floor(input.requestCash || 0));
  if (offerCash > Math.max(0, game.cash[actorId] ?? 0)) return game;
  if (requestCash > Math.max(0, game.cash[toPlayerId] ?? 0)) return game;

  const offerProps = Array.from(new Set(input.offerPropertyIndices ?? [])).filter((idx) =>
    canTradeTile(game, actorId, idx),
  );
  const requestProps = Array.from(new Set(input.requestPropertyIndices ?? [])).filter(
    (idx) => canTradeTile(game, toPlayerId, idx),
  );

  if (
    offerCash === 0 &&
    requestCash === 0 &&
    offerProps.length === 0 &&
    requestProps.length === 0
  ) {
    return game;
  }

  const now = Date.now();
  const fromName = room.players[actorId]?.name ?? 'لاعب';
  const toName = room.players[toPlayerId]?.name ?? 'لاعب';

  const trade: BankTradeOffer = {
    id: `bt_${now}_${Math.random().toString(36).slice(2, 6)}`,
    fromPlayerId: actorId,
    toPlayerId,
    offerCash,
    requestCash,
    offerPropertyIndices: offerProps,
    requestPropertyIndices: requestProps,
    createdAt: now,
  };

  return {
    ...game,
    pendingTrade: trade,
    eventsLog: appendLog(
      game.eventsLog,
      `عرض ${fromName} صفقة تبادل على ${toName}.`,
      'card',
      now,
    ),
  };
}

export function applyBankRespondTrade(
  room: RoomState,
  game: BankGameState,
  actorId: string,
  accept: boolean,
): BankGameState {
  if (game.phase !== 'playing' || !game.pendingTrade) return game;
  const trade = game.pendingTrade;
  if (trade.toPlayerId !== actorId) return game;

  const now = Date.now();
  const fromName = room.players[trade.fromPlayerId]?.name ?? 'لاعب';
  const toName = room.players[trade.toPlayerId]?.name ?? 'لاعب';

  if (!accept) {
    return {
      ...game,
      pendingTrade: null,
      eventsLog: appendLog(
        game.eventsLog,
        `رفض ${toName} عرض الصفقة من ${fromName}.`,
        'neutral',
        now,
      ),
    };
  }

  // Re-validate all trade conditions atomically
  const fromCash = game.cash[trade.fromPlayerId] ?? 0;
  const toCash = game.cash[trade.toPlayerId] ?? 0;
  const validCash = fromCash >= trade.offerCash && toCash >= trade.requestCash;
  const validOfferProps = trade.offerPropertyIndices.every((idx) =>
    canTradeTile(game, trade.fromPlayerId, idx),
  );
  const validRequestProps = trade.requestPropertyIndices.every((idx) =>
    canTradeTile(game, trade.toPlayerId, idx),
  );

  if (
    !validCash ||
    !validOfferProps ||
    !validRequestProps ||
    game.bankruptIds[trade.fromPlayerId] ||
    game.bankruptIds[trade.toPlayerId]
  ) {
    return {
      ...game,
      pendingTrade: null,
      eventsLog: appendLog(
        game.eventsLog,
        `تعذر إتمام الصفقة بين ${fromName} و${toName} لتغير الأرصدة أو العقارات.`,
        'bad',
        now,
      ),
    };
  }

  const nextCash = {
    ...game.cash,
    [trade.fromPlayerId]: fromCash - trade.offerCash + trade.requestCash,
    [trade.toPlayerId]: toCash - trade.requestCash + trade.offerCash,
  };

  const nextProps = { ...game.properties };
  for (const idx of trade.offerPropertyIndices) {
    const existing = nextProps[String(idx)];
    if (existing) {
      nextProps[String(idx)] = { ...existing, ownerId: trade.toPlayerId };
    }
  }
  for (const idx of trade.requestPropertyIndices) {
    const existing = nextProps[String(idx)];
    if (existing) {
      nextProps[String(idx)] = { ...existing, ownerId: trade.fromPlayerId };
    }
  }

  const activeId = getActiveBankTurnPlayerId(room, game);
  const nextDebtCreditor =
    activeId && (nextCash[activeId] ?? 0) >= 0 ? null : game.debtCreditorId ?? null;

  return {
    ...game,
    cash: nextCash,
    properties: nextProps,
    pendingTrade: null,
    debtCreditorId: nextDebtCreditor,
    eventsLog: appendLog(
      game.eventsLog,
      `تمّت الصفقة! تبادل ${fromName} و${toName} بنجاح 🤝`,
      'good',
      now,
    ),
  };
}

export function applyBankCancelTrade(
  room: RoomState,
  game: BankGameState,
  actorId: string,
): BankGameState {
  if (game.phase !== 'playing' || !game.pendingTrade) return game;
  if (game.pendingTrade.fromPlayerId !== actorId) return game;

  const now = Date.now();
  const fromName = room.players[actorId]?.name ?? 'لاعب';
  return {
    ...game,
    pendingTrade: null,
    eventsLog: appendLog(
      game.eventsLog,
      `سحب ${fromName} عرض الصفقة.`,
      'neutral',
      now,
    ),
  };
}

/** Smart Bot Trade Evaluation */
export function evaluateBotTradeDecision(
  _room: RoomState,
  game: BankGameState,
  trade: BankTradeOffer,
  difficulty: BotDifficulty,
): boolean {
  const botId = trade.toPlayerId;
  const opponentId = trade.fromPlayerId;
  const botCash = game.cash[botId] ?? 0;

  if (botCash < trade.requestCash) return false;

  const scoreReceivedProperty = (tileIdx: number): number => {
    const tile = getBankTile(tileIdx);
    const prop = game.properties[String(tileIdx)];
    const base = (tile.price ?? 0) * (prop?.mortgaged ? 0.5 : 1);
    let bonus = 0;

    if (tile.kind === 'city' && tile.colorGroup) {
      const groupIndices = getGroupTileIndices(tile.colorGroup);
      const botOwnedCount = groupIndices.filter(
        (idx) =>
          game.properties[String(idx)]?.ownerId === botId ||
          trade.offerPropertyIndices.includes(idx),
      ).length;
      if (botOwnedCount === groupIndices.length) {
        bonus += (tile.price ?? 0) * (difficulty === 'hard' ? 1.35 : 1.05);
      } else if (botOwnedCount >= groupIndices.length - 1) {
        bonus += (tile.price ?? 0) * 0.25;
      }
    } else if (tile.kind === 'station' || tile.kind === 'utility') {
      bonus += 45;
    }

    return base + bonus;
  };

  const scoreGivenProperty = (tileIdx: number): number => {
    const tile = getBankTile(tileIdx);
    const prop = game.properties[String(tileIdx)];
    const base = (tile.price ?? 0) * (prop?.mortgaged ? 0.5 : 1);
    let penalty = 0;

    if (tile.kind === 'city' && tile.colorGroup) {
      const groupIndices = getGroupTileIndices(tile.colorGroup);
      // Would bot break its own monopoly?
      const botHadMonopoly = groupIndices.every(
        (idx) => game.properties[String(idx)]?.ownerId === botId,
      );
      if (botHadMonopoly) {
        penalty += (tile.price ?? 0) * 1.9;
      }
      // Would opponent complete a monopoly?
      const oppOwnedAfter = groupIndices.filter(
        (idx) =>
          game.properties[String(idx)]?.ownerId === opponentId ||
          trade.requestPropertyIndices.includes(idx),
      ).length;
      if (oppOwnedAfter === groupIndices.length) {
        penalty +=
          (tile.price ?? 0) *
          (difficulty === 'hard' ? 1.4 : difficulty === 'medium' ? 0.95 : 0.35);
      }
    }

    return base + penalty;
  };

  let receivedValue = trade.offerCash;
  for (const idx of trade.offerPropertyIndices) {
    receivedValue += scoreReceivedProperty(idx);
  }

  let givenValue = trade.requestCash;
  for (const idx of trade.requestPropertyIndices) {
    givenValue += scoreGivenProperty(idx);
  }

  // Liquidity penalty if bot spends almost all cash without getting a monopoly
  if (trade.requestCash > 0 && botCash - trade.requestCash < 100) {
    givenValue += 90;
  }

  const net = receivedValue - givenValue;
  const threshold = difficulty === 'hard' ? 25 : difficulty === 'medium' ? -15 : -70;
  return net >= threshold;
}

export function applyBankEndTurn(
  room: RoomState,
  game: BankGameState,
  actorId: string,
): {
  bankGame: BankGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'playing' || game.turnStage !== 'action') {
    return { bankGame: game, scores: { ...(room.scores ?? {}) } };
  }
  const activeId = getActiveBankTurnPlayerId(room, game);
  if (!activeId || activeId !== actorId) {
    return { bankGame: game, scores: { ...(room.scores ?? {}) } };
  }

  // Cannot end turn while cash is negative (must sell buildings, freeze properties, trade, or declare bankruptcy)
  if ((game.cash[actorId] ?? 0) < 0) {
    return { bankGame: game, scores: { ...(room.scores ?? {}) } };
  }

  const now = Date.now();

  // If player rolled doubles and wasn't jailed, grant extra roll!
  if (game.hasPendingExtraRoll) {
    return {
      bankGame: {
        ...game,
        turnStage: 'roll',
        hasPendingExtraRoll: false,
      },
      scores: { ...(room.scores ?? {}) },
    };
  }

  const activeOrder = getActiveBankTurnOrder(room, game);
  const currentPos = activeOrder.indexOf(actorId);
  const nextPlayerId =
    activeOrder[(currentPos + 1) % Math.max(1, activeOrder.length)] ?? activeOrder[0];
  const nextTurnIndex = Math.max(0, game.turnOrder.indexOf(nextPlayerId));

  const advanced: BankGameState = {
    ...game,
    currentTurnIndex: nextTurnIndex,
    turnStage: 'roll',
    consecutiveDoubles: 0,
    hasPendingExtraRoll: false,
    debtCreditorId: null,
    turnCount: (game.turnCount ?? 0) + 1,
  };

  return checkGameVictory(room, advanced, now);
}

export function applyBankBankruptcy(
  room: RoomState,
  game: BankGameState,
  actorId: string,
): {
  bankGame: BankGameState;
  scores: Record<string, number>;
} {
  if (game.phase !== 'playing') {
    return { bankGame: game, scores: { ...(room.scores ?? {}) } };
  }
  const activeId = getActiveBankTurnPlayerId(room, game);
  if (!activeId || activeId !== actorId) {
    return { bankGame: game, scores: { ...(room.scores ?? {}) } };
  }

  const now = Date.now();
  const playerName = room.players[actorId]?.name ?? 'لاعب';

  // Determine next player in turn order BEFORE marking bankrupt
  const preOrder = getActiveBankTurnOrder(room, game);
  const actorOrderPos = preOrder.indexOf(actorId);
  const afterOrder = preOrder.filter((id) => id !== actorId);
  const nextPlayerId =
    afterOrder.length > 0
      ? preOrder
          .slice(actorOrderPos + 1)
          .concat(preOrder.slice(0, Math.max(0, actorOrderPos)))
          .find((id) => id !== actorId) ?? afterOrder[0]
      : undefined;

  const creditorId =
    game.debtCreditorId &&
    game.debtCreditorId !== actorId &&
    !game.bankruptIds[game.debtCreditorId] &&
    Boolean(room.players[game.debtCreditorId])
      ? game.debtCreditorId
      : null;

  const nextCash = { ...game.cash, [actorId]: 0 };
  const remainingProps: Record<string, BankPropertyState> = {};

  if (creditorId) {
    // Reconcile unpaid shortfall if rent was pre-credited beyond debtor's cash
    const unpaidShortfall = Math.min(0, game.cash[actorId] ?? 0);
    if (unpaidShortfall < 0) {
      nextCash[creditorId] = Math.max(
        0,
        (nextCash[creditorId] ?? 0) + unpaidShortfall,
      );
    }

    for (const [k, prop] of Object.entries(game.properties ?? {})) {
      if (prop.ownerId === actorId) {
        const tile = getBankTile(Number(k));
        if (prop.level > 0) {
          const buildingCash = prop.level * getBuildingSellValue(tile);
          nextCash[creditorId] = (nextCash[creditorId] ?? 0) + buildingCash;
        }
        remainingProps[k] = {
          ownerId: creditorId,
          level: 0,
          mortgaged: prop.mortgaged,
        };
      } else {
        remainingProps[k] = prop;
      }
    }
  } else {
    // Bank/tax/card debt -> release all owned properties back to the Bank
    for (const [k, prop] of Object.entries(game.properties ?? {})) {
      if (prop.ownerId !== actorId) {
        remainingProps[k] = prop;
      }
    }
  }

  const creditorName = creditorId ? room.players[creditorId]?.name ?? 'الدائن' : null;
  const logMsg = creditorName
    ? `أعلن ${playerName} إفلاسه وانتقلت جميع أصوله إلى ${creditorName}!`
    : `أعلن ${playerName} إفلاسه وعادت ممتلكاته إلى البنك!`;

  const nextBankruptIds = { ...game.bankruptIds, [actorId]: true };
  const clearPendingTrade =
    game.pendingTrade &&
    (game.pendingTrade.fromPlayerId === actorId ||
      game.pendingTrade.toPlayerId === actorId)
      ? null
      : game.pendingTrade ?? null;

  const tempGame: BankGameState = {
    ...game,
    cash: nextCash,
    bankruptIds: nextBankruptIds,
    properties: remainingProps,
    consecutiveDoubles: 0,
    hasPendingExtraRoll: false,
    debtCreditorId: null,
    pendingTrade: clearPendingTrade,
    eventsLog: appendLog(game.eventsLog, logMsg, 'bad', now),
  };

  const nextTurnIndex = nextPlayerId
    ? Math.max(0, game.turnOrder.indexOf(nextPlayerId))
    : 0;

  const advanced: BankGameState = {
    ...tempGame,
    currentTurnIndex: nextTurnIndex,
    turnStage: 'roll',
    turnCount: (game.turnCount ?? 0) + 1,
  };

  return checkGameVictory(room, advanced, now);
}

function liquidateBotDebt(
  room: RoomState,
  game: BankGameState,
  botId: string,
): { bankGame: BankGameState; bankrupted: boolean; scores: Record<string, number> } {
  let current = game;

  // 1. First sell buildings evenly across developed color groups
  let safety = 0;
  while ((current.cash[botId] ?? 0) < 0 && safety < 40) {
    safety++;
    const sellableTile = BANK_TILES.find((t) =>
      canSellBuildingOnTile(current, botId, t.index),
    );
    if (!sellableTile) break;
    current = applyBankSellBuilding(room, current, botId, sellableTile.index);
  }

  // 2. Then freeze (mortgage) remaining un-frozen properties
  const freezable = Object.entries(current.properties ?? {})
    .filter(([idx, p]) => p.ownerId === botId && !p.mortgaged && canFreezeTile(current, botId, Number(idx)))
    .map(([idx]) => Number(idx));

  for (const tileIdx of freezable) {
    if ((current.cash[botId] ?? 0) >= 0) break;
    current = applyBankToggleMortgage(room, current, botId, tileIdx);
  }

  if ((current.cash[botId] ?? 0) < 0) {
    const res = applyBankBankruptcy(room, current, botId);
    return { bankGame: res.bankGame, bankrupted: true, scores: res.scores };
  }

  return { bankGame: current, bankrupted: false, scores: { ...(room.scores ?? {}) } };
}

/**
 * Smart atomic single-step bot AI for Bank Al-Haz:
 * - Handles incoming pending trade offers targeting the bot
 * - In 'roll' stage: resolves debt if negative, pays bail (50) if jailed with sufficient cash, then rolls dice
 * - In 'action' stage: liquidates debt (sell buildings -> freeze properties -> bankruptcy), buys property,
 *   builds evenly on monopolies, otherwise ends turn cleanly
 */
export function applyBankBotStep(
  room: RoomState,
  game: BankGameState,
  botId: string,
  difficulty: BotDifficulty,
): {
  bankGame: BankGameState;
  scores: Record<string, number>;
} {
  let current = game;
  let scores = { ...(room.scores ?? {}) };

  // Priority 0: Respond to any incoming pending trade targeting a bot
  if (current.pendingTrade && current.pendingTrade.toPlayerId === botId) {
    const accept = evaluateBotTradeDecision(room, current, current.pendingTrade, difficulty);
    return {
      bankGame: applyBankRespondTrade(room, current, botId, accept),
      scores,
    };
  }

  if (current.turnStage === 'roll') {
    if ((current.cash[botId] ?? 0) < 0) {
      const liq = liquidateBotDebt(room, current, botId);
      current = liq.bankGame;
      scores = liq.scores;
      if (liq.bankrupted || current.phase !== 'playing') {
        return { bankGame: current, scores };
      }
    }

    const inJail = (current.jailTurns[botId] ?? 0) > 0;
    const cash = current.cash[botId] ?? 0;
    const bailThreshold = difficulty === 'hard' ? 180 : difficulty === 'medium' ? 280 : 450;
    if (inJail && cash >= bailThreshold) {
      current = applyBankPayBail(room, current, botId);
    }
    return applyBankRoll(room, current, botId);
  }

  // Action stage:
  if ((current.cash[botId] ?? 0) < 0) {
    const liq = liquidateBotDebt(room, current, botId);
    current = liq.bankGame;
    scores = liq.scores;
    if (liq.bankrupted || current.phase !== 'playing') {
      return { bankGame: current, scores };
    }
  }

  // Consider buying the current landed tile
  const tileIdx = current.positions[botId] ?? 0;
  const tile = getBankTile(tileIdx);
  const cash = current.cash[botId] ?? 0;
  if (isBuyableTile(tile) && tile.price && !current.properties[String(tileIdx)]) {
    const reserve = difficulty === 'hard' ? 120 : difficulty === 'medium' ? 200 : 320;
    const shouldBuy =
      cash >= tile.price + reserve ||
      (difficulty !== 'easy' && cash >= tile.price && Math.random() < 0.72);
    if (shouldBuy) {
      current = applyBankBuyProperty(room, current, botId);
    }
  }

  // Consider building evenly on a completed color monopoly (1 upgrade max per turn for pacing)
  const buildReserve = difficulty === 'hard' ? 220 : difficulty === 'medium' ? 350 : 550;
  const buildableTile = BANK_TILES.find(
    (t) =>
      canBuildOnTile(current, botId, t.index) &&
      (current.cash[botId] ?? 0) >= (t.houseCost ?? 0) + buildReserve,
  );
  if (buildableTile) {
    current = applyBankBuildProperty(room, current, botId, buildableTile.index);
  }

  // End turn (or trigger extra roll stage if doubles)
  const ended = applyBankEndTurn(room, current, botId);
  current = ended.bankGame;
  scores = ended.scores;

  return { bankGame: current, scores };
}

export { BANK_PARKING_TILE };
