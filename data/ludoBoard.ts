import type { LudoColor } from '../types/game';

export const LUDO_BOARD_SIZE = 15;
export const LUDO_TOTAL_MAIN_TILES = 52;
export const LUDO_HOME_PROGRESS = 56;

export const LUDO_COLOR_ORDER: LudoColor[] = ['red', 'green', 'yellow', 'blue'];

export const LUDO_COLOR_THEMES: Record<
  LudoColor,
  { label: string; hex: string; lightHex: string; darkHex: string }
> = {
  red: {
    label: 'الأحمر',
    hex: '#EF4444',
    lightHex: '#FCA5A5',
    darkHex: '#991B1B',
  },
  green: {
    label: 'الأخضر',
    hex: '#22C55E',
    lightHex: '#86EFAC',
    darkHex: '#166534',
  },
  yellow: {
    label: 'الأصفر',
    hex: '#EAB308',
    lightHex: '#FDE047',
    darkHex: '#A16207',
  },
  blue: {
    label: 'الأزرق',
    hex: '#3B82F6',
    lightHex: '#93C5FD',
    darkHex: '#1E40AF',
  },
};

/**
 * [row, col] coordinates for the 4 piece slots inside each corner 6x6 base.
 * Leaves the top 22% strip clear for the player's avatar and name bar.
 */
export const LUDO_BASE_SLOTS: Record<LudoColor, [number, number][]> = {
  red: [
    [2.15, 1.4],
    [2.15, 3.6],
    [4.05, 1.4],
    [4.05, 3.6],
  ],
  green: [
    [2.15, 10.4],
    [2.15, 12.6],
    [4.05, 10.4],
    [4.05, 12.6],
  ],
  yellow: [
    [11.15, 10.4],
    [11.15, 12.6],
    [13.05, 10.4],
    [13.05, 12.6],
  ],
  blue: [
    [11.15, 1.4],
    [11.15, 3.6],
    [13.05, 1.4],
    [13.05, 3.6],
  ],
};

/**
 * 52-square clockwise main perimeter track in [row, col] (0..14).
 * Index 0 is Red's starting square [6, 1].
 */
export const LUDO_MAIN_TRACK: [number, number][] = [
  // 0..4: Red arm top row (left -> right)
  [6, 1],
  [6, 2],
  [6, 3],
  [6, 4],
  [6, 5],
  // 5..10: Top arm left col (bottom -> top)
  [5, 6],
  [4, 6],
  [3, 6],
  [2, 6],
  [1, 6],
  [0, 6],
  // 11: Top center turning square
  [0, 7],
  // 12..17: Top arm right col (top -> bottom)
  [0, 8],
  [1, 8], // 13: Green start
  [2, 8],
  [3, 8],
  [4, 8],
  [5, 8],
  // 18..23: Right arm top row (left -> right)
  [6, 9],
  [6, 10],
  [6, 11],
  [6, 12],
  [6, 13],
  [6, 14],
  // 24: Right center turning square
  [7, 14],
  // 25..30: Right arm bottom row (right -> left)
  [8, 14],
  [8, 13], // 26: Yellow start
  [8, 12],
  [8, 11],
  [8, 10],
  [8, 9],
  // 31..36: Bottom arm right col (top -> bottom)
  [9, 8],
  [10, 8],
  [11, 8],
  [12, 8],
  [13, 8],
  [14, 8],
  // 37: Bottom center turning square
  [14, 7],
  // 38..43: Bottom arm left col (bottom -> top)
  [14, 6],
  [13, 6], // 39: Blue start
  [12, 6],
  [11, 6],
  [10, 6],
  [9, 6],
  // 44..49: Left arm bottom row (right -> left)
  [8, 5],
  [8, 4],
  [8, 3],
  [8, 2],
  [8, 1],
  [8, 0],
  // 50: Left center turning square
  [7, 0],
  // 51: Pre-Red corner square
  [6, 0],
];

export const LUDO_START_TRACK_INDEX: Record<LudoColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

export const LUDO_STAR_TRACK_INDICES = new Set<number>([8, 21, 34, 47]);

export const LUDO_SAFE_TRACK_INDICES = new Set<number>([
  0, 8, 13, 21, 26, 34, 39, 47,
]);

/**
 * 5 colored home-stretch cells per color (progress 51..55).
 */
export const LUDO_HOME_STRETCHES: Record<LudoColor, [number, number][]> = {
  red: [
    [7, 1],
    [7, 2],
    [7, 3],
    [7, 4],
    [7, 5],
  ],
  green: [
    [1, 7],
    [2, 7],
    [3, 7],
    [4, 7],
    [5, 7],
  ],
  yellow: [
    [7, 13],
    [7, 12],
    [7, 11],
    [7, 10],
    [7, 9],
  ],
  blue: [
    [13, 7],
    [12, 7],
    [11, 7],
    [10, 7],
    [9, 7],
  ],
};

const HOME_TRIANGLE_PERCENT: Record<LudoColor, { xPercent: number; yPercent: number }> = {
  red: { xPercent: 43.2, yPercent: 50 },
  green: { xPercent: 50, yPercent: 43.2 },
  yellow: { xPercent: 56.8, yPercent: 50 },
  blue: { xPercent: 50, yPercent: 56.8 },
};

export function getMainTrackIndexForProgress(
  color: LudoColor,
  progress: number,
): number | null {
  if (progress < 0 || progress > 50) return null;
  return (LUDO_START_TRACK_INDEX[color] + progress) % LUDO_TOTAL_MAIN_TILES;
}

export function getLudoPieceCoords(
  color: LudoColor,
  pieceIndex: number,
  progress: number,
): { xPercent: number; yPercent: number; cellKey: string } {
  if (progress < 0) {
    const slots = LUDO_BASE_SLOTS[color];
    const [row, col] = slots[pieceIndex % slots.length];
    return {
      xPercent: ((col + 0.5) / LUDO_BOARD_SIZE) * 100,
      yPercent: ((row + 0.5) / LUDO_BOARD_SIZE) * 100,
      cellKey: `base:${color}:${pieceIndex}`,
    };
  }

  if (progress <= 50) {
    const trackIdx = getMainTrackIndexForProgress(color, progress) ?? 0;
    const [row, col] = LUDO_MAIN_TRACK[trackIdx];
    return {
      xPercent: ((col + 0.5) / LUDO_BOARD_SIZE) * 100,
      yPercent: ((row + 0.5) / LUDO_BOARD_SIZE) * 100,
      cellKey: `track:${trackIdx}`,
    };
  }

  if (progress < LUDO_HOME_PROGRESS) {
    const stretchIdx = Math.min(4, Math.max(0, progress - 51));
    const [row, col] = LUDO_HOME_STRETCHES[color][stretchIdx];
    return {
      xPercent: ((col + 0.5) / LUDO_BOARD_SIZE) * 100,
      yPercent: ((row + 0.5) / LUDO_BOARD_SIZE) * 100,
      cellKey: `stretch:${color}:${stretchIdx}`,
    };
  }

  const center = HOME_TRIANGLE_PERCENT[color];
  return {
    xPercent: center.xPercent,
    yPercent: center.yPercent,
    cellKey: `home:${color}`,
  };
}
