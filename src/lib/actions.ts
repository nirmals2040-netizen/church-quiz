'use server';

import { getDb, initDb } from '@/lib/db';
import { createToken, requireAdmin, requireAuth, SessionUser, TeamRole } from '@/lib/auth';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { overtimePenalty } from '@/lib/scoring';
import { loadMarkableQuestions, markAnswers, rescoreQuiz } from '@/lib/rescore';
import { notifyAdmin, siteUrl } from '@/lib/notify';
import { buildCrossword, WordEntry } from '@/lib/crossword';
import { hasSubmittedQuiz, learningUnlocked } from '@/lib/progress';

type Result = { error?: string; success?: boolean };

const USERNAME_RULE = /^[a-z0-9_.]{3,20}$/;

async function setSessionCookie(userId: number) {
  cookies().set('quiz_session', await createToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7,
    path: '/',
  });
}

async function session(): Promise<SessionUser | null> {
  await initDb();
  try {
    return await requireAuth();
  } catch {
    return null;
  }
}

async function admin(): Promise<SessionUser | null> {
  await initDb();
  try {
    return await requireAdmin();
  } catch {
    return null;
  }
}

// ───────────── Accounts ─────────────

export async function registerUser(formData: FormData): Promise<Result & { pending?: boolean }> {
  await initDb();
  const db = getDb();

  const name = String(formData.get('name') || '').trim();
  const username = String(formData.get('username') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');
  const teamId = parseInt(String(formData.get('teamId')));

  if (!name || !username || !password || !teamId) return { error: 'All fields are required' };
  if (!USERNAME_RULE.test(username)) {
    return { error: 'Username must be 3–20 characters: lowercase letters, numbers, dots or underscores' };
  }
  if (password.length < 6) return { error: 'Password must be at least 6 characters' };

  const existing = await db.execute({ sql: 'SELECT id FROM users WHERE username = ? OR email = ?', args: [username, username] });
  if (existing.rows.length > 0) return { error: 'That username is already taken' };

  const team = await db.execute({ sql: 'SELECT name FROM teams WHERE id = ?', args: [teamId] });
  if (team.rows.length === 0) return { error: 'Please choose a team' };

  // The very first account becomes the admin and needs no approval.
  const userCount = await db.execute('SELECT COUNT(*) AS count FROM users');
  const isFirstUser = Number(userCount.rows[0].count) === 0;

  const passwordHash = await bcrypt.hash(password, 10);
  // email is a legacy NOT NULL UNIQUE column; a username can never contain "@", so it cannot clash.
  const result = await db.execute({
    sql: 'INSERT INTO users (name, username, email, password_hash, team_id, is_admin, is_approved) VALUES (?, ?, ?, ?, ?, ?, ?)',
    args: [name, username, username, passwordHash, teamId, isFirstUser ? 1 : 0, isFirstUser ? 1 : 0],
  });

  if (isFirstUser) {
    await setSessionCookie(Number(result.lastInsertRowid));
    revalidatePath('/');
    return { success: true, pending: false };
  }

  await notifyAdmin(
    'New registration waiting',
    `${name} (@${username}) wants to join ${team.rows[0].name}. Open the admin panel to approve.`,
    siteUrl('/admin?tab=users')
  );
  revalidatePath('/admin');
  return { success: true, pending: true };
}

export async function loginUser(formData: FormData): Promise<Result> {
  await initDb();
  const db = getDb();

  const login = String(formData.get('username') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');
  if (!login || !password) return { error: 'Username and password are required' };

  // Accounts made before usernames can still sign in with their email.
  const result = await db.execute({
    sql: 'SELECT id, password_hash, is_approved FROM users WHERE username = ? OR lower(email) = ?',
    args: [login, login],
  });
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(password, String(user.password_hash)))) {
    return { error: 'Invalid username or password' };
  }
  if (Number(user.is_approved) !== 1) {
    return { error: 'Your registration is waiting for the admin to approve it. Please try again later.' };
  }

  await setSessionCookie(Number(user.id));
  revalidatePath('/');
  return { success: true };
}

