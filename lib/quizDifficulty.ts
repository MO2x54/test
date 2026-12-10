import type { QuizDifficulty, QuizConcreteDifficulty } from '../types/game';

export interface QuizDifficultyOption {
  id: QuizDifficulty;
  label: string;
}

export const QUIZ_DIFFICULTY_OPTIONS: QuizDifficultyOption[] = [
  { id: 'random', label: 'عشوائي' },
  { id: 'easy', label: 'سهل' },
  { id: 'medium', label: 'متوسط' },
  { id: 'hard', label: 'صعب' },
];

export function normalizeQuizDifficulty(raw: unknown): QuizDifficulty {
  if (typeof raw !== 'string') return 'random';
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'easy' || trimmed === 'سهل') return 'easy';
  if (trimmed === 'medium' || trimmed === 'متوسط') return 'medium';
  if (trimmed === 'hard' || trimmed === 'صعب') return 'hard';
  return 'random';
}

export function normalizeConcreteDifficulty(
  raw: unknown,
): QuizConcreteDifficulty | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'easy' || trimmed === 'سهل') return 'easy';
  if (trimmed === 'medium' || trimmed === 'متوسط') return 'medium';
  if (trimmed === 'hard' || trimmed === 'صعب') return 'hard';
  return null;
}

export function getQuizDifficultyLabel(difficulty: QuizDifficulty | undefined): string {
  const norm = normalizeQuizDifficulty(difficulty);
  if (norm === 'easy') return 'سهل';
  if (norm === 'medium') return 'متوسط';
  if (norm === 'hard') return 'صعب';
  return 'عشوائي';
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministically assigns a sensible, balanced difficulty tier (`easy`, `medium`, `hard`)
 * for local quiz entries that do not explicitly specify a `difficulty` field in JSON.
 * Combines a normalized complexity score (0..100) with a small deterministic jitter based on ID
 * so every category maintains a healthy balance across all three levels.
 */
export function inferBalancedQuizDifficulty(
  id: string,
  complexityScore: number,
): QuizConcreteDifficulty {
  const clamped = Math.max(0, Math.min(100, complexityScore));
  const jitter = ((stableHash(id || 'item') % 25) - 12); // -12..+12
  const adjusted = clamped + jitter;
  if (adjusted < 36) return 'easy';
  if (adjusted < 68) return 'medium';
  return 'hard';
}

/**
 * Safely filters a quiz question pool by the selected difficulty.
 * - If difficulty is `'random'`, returns the full pool untouched.
 * - If filtering yields zero items, safely falls back to the full pool so gameplay never breaks.
 * - If filtering yields fewer items than `minDesiredCount`, returns the matched pool (which is
 *   then complemented by deck pickers or fallback if needed).
 */
export function filterPoolByQuizDifficulty<T>(
  pool: T[],
  difficulty: QuizDifficulty | undefined,
  getItemDifficulty: (item: T) => QuizConcreteDifficulty | null | undefined,
  minDesiredCount = 1,
): T[] {
  const norm = normalizeQuizDifficulty(difficulty);
  if (norm === 'random' || pool.length === 0) return pool;

  const exact = pool.filter((item) => getItemDifficulty(item) === norm);
  if (exact.length >= minDesiredCount) return exact;
  if (exact.length > 0 && exact.length >= Math.min(minDesiredCount, 3)) {
    return exact;
  }

  // Soft-pad with adjacent tier (medium <-> easy/hard) if an exact sub-category+difficulty slice is very small
  if (exact.length > 0) {
    const exactSet = new Set(exact);
    const adjacent: QuizConcreteDifficulty =
      norm === 'medium' ? 'easy' : 'medium';
    const extras = pool.filter(
      (item) => !exactSet.has(item) && getItemDifficulty(item) === adjacent,
    );
    const combined = [...exact, ...extras];
    if (combined.length > 0) return combined;
  }

  return pool;
}
