import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Hand,
  Layers,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trophy,
  Users,
  WifiOff,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import {
  getActiveDominoTurnPlayerId,
  getHandPipSum,
  getPlayableDominoTiles,
  getPlayableSidesForTile,
} from '../../lib/dominoEngine';
import { sound } from '../../lib/sound';
import type {
  DominoGameState,
  DominoMoveEvent,
  DominoPlacedTile,
  DominoSide,
  DominoTile,
  Player,
  RoomState,
} from '../../types/game';
import { WinnerPodium, type PodiumEntry } from '../WinnerPodium';

interface DominoGameProps {
  room: RoomState;
  game: DominoGameState;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onPlayTile: (tileId: string, side: DominoSide) => Promise<void> | void;
  onDrawTile: () => Promise<void> | void;
  onPassTurn: () => Promise<void> | void;
  onNextRound: () => Promise<void> | void;
  onRestartGame: () => Promise<void> | void;
  onReturnToLobby: () => void;
}

const PIP_POSITIONS: Record<number, number[]> = {
  0: [],
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

type DominoTileSize = 'board-compact' | 'board' | 'hand';

function PipFace({
  value,
  size = 'hand',
}: {
  value: number;
  size?: DominoTileSize;
}) {
  const active = PIP_POSITIONS[value] ?? [];
  const pipSize =
    size === 'board-compact'
      ? 'w-[4.5px] h-[4.5px]'
      : size === 'board'
        ? 'w-[6.5px] h-[6.5px]'
        : 'w-2 h-2';
  const boxClass =
    size === 'board-compact'
      ? 'w-[22px] h-[22px] p-[2px]'
      : size === 'board'
        ? 'w-[32px] h-[32px] p-[3px]'
        : 'w-8 h-8 sm:w-9 sm:h-9 p-1 gap-0.5';
  const pipColor =
    value === 6
      ? 'bg-amber-600'
      : value === 0
        ? 'bg-transparent'
        : 'bg-[#0F172A]';

  return (
    <div
      dir="ltr"
      className={`grid grid-cols-3 grid-rows-3 place-items-center shrink-0 ${boxClass}`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`rounded-full ${pipSize} ${
            active.includes(idx) ? pipColor : 'bg-transparent'
          }`}
        />
      ))}
    </div>
  );
}

function DominoTileGraphic({
  first,
  second,
  orientation,
  compact = false,
  size,
  highlighted = false,
  selected = false,
  dimmed = false,
  isLatest = false,
}: {
  first: number;
  second: number;
  orientation: 'horizontal' | 'vertical';
  compact?: boolean;
  size?: DominoTileSize;
  highlighted?: boolean;
  selected?: boolean;
  dimmed?: boolean;
  isLatest?: boolean;
}) {
  const resolvedSize: DominoTileSize = size ?? (compact ? 'board-compact' : 'hand');
  const isHoriz = orientation === 'horizontal';

  const containerDimensions =
    resolvedSize === 'board-compact'
      ? isHoriz
        ? 'w-[54px] h-[30px] rounded-lg'
        : 'w-[30px] h-[54px] rounded-lg'
      : resolvedSize === 'board'
        ? isHoriz
          ? 'w-[76px] h-[40px] rounded-xl'
          : 'w-[40px] h-[76px] rounded-xl'
        : isHoriz
          ? 'px-1 py-0.5 rounded-xl'
          : 'py-1 px-0.5 rounded-xl';

  const dividerClass =
    resolvedSize === 'board-compact'
      ? isHoriz
        ? 'w-[1.5px] h-[18px] mx-[1.5px]'
        : 'h-[1.5px] w-[18px] my-[1.5px]'
      : resolvedSize === 'board'
        ? isHoriz
          ? 'w-[1.5px] h-[24px] mx-[2px]'
          : 'h-[1.5px] w-[24px] my-[2px]'
        : isHoriz
          ? 'w-[1.5px] h-6 mx-0.5'
          : 'h-[1.5px] w-6 my-0.5';

  return (
    <div
      dir="ltr"
      className={`bg-gradient-to-br from-[#FFFFFF] to-[#E2E8F0] border-2 flex items-center justify-center shrink-0 transition-all shadow-md ${
        isHoriz ? 'flex-row' : 'flex-col'
      } ${containerDimensions} ${
        selected
          ? 'border-amber-400 ring-4 ring-amber-400/40 -translate-y-1.5 shadow-amber-400/30'
          : highlighted
            ? 'border-amber-300 shadow-amber-400/20'
            : isLatest
              ? 'border-emerald-400 ring-2 ring-emerald-400/45 shadow-emerald-500/25'
              : 'border-slate-300/90'
      } ${dimmed ? 'opacity-45 grayscale-[30%]' : 'opacity-100'}`}
    >
      <PipFace value={first} size={resolvedSize} />
      <div className={`bg-slate-400/75 shrink-0 ${dividerClass}`} />
      <PipFace value={second} size={resolvedSize} />
    </div>
  );
}

interface PlacedBoardTileLayout {
  tile: DominoPlacedTile;
  chainIdx: number;
  x: number;
  y: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  firstPip: number;
  secondPip: number;
  reversed: boolean;
}

interface BoardRowSpine {
  rowIndex: number;
  dir: 1 | -1;
  y: number;
  startX: number;
  endX: number;
}

interface BoardTurnElbow {
  key: string;
  turnSide: 'right' | 'left';
  pathD: string;
  midX: number;
  midY: number;
  entryTipX: number;
  entryY: number;
  nextDir: 1 | -1;
}

interface BoardEndpointLayout {
  side: 'left' | 'right';
  x: number;
  y: number;
  width: number;
  height: number;
  attachSide: 'left' | 'right';
  stubX1: number;
  stubX2: number;
  stubY: number;
}

interface DominoBoardLayout {
  totalWidth: number;
  totalHeight: number;
  rowCount: number;
  isCompact: boolean;
  tiles: PlacedBoardTileLayout[];
  spines: BoardRowSpine[];
  elbows: BoardTurnElbow[];
  leftEndpoint: BoardEndpointLayout | null;
  rightEndpoint: BoardEndpointLayout | null;
}

