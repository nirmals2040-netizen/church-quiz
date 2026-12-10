import type { Client } from '@libsql/client';
import { scoreQuestion } from './scoring';

export interface MarkableQuestion {
  id: number;
  correct: number[];
  optionCount: number;
}

export async function loadMarkableQuestions(db: Client, quizId: number): Promise<MarkableQuestion[]> {
  const rows = await db.execute({ sql: 'SELECT id, options, correct_options FROM questions WHERE quiz_id = ?', args: [quizId] });
  return rows.rows.map(q => ({
    id: Number(q.id),
    correct: (JSON.parse(String(q.correct_options)) as number[]).map(Number),
    optionCount: (JSON.parse(String(q.options)) as string[]).length,
  }));
}

/** Marks a set of picks ({ questionId: [optionIndex, …] }) against the quiz's current answer key. */
export function markAnswers(questions: MarkableQuestion[], answers: Record<string, unknown>): number {
  let raw = 0;
  for (const q of questions) {
    const picked = answers[q.id];
    const list = Array.isArray(picked) ? picked : picked === undefined || picked === null ? [] : [picked];
    // A pick of an option that has since been removed no longer counts.
    const chosen = list.map(Number).filter(o => Number.isInteger(o) && o >= 0 && o < q.optionCount);
    raw += scoreQuestion(q.correct, chosen);
  }
  return raw;
}

/**
 * Re-marks every submission of a quiz against its current questions and answer key, keeping each
 * member's overtime penalty. Team scores, ranks and stats read these numbers, so they follow.
 * Returns how many submissions were re-marked.
 */
export async function rescoreQuiz(db: Client, quizId: number): Promise<number> {
  const questions = await loadMarkableQuestions(db, quizId);
  const subs = await db.execute({ sql: 'SELECT id, answers, time_penalty FROM quiz_submissions WHERE quiz_id = ?', args: [quizId] });
  if (subs.rows.length === 0) return 0;

  const updates = subs.rows.map(s => {
    let answers: Record<string, unknown> = {};
    try {
      answers = JSON.parse(String(s.answers)) || {};
    } catch {
      answers = {};
    }
    const raw = markAnswers(questions, answers);
    const penalty = Number(s.time_penalty) || 0;
    return { sql: 'UPDATE quiz_submissions SET raw_score = ?, score = ? WHERE id = ?', args: [raw, raw - penalty, Number(s.id)] };
  });
  await db.batch(updates, 'write');
  return updates.length;
}
