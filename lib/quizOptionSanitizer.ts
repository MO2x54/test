import type { IkhdaahomQuestion, TriviaQuestion } from '../types/game';

const PARENTHETICAL_SEGMENT_RE = /\s*(?:\([^()]*\)|（[^（）]*）)\s*/g;
const PARENTHETICAL_CAPTURE_RE = /(?:\(([^()]+)\)|（([^（）]+)）)/g;
const EXPLANATORY_PREFIX_RE = /^(?:مثل|ومنها|أي|يعني|في\s+|لأن|حيث|وهو|وهي)\b/;

/**
 * Extracts short alternative names/aliases from parenthetical notes
 * (e.g. "لينك (Link)" -> ["Link"], "الفهد الصياد (الشيتا)" -> ["الشيتا"])
 * so Buzzer/typing matching can preserve them in `acceptedAnswers`
 * even after stripping parenthetical extras from visible choice buttons.
 */
export function extractParentheticalAliases(raw: string): string[] {
  if (!raw || typeof raw !== 'string') return [];
  const aliases: string[] = [];
  const seen = new Set<string>();

  for (const match of raw.matchAll(PARENTHETICAL_CAPTURE_RE)) {
    const inner = (match[1] ?? match[2] ?? '').replace(/\s+/g, ' ').trim();
    if (!inner) continue;

    const parts = inner.split(/\s*(?:\/|،|,|\s+أو\s+|\s+او\s+)\s*/);
    for (const part of parts) {
      const clean = part.trim();
      if (!clean || clean.length < 2 || clean.length > 36) continue;
      if (EXPLANATORY_PREFIX_RE.test(clean)) continue;
      if (clean.split(/\s+/).length > 4) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        aliases.push(clean);
      }
    }
  }

  return aliases;
}

/**
 * Removes parenthetical translations, clarifications, and extra notes from
 * quiz answer choices (e.g. "لينك (Link)" -> "لينك") while keeping clean Arabic text.
 */
export function stripParentheticalExtras(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  let cleaned = trimmed;
  // Loop up to 4 passes to handle any nested parentheses safely
  for (let pass = 0; pass < 4; pass++) {
    const next = cleaned.replace(PARENTHETICAL_SEGMENT_RE, ' ');
    if (next === cleaned) break;
    cleaned = next;
  }

  cleaned = cleaned
    .replace(/\s+([،,؛;.!?؟])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length > 0) {
    return cleaned;
  }

  // Fallback if the entire option was enclosed in parentheses
  const unwrapped = trimmed
    .replace(/[()（）]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return unwrapped || trimmed;
}

/**
 * Sanitizes a 4-option choice tuple while guarding against accidental duplicate
 * options if two choices differed only by their parenthetical text.
 */
export function sanitizeQuizOptions(
  options: [string, string, string, string],
): [string, string, string, string] {
  const cleaned = options.map((opt) => stripParentheticalExtras(opt));
  const counts = new Map<string, number>();
  for (const item of cleaned) {
    const key = item.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const finalOpts = cleaned.map((item, idx) => {
    const key = item.toLowerCase();
    if ((counts.get(key) ?? 0) > 1) {
      // Only if stripping caused an exact collision between two options,
      // remove the brackets themselves so the option stays readable and distinct.
      return options[idx]
        .replace(/[()（）]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }
    return item;
  });

  return [finalOpts[0], finalOpts[1], finalOpts[2], finalOpts[3]];
}

/**
 * Sanitizes all options of a Trivia/Buzzer question and preserves any useful
 * aliases that were inside parentheses of the correct option into `acceptedAnswers`.
 */
export function sanitizeTriviaQuestion(question: TriviaQuestion): TriviaQuestion {
  const correctRaw = question.options[question.correctIndex] ?? '';
  const extractedAliases = extractParentheticalAliases(correctRaw);
  const cleanOptions = sanitizeQuizOptions(question.options);

  const mergedAccepted: string[] = [];
  const seen = new Set<string>();
  for (const candidate of [
    ...(question.acceptedAnswers ?? []),
    ...extractedAliases,
  ]) {
    const clean = candidate.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      mergedAccepted.push(clean);
    }
  }

  const next: TriviaQuestion = {
    ...question,
    options: cleanOptions,
  };

  if (mergedAccepted.length > 0) {
    next.acceptedAnswers = mergedAccepted;
  }

  return next;
}

/**
 * Sanitizes an Ikhdaahom question's truth answer and decoy lies so parenthetical
 * clarifications never visually expose the true answer during voting.
 */
export function sanitizeIkhdaahomQuestion(
  question: IkhdaahomQuestion,
): IkhdaahomQuestion {
  return {
    ...question,
    correctAnswer: stripParentheticalExtras(question.correctAnswer),
    sampleLies: (question.sampleLies ?? []).map((lie) =>
      stripParentheticalExtras(lie),
    ),
  };
}