export async function logoutUser() {
  cookies().delete('quiz_session');
  revalidatePath('/');
}

// ───────────── Quiz, crossword, learnings ─────────────

export async function submitQuiz(quizId: number, answers: Record<number, number[]>): Promise<Result> {
  const user = await session();
  if (!user) return { error: 'You must be logged in' };
  const db = getDb();
  const submittedAt = Date.now();

  const quiz = await db.execute({ sql: 'SELECT is_unlocked FROM quizzes WHERE id = ?', args: [quizId] });
  if (quiz.rows.length === 0 || Number(quiz.rows[0].is_unlocked) !== 1) return { error: 'This quiz is sealed' };

  const existing = await db.execute({
    sql: 'SELECT id FROM quiz_submissions WHERE user_id = ? AND quiz_id = ?',
    args: [user.id, quizId],
  });
  if (existing.rows.length > 0) return { error: 'You have already submitted this quiz' };

  const attempt = await db.execute({
    sql: 'SELECT deadline_at FROM quiz_attempts WHERE user_id = ? AND quiz_id = ?',
    args: [user.id, quizId],
  });
  const deadline = attempt.rows.length ? Number(attempt.rows[0].deadline_at) : submittedAt;

  const raw = markAnswers(await loadMarkableQuestions(db, quizId), answers);
  const penalty = overtimePenalty(deadline, submittedAt);

  await db.execute({
    sql: 'INSERT INTO quiz_submissions (user_id, quiz_id, score, raw_score, time_penalty, answers) VALUES (?, ?, ?, ?, ?, ?)',
    args: [user.id, quizId, raw - penalty, raw, penalty, JSON.stringify(answers)],
  });

  revalidatePath('/');
  revalidatePath('/leaderboard');
  return { success: true };
}

export async function saveCrosswordProgress(quizId: number, progressData: string, completed: boolean, submitted = false): Promise<Result> {
  const user = await session();
  if (!user) return { error: 'You must be logged in' };
  if (!(await hasSubmittedQuiz(user.id, quizId))) return { error: 'Submit the quiz first' };

  await getDb().execute({
    sql: `INSERT INTO crossword_progress (user_id, quiz_id, completed, submitted, progress_data) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(user_id, quiz_id) DO UPDATE SET
            progress_data = CASE WHEN submitted = 1 THEN progress_data ELSE excluded.progress_data END,
            completed = CASE WHEN submitted = 1 THEN completed ELSE excluded.completed END,
            submitted = CASE WHEN submitted = 1 OR excluded.submitted = 1 THEN 1 ELSE 0 END,
            updated_at = CURRENT_TIMESTAMP`,
    args: [user.id, quizId, completed ? 1 : 0, submitted ? 1 : 0, progressData],
  });
  if (submitted) revalidatePath(`/quiz/${quizId}/learnings`);
  return { success: true };
}

export async function saveLearning(quizId: number, content: string): Promise<Result> {
  const user = await session();
  if (!user) return { error: 'You must be logged in' };
  const text = content.trim();
  if (!text) return { error: 'Your learning cannot be empty' };
  if (text.length > 4000) return { error: 'Please keep your learning under 4000 characters' };
  if (!(await learningUnlocked(user.id, quizId))) return { error: 'Finish the quiz and the crossword first' };

  const db = getDb();
  const existing = await db.execute({ sql: 'SELECT id FROM learnings WHERE user_id = ? AND quiz_id = ?', args: [user.id, quizId] });
  if (existing.rows.length > 0) return { error: 'You have already shared your learning for this quiz' };

  await db.execute({ sql: 'INSERT INTO learnings (user_id, quiz_id, content) VALUES (?, ?, ?)', args: [user.id, quizId, text] });
  revalidatePath(`/quiz/${quizId}/learnings`);
  return { success: true };
}

// ───────────── Admin: quizzes ─────────────

const QUIZ_FLAGS = { open: 'is_unlocked', answers: 'answers_unlocked', marks: 'marks_unlocked' } as const;