function computeDominoBoardLayout(
  chain: DominoPlacedTile[],
  tableWidth: number,
): DominoBoardLayout {
  const isCompact = tableWidth < 600;
  if (chain.length === 0) {
    return {
      totalWidth: 0,
      totalHeight: 0,
      rowCount: 0,
      isCompact,
      tiles: [],
      spines: [],
      elbows: [],
      leftEndpoint: null,
      rightEndpoint: null,
    };
  }

  const horizW = isCompact ? 54 : 76;
  const horizH = isCompact ? 30 : 40;
  const vertW = horizH;
  const vertH = horizW;
  const tileGap = isCompact ? 5 : 6;
  const rowPitch = isCompact ? 74 : 96;
  const elbowOutset = isCompact ? 20 : 28;
  const endpointW = isCompact ? 50 : 68;
  const endpointH = isCompact ? 32 : 36;
  const endpointGap = isCompact ? 7 : 10;
  const topPad = isCompact ? 10 : 14;
  const bottomPad = isCompact ? 10 : 14;

  const innerAvailable = Math.max(260, tableWidth - (isCompact ? 24 : 48));
  const sideReserve = Math.max(endpointW + endpointGap + 4, elbowOutset + 14);
  const maxTrackWidth = Math.min(
    860,
    Math.max(horizW * 2 + tileGap, innerAvailable - sideReserve * 2),
  );

  interface RawRowItem {
    tile: DominoPlacedTile;
    chainIdx: number;
    x: number;
    width: number;
    height: number;
  }

  interface RawRow {
    rowIndex: number;
    dir: 1 | -1;
    items: RawRowItem[];
    startEdgeX: number;
    endEdgeX: number;
    centerY: number;
  }

  const rows: RawRow[] = [];
  let cursor = 0;
  let rowIndex = 0;
  let anchorX = 0;

  while (cursor < chain.length) {
    const dir: 1 | -1 = rowIndex % 2 === 0 ? 1 : -1;
    const rowItems: RawRowItem[] = [];
    let xCursor = anchorX;

    while (cursor < chain.length) {
      const tile = chain[cursor];
      const w = tile.isDouble ? vertW : horizW;
      const h = tile.isDouble ? vertH : horizH;
      const tileX =
        dir === 1
          ? rowItems.length === 0
            ? xCursor
            : xCursor + tileGap
          : rowItems.length === 0
            ? xCursor - w
            : xCursor - tileGap - w;

      if (rowItems.length > 0) {
        if (dir === 1 && tileX + w > maxTrackWidth) break;
        if (dir === -1 && tileX < 0) break;
      }

      rowItems.push({ tile, chainIdx: cursor, x: tileX, width: w, height: h });
      xCursor = dir === 1 ? tileX + w : tileX;
      cursor++;
    }

    const first = rowItems[0];
    const last = rowItems[rowItems.length - 1];
    const startEdgeX = dir === 1 ? first.x : first.x + first.width;
    const endEdgeX = dir === 1 ? last.x + last.width : last.x;
    const centerY = topPad + vertH / 2 + rowIndex * rowPitch;

    rows.push({
      rowIndex,
      dir,
      items: rowItems,
      startEdgeX,
      endEdgeX,
      centerY,
    });

    anchorX = endEdgeX;
    rowIndex++;
  }

  // Raw coordinates before horizontal normalization
  const rawTiles: PlacedBoardTileLayout[] = [];
  const rawSpines: BoardRowSpine[] = [];

  for (const row of rows) {
    const reversed = row.dir === -1;
    for (const item of row.items) {
      rawTiles.push({
        tile: item.tile,
        chainIdx: item.chainIdx,
        x: item.x,
        y: row.centerY - item.height / 2,
        width: item.width,
        height: item.height,
        centerX: item.x + item.width / 2,
        centerY: row.centerY,
        firstPip: reversed ? item.tile.right : item.tile.left,
        secondPip: reversed ? item.tile.left : item.tile.right,
        reversed,
      });
    }
    if (row.items.length > 1) {
      const first = row.items[0];
      const last = row.items[row.items.length - 1];
      rawSpines.push({
        rowIndex: row.rowIndex,
        dir: row.dir,
        y: row.centerY,
        startX: first.x + first.width / 2,
        endX: last.x + last.width / 2,
      });
    }
  }

  // Build U-turn elbows between consecutive rows
  interface RawElbow {
    key: string;
    turnSide: 'right' | 'left';
    edgeX: number;
    outerX: number;
    y1: number;
    y2: number;
    rCurve: number;
    nextDir: 1 | -1;
  }

  const rawElbows: RawElbow[] = [];
  const neck = isCompact ? 5 : 7;
  for (let r = 0; r < rows.length - 1; r++) {
    const curRow = rows[r];
    const nextRow = rows[r + 1];
    const turnSide: 'right' | 'left' = curRow.dir === 1 ? 'right' : 'left';
    const edgeX = curRow.endEdgeX;
    const outerX = turnSide === 'right' ? edgeX + elbowOutset : edgeX - elbowOutset;
    const rCurve = Math.min(elbowOutset - neck, (nextRow.centerY - curRow.centerY) / 2 - 4);
    rawElbows.push({
      key: `elbow-${r}`,
      turnSide,
      edgeX,
      outerX,
      y1: curRow.centerY,
      y2: nextRow.centerY,
      rCurve: Math.max(8, rCurve),
      nextDir: nextRow.dir,
    });
  }

  // Left & Right endpoint badges attached directly to chain[0] and chain[last]
  const firstRow = rows[0];
  const firstTile = firstRow.items[0];
  const rawLeftEndpoint: BoardEndpointLayout = {
    side: 'left',
    x: firstTile.x - endpointGap - endpointW,
    y: firstRow.centerY - endpointH / 2,
    width: endpointW,
    height: endpointH,
    attachSide: 'left',
    stubX1: firstTile.x - endpointGap,
    stubX2: firstTile.x,
    stubY: firstRow.centerY,
  };

  const lastRow = rows[rows.length - 1];
  const lastTile = lastRow.items[lastRow.items.length - 1];
  const rightAttachSide: 'left' | 'right' = lastRow.dir === 1 ? 'right' : 'left';
  const rawRightEndpoint: BoardEndpointLayout =
    rightAttachSide === 'right'
      ? {
          side: 'right',
          x: lastTile.x + lastTile.width + endpointGap,
          y: lastRow.centerY - endpointH / 2,
          width: endpointW,
          height: endpointH,
          attachSide: 'right',
          stubX1: lastTile.x + lastTile.width,
          stubX2: lastTile.x + lastTile.width + endpointGap,
          stubY: lastRow.centerY,
        }
      : {
          side: 'right',
          x: lastTile.x - endpointGap - endpointW,
          y: lastRow.centerY - endpointH / 2,
          width: endpointW,
          height: endpointH,
          attachSide: 'left',
          stubX1: lastTile.x - endpointGap,
          stubX2: lastTile.x,
          stubY: lastRow.centerY,
        };

  // Compute exact horizontal bounding box to normalize & center cleanly
  let minX = Math.min(rawLeftEndpoint.x, rawRightEndpoint.x);
  let maxX = Math.max(
    rawLeftEndpoint.x + rawLeftEndpoint.width,
    rawRightEndpoint.x + rawRightEndpoint.width,
  );
  for (const t of rawTiles) {
    minX = Math.min(minX, t.x);
    maxX = Math.max(maxX, t.x + t.width);
  }
  const elbowBadgeRadius = isCompact ? 10 : 12;
  for (const e of rawElbows) {
    minX = Math.min(minX, e.outerX - elbowBadgeRadius);
    maxX = Math.max(maxX, e.outerX + elbowBadgeRadius);
  }

  const padX = 4;
  const shiftX = -minX + padX;
  const totalWidth = Math.ceil(maxX - minX + padX * 2);
  const totalHeight = Math.ceil(
    topPad + vertH + (rows.length - 1) * rowPitch + bottomPad,
  );

  const tiles = rawTiles.map((t) => ({
    ...t,
    x: t.x + shiftX,
    centerX: t.centerX + shiftX,
  }));

  const spines = rawSpines.map((s) => ({
    ...s,
    startX: s.startX + shiftX,
    endX: s.endX + shiftX,
  }));

  const elbows: BoardTurnElbow[] = rawElbows.map((e) => {
    const edgeX = e.edgeX + shiftX;
    const outerX = e.outerX + shiftX;
    const r = e.rCurve;
    const pathD =
      e.turnSide === 'right'
        ? `M ${edgeX} ${e.y1} L ${outerX - r} ${e.y1} Q ${outerX} ${e.y1} ${outerX} ${e.y1 + r} L ${outerX} ${e.y2 - r} Q ${outerX} ${e.y2} ${outerX - r} ${e.y2} L ${edgeX} ${e.y2}`
        : `M ${edgeX} ${e.y1} L ${outerX + r} ${e.y1} Q ${outerX} ${e.y1} ${outerX} ${e.y1 + r} L ${outerX} ${e.y2 - r} Q ${outerX} ${e.y2} ${outerX + r} ${e.y2} L ${edgeX} ${e.y2}`;

    return {
      key: e.key,
      turnSide: e.turnSide,
      pathD,
      midX: outerX,
      midY: (e.y1 + e.y2) / 2,
      entryTipX: e.turnSide === 'right' ? edgeX + 2 : edgeX - 2,
      entryY: e.y2,
      nextDir: e.nextDir,
    };
  });

  const leftEndpoint: BoardEndpointLayout = {
    ...rawLeftEndpoint,
    x: rawLeftEndpoint.x + shiftX,
    stubX1: rawLeftEndpoint.stubX1 + shiftX,
    stubX2: rawLeftEndpoint.stubX2 + shiftX,
  };

  const rightEndpoint: BoardEndpointLayout = {
    ...rawRightEndpoint,
    x: rawRightEndpoint.x + shiftX,
    stubX1: rawRightEndpoint.stubX1 + shiftX,
    stubX2: rawRightEndpoint.stubX2 + shiftX,
  };

  return {
    totalWidth,
    totalHeight,
    rowCount: rows.length,
    isCompact,
    tiles,
    spines,
    elbows,
    leftEndpoint,
    rightEndpoint,
  };
}

