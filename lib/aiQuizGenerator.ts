import { isQuestionTypingFriendly } from './buzzerEngine';
import {
  extractParentheticalAliases,
  sanitizeIkhdaahomQuestion,
  sanitizeTriviaQuestion,
  stripParentheticalExtras,
} from './quizOptionSanitizer';
import type {
  AiEvaluatableGameId,
  AiQuizDifficulty,
  AiRoundEvaluation,
  FlagsAnswerMode,
  FlagsQuestion,
  GameId,
  IkhdaahomQuestion,
  MazadPrompt,
  MeenElaqrabQuestion,
  MeenQuestion,
  ProverbsAnswerMode,
  ProverbsQuestion,
  RoyalRumblePrompt,
  TriviaQuestion,
  WhoAmICharacter,
  WyrQuestion,
} from '../types/game';

export const AI_SUPPORTED_GAME_IDS = new Set<GameId>([
  'trivia',
  'buzzer',
  'proverbs',
  'ikhdaahom',
  'meen-elaqrab',
  'who-am-i',
  'would-you-rather',
  'meen-feena',
  'mazad',
  'flags',
  'royal-rumble',
]);

export interface AiDeckOverrides {
  triviaDeck?: TriviaQuestion[];
  buzzerDeck?: TriviaQuestion[];
  proverbsDeck?: ProverbsQuestion[];
  flagsDeck?: FlagsQuestion[];
  ikhdaahomDeck?: IkhdaahomQuestion[];
  meenElaqrabDeck?: MeenElaqrabQuestion[];
  whoAmICharacters?: WhoAmICharacter[];
  wyrDeck?: WyrQuestion[];
  meenDeck?: MeenQuestion[];
  mazadDeck?: MazadPrompt[];
  royalRumbleDeck?: RoyalRumblePrompt[];
}

export interface AiDeckGenerationParams {
  gameId: GameId;
  count: number;
  category?: string;
  answerMode?: string;
  difficulty?: AiQuizDifficulty;
  language?: string;
  excludePrompts?: string[];
  timeoutMs?: number;
}

interface PrefetchCacheEntry {
  deck: AiDeckOverrides;
  createdAt: number;
}

const PREFETCH_TTL_MS = 10 * 60 * 1000;
const prefetchedDeckCache = new Map<string, PrefetchCacheEntry>();
const inFlightPrefetchRequests = new Map<string, Promise<AiDeckOverrides | null>>();

export function buildAiPrefetchKey(params: {
  roomCode: string;
  gameId: GameId;
  count: number;
  category?: string;
  answerMode?: string;
  difficulty?: AiQuizDifficulty;
}): string {
  return [
    params.roomCode.toUpperCase(),
    params.gameId,
    params.category ?? 'mixed',
    params.answerMode ?? 'mixed',
    params.difficulty ?? 'mixed',
    String(params.count),
  ].join('|');
}

function prunePrefetchCache(): void {
  const now = Date.now();
  for (const [key, entry] of prefetchedDeckCache.entries()) {
    if (now - entry.createdAt > PREFETCH_TTL_MS) {
      prefetchedDeckCache.delete(key);
    }
  }
  if (prefetchedDeckCache.size > 16) {
    const oldestKey = prefetchedDeckCache.keys().next().value;
    if (oldestKey) prefetchedDeckCache.delete(oldestKey);
  }
}

export function hasPrefetchedAiDeck(cacheKey: string): boolean {
  prunePrefetchCache();
  return prefetchedDeckCache.has(cacheKey);
}

function shuffleArr<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function shuffleFourOptions(
  correct: string,
  distractors: string[],
): { options: [string, string, string, string]; correctIndex: number } {
  const pool = [
    { text: correct, isCorrect: true },
    ...distractors.slice(0, 3).map((text) => ({ text, isCorrect: false })),
  ];
  while (pool.length < 4) {
    pool.push({ text: 'خيار آخر', isCorrect: false });
  }
  const mixed = shuffleArr(pool);
  return {
    options: [mixed[0].text, mixed[1].text, mixed[2].text, mixed[3].text],
    correctIndex: Math.max(0, mixed.findIndex((item) => item.isCorrect)),
  };
}

