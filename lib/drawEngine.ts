import {
  DEFAULT_DRAW_SETTINGS,
  pickThreeDrawWordOptions,
} from '../data/drawWords';
import type {
  DrawChatMessage,
  DrawGameState,
  DrawSettings,
  DrawStroke,
  Player,
  RoomState,
} from '../types/game';

export const DRAW_MIN_PLAYERS = 2;
export const DRAWER_POINTS_PER_CORRECT = 45;

export function getEffectiveDrawSettings(room: RoomState): DrawSettings {
  return {
    roundsPerPlayer:
      room.drawSettings?.roundsPerPlayer ?? DEFAULT_DRAW_SETTINGS.roundsPerPlayer,
    drawDurationSec:
      room.drawSettings?.drawDurationSec ?? DEFAULT_DRAW_SETTINGS.drawDurationSec,
    category: room.drawSettings?.category ?? DEFAULT_DRAW_SETTINGS.category,
  };
}

export function normalizeArabicWord(raw: string): string {
  return raw
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

function stripLeadingAl(word: string): string {
  return word.startsWith('ال') && word.length > 3 ? word.slice(2) : word;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

export function evaluateArabicGuess(
  guessText: string,
  secretWord: string,
): 'correct' | 'close' | 'wrong' {
  const normGuess = normalizeArabicWord(guessText);
  const normSecret = normalizeArabicWord(secretWord);
  if (!normGuess || !normSecret) return 'wrong';

  if (
    normGuess === normSecret ||
    stripLeadingAl(normGuess) === stripLeadingAl(normSecret)
  ) {
    return 'correct';
  }

  const gClean = stripLeadingAl(normGuess);
  const sClean = stripLeadingAl(normSecret);
  const dist = levenshteinDistance(gClean, sClean);
  const maxDist = sClean.length >= 6 ? 2 : 1;

  if (dist <= maxDist) {
    return 'close';
  }

  // Also flag close if guess matches one full word of a two-word phrase
  const secretParts = sClean.split(' ').filter((p) => p.length >= 3);
  if (secretParts.length > 1 && secretParts.some((part) => part === gClean)) {
    return 'close';
  }

  return 'wrong';
}

export function buildMaskedWordHint(word: string, revealFirstLetter = false): string {
  const chars = Array.from(word);
  let revealedOne = false;
  return chars
    .map((ch) => {
      if (ch === ' ') return '   ';
      if (revealFirstLetter && !revealedOne) {
        revealedOne = true;
        return ch;
      }
      return '_';
    })
    .join(' ');
}

export function countWordLetters(word: string): number {
  return Array.from(word).filter((ch) => ch !== ' ').length;
}

export function createDrawGamePatch(room: RoomState): {
  drawGame: DrawGameState;
  scores: Record<string, number>;
} {
  const players = Object.values(room.players || {});
  for (let i = players.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [players[i], players[j]] = [players[j], players[i]];
  }
  if (players.length < DRAW_MIN_PLAYERS) {
    throw new Error('تحتاج لعبة رسم وتخمين إلى لاعبين اثنين على الأقل للبدء.');
  }

  const settings = getEffectiveDrawSettings(room);
  const turnOrder: string[] = [];
  for (let r = 0; r < settings.roundsPerPlayer; r++) {
    for (const p of players) {
      turnOrder.push(p.id);
    }
  }

  const matchScores: Record<string, number> = {};
  const correctGuessesCount: Record<string, number> = {};
  const roomScores: Record<string, number> = { ...(room.scores ?? {}) };

  for (const p of players) {
    matchScores[p.id] = 0;
    correctGuessesCount[p.id] = 0;
    if (typeof roomScores[p.id] !== 'number') {
      roomScores[p.id] = 0;
    }
  }

  const options = pickThreeDrawWordOptions(settings.category, room.usedDrawWords ?? []);

  const drawGame: DrawGameState = {
    phase: 'choosing-word',
    roundsPerPlayer: settings.roundsPerPlayer,
    drawDurationSec: settings.drawDurationSec,
    category: settings.category,
    turnOrder,
    turnIndex: 0,
    drawerId: turnOrder[0],
    wordOptions: options,
    currentWord: null,
    timerEnabled: room.timerEnabled !== false,
    turnEndsAt: null,
    strokes: [],
    messages: [],
    guessedPlayerIds: {},
    turnPointsAwarded: {},
    matchScores,
    correctGuessesCount,
  };

  return {
    drawGame,
    scores: roomScores,
  };
}

export function applyChooseDrawWord(
  room: RoomState,
  game: DrawGameState,
  chosenWord: string,
): { drawGame: DrawGameState; usedDrawWords: string[] } {
  const entry =
    game.wordOptions.find((w) => w.word === chosenWord) ?? game.wordOptions[0];
  const now = Date.now();
  const drawerName = room.players[game.drawerId]?.name ?? 'الرسام';

  const startMessage: DrawChatMessage = {
    id: `sys_${now}`,
    playerId: 'system',
    playerName: 'النظام',
    text: `بدأ ${drawerName} الرسم! اكتب تخمينك في الشات.`,
    kind: 'system',
    createdAt: now,
  };

  const used = [...(room.usedDrawWords ?? []).slice(-70), entry.word];

  return {
    drawGame: {
      ...game,
      phase: 'drawing',
      currentWord: entry,
      turnEndsAt:
        game.timerEnabled !== false && room.timerEnabled !== false
          ? now + game.drawDurationSec * 1000
          : null,
      strokes: [],
      messages: [startMessage],
      guessedPlayerIds: {},
      turnPointsAwarded: {},
    },
    usedDrawWords: used,
  };
}

export function applyDrawGuess(
  room: RoomState,
  game: DrawGameState,
  playerId: string,
  rawText: string,
): {
  outcome: 'correct' | 'close' | 'guess' | 'ignored';
  drawGame: DrawGameState;
  scores: Record<string, number>;
} {
  const trimmed = rawText.trim().slice(0, 60);
  if (!trimmed || game.phase !== 'drawing' || !game.currentWord) {
    return { outcome: 'ignored', drawGame: game, scores: room.scores ?? {} };
  }

  const player = room.players[playerId];
  if (!player) {
    return { outcome: 'ignored', drawGame: game, scores: room.scores ?? {} };
  }

  // Prevent drawer from leaking the word in chat
  if (playerId === game.drawerId) {
    return { outcome: 'ignored', drawGame: game, scores: room.scores ?? {} };
  }

  const alreadyGuessed = Boolean(game.guessedPlayerIds[playerId]);
  const match = evaluateArabicGuess(trimmed, game.currentWord.word);
  const now = Date.now();

  // If player already guessed correctly, block spoiling the secret word
  if (alreadyGuessed) {
    if (match === 'correct' || match === 'close') {
      return { outcome: 'ignored', drawGame: game, scores: room.scores ?? {} };
    }
    const chatMsg: DrawChatMessage = {
      id: `m_${now}_${Math.random().toString(36).slice(2, 6)}`,
      playerId,
      playerName: player.name,
      text: trimmed,
      kind: 'guess',
      createdAt: now,
    };
    return {
      outcome: 'guess',
      drawGame: {
        ...game,
        messages: [...game.messages.slice(-49), chatMsg],
      },
      scores: room.scores ?? {},
    };
  }

  // Correct guess!
  if (match === 'correct') {
    const priorCorrectCount = Object.keys(game.guessedPlayerIds).length;
    const remainingSec = game.turnEndsAt
      ? Math.max(0, (game.turnEndsAt - now) / 1000)
      : 0;
    const speedRatio =
      game.drawDurationSec > 0
        ? Math.min(1, remainingSec / game.drawDurationSec)
        : 0;
    const orderBonus = priorCorrectCount === 0 ? 30 : priorCorrectCount === 1 ? 15 : 0;
    const rawPoints = 100 + Math.round(speedRatio * 100) + orderBonus;
    const guesserPoints = Math.round(rawPoints / 5) * 5;

    const nextGuessed = { ...game.guessedPlayerIds, [playerId]: true };
    const nextTurnPoints = {
      ...game.turnPointsAwarded,
      [playerId]: (game.turnPointsAwarded[playerId] ?? 0) + guesserPoints,
      [game.drawerId]:
        (game.turnPointsAwarded[game.drawerId] ?? 0) + DRAWER_POINTS_PER_CORRECT,
    };

    const nextMatchScores = {
      ...game.matchScores,
      [playerId]: (game.matchScores[playerId] ?? 0) + guesserPoints,
      [game.drawerId]:
        (game.matchScores[game.drawerId] ?? 0) + DRAWER_POINTS_PER_CORRECT,
    };

    const nextRoomScores = {
      ...(room.scores ?? {}),
      [playerId]: (room.scores?.[playerId] ?? 0) + guesserPoints,
      [game.drawerId]:
        (room.scores?.[game.drawerId] ?? 0) + DRAWER_POINTS_PER_CORRECT,
    };

    const nextCorrectCounts = {
      ...game.correctGuessesCount,
      [playerId]: (game.correctGuessesCount[playerId] ?? 0) + 1,
    };

    const correctMsg: DrawChatMessage = {
      id: `ok_${now}_${Math.random().toString(36).slice(2, 6)}`,
      playerId,
      playerName: player.name,
      text: `خمّن ${player.name} الكلمة الصحيحة!`,
      kind: 'correct',
      pointsEarned: guesserPoints,
      createdAt: now,
    };

    const guessersTotal = Object.keys(room.players).filter(
      (id) => id !== game.drawerId,
    ).length;
    const allGuessed =
      guessersTotal > 0 && Object.keys(nextGuessed).length >= guessersTotal;

    return {
      outcome: 'correct',
      drawGame: {
        ...game,
        phase: allGuessed ? 'turn-summary' : 'drawing',
        turnEndsAt: allGuessed ? null : game.turnEndsAt,
        guessedPlayerIds: nextGuessed,
        turnPointsAwarded: nextTurnPoints,
        matchScores: nextMatchScores,
        correctGuessesCount: nextCorrectCounts,
        messages: [...game.messages.slice(-49), correctMsg],
      },
      scores: nextRoomScores,
    };
  }

  // Close guess ("قريب جداً!") — kept strictly private to the guessing player
  // so other players in the room do not see the near-match word or spoiler hint.
  if (match === 'close') {
    return {
      outcome: 'close',
      drawGame: game,
      scores: room.scores ?? {},
    };
  }

  // Standard chat guess
  const guessMsg: DrawChatMessage = {
    id: `g_${now}_${Math.random().toString(36).slice(2, 6)}`,
    playerId,
    playerName: player.name,
    text: trimmed,
    kind: 'guess',
    createdAt: now,
  };

  return {
    outcome: 'guess',
    drawGame: {
      ...game,
      messages: [...game.messages.slice(-49), guessMsg],
    },
    scores: room.scores ?? {},
  };
}

export function applyEndDrawTurn(game: DrawGameState): DrawGameState {
  if (game.phase !== 'drawing') return game;
  return {
    ...game,
    phase: 'turn-summary',
    turnEndsAt: null,
  };
}

export function applyNextDrawTurn(
  room: RoomState,
  game: DrawGameState,
): DrawGameState {
  const activePlayerIds = new Set(Object.keys(room.players || {}));
  let nextIdx = game.turnIndex + 1;

  // Skip players who left the room mid-game
  while (
    nextIdx < game.turnOrder.length &&
    !activePlayerIds.has(game.turnOrder[nextIdx])
  ) {
    nextIdx++;
  }

  if (nextIdx >= game.turnOrder.length) {
    return {
      ...game,
      phase: 'final-results',
      turnEndsAt: null,
    };
  }

  const options = pickThreeDrawWordOptions(game.category, room.usedDrawWords ?? []);

  return {
    ...game,
    phase: 'choosing-word',
    turnIndex: nextIdx,
    drawerId: game.turnOrder[nextIdx],
    wordOptions: options,
    currentWord: null,
    turnEndsAt: null,
    strokes: [],
    messages: [],
    guessedPlayerIds: {},
    turnPointsAwarded: {},
  };
}

/** Fun geometric sketch strokes for Demo Bot drawer in Local testing mode */
export function buildDemoSketchStrokes(): DrawStroke[] {
  return [
    {
      id: 'demo_s1',
      color: '#1E293B',
      size: 6,
      points: [
        { x: 0.35, y: 0.35 },
        { x: 0.5, y: 0.22 },
        { x: 0.65, y: 0.35 },
        { x: 0.65, y: 0.68 },
        { x: 0.35, y: 0.68 },
        { x: 0.35, y: 0.35 },
      ],
    },
    {
      id: 'demo_s2',
      color: '#F59E0B',
      size: 7,
      points: [
        { x: 0.78, y: 0.22 },
        { x: 0.83, y: 0.18 },
        { x: 0.87, y: 0.24 },
        { x: 0.82, y: 0.3 },
        { x: 0.77, y: 0.25 },
      ],
    },
    {
      id: 'demo_s3',
      color: '#0284C7',
      size: 6,
      points: [
        { x: 0.46, y: 0.68 },
        { x: 0.46, y: 0.52 },
        { x: 0.54, y: 0.52 },
        { x: 0.54, y: 0.68 },
      ],
    },
  ];
}