function formatLastMoveLabel(
  move: DominoMoveEvent | null,
  playersMap: Record<string, Player>,
  openingPlayerName: string,
  chainLength: number,
): string {
  if (!move || chainLength === 0) {
    return `يبدأ ${openingPlayerName} الجولة بأي قطعة يختارها (صاحب أعلى دبل).`;
  }
  const actorName = playersMap[move.playerId]?.name ?? 'لاعب';
  if (move.effect === 'open' && move.tile) {
    return `افتتح ${actorName} الطاولة بقطعة [${move.tile.left} | ${move.tile.right}].`;
  }
  if (move.effect === 'play' && move.tile) {
    const sideText = move.side === 'left' ? 'الطرف الأيسر' : 'الطرف الأيمن';
    return `لعب ${actorName} قطعة [${move.tile.left} | ${move.tile.right}] على ${sideText}.`;
  }
  if (move.effect === 'draw') {
    return `سحب ${actorName} قطعة من السوق (${move.drewCount ?? 1}).`;
  }
  if (move.effect === 'pass') {
    return `مرّر ${actorName} الدور لعدم توفر قطعة مناسبة.`;
  }
  if (move.effect === 'domino-win') {
    return `أنهى ${actorName} جميع قطعه وفاز بالجولة!`;
  }
  if (move.effect === 'blocked-win') {
    return `انغلقت اللعبة (قفلة)! تم حسم الجولة لصاحب أقل نقاط متبقية.`;
  }
  if (move.effect === 'match-win') {
    return `حسم ${actorName} المباراة بالوصول إلى النقاط المستهدفة!`;
  }
  return '';
}