function assignRoundModes<T extends { roundMode: 'choices' | 'typing' }>(
  items: Omit<T, 'roundMode'>[],
  answerMode: ProverbsAnswerMode | FlagsAnswerMode,
): T[] {
  if (answerMode === 'choices') {
    return items.map((item) => ({ ...item, roundMode: 'choices' }) as T);
  }
  if (answerMode === 'typing') {
    return items.map((item) => ({ ...item, roundMode: 'typing' }) as T);
  }
  const indices = shuffleArr(items.map((_, idx) => idx));
  const typingCount = Math.max(1, Math.round(items.length * 0.45));
  const typingSet = new Set(indices.slice(0, typingCount));
  return items.map((item, idx) => ({
    ...item,
    roundMode: typingSet.has(idx) ? 'typing' : 'choices',
  })) as T[];
}

/**
 * Requests fresh AI-generated questions from the backend `/api/quiz/generate`.
 * Never throws; returns `null` immediately on timeout, network error, or missing key
 * so games automatically and seamlessly fall back to the expanded local banks.
 */
export async function generateAiDeckForGame(
  params: AiDeckGenerationParams,
): Promise<AiDeckOverrides | null> {
  if (!AI_SUPPORTED_GAME_IDS.has(params.gameId)) return null;

  const controller = new AbortController();
  const timeoutMs = params.timeoutMs ?? 25000;
  const timer =
    typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch('/api/quiz/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        gameId: params.gameId,
        count: params.count,
        category: params.category ?? 'mixed',
        answerMode: params.answerMode ?? 'mixed',
        difficulty: params.difficulty ?? 'mixed',
        language: params.language ?? 'ar',
        excludePrompts: params.excludePrompts ?? [],
      }),
    });

    if (!res.ok) {
      let errInfo: { code?: string; error?: string } | null = null;
      try {
        errInfo = (await res.json()) as { code?: string; error?: string };
      } catch {
        // Ignore JSON parse error on non-JSON error body
      }
      console.warn('[aiQuizGenerator] AI generation unavailable; using local fallback.', {
        gameId: params.gameId,
        status: res.status,
        code: errInfo?.code,
        error: errInfo?.error,
      });
      return null;
    }

    const data = (await res.json()) as { ok?: boolean; items?: unknown[]; error?: string };
    if (!data?.ok || !Array.isArray(data.items) || data.items.length === 0) {
      console.warn('[aiQuizGenerator] Empty AI items payload; using local fallback.', {
        gameId: params.gameId,
        error: data?.error,
      });
      return null;
    }

    const items = data.items;

    if (params.gameId === 'trivia' || params.gameId === 'buzzer') {
      const rawQuestions = items as TriviaQuestion[];
      const deck: TriviaQuestion[] = rawQuestions.map((rawQ) => {
        const q = sanitizeTriviaQuestion(rawQ);
        const correctText = q.options[q.correctIndex] ?? q.options[0];
        const distractors = q.options.filter((_, idx) => idx !== q.correctIndex);
        const shuffled = shuffleFourOptions(correctText, distractors);
        const normalized: TriviaQuestion = {
          ...q,
          options: shuffled.options,
          correctIndex: shuffled.correctIndex,
        };
        if (params.gameId === 'buzzer') {
          const mode =
            params.answerMode === 'choices'
              ? 'choices'
              : params.answerMode === 'typing'
                ? isQuestionTypingFriendly(normalized)
                  ? 'typing'
                  : 'choices'
                : isQuestionTypingFriendly(normalized) && Math.random() < 0.5
                  ? 'typing'
                  : 'choices';
          normalized.roundMode = mode;
        }
        return normalized;
      });
      return params.gameId === 'trivia' ? { triviaDeck: deck } : { buzzerDeck: deck };
    }

    if (params.gameId === 'proverbs') {
      interface RawAiProverb extends Omit<ProverbsQuestion, 'roundMode' | 'options' | 'correctIndex'> {
        distractors: [string, string, string];
      }
      const mapped = (items as RawAiProverb[]).map((p) => {
        const missingAliases = extractParentheticalAliases(p.missingPart);
        const cleanMissing = stripParentheticalExtras(p.missingPart);
        const cleanDistractors = (p.distractors ?? []).map((d) => stripParentheticalExtras(d));
        const { options, correctIndex } = shuffleFourOptions(cleanMissing, cleanDistractors);
        return {
          id: p.id,
          categoryId: p.categoryId,
          category: p.category,
          promptPart: p.promptPart,
          missingPart: cleanMissing,
          fullText: p.fullText,
          acceptedAnswers: Array.from(
            new Set([cleanMissing, ...(p.acceptedAnswers ?? []), ...missingAliases]),
          ),
          meaning: p.meaning,
          difficulty: p.difficulty,
          options,
          correctIndex,
        };
      });
      const mode: ProverbsAnswerMode =
        params.answerMode === 'choices' || params.answerMode === 'typing'
          ? params.answerMode
          : 'mixed';
      return { proverbsDeck: assignRoundModes<ProverbsQuestion>(mapped, mode) };
    }

    if (params.gameId === 'flags') {
      interface RawAiFlag extends Omit<FlagsQuestion, 'roundMode' | 'options' | 'correctIndex'> {
        distractors: [string, string, string];
      }
      const mapped = (items as RawAiFlag[]).map((f) => {
        const nameAliases = extractParentheticalAliases(f.nameAr);
        const cleanNameAr = stripParentheticalExtras(f.nameAr);
        const cleanDistractors = (f.distractors ?? []).map((d) => stripParentheticalExtras(d));
        const { options, correctIndex } = shuffleFourOptions(cleanNameAr, cleanDistractors);
        return {
          id: f.id,
          code: f.code,
          nameAr: cleanNameAr,
          acceptedAliases: Array.from(
            new Set([...(f.acceptedAliases ?? []), ...nameAliases]),
          ),
          region: f.region,
          continent: f.continent,
          capital: f.capital,
          difficulty: f.difficulty,
          options,
          correctIndex,
          fact: f.fact,
        };
      });
      const mode: FlagsAnswerMode =
        params.answerMode === 'choices' || params.answerMode === 'typing'
          ? params.answerMode
          : 'mixed';
      return { flagsDeck: assignRoundModes<FlagsQuestion>(mapped, mode) };
    }

    if (params.gameId === 'ikhdaahom') {
      return {
        ikhdaahomDeck: (items as IkhdaahomQuestion[]).map(sanitizeIkhdaahomQuestion),
      };
    }
    if (params.gameId === 'meen-elaqrab') {
      return { meenElaqrabDeck: items as MeenElaqrabQuestion[] };
    }
    if (params.gameId === 'who-am-i') {
      return { whoAmICharacters: items as WhoAmICharacter[] };
    }
    if (params.gameId === 'would-you-rather') {
      return { wyrDeck: items as WyrQuestion[] };
    }
    if (params.gameId === 'meen-feena') {
      return { meenDeck: items as MeenQuestion[] };
    }
    if (params.gameId === 'mazad') {
      return { mazadDeck: items as MazadPrompt[] };
    }
    if (params.gameId === 'royal-rumble') {
      return { royalRumbleDeck: items as RoyalRumblePrompt[] };
    }

    return null;
  } catch (err) {
    const reason =
      err instanceof Error
        ? err.name === 'AbortError'
          ? `Timeout after ${timeoutMs}ms`
          : err.message
        : String(err);
    console.warn('[aiQuizGenerator] Request failed; using local fallback.', {
      gameId: params.gameId,
      reason,
    });
    return null;
  } finally {
    if (typeof window !== 'undefined') {
      window.clearTimeout(timer);
    } else {
      clearTimeout(timer);
    }
  }
}

