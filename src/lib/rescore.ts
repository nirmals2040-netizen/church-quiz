import type { Client } from '@libsql/client';
import { AnswerKey, parseBlankAnswers, parseMcqSets, scoreAnswer } from './scoring';

export interface MarkableQuestion {
  id: number;
  key: AnswerKey;
}

/** Turns a stored question row into its answer key. */
export function answerKeyOf(row: Record<string, unknown>): AnswerKey {
  const correct = JSON.parse(String(row.correct_options));
  if (String(row.kind || 'mcq') === 'blank') return { kind: 'blank', accepted: parseBlankAnswers(correct) };
  return { kind: 'mcq', sets: parseMcqSets(correct), optionCount: (JSON.parse(String(row.options)) as string[]).length };
}

export async function loadMarkableQuestions(db: Client, quizId: number): Promise<MarkableQuestion[]> {
  const rows = await db.execute({ sql: 'SELECT id, kind, options, correct_options FROM questions WHERE quiz_id = ?', args: [quizId] });
  return rows.rows.map(q => ({ id: Number(q.id), key: answerKeyOf(q) }));
}

/** Marks a set of answers ({ questionId: [optionIndex, …] or "typed words" }) against the current key. */
export function markAnswers(questions: MarkableQuestion[], answers: Record<string, unknown>): number {
  return questions.reduce((total, q) => total + scoreAnswer(q.key, answers[q.id]), 0);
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
