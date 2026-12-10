import { getDb } from '@/lib/db';

export async function hasSubmittedQuiz(userId: number, quizId: number) {
  const r = await getDb().execute({
    sql: 'SELECT 1 FROM quiz_submissions WHERE user_id = ? AND quiz_id = ?',
    args: [userId, quizId],
  });
  return r.rows.length > 0;
}

/** Learnings open once the quiz is submitted and the crossword (if the quiz has one) is submitted. */
export async function learningUnlocked(userId: number, quizId: number) {
  const db = getDb();
  if (!(await hasSubmittedQuiz(userId, quizId))) return false;
  const puzzle = await db.execute({ sql: 'SELECT 1 FROM crossword_puzzles WHERE quiz_id = ?', args: [quizId] });
  if (puzzle.rows.length === 0) return true;
  const progress = await db.execute({
    sql: 'SELECT submitted FROM crossword_progress WHERE user_id = ? AND quiz_id = ?',
    args: [userId, quizId],
  });
  return progress.rows.length > 0 && Number(progress.rows[0].submitted) === 1;
}