/**
 * Silently pre-warms a batch of AI questions in the background so starting or restarting
 * a match is near-instant. Deduplicates concurrent requests for the same key.
 */
export function prefetchAiDeckForGame(
  cacheKey: string,
  params: AiDeckGenerationParams,
): Promise<AiDeckOverrides | null> {
  if (!AI_SUPPORTED_GAME_IDS.has(params.gameId)) return Promise.resolve(null);
  prunePrefetchCache();

  const cached = prefetchedDeckCache.get(cacheKey);
  if (cached) return Promise.resolve(cached.deck);

  const inFlight = inFlightPrefetchRequests.get(cacheKey);
  if (inFlight) return inFlight;

  const promise = generateAiDeckForGame({
    ...params,
    timeoutMs: params.timeoutMs ?? 22000,
  })
    .then((deck) => {
      if (deck) {
        prefetchedDeckCache.set(cacheKey, { deck, createdAt: Date.now() });
        prunePrefetchCache();
      }
      return deck;
    })
    .catch(() => null)
    .finally(() => {
      inFlightPrefetchRequests.delete(cacheKey);
    });

  inFlightPrefetchRequests.set(cacheKey, promise);
  return promise;
}

/**
 * Returns and consumes a ready prefetched deck (0ms) or joins an already-running
 * background prefetch for the same key before falling back to a fresh request.
 */
