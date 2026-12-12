/*
 * Marking:
 *   a right answer                                  +4
 *   part of a right answer, nothing wrong (MCQ)     +1 for each option picked
 *   a wrong answer                                  -1
 *   left blank                                       0
 *
 * Multiple choice: the admin lists the accepted answers, each a set of options, e.g. "A and C" or
 * "D". An option is wrong when it is in none of them (B here); picking any wrong option gives -1.
 * Otherwise a pick that holds a whole accepted answer gets +4 (A+C, D, A+C+D, A+D), and a pick that
 * holds none gets +1 for each option (A alone, C alone).
 *
 * Fill in the blank: the admin lists the accepted answers. Capitals and extra spaces don't matter;
 * spelling must be exact.
 *
 * Each quiz allows 5 minutes; after that, 1 mark is taken off for every started minute over.
 * A crossword is worth 10 marks if every square is right, otherwise 0.
 */

export const QUIZ_SECONDS = 5 * 60;
export const FULL_MARKS = 4;
export const WRONG_MARKS = -1;
export const CROSSWORD_MARKS = 10;

export type QuestionKind = 'mcq' | 'blank';

/** A question's answer key, ready for marking. */
export type AnswerKey = { kind: 'mcq'; sets: number[][]; optionCount: number } | { kind: 'blank'; accepted: string[] };

/** One member's answer to one question: the options picked, or the words typed. */
export type GivenAnswer = number[] | string;

/**
 * Reads the stored correct_options. Multiple choice is stored as a list of accepted sets
 * ([[0,2],[3]]); questions saved by earlier versions hold one flat set ([0,2]).
 */
export function parseMcqSets(raw: unknown): number[][] {
  if (!Array.isArray(raw)) return [];
  const sets = raw.length > 0 && raw.every(x => typeof x === 'number') ? [raw as number[]] : (raw as unknown[]);
  return sets
    .filter((s): s is number[] => Array.isArray(s))
    .map(s => Array.from(new Set(s.map(Number).filter(Number.isInteger))).sort((a, b) => a - b))
    .filter(s => s.length > 0);
}

export function parseBlankAnswers(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map(a => String(a)).filter(a => normalizeBlank(a) !== '') : [];
}

export const normalizeBlank = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * -1 when any picked option is in no accepted answer; otherwise +4 when the pick holds a whole
 * accepted answer, else +1 for each option picked. 0 when nothing is picked.
 */
export function scoreMcq(sets: number[][], chosen: number[]): number {
  const picked = Array.from(new Set(chosen));
  if (picked.length === 0) return 0;
  const rightOptions = new Set(sets.flat());
  if (picked.some(o => !rightOptions.has(o))) return WRONG_MARKS;
  if (sets.some(set => set.every(o => picked.includes(o)))) return FULL_MARKS;
  return picked.length;
}

export function scoreBlank(accepted: string[], typed: string): number {
  const given = normalizeBlank(typed);
  if (!given) return 0;
  return accepted.some(a => normalizeBlank(a) === given) ? FULL_MARKS : WRONG_MARKS;
}

export function scoreAnswer(key: AnswerKey, given: unknown): number {
  if (key.kind === 'blank') return scoreBlank(key.accepted, typeof given === 'string' ? given : '');
  const list = Array.isArray(given) ? given : given === undefined || given === null || given === '' ? [] : [given];
  // A pick of an option that has since been removed no longer counts.
  const chosen = list.map(Number).filter(o => Number.isInteger(o) && o >= 0 && o < key.optionCount);
  return scoreMcq(key.sets, chosen);
}

/** Marks lost for finishing late: 1 per started minute past the deadline. */
export function overtimePenalty(deadlineMs: number, submittedMs: number): number {
  const over = submittedMs - deadlineMs;
  return over > 0 ? Math.ceil(over / 60000) : 0;
}

export const maxQuizScore = (questionCount: number) => questionCount * FULL_MARKS;