export function DominoGame({
  room,
  game,
  players,
  currentPlayerId,
  isHost,
  onPlayTile,
  onDrawTile,
  onPassTurn,
  onNextRound,
  onRestartGame,
  onReturnToLobby,
}: DominoGameProps) {
  const playersMap = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const activeTurnPlayerId = getActiveDominoTurnPlayerId(room.players ?? {}, game);
  const activePlayer = activeTurnPlayerId ? playersMap[activeTurnPlayerId] : undefined;
  const isMyTurn = activeTurnPlayerId === currentPlayerId && game.phase === 'playing';
  const myHand = game.hands[currentPlayerId] ?? [];
  const isChainEmpty = game.chain.length === 0;

  const playableTiles = useMemo(() => {
    if (!isMyTurn) return [];
    return getPlayableDominoTiles(myHand, game.leftEnd, game.rightEnd, isChainEmpty);
  }, [isMyTurn, myHand, game.leftEnd, game.rightEnd, isChainEmpty]);

  const playableIds = useMemo(() => new Set(playableTiles.map((t) => t.id)), [playableTiles]);

  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Measure table container for automatic serpentine row wrapping
  const tableRef = useRef<HTMLDivElement | null>(null);
  const [tableWidth, setTableWidth] = useState(640);

  useEffect(() => {
    const el = tableRef.current;
    if (!el) return;
    const updateWidth = () => {
      const nextW = el.clientWidth;
      if (nextW > 0) setTableWidth(nextW);
    };
    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // Reset selected tile when turn or chain changes
  useEffect(() => {
    setSelectedTileId(null);
  }, [game.chain.length, activeTurnPlayerId, game.roundNumber]);

  const selectedTile = useMemo(
    () => myHand.find((t) => t.id === selectedTileId) ?? null,
    [myHand, selectedTileId],
  );

  const selectedFit = useMemo(() => {
    if (!selectedTile || !isMyTurn) return null;
    return getPlayableSidesForTile(selectedTile, game.leftEnd, game.rightEnd, isChainEmpty);
  }, [selectedTile, isMyTurn, game.leftEnd, game.rightEnd, isChainEmpty]);

  const canDrawNow = isMyTurn && playableTiles.length === 0 && game.boneyard.length > 0;
  const canPassNow = isMyTurn && playableTiles.length === 0 && game.boneyard.length === 0;

  const handleTileClick = async (tile: DominoTile) => {
    if (!isMyTurn || actionBusy) return;
    const fit = getPlayableSidesForTile(tile, game.leftEnd, game.rightEnd, isChainEmpty);
    if (!fit) return;

    if (isChainEmpty || fit === 'left' || fit === 'right') {
      setActionBusy(true);
      sound.click();
      try {
        await onPlayTile(tile.id, fit === 'left' ? 'left' : 'right');
      } finally {
        setActionBusy(false);
      }
      return;
    }

    // Fits both ends -> select tile so player chooses left or right end
    sound.click();
    setSelectedTileId((prev) => (prev === tile.id ? null : tile.id));
  };

  const handleConfirmSide = async (side: DominoSide) => {
    if (!selectedTile || !isMyTurn || actionBusy) return;
    setActionBusy(true);
    sound.click();
    try {
      await onPlayTile(selectedTile.id, side);
      setSelectedTileId(null);
    } finally {
      setActionBusy(false);
    }
  };

  const handleDrawClick = async () => {
    if (!canDrawNow || actionBusy) return;
    setActionBusy(true);
    sound.vote();
    try {
      await onDrawTile();
    } finally {
      setActionBusy(false);
    }
  };

  const handlePassClick = async () => {
    if (!canPassNow || actionBusy) return;
    setActionBusy(true);
    sound.click();
    try {
      await onPassTurn();
    } finally {
      setActionBusy(false);
    }
  };

  // Sound feedback when round finishes (WinnerPodium handles final victory SFX)
  const prevPhaseRef = useRef(game.phase);
  useEffect(() => {
    if (prevPhaseRef.current === 'playing' && game.phase === 'round-results') {
      sound.roundEnd();
    }
    prevPhaseRef.current = game.phase;
  }, [game.phase]);

  // Compute pixel-exact serpentine domino chain layout with aligned U-turn elbows
  const boardLayout = useMemo(
    () => computeDominoBoardLayout(game.chain, tableWidth),
    [game.chain, tableWidth],
  );

  const openerName = playersMap[game.openingPlayerId]?.name ?? 'اللاعب البادئ';
  const lastMoveMessage = formatLastMoveLabel(
    game.lastMove,
    playersMap,
    openerName,
    game.chain.length,
  );

  const getPlayerTeamIndex = (pid: string): 0 | 1 | null => {
    if (game.mode !== 'teams') return null;
    const idx = game.turnOrder.indexOf(pid);
    return idx >= 0 ? (idx % 2 === 0 ? 0 : 1) : null;
  };

  const isLatestMovePlay =
    game.lastMove?.effect === 'play' ||
    game.lastMove?.effect === 'open' ||
    game.lastMove?.effect === 'domino-win';

  const podiumEntries: PodiumEntry[] = useMemo(() => {
    return game.turnOrder.map((pid) => {
      const p = playersMap[pid];
      const teamIdx = getPlayerTeamIndex(pid);
      if (teamIdx !== null) {
        const teamScore = game.teamScores[teamIdx] ?? 0;
        const isWinTeam = teamIdx === game.winnerTeamIndex;
        return {
          id: pid,
          name: p?.name ?? 'لاعب',
          avatarId: p?.avatarId,
          isBot: p?.isBot,
          score: (isWinTeam ? 10000 : 0) + teamScore,
          scoreText: `${teamScore} نقطة`,
          subtitle: teamIdx === 0 ? 'الفريق أ' : 'الفريق ب',
        };
      }
      const pts = game.scores[pid] ?? 0;
      const isWinner = pid === game.winnerId;
      return {
        id: pid,
        name: p?.name ?? 'لاعب',
        avatarId: p?.avatarId,
        isBot: p?.isBot,
        score: (isWinner ? 10000 : 0) + pts,
        scoreText: `${pts} نقطة`,
      };
    });
  }, [game.turnOrder, game.mode, game.teamScores, game.winnerTeamIndex, game.scores, game.winnerId, playersMap]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.2 }}
      className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4"
    >
      {/* Top Bar */}
      <header className="rounded-3xl bg-[#15171E] border border-white/[0.08] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-extrabold text-lg sm:text-xl text-white">
                دومينو
              </h1>
              <span className="text-xs font-mono text-amber-300/90 tabular-nums">
                غرفة {room.code}
              </span>
            </div>
            <p className="text-xs text-slate-400 tabular-nums">
              الجولة {game.roundNumber} · {game.mode === 'teams' ? 'شراكة (٢ ضد ٢)' : 'لعب فردي'} · الهدف {game.targetScore} نقطة
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {isHost && game.phase === 'finished' && (
            <button
              type="button"
              onClick={onRestartGame}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>مباراة جديدة</span>
            </button>
          )}
        </div>
      </header>

      {/* Scoreboard & Opponents Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Players / Teams Cards */}
        <div
          className={`${
            game.mode === 'teams' ? 'lg:col-span-8' : 'lg:col-span-9'
          } grid grid-cols-2 ${
            game.turnOrder.length <= 2
              ? 'sm:grid-cols-2'
              : game.turnOrder.length === 3
                ? 'sm:grid-cols-3'
                : 'sm:grid-cols-4'
          } gap-2.5`}
        >
          {game.turnOrder.map((pid, idx) => {
            const p = playersMap[pid];
            const handCount = game.hands[pid]?.length ?? 0;
            const score = game.scores[pid] ?? 0;
            const isTurn = game.phase === 'playing' && pid === activeTurnPlayerId;
            const isMe = pid === currentPlayerId;
            const teamIdx = getPlayerTeamIndex(pid);
            const isDisconnected = !room.players?.[pid];

            return (
              <div
                key={pid}
                className={`rounded-2xl p-3 border transition-all flex flex-col justify-between gap-2 ${
                  isTurn
                    ? 'bg-[#1B171D] border-amber-400/60 shadow-lg shadow-amber-500/10'
                    : 'bg-[#15171E] border-white/[0.07]'
                } ${isDisconnected ? 'opacity-55' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {p && (
                      <span
                        className={`w-8 h-8 rounded-xl ${getAvatarById(p.avatarId).bgClass} flex items-center justify-center text-sm shrink-0`}
                      >
                        {getAvatarById(p.avatarId).emoji}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-xs sm:text-sm font-bold text-white truncate">
                          {p?.name ?? `لاعب ${idx + 1}`}
                          {isMe ? ' (أنت)' : ''}
                        </span>
                        {p?.isBot && <Bot className="w-3 h-3 text-cyan-300 shrink-0" />}
                        {isDisconnected && <WifiOff className="w-3 h-3 text-rose-400 shrink-0" />}
                      </div>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {teamIdx !== null
                          ? teamIdx === 0
                            ? 'الفريق أ'
                            : 'الفريق ب'
                          : `${score} نقطة`}
                      </p>
                    </div>
                  </div>

                  {isTurn && (
                    <span className="text-[10px] font-bold text-amber-300 shrink-0">
                      دوره
                    </span>
                  )}
                </div>

                {/* Face-down hidden hand backs for privacy */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
                  <div className="flex items-center gap-0.5" dir="ltr">
                    {Array.from({ length: Math.min(7, handCount) }).map((_, bIdx) => (
                      <span
                        key={bIdx}
                        className="w-2.5 h-4 rounded-[3px] bg-slate-200/85 border border-slate-400/80 shadow-xs"
                      />
                    ))}
                    {handCount > 7 && (
                      <span className="text-[10px] font-mono text-slate-300 ml-1 tabular-nums">
                        +{handCount - 7}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-200 tabular-nums">
                    {handCount} قطعة
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Team Scores or Boneyard Counter */}
        <div
          className={`${
            game.mode === 'teams' ? 'lg:col-span-4' : 'lg:col-span-3'
          } rounded-2xl bg-[#15171E] border border-white/[0.08] p-3.5 flex flex-col justify-between gap-2`}
        >
          {game.mode === 'teams' ? (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#0F1117] border border-cyan-400/25 p-2.5 text-center">
                <p className="text-[11px] text-cyan-300 font-semibold flex items-center justify-center gap-1">
                  <Users className="w-3 h-3" />
                  <span>الفريق أ</span>
                </p>
                <p className="font-mono font-extrabold text-xl text-white tabular-nums">
                  {game.teamScores[0]}
                  <span className="text-xs text-slate-400 font-normal"> / {game.targetScore}</span>
                </p>
              </div>
              <div className="rounded-xl bg-[#0F1117] border border-rose-400/25 p-2.5 text-center">
                <p className="text-[11px] text-rose-300 font-semibold flex items-center justify-center gap-1">
                  <Users className="w-3 h-3" />
                  <span>الفريق ب</span>
                </p>
                <p className="font-mono font-extrabold text-xl text-white tabular-nums">
                  {game.teamScores[1]}
                  <span className="text-xs text-slate-400 font-normal"> / {game.targetScore}</span>
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">نقاط الفوز بالمباراة</span>
              <span className="font-mono font-bold text-base text-amber-300 tabular-nums">
                {game.targetScore} نقطة
              </span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
            <span className="text-xs text-slate-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>السوق (البنك)</span>
            </span>
            <span className="font-mono font-bold text-sm text-white tabular-nums">
              {game.boneyard.length} قطعة
            </span>
          </div>
        </div>
      </section>

      {/* Center Dark Domino Tabletop */}
      <section
        ref={tableRef}
        className="rounded-3xl bg-gradient-to-b from-[#0E1B2A] to-[#09111D] border border-white/[0.09] p-4 sm:p-6 space-y-4 shadow-2xl min-h-[260px] flex flex-col justify-between"
      >
        {/* Table Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
          <p className="text-xs sm:text-sm text-slate-200">{lastMoveMessage}</p>

          {!isChainEmpty && game.leftEnd !== null && game.rightEnd !== null && (
            <div className="flex items-center gap-2 text-xs font-semibold tabular-nums">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-sky-500/12 border border-sky-400/30 text-sky-200">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                <span>اليسار:</span>
                <strong className="font-mono text-sky-100">{game.leftEnd}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-400/12 border border-amber-400/35 text-amber-200">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                <span>اليمين:</span>
                <strong className="font-mono text-amber-100">{game.rightEnd}</strong>
              </span>
            </div>
          )}
        </div>

        {/* Match Finish Podium OR Round End Summary OR Active Domino Chain */}
        {game.phase === 'finished' ? (
          <WinnerPodium
            title={
              game.mode === 'teams'
                ? `فاز ${game.winnerTeamIndex === 0 ? 'الفريق أ' : 'الفريق ب'} بالمباراة!`
                : `فاز ${playersMap[game.winnerId ?? '']?.name ?? 'البطل'} بالمباراة!`
            }
            subtitle={
              game.roundSummary && game.roundSummary.winnerIds.length > 0
                ? game.mode === 'teams'
                  ? `${game.roundSummary.winnerTeamIndex === 0 ? 'الفريق أ' : 'الفريق ب'} كسب +${game.roundSummary.pointsEarned} نقطة في الجولة الحاسمة`
                  : `${playersMap[game.roundSummary.winnerIds[0]]?.name ?? 'الفائز'} حسم المباراة (+${game.roundSummary.pointsEarned} نقطة)`
                : 'الترتيب النهائي لنقاط المباراة'
            }
            entries={podiumEntries}
            currentPlayerId={currentPlayerId}
            isHost={isHost}
            playAgainLabel="مباراة جديدة"
            lobbyLabel="العودة للّوبي"
            onPlayAgain={onRestartGame}
            onReturnToLobby={onReturnToLobby}
            extraContent={
              game.roundSummary ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
                  {game.turnOrder.map((pid) => {
                    const p = playersMap[pid];
                    const remHand = game.roundSummary?.remainingHandsByPlayer[pid] ?? [];
                    const remPips = game.roundSummary?.remainingPipsByPlayer[pid] ?? 0;
                    const isRoundWinner = game.roundSummary?.winnerIds.includes(pid);
                    return (
                      <div
                        key={pid}
                        className={`rounded-2xl p-3 border space-y-2 ${
                          isRoundWinner
                            ? 'bg-emerald-500/10 border-emerald-400/40'
                            : 'bg-[#0B0C10]/75 border-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">
                            {p?.name ?? 'لاعب'}
                          </span>
                          <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                            {remPips} نقطة
                          </span>
                        </div>
                        {remHand.length === 0 ? (
                          <p className="text-[11px] text-emerald-300 font-semibold">
                            يد فارغة (صفر)
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5" dir="ltr">
                            {remHand.map((t) => (
                              <DominoTileGraphic
                                key={t.id}
                                first={t.a}
                                second={t.b}
                                orientation="horizontal"
                                compact
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : undefined
            }
          />
        ) : game.phase !== 'playing' && game.roundSummary ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="py-4 space-y-5"
          >
            <div className="text-center space-y-2">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center">
                <Trophy className="w-7 h-7 text-amber-300" />
              </div>
              <h2 className="font-display font-extrabold text-2xl text-white">
                {game.roundSummary.reason === 'domino'
                  ? 'دومينو! انتهت الجولة'
                  : 'قفلة! انتهت الجولة بأقل مجموع'}
              </h2>
              <p className="text-sm text-amber-300 font-semibold tabular-nums">
                {game.roundSummary.winnerIds.length > 0
                  ? game.mode === 'teams'
                    ? `${game.roundSummary.winnerTeamIndex === 0 ? 'الفريق أ' : 'الفريق ب'} كسب +${game.roundSummary.pointsEarned} نقطة من أوراق الخصوم`
                    : `${playersMap[game.roundSummary.winnerIds[0]]?.name ?? 'الفائز'} كسب +${game.roundSummary.pointsEarned} نقطة`
                  : 'تعادل في أقل مجموع نقاط — ٠ نقاط'}
              </p>
            </div>

            {/* Revealed Hands Breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {game.turnOrder.map((pid) => {
                const p = playersMap[pid];
                const remHand = game.roundSummary?.remainingHandsByPlayer[pid] ?? [];
                const remPips = game.roundSummary?.remainingPipsByPlayer[pid] ?? 0;
                const isRoundWinner = game.roundSummary?.winnerIds.includes(pid);
                return (
                  <div
                    key={pid}
                    className={`rounded-2xl p-3 border space-y-2 ${
                      isRoundWinner
                        ? 'bg-emerald-500/10 border-emerald-400/40'
                        : 'bg-[#0B0C10]/75 border-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">
                        {p?.name ?? 'لاعب'}
                      </span>
                      <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                        {remPips} نقطة
                      </span>
                    </div>
                    {remHand.length === 0 ? (
                      <p className="text-[11px] text-emerald-300 font-semibold">
                        يد فارغة (صفر)
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5" dir="ltr">
                        {remHand.map((t) => (
                          <DominoTileGraphic
                            key={t.id}
                            first={t.a}
                            second={t.b}
                            orientation="horizontal"
                            compact
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Next Round Control */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {isHost ? (
                <button
                  type="button"
                  onClick={onNextRound}
                  className="min-h-[48px] px-7 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-extrabold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>الجولة التالية</span>
                </button>
              ) : (
                <p className="text-xs text-slate-400">
                  بانتظار صاحب الغرفة لبدء الجولة التالية...
                </p>
              )}
            </div>
          </motion.div>
        ) : game.chain.length === 0 ? (
          /* Empty Board Waiting for Opener */
          <div className="py-12 flex flex-col items-center justify-center text-center gap-2">
            <div className="w-16 h-10 rounded-xl border-2 border-dashed border-amber-400/40 flex items-center justify-center text-amber-300/70">
              <Sparkles className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-200">
              {isMyTurn
                ? 'دورك للبداية! اختر أي قطعة من يدك لوضعها على الطاولة.'
                : `بانتظار ${activePlayer?.name ?? openerName} لوضع أول قطعة على الطاولة...`}
            </p>
          </div>
        ) : (
          /* Connected Serpentine Domino Chain with Visual Row Turn Elbows & Endpoint Anchors */
          <div className="w-full py-2 overflow-x-auto">
            <div className="w-full flex justify-center min-w-fit">
              <div
                dir="ltr"
                className="relative select-none"
                style={{
                  width: boardLayout.totalWidth,
                  height: boardLayout.totalHeight,
                }}
              >
                {/* Continuous SVG Track Spine + Rounded U-Turn Connectors + Directional Arrows */}
                <svg
                  width={boardLayout.totalWidth}
                  height={boardLayout.totalHeight}
                  viewBox={`0 0 ${boardLayout.totalWidth} ${boardLayout.totalHeight}`}
                  className="absolute inset-0 pointer-events-none overflow-visible"
                  aria-hidden="true"
                >
                  {/* Subtle horizontal rails linking tiles inside each row */}
                  {boardLayout.spines.map((spine) => (
                    <line
                      key={`spine-${spine.rowIndex}`}
                      x1={spine.startX}
                      y1={spine.y}
                      x2={spine.endX}
                      y2={spine.y}
                      stroke="rgba(148, 163, 184, 0.24)"
                      strokeWidth={boardLayout.isCompact ? 3 : 4}
                      strokeLinecap="round"
                    />
                  ))}

                  {/* Endpoint anchor connector stubs */}
                  {boardLayout.leftEndpoint && (
                    <line
                      x1={boardLayout.leftEndpoint.stubX1}
                      y1={boardLayout.leftEndpoint.stubY}
                      x2={boardLayout.leftEndpoint.stubX2}
                      y2={boardLayout.leftEndpoint.stubY}
                      stroke="rgba(56, 189, 248, 0.65)"
                      strokeWidth={2.5}
                      strokeDasharray="3 3"
                      strokeLinecap="round"
                    />
                  )}
                  {boardLayout.rightEndpoint && (
                    <line
                      x1={boardLayout.rightEndpoint.stubX1}
                      y1={boardLayout.rightEndpoint.stubY}
                      x2={boardLayout.rightEndpoint.stubX2}
                      y2={boardLayout.rightEndpoint.stubY}
                      stroke="rgba(251, 191, 36, 0.7)"
                      strokeWidth={2.5}
                      strokeDasharray="3 3"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Glowing Rounded U-Turn Elbows connecting end of Row N to start of Row N+1 */}
                  {boardLayout.elbows.map((elbow) => {
                    const badgeR = boardLayout.isCompact ? 8.5 : 10.5;
                    const arrowSpan = boardLayout.isCompact ? 3.2 : 4;
                    const entryArrowPoints =
                      elbow.nextDir === -1
                        ? `${elbow.entryTipX},${elbow.entryY} ${elbow.entryTipX + 6},${elbow.entryY - 4} ${elbow.entryTipX + 6},${elbow.entryY + 4}`
                        : `${elbow.entryTipX},${elbow.entryY} ${elbow.entryTipX - 6},${elbow.entryY - 4} ${elbow.entryTipX - 6},${elbow.entryY + 4}`;

                    return (
                      <g key={elbow.key}>
                        {/* Soft outer amber glow */}
                        <path
                          d={elbow.pathD}
                          fill="none"
                          stroke="rgba(251, 191, 36, 0.16)"
                          strokeWidth={boardLayout.isCompact ? 8 : 10}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        {/* Crisp primary connector rail */}
                        <path
                          d={elbow.pathD}
                          fill="none"
                          stroke="rgba(251, 191, 36, 0.72)"
                          strokeWidth={boardLayout.isCompact ? 2.5 : 3}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        {/* Entry arrowhead pointing into the start of the next row */}
                        <polygon
                          points={entryArrowPoints}
                          fill="rgba(251, 191, 36, 0.92)"
                        />
                        {/* Directional downward turn badge at midpoint of elbow */}
                        <circle
                          cx={elbow.midX}
                          cy={elbow.midY}
                          r={badgeR}
                          fill="#0E1B2A"
                          stroke="rgba(251, 191, 36, 0.85)"
                          strokeWidth={1.75}
                        />
                        <path
                          d={`M ${elbow.midX - arrowSpan} ${elbow.midY - 1.5} L ${elbow.midX} ${elbow.midY + arrowSpan - 0.5} L ${elbow.midX + arrowSpan} ${elbow.midY - 1.5}`}
                          fill="none"
                          stroke="#FDE68A"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </g>
                    );
                  })}
                </svg>

                {/* Domino Tiles positioned accurately along the connected serpentine track */}
                {boardLayout.tiles.map((item) => {
                  const isNewest =
                    isLatestMovePlay &&
                    ((game.lastMove?.side === 'left' && item.chainIdx === 0) ||
                      (game.lastMove?.side !== 'left' &&
                        item.chainIdx === game.chain.length - 1));

                  return (
                    <motion.div
                      key={`${item.tile.id}-${item.chainIdx}`}
                      initial={{ scale: 0.86, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.18 }}
                      className="absolute z-10"
                      style={{
                        left: item.x,
                        top: item.y,
                        width: item.width,
                        height: item.height,
                      }}
                    >
                      <DominoTileGraphic
                        first={item.firstPip}
                        second={item.secondPip}
                        orientation={item.tile.isDouble ? 'vertical' : 'horizontal'}
                        size={boardLayout.isCompact ? 'board-compact' : 'board'}
                        isLatest={isNewest}
                      />
                    </motion.div>
                  );
                })}

                {/* Left End Anchor ("اليسار") — static indicator or interactive drop button */}
                {boardLayout.leftEndpoint && game.leftEnd !== null && (() => {
                  const ep = boardLayout.leftEndpoint;
                  const canDropLeft =
                    isMyTurn && (selectedFit === 'left' || selectedFit === 'both');
                  return canDropLeft ? (
                    <motion.button
                      type="button"
                      dir="rtl"
                      initial={{ scale: 0.92, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      onClick={() => handleConfirmSide('left')}
                      aria-label={`وضع القطعة على الطرف الأيسر (${game.leftEnd})`}
                      className="absolute z-20 rounded-xl bg-sky-500/25 hover:bg-sky-500/40 border-2 border-dashed border-sky-300 text-sky-100 font-bold flex flex-col items-center justify-center leading-none shadow-lg shadow-sky-500/20 cursor-pointer transition-colors"
                      style={{
                        left: ep.x,
                        top: ep.y,
                        width: ep.width,
                        height: ep.height,
                      }}
                    >
                      <span className="text-[9px] sm:text-[10px] text-sky-200">اليسار</span>
                      <span className="font-mono text-xs sm:text-sm font-extrabold tabular-nums">
                        +{game.leftEnd}
                      </span>
                    </motion.button>
                  ) : (
                    <div
                      dir="rtl"
                      className="absolute z-20 rounded-xl bg-sky-500/12 border border-sky-400/35 text-sky-200 flex flex-col items-center justify-center leading-none"
                      style={{
                        left: ep.x,
                        top: ep.y,
                        width: ep.width,
                        height: ep.height,
                      }}
                    >
                      <span className="text-[9px] sm:text-[10px] text-sky-300/90 font-semibold">
                        اليسار
                      </span>
                      <span className="font-mono text-xs sm:text-sm font-extrabold text-sky-100 tabular-nums">
                        {game.leftEnd}
                      </span>
                    </div>
                  );
                })()}

                {/* Right End Anchor ("اليمين") — follows the actual open end even across rows */}
                {boardLayout.rightEndpoint && game.rightEnd !== null && (() => {
                  const ep = boardLayout.rightEndpoint;
                  const canDropRight =
                    isMyTurn && (selectedFit === 'right' || selectedFit === 'both');
                  return canDropRight ? (
                    <motion.button
                      type="button"
                      dir="rtl"
                      initial={{ scale: 0.92, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      onClick={() => handleConfirmSide('right')}
                      aria-label={`وضع القطعة على الطرف الأيمن (${game.rightEnd})`}
                      className="absolute z-20 rounded-xl bg-amber-400/25 hover:bg-amber-400/40 border-2 border-dashed border-amber-300 text-amber-100 font-bold flex flex-col items-center justify-center leading-none shadow-lg shadow-amber-500/20 cursor-pointer transition-colors"
                      style={{
                        left: ep.x,
                        top: ep.y,
                        width: ep.width,
                        height: ep.height,
                      }}
                    >
                      <span className="text-[9px] sm:text-[10px] text-amber-200">اليمين</span>
                      <span className="font-mono text-xs sm:text-sm font-extrabold tabular-nums">
                        +{game.rightEnd}
                      </span>
                    </motion.button>
                  ) : (
                    <div
                      dir="rtl"
                      className="absolute z-20 rounded-xl bg-amber-400/12 border border-amber-400/40 text-amber-200 flex flex-col items-center justify-center leading-none"
                      style={{
                        left: ep.x,
                        top: ep.y,
                        width: ep.width,
                        height: ep.height,
                      }}
                    >
                      <span className="text-[9px] sm:text-[10px] text-amber-300/90 font-semibold">
                        اليمين
                      </span>
                      <span className="font-mono text-xs sm:text-sm font-extrabold text-amber-100 tabular-nums">
                        {game.rightEnd}
                      </span>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* Turn Instruction / Dual-Side Prompt */}
        <AnimatePresence>
          {isMyTurn && selectedTile && selectedFit === 'both' && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className="rounded-2xl bg-amber-400/12 border border-amber-400/35 p-3 flex flex-wrap items-center justify-center gap-3"
            >
              <span className="text-xs sm:text-sm font-bold text-slate-100">
                هذه القطعة [{selectedTile.a} | {selectedTile.b}] تصلح للطرفين — اختر جهة الوضع:
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleConfirmSide('right')}
                  className="min-h-[38px] px-4 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] text-white font-display font-bold text-xs cursor-pointer transition-colors"
                >
                  الطرف الأيمن ({game.rightEnd})
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleConfirmSide('left')}
                  className="min-h-[38px] px-4 rounded-xl bg-sky-400 hover:bg-sky-300 text-[#0B0C10] font-display font-bold text-xs cursor-pointer transition-colors"
                >
                  الطرف الأيسر ({game.leftEnd})
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Player Hand & Action Tray */}
      {game.phase === 'playing' && game.turnOrder.includes(currentPlayerId) && (
        <section className="rounded-3xl bg-[#15171E] border border-white/[0.08] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Hand className="w-5 h-5 text-amber-400" />
              <div>
                <h2 className="font-display font-bold text-base text-white">
                  قطعك ({myHand.length})
                </h2>
                <p className="text-xs text-slate-400 tabular-nums">
                  {isMyTurn
                    ? playableTiles.length > 0
                      ? 'دورك الآن — اضغط على قطعة مضاءة للعبها'
                      : game.boneyard.length > 0
                        ? 'لا توجد قطعة مطابقة — اسحب من السوق'
                        : 'السوق فارغ ولا توجد حركة — مرّر الدور'
                    : `بانتظار دور ${activePlayer?.name ?? '...'}`}
                  {' · '}
                  مجموع نقاط يدك: {getHandPipSum(myHand)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {canDrawNow && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={actionBusy}
                  onClick={handleDrawClick}
                  className="min-h-[46px] px-5 rounded-2xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:opacity-50 text-white font-display font-extrabold text-sm inline-flex items-center gap-2 shadow-lg shadow-[#C81E2B]/25 cursor-pointer"
                >
                  <Layers className="w-4 h-4" />
                  <span>اسحب من السوق ({game.boneyard.length})</span>
                </motion.button>
              )}

              {canPassNow && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={actionBusy}
                  onClick={handlePassClick}
                  className="min-h-[46px] px-5 rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/45 text-rose-200 font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                  <span>تمرير الدور (Pass)</span>
                </motion.button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1" dir="ltr">
            {myHand.map((tile) => {
              const isPlayable = isMyTurn && playableIds.has(tile.id);
              const isSelected = selectedTileId === tile.id;
              return (
                <motion.button
                  key={tile.id}
                  type="button"
                  whileHover={isPlayable ? { y: -4 } : undefined}
                  whileTap={isPlayable ? { scale: 0.95 } : undefined}
                  disabled={!isPlayable || actionBusy}
                  onClick={() => handleTileClick(tile)}
                  aria-label={`قطعة دومينو ${tile.a} و ${tile.b}`}
                  className={`focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 rounded-xl ${
                    isPlayable ? 'cursor-pointer' : 'cursor-not-allowed'
                  }`}
                >
                  <DominoTileGraphic
                    first={tile.a}
                    second={tile.b}
                    orientation="vertical"
                    highlighted={isPlayable}
                    selected={isSelected}
                    dimmed={isMyTurn && !isPlayable}
                  />
                </motion.button>
              );
            })}
          </div>
        </section>
      )}
    </motion.div>
  );
}