export async function consumeOrGenerateAiDeck(
  cacheKey: string,
  params: AiDeckGenerationParams,
): Promise<AiDeckOverrides | null> {
  prunePrefetchCache();
  const cached = prefetchedDeckCache.get(cacheKey);
  if (cached) {
    prefetchedDeckCache.delete(cacheKey);
    return cached.deck;
  }

  const inFlight = inFlightPrefetchRequests.get(cacheKey);
  if (inFlight) {
    const deck = await inFlight;
    prefetchedDeckCache.delete(cacheKey);
    if (deck) return deck;
  }

  return generateAiDeckForGame(params);
}

export interface AiEvaluateEntryInput {
  entryId: string;
  playerId?: string;
  playerName?: string;
  text: string;
}

export interface AiEvaluateRoundRequest {
  gameId: AiEvaluatableGameId;
  roundKey: string;
  roundContext: {
    prompt?: string;
    category?: string;
    hint?: string;
    letter?: string;
    expectedAnswer?: string;
    acceptedAnswers?: string[];
  };
  entries: AiEvaluateEntryInput[];
  timeoutMs?: number;
}

export type AiEvaluateRoundResponse =
  | { ok: true; evaluation: AiRoundEvaluation }
  | { ok: false; error: string; code?: string };

/**
 * Evaluates open-ended player answers/solutions via server-side Gemini AI (`/api/quiz/evaluate`).
 * Never throws and never fabricates results on error.
 */
export async function evaluateAnswersWithAi(
  request: AiEvaluateRoundRequest,
): Promise<AiEvaluateRoundResponse> {
  if (!request.entries.length) {
    return {
      ok: false,
      code: 'NO_ENTRIES',
      error: 'لا توجد إجابات مكتوبة لتقييمها حالياً.',
    };
  }

  const controller = new AbortController();
  const timeoutMs = request.timeoutMs ?? 22000;
  const timer =
    typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch('/api/quiz/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        gameId: request.gameId,
        roundKey: request.roundKey,
        roundContext: request.roundContext,
        entries: request.entries,
      }),
    });

    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      evaluation?: AiRoundEvaluation;
      error?: string;
      code?: string;
    } | null;

    if (!res.ok || !data?.ok || !data.evaluation) {
      return {
        ok: false,
        code: data?.code ?? `HTTP_${res.status}`,
        error:
          data?.error ||
          'تعذر إتمام التقييم بالذكاء الاصطناعي حالياً. يمكنك المتابعة بالتحكيم اليدوي.',
      };
    }

    return { ok: true, evaluation: data.evaluation };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      error: isTimeout
        ? 'استغرق التقييم وقتاً أطول من المعتاد. يمكنك المحاولة مجدداً أو المتابعة بالتحكيم اليدوي.'
        : 'تعذر الاتصال بخدمة التقييم حالياً. يمكنك المتابعة بالتحكيم اليدوي.',
    };
  } finally {
    if (typeof window !== 'undefined') {
      window.clearTimeout(timer);
    } else {
      clearTimeout(timer);
    }
  }
}