export async function adminSetQuizFlag(quizId: number, flag: keyof typeof QUIZ_FLAGS, value: boolean): Promise<Result> {
  if (!(await admin())) return { error: 'Admin access required' };
  const column = QUIZ_FLAGS[flag];
  if (!column) return { error: 'Unknown setting' };
  await getDb().execute({ sql: `UPDATE quizzes SET ${column} = ? WHERE id = ?`, args: [value ? 1 : 0, quizId] });
  revalidatePath('/', 'layout');
  return { success: true };
}

function validateQuestion(questionText: string, options: string[], correctOptions: number[]) {
  const clean = options.map(o => o.trim());
  if (!questionText.trim()) return 'Write the question';
  if (clean.length < 2 || clean.some(o => !o)) return 'Fill in at least two options and leave no option blank';
  if (correctOptions.length === 0) return 'Tick at least one correct option';
  if (correctOptions.some(i => i < 0 || i >= clean.length)) return 'A correct option is out of range';
  return null;
}

export async function adminAddQuestion(quizId: number, questionText: string, options: string[], correctOptions: number[]): Promise<RescoreResult> {
  if (!(await admin())) return { error: 'Admin access required' };
  const problem = validateQuestion(questionText, options, correctOptions);
  if (problem) return { error: problem };
  const db = getDb();
  const maxOrder = await db.execute({ sql: 'SELECT MAX(sort_order) AS m FROM questions WHERE quiz_id = ?', args: [quizId] });
  await db.execute({
    sql: 'INSERT INTO questions (quiz_id, question_text, options, correct_options, sort_order) VALUES (?, ?, ?, ?, ?)',
    args: [quizId, questionText.trim(), JSON.stringify(options.map(o => o.trim())), JSON.stringify([...correctOptions].sort()), Number(maxOrder.rows[0].m || 0) + 1],
  });
  return afterQuestionChange(quizId);
}

type RescoreResult = Result & { rescored?: number };

/** Re-marks everyone who already took the quiz, then refreshes every page that shows marks. */
async function afterQuestionChange(quizId: number): Promise<RescoreResult> {
  const rescored = await rescoreQuiz(getDb(), quizId);
  revalidatePath('/', 'layout');
  return { success: true, rescored };
}

async function quizOfQuestion(questionId: number): Promise<number | null> {
  const row = await getDb().execute({ sql: 'SELECT quiz_id FROM questions WHERE id = ?', args: [questionId] });
  return row.rows.length ? Number(row.rows[0].quiz_id) : null;
}

export async function adminUpdateQuestion(questionId: number, questionText: string, options: string[], correctOptions: number[]): Promise<RescoreResult> {
  if (!(await admin())) return { error: 'Admin access required' };
  const problem = validateQuestion(questionText, options, correctOptions);
  if (problem) return { error: problem };
  const quizId = await quizOfQuestion(questionId);
  if (quizId === null) return { error: 'That question no longer exists' };
  await getDb().execute({
    sql: 'UPDATE questions SET question_text = ?, options = ?, correct_options = ? WHERE id = ?',
    args: [questionText.trim(), JSON.stringify(options.map(o => o.trim())), JSON.stringify([...correctOptions].sort()), questionId],
  });
  return afterQuestionChange(quizId);
}

export async function adminDeleteQuestion(questionId: number): Promise<RescoreResult> {
  if (!(await admin())) return { error: 'Admin access required' };
  const quizId = await quizOfQuestion(questionId);
  if (quizId === null) return { error: 'That question no longer exists' };
  await getDb().execute({ sql: 'DELETE FROM questions WHERE id = ?', args: [questionId] });
  return afterQuestionChange(quizId);
}

export async function adminSaveCrossword(quizId: number, entries: WordEntry[]): Promise<Result & { unplaced?: string[] }> {
  if (!(await admin())) return { error: 'Admin access required' };
  const { puzzle, unplaced } = buildCrossword(entries);
  if (!puzzle) return { error: 'Add at least one word (2+ letters) with a clue' };
  await getDb().execute({
    sql: `INSERT INTO crossword_puzzles (quiz_id, puzzle_data) VALUES (?, ?)
          ON CONFLICT(quiz_id) DO UPDATE SET puzzle_data = excluded.puzzle_data`,
    args: [quizId, JSON.stringify(puzzle)],
  });
  revalidatePath('/admin');
  revalidatePath(`/quiz/${quizId}/crossword`);
  return { success: true, unplaced };
}

