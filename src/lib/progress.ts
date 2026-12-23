import { getDb } from '@/lib/db';

/*
 * Each checkpoint goes: quiz, then the learning shared with the team, then the crossword.
 */

export async function hasSubmittedQuiz(userId: number, quizId: number) {
  const r = await getDb().execute({
    sql: 'SELECT 1 FROM quiz_submissions WHERE user_id = ? AND quiz_id = ?',
    args: [userId, quizId],
  });
  return r.rows.length > 0;
}

/** Learnings open once the quiz is submitted. */
export async function learningUnlocked(userId: number, quizId: number) {
  return hasSubmittedQuiz(userId, quizId);
}

/** The learning step is done once the learning is shared, or the member chose to skip it. */
export async function hasSharedLearning(userId: number, quizId: number) {
  const r = await getDb().execute({
    sql: 'SELECT 1 FROM learnings WHERE user_id = ? AND quiz_id = ? UNION ALL SELECT 1 FROM learning_skips WHERE user_id = ? AND quiz_id = ?',
    args: [userId, quizId, userId, quizId],
  });
  return r.rows.length > 0;
}

/** The crossword opens once the quiz is submitted and the learning is shared. */
export async function crosswordUnlocked(userId: number, quizId: number) {
  return (await hasSubmittedQuiz(userId, quizId)) && (await hasSharedLearning(userId, quizId));
}
