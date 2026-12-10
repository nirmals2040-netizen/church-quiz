/*
 * JEE Advanced style marking for questions that may have several correct options:
 *   all correct options chosen, nothing wrong   +4
 *   some correct options chosen, nothing wrong  +1 for each one chosen
 *   any wrong option chosen                     -1
 *   nothing chosen                               0
 * Each quiz allows 5 minutes; after that, 1 mark is taken off for every started minute over.
 */

export const QUIZ_SECONDS = 5 * 60;
export const FULL_MARKS = 4;

export function scoreQuestion(correct: number[], chosen: number[]): number {
  const picked = Array.from(new Set(chosen));
  if (picked.length === 0) return 0;
  if (picked.some(option => !correct.includes(option))) return -1;
  return picked.length === correct.length ? FULL_MARKS : picked.length;
}

/** Marks lost for finishing late: 1 per started minute past the deadline. */
export function overtimePenalty(deadlineMs: number, submittedMs: number): number {
  const over = submittedMs - deadlineMs;
  return over > 0 ? Math.ceil(over / 60000) : 0;
}

export const maxQuizScore = (questionCount: number) => questionCount * FULL_MARKS;