export async function adminDeleteCrossword(quizId: number): Promise<Result> {
  if (!(await admin())) return { error: 'Admin access required' };
  await getDb().execute({ sql: 'DELETE FROM crossword_puzzles WHERE quiz_id = ?', args: [quizId] });
  revalidatePath('/admin');
  return { success: true };
}

// ───────────── Admin: users and teams ─────────────

export async function adminApproveUser(userId: number): Promise<Result> {
  if (!(await admin())) return { error: 'Admin access required' };
  await getDb().execute({ sql: 'UPDATE users SET is_approved = 1 WHERE id = ?', args: [userId] });
  revalidatePath('/', 'layout');
  return { success: true };
}

export async function adminRejectUser(userId: number): Promise<Result> {
  if (!(await admin())) return { error: 'Admin access required' };
  await getDb().execute({ sql: 'DELETE FROM users WHERE id = ? AND is_approved = 0', args: [userId] });
  revalidatePath('/admin');
  return { success: true };
}

export async function adminSetTeamRole(userId: number, role: TeamRole): Promise<Result> {
  if (!(await admin())) return { error: 'Admin access required' };
  if (!['member', 'captain', 'vice-captain'].includes(role)) return { error: 'Invalid team role' };
  await getDb().execute({ sql: 'UPDATE users SET team_role = ? WHERE id = ?', args: [role, userId] });
  revalidatePath('/', 'layout');
  return { success: true };
}

/** For a member who forgot their password: the admin sets a new one and tells them. */
export async function adminSetPassword(userId: number, newPassword: string): Promise<Result> {
  if (!(await admin())) return { error: 'Admin access required' };
  if (typeof newPassword !== 'string' || newPassword.length < 6) return { error: 'The new password must be at least 6 characters' };
  if (newPassword.length > 200) return { error: 'That password is too long' };
  const hash = await bcrypt.hash(newPassword, 10);
  const res = await getDb().execute({ sql: 'UPDATE users SET password_hash = ? WHERE id = ?', args: [hash, userId] });
  if (res.rowsAffected === 0) return { error: 'That member no longer exists' };
  return { success: true };
}

/** Wipes a member's progress so they start the journey again from the first quiz. */
export async function adminResetUser(userId: number): Promise<Result> {
  if (!(await admin())) return { error: 'Admin access required' };
  await getDb().batch(
    [
      { sql: 'DELETE FROM quiz_submissions WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM quiz_attempts WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM crossword_progress WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM learnings WHERE user_id = ?', args: [userId] },
    ],
    'write'
  );
  revalidatePath('/', 'layout');
  return { success: true };
}

export async function adminDeleteUser(userId: number): Promise<Result> {
  const me = await admin();
  if (!me) return { error: 'Admin access required' };
  if (me.id === userId) return { error: 'You cannot delete your own admin account' };
  await getDb().batch(
    [
      { sql: 'DELETE FROM quiz_attempts WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM quiz_submissions WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM learnings WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM crossword_progress WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM users WHERE id = ?', args: [userId] },
    ],
    'write'
  );
  revalidatePath('/', 'layout');
  return { success: true };
}

export async function adminDeleteTeam(teamId: number): Promise<Result> {
  if (!(await admin())) return { error: 'Admin access required' };
  const db = getDb();
  const members = await db.execute({ sql: 'SELECT COUNT(*) AS n FROM users WHERE team_id = ?', args: [teamId] });
  if (Number(members.rows[0].n) > 0) return { error: 'Move or delete this team’s members first' };
  await db.execute({ sql: 'DELETE FROM teams WHERE id = ?', args: [teamId] });
  revalidatePath('/', 'layout');
  return { success: true };
}
