import type { SnakesLaddersSettings, SnakesLaddersSpeed } from '../types/game';

export interface BoardLink {
  from: number;
  to: number;
  /** Optional accent color for snakes so each snake has a clear visual identity */
  color?: string;
  accent?: string;
}

export const SNAKES_SPEED_OPTIONS: {
  id: SnakesLaddersSpeed;
  label: string;
  hint: string;
}[] = [
  { id: 'normal', label: 'سرعة عادية', hint: 'حركة واضحة وهادئة للزهر والقطع' },
  { id: 'fast', label: 'سرعة سريعة', hint: 'إيقاع حماسي سريع للجولات المتتالية' },
];

export const DEFAULT_SNAKES_SETTINGS: SnakesLaddersSettings = {
  speed: 'normal',
  exactFinish: false,
};

/**
 * 7 balanced Golden Ladders (from < to), strictly non-overlapping with snakes and each other.
 */
export const BOARD_LADDERS: BoardLink[] = [
  { from: 4, to: 25 },
  { from: 13, to: 46 },
  { from: 33, to: 49 },
  { from: 42, to: 63 },
  { from: 50, to: 69 },
  { from: 62, to: 81 },
  { from: 74, to: 92 },
];

/**
 * 7 expressive Snakes (from > to), strictly non-overlapping with ladders and each other.
 */
export const BOARD_SNAKES: BoardLink[] = [
  { from: 27, to: 5, color: '#10B981', accent: '#6EE7B7' },
  { from: 40, to: 3, color: '#F43F5E', accent: '#FDA4AF' },
  { from: 43, to: 18, color: '#8B5CF6', accent: '#C4B5FD' },
  { from: 54, to: 31, color: '#14B8A6', accent: '#5EEAD4' },
  { from: 66, to: 45, color: '#F97316', accent: '#FDBA74' },
  { from: 89, to: 53, color: '#EC4899', accent: '#F9A8D4' },
  { from: 97, to: 78, color: '#EF4444', accent: '#FCA5A5' },
];

export const LADDER_MAP: Record<number, number> = Object.fromEntries(
  BOARD_LADDERS.map((l) => [l.from, l.to]),
);

export const SNAKE_MAP: Record<number, number> = Object.fromEntries(
  BOARD_SNAKES.map((s) => [s.from, s.to]),
);

/**
 * Converts a board square (1..100) into 10x10 Boustrophedon (zig-zag) grid coordinates.
 * - Bottom row (visual row 9): 1 → 10 left-to-right
 * - Next row up (visual row 8): 11 ← 20 right-to-left
 * - Top row (visual row 0): 100 ← 91 right-to-left (100 is top-left, 1 is bottom-left)
 */
export function getSquareCoords(square: number): {
  row: number;
  col: number;
  /** Center X in 0..1000 SVG viewBox space */
  cx: number;
  /** Center Y in 0..1000 SVG viewBox space */
  cy: number;
  /** Center X in 0..100 percentage */
  xPct: number;
  /** Center Y in 0..100 percentage */
  yPct: number;
} {
  const clamped = Math.max(1, Math.min(100, square));
  const zeroBased = clamped - 1;
  const rowFromBottom = Math.floor(zeroBased / 10);
  const posInRow = zeroBased % 10;
  const col = rowFromBottom % 2 === 0 ? posInRow : 9 - posInRow;
  const row = 9 - rowFromBottom;

  const xPct = col * 10 + 5;
  const yPct = row * 10 + 5;

  return {
    row,
    col,
    cx: xPct * 10,
    cy: yPct * 10,
    xPct,
    yPct,
  };
}

/**
 * Returns the 100 squares ordered in visual top-left to bottom-right CSS Grid order.
 */
export function buildVisualBoardSquares(): number[] {
  const squares: number[] = [];
  for (let visualRow = 0; visualRow < 10; visualRow++) {
    const rowFromBottom = 9 - visualRow;
    const isLeftToRight = rowFromBottom % 2 === 0;
    for (let col = 0; col < 10; col++) {
      const offset = isLeftToRight ? col : 9 - col;
      squares.push(rowFromBottom * 10 + offset + 1);
    }
  }
  return squares;
}

export const VISUAL_BOARD_SQUARES = buildVisualBoardSquares();
