'use server';

import { getDb, initDb } from '@/lib/db';
import { createToken, getSession, SessionUser, TeamRole } from '@/lib/auth';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { normalizeBlank, overtimePenalty, QUIZ_SECONDS, QuestionKind } from '@/lib/scoring';
import { loadMarkableQuestions, markAnswers, rescoreQuiz } from '@/lib/rescore';
import { notifyAdmin, siteUrl } from '@/lib/notify';
import { buildCrossword, cleanLetters, crosswordAllCorrect, crosswordWordsRight, isValidPuzzle, PuzzleData, updateCrossword, WordEntry } from '@/lib/crossword';
import { crosswordUnlocked, hasSubmittedQuiz, learningUnlocked } from '@/lib/progress';
import { setSetting } from '@/lib/settings';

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

// Only a missing or invalid session counts as "not logged in". Any other failure (the database
// being briefly unreachable) is thrown, so the member is told to try again rather than wrongly told
// they are logged out, and the real cause shows in the server logs.
async function session(): Promise<SessionUser | null> {
  await initDb();
  return getSession();
}

async function admin(): Promise<SessionUser | null> {
  const user = await session();
  return user?.is_admin ? user : null;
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

const MAX_TRIES = 5;
const LOCK_MINUTES = 15;

export async function loginUser(formData: FormData): Promise<Result> {
  await initDb();
  const db = getDb();

  const login = String(formData.get('username') || '').trim().toLowerCase().slice(0, 200);
  const password = String(formData.get('password') || '');
  if (!login || !password) return { error: 'Username and password are required' };

  // After MAX_TRIES wrong passwords the name is locked for a while, so passwords cannot be guessed.
  // Unknown names are counted too, so the replies never reveal which usernames exist.
  // Accounts made before usernames can still sign in with their email.
  const result = await db.execute({
    sql: 'SELECT id, password_hash, is_approved FROM users WHERE username = ? OR lower(email) = ?',
    args: [login, login],
  });
  const user = result.rows[0];
  // Count per account, so a username and an email cannot be used for twice the tries.
  const key = user ? `user:${user.id}` : `name:${login}`;

  const now = Date.now();
  const attempt = (await db.execute({ sql: 'SELECT failures, locked_until FROM login_attempts WHERE login = ?', args: [key] })).rows[0];
  const lockedUntil = attempt ? Number(attempt.locked_until) : 0;
  if (lockedUntil > now) {
    const minutes = Math.ceil((lockedUntil - now) / 60000);
    return { error: `Too many wrong passwords. This account is locked for ${minutes} more minute${minutes === 1 ? '' : 's'}. Use "Forgot password?" if you need help.` };
  }

  if (!user || !(await bcrypt.compare(password, String(user.password_hash)))) {
    // A lock that has run out starts the count again.
    const failures = (lockedUntil > 0 ? 0 : attempt ? Number(attempt.failures) : 0) + 1;
    const lock = failures >= MAX_TRIES;
    await db.execute({
      sql: `INSERT INTO login_attempts (login, failures, locked_until) VALUES (?, ?, ?)
            ON CONFLICT(login) DO UPDATE SET failures = excluded.failures, locked_until = excluded.locked_until`,
      args: [key, lock ? 0 : failures, lock ? now + LOCK_MINUTES * 60000 : 0],
    });
    if (lock) return { error: `Too many wrong passwords. This account is locked for ${LOCK_MINUTES} minutes. Use "Forgot password?" if you need help.` };
    const left = MAX_TRIES - failures;
    return { error: left <= 2 ? `Invalid username or password. ${left} ${left === 1 ? 'try' : 'tries'} left before a ${LOCK_MINUTES}-minute lock.` : 'Invalid username or password' };
  }
  await db.execute({ sql: 'DELETE FROM login_attempts WHERE login = ?', args: [key] });
  if (Number(user.is_approved) !== 1) {
    return { error: 'Your registration is waiting for the admin to approve it. Please try again later.' };
  }

  await setSessionCookie(Number(user.id));
  revalidatePath('/');
  return { success: true };
}

/**
 * "Forgot password?": members have no email, so the admin is asked (phone alert + Admin → Users)
 * to set a new password. The reply is the same whether or not the username exists.
 */
export async function requestPasswordReset(formData: FormData): Promise<Result> {
  await initDb();
  const db = getDb();
  const login = String(formData.get('username') || '').trim().toLowerCase().slice(0, 200);
  if (!login) return { error: 'Enter your username' };

  const row = (
    await db.execute({
      sql: `SELECT u.id, u.name, u.username, u.reset_requested_at, t.name AS team_name
            FROM users u JOIN teams t ON t.id = u.team_id
            WHERE (u.username = ? OR lower(u.email) = ?) AND u.is_approved = 1`,
      args: [login, login],
    })
  ).rows[0];
  if (row) {
    const now = Date.now();
    const last = row.reset_requested_at === null ? 0 : Number(row.reset_requested_at);
    await db.execute({ sql: 'UPDATE users SET reset_requested_at = ? WHERE id = ?', args: [now, row.id] });
    // One phone alert per member every 10 minutes, however often the button is pressed.
    if (now - last > 10 * 60000) {
      await notifyAdmin(
        'Password help requested',
        `${row.name} (@${row.username}, ${row.team_name}) forgot their password. Set a new one in Admin → Users.`,
        siteUrl('/admin?tab=users')
      );
    }
    revalidatePath('/admin');
  }
  return { success: true };
}

export async function adminDismissResetRequest(userId: number): Promise<Result> {
  if (!(await admin())) return { error: 'Admin access required' };
  await getDb().execute({ sql: 'UPDATE users SET reset_requested_at = NULL WHERE id = ?', args: [userId] });
  revalidatePath('/', 'layout');
  return { success: true };
}

export async function logoutUser() {
  cookies().delete('quiz_session');
  revalidatePath('/');
}

// ───────────── Quiz, crossword, learnings ─────────────

/** Starts a member's 5 minutes. Questions are shown only after this. Starting again changes nothing. */
export async function startQuiz(quizId: number): Promise<Result> {
  const user = await session();
  if (!user) return { error: 'You must be logged in' };
  const db = getDb();
  const quiz = await db.execute({ sql: 'SELECT is_unlocked FROM quizzes WHERE id = ?', args: [quizId] });
  if (quiz.rows.length === 0 || Number(quiz.rows[0].is_unlocked) !== 1) return { error: 'This quiz is sealed' };
  await db.execute({
    sql: 'INSERT INTO quiz_attempts (user_id, quiz_id, deadline_at) VALUES (?, ?, ?) ON CONFLICT(user_id, quiz_id) DO NOTHING',
    args: [user.id, quizId, Date.now() + QUIZ_SECONDS * 1000],
  });
  return { success: true };
}

/** Keeps only well-formed answers: a list of option numbers, or typed words (at most 200 characters). */
function cleanAnswers(answers: unknown): Record<string, number[] | string> {
  const clean: Record<string, number[] | string> = {};
  if (!answers || typeof answers !== 'object') return clean;
  for (const [id, value] of Object.entries(answers as Record<string, unknown>)) {
    if (!/^\d+$/.test(id)) continue;
    if (typeof value === 'string') {
      if (normalizeBlank(value)) clean[id] = value.trim().slice(0, 200);
    } else if (Array.isArray(value)) {
      const picks = Array.from(new Set(value.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n < 10))).sort((a, b) => a - b);
      if (picks.length) clean[id] = picks;
    }
  }
  return clean;
}

export async function submitQuiz(quizId: number, givenAnswers: Record<number, number[] | string>): Promise<Result> {
  const user = await session();
  if (!user) return { error: 'You must be logged in' };
  const db = getDb();
  const submittedAt = Date.now();
  const answers = cleanAnswers(givenAnswers);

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
  if (attempt.rows.length === 0) return { error: 'Press Start quiz first' };
  const deadline = Number(attempt.rows[0].deadline_at);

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

async function crosswordFor(quizId: number): Promise<PuzzleData | null> {
  const row = (await getDb().execute({ sql: 'SELECT puzzle_data FROM crossword_puzzles WHERE quiz_id = ?', args: [quizId] })).rows[0];
  const puzzle = row ? JSON.parse(String(row.puzzle_data)) : null;
  return isValidPuzzle(puzzle) ? puzzle : null;
}

/**
 * Saves a member's crossword letters, replacing what was saved before: any letter can be changed
 * until the crossword is submitted. With submit, the crossword is marked and closed for good.
 */
async function storeCrossword(quizId: number, letters: unknown, submit: boolean): Promise<Result> {
  const user = await session();
  if (!user) return { error: 'You must be logged in' };
  if (!(await crosswordUnlocked(user.id, quizId))) return { error: 'Share your learning first' };
  const puzzle = await crosswordFor(quizId);
  if (!puzzle) return { error: 'There is no crossword for this checkpoint' };

  const db = getDb();
  const saved = (
    await db.execute({ sql: 'SELECT progress_data, submitted FROM crossword_progress WHERE user_id = ? AND quiz_id = ?', args: [user.id, quizId] })
  ).rows[0];
  if (saved && Number(saved.submitted) === 1) return { error: 'You have already submitted this crossword' };

  const merged = cleanLetters(puzzle, letters);
  const completed = submit && crosswordAllCorrect(puzzle, merged);
  // Marks: 1 for every word that is fully right, given on submit.
  const score = submit ? crosswordWordsRight(puzzle, merged) : 0;

  await db.execute({
    sql: `INSERT INTO crossword_progress (user_id, quiz_id, completed, score, submitted, progress_data) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(user_id, quiz_id) DO UPDATE SET
            progress_data = excluded.progress_data, completed = excluded.completed, score = excluded.score, submitted = excluded.submitted,
            updated_at = CURRENT_TIMESTAMP`,
    args: [user.id, quizId, completed ? 1 : 0, score, submit ? 1 : 0, JSON.stringify(merged)],
  });
  revalidatePath(`/quiz/${quizId}/crossword`);
  if (submit) {
    revalidatePath('/');
    revalidatePath('/leaderboard');
  }
  return { success: true };
}

/** Save: stores the letters typed so far, so the member can leave and come back. They can still be changed. */
export async function saveCrossword(quizId: number, letters: Record<string, string>): Promise<Result> {
  return storeCrossword(quizId, letters, false);
}

/** Submit: marks the crossword (1 mark for every fully right word) and closes it. */
export async function submitCrossword(quizId: number, letters: Record<string, string>): Promise<Result> {
  return storeCrossword(quizId, letters, true);
}

export async function saveLearning(quizId: number, content: string): Promise<Result> {
  const user = await session();
  if (!user) return { error: 'You must be logged in' };
  const text = content.trim();
  if (!text) return { error: 'Your learning cannot be empty' };
  if (text.length > 4000) return { error: 'Please keep your learning under 4000 characters' };
  if (!(await learningUnlocked(user.id, quizId))) return { error: 'Submit the quiz first' };

  const db = getDb();
  const existing = await db.execute({ sql: 'SELECT id FROM learnings WHERE user_id = ? AND quiz_id = ?', args: [user.id, quizId] });
  if (existing.rows.length > 0) return { error: 'You have already shared your learning for this quiz' };

  await db.execute({ sql: 'INSERT INTO learnings (user_id, quiz_id, content) VALUES (?, ?, ?)', args: [user.id, quizId, text] });
  revalidatePath(`/quiz/${quizId}/learnings`);
  revalidatePath(`/quiz/${quizId}/crossword`);
  revalidatePath('/');
  return { success: true };
}

/** Skips the learning step: nothing is shared, and the crossword opens. A learning can still be shared later. */
export async function skipLearning(quizId: number): Promise<Result> {
  const user = await session();
  if (!user) return { error: 'You must be logged in' };
  if (!(await learningUnlocked(user.id, quizId))) return { error: 'Submit the quiz first' };
  await getDb().execute({ sql: 'INSERT INTO learning_skips (user_id, quiz_id) VALUES (?, ?) ON CONFLICT DO NOTHING', args: [user.id, quizId] });
  revalidatePath(`/quiz/${quizId}/learnings`);
  revalidatePath(`/quiz/${quizId}/crossword`);
  revalidatePath('/');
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

/** A question as the admin editor sends it. */
export interface QuestionInput {
  kind: QuestionKind;
  text: string;
  /** Multiple choice: the options. */
  options: string[];
  /** Multiple choice: the accepted answers, each a set of option numbers. */
  sets: number[][];
  /** Fill in the blank: the accepted answers. */
  accepted: string[];
}

/** Checks a question and returns what to store, or the problem to show the admin. */
function prepareQuestion(q: QuestionInput): { error: string } | { kind: QuestionKind; text: string; options: string; correct: string } {
  const text = String(q.text || '').trim();
  if (!text) return { error: 'Write the question' };
  if (q.kind === 'blank') {
    const seen = new Set<string>();
    const accepted = (q.accepted || []).map(a => String(a).trim().replace(/\s+/g, ' ')).filter(a => {
      const k = normalizeBlank(a);
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    if (accepted.length === 0) return { error: 'Add at least one accepted answer' };
    return { kind: 'blank', text, options: '[]', correct: JSON.stringify(accepted) };
  }
  const options = (q.options || []).map(o => String(o).trim());
  if (options.length < 2 || options.some(o => !o)) return { error: 'Fill in at least two options and leave no option blank' };
  const seen = new Set<string>();
  const sets = (q.sets || [])
    .map(set => Array.from(new Set(set.map(Number))).sort((a, b) => a - b))
    .filter(set => {
      const k = set.join(',');
      if (set.length === 0 || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  if (sets.length === 0) return { error: 'Add at least one accepted answer' };
  if (sets.some(set => set.some(i => !Number.isInteger(i) || i < 0 || i >= options.length))) return { error: 'An accepted answer uses an option that no longer exists' };
  return { kind: 'mcq', text, options: JSON.stringify(options), correct: JSON.stringify(sets) };
}

export async function adminAddQuestion(quizId: number, question: QuestionInput): Promise<RescoreResult> {
  if (!(await admin())) return { error: 'Admin access required' };
  const q = prepareQuestion(question);
  if ('error' in q) return q;
  const db = getDb();
  const maxOrder = await db.execute({ sql: 'SELECT MAX(sort_order) AS m FROM questions WHERE quiz_id = ?', args: [quizId] });
  await db.execute({
    sql: 'INSERT INTO questions (quiz_id, kind, question_text, options, correct_options, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
    args: [quizId, q.kind, q.text, q.options, q.correct, Number(maxOrder.rows[0].m || 0) + 1],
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

export async function adminUpdateQuestion(questionId: number, question: QuestionInput): Promise<RescoreResult> {
  if (!(await admin())) return { error: 'Admin access required' };
  const q = prepareQuestion(question);
  if ('error' in q) return q;
  const quizId = await quizOfQuestion(questionId);
  if (quizId === null) return { error: 'That question no longer exists' };
  await getDb().execute({
    sql: 'UPDATE questions SET kind = ?, question_text = ?, options = ?, correct_options = ? WHERE id = ?',
    args: [q.kind, q.text, q.options, q.correct, questionId],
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
  const current = (await getDb().execute({ sql: 'SELECT puzzle_data FROM crossword_puzzles WHERE quiz_id = ?', args: [quizId] })).rows[0];
  // Only the answer, the clue and (if chosen) across or down are kept from what the form sent.
  const words = (Array.isArray(entries) ? entries : []).map(e => ({
    answer: String(e?.answer ?? ''),
    clue: String(e?.clue ?? ''),
    direction: e?.direction === 'across' || e?.direction === 'down' ? e.direction : undefined,
  }));
  const { puzzle, unplaced } = updateCrossword(current ? JSON.parse(String(current.puzzle_data)) : null, words);
  if (!puzzle) return { error: 'Add at least one word (2+ letters) with a clue' };
  await getDb().execute({
    sql: `INSERT INTO crossword_puzzles (quiz_id, puzzle_data) VALUES (?, ?)
          ON CONFLICT(quiz_id) DO UPDATE SET puzzle_data = excluded.puzzle_data`,
    args: [quizId, JSON.stringify(puzzle)],
  });
  // Re-mark crosswords already submitted against the new words.
  const db = getDb();
  const done = await db.execute({ sql: 'SELECT id, progress_data FROM crossword_progress WHERE quiz_id = ? AND submitted = 1', args: [quizId] });
  if (done.rows.length) {
    await db.batch(
      done.rows.map(row => {
        let letters = {};
        try {
          letters = JSON.parse(String(row.progress_data));
        } catch {
          letters = {};
        }
        const clean = cleanLetters(puzzle, letters);
        return { sql: 'UPDATE crossword_progress SET completed = ?, score = ? WHERE id = ?', args: [crosswordAllCorrect(puzzle, clean) ? 1 : 0, crosswordWordsRight(puzzle, clean), Number(row.id)] };
      }),
      'write'
    );
  }
  revalidatePath('/', 'layout');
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
  const db = getDb();
  const user = (await db.execute({ sql: 'SELECT id FROM users WHERE id = ?', args: [userId] })).rows[0];
  if (!user) return { error: 'That member no longer exists' };
  // A new password also answers any open request and lifts a lockout.
  await db.batch(
    [
      { sql: 'UPDATE users SET password_hash = ?, reset_requested_at = NULL WHERE id = ?', args: [hash, userId] },
      { sql: 'DELETE FROM login_attempts WHERE login = ?', args: [`user:${userId}`] },
    ],
    'write'
  );
  revalidatePath('/', 'layout');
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
      { sql: 'DELETE FROM learning_skips WHERE user_id = ?', args: [userId] },
    ],
    'write'
  );
  revalidatePath('/', 'layout');
  return { success: true };
}

/** Clears everyone's practice answers, learnings and crosswords, so the practice can be run again. */
export async function adminClearPractice(quizId: number): Promise<Result> {
  if (!(await admin())) return { error: 'Admin access required' };
  const db = getDb();
  const quiz = await db.execute({ sql: 'SELECT is_practice FROM quizzes WHERE id = ?', args: [quizId] });
  if (!quiz.rows.length || Number(quiz.rows[0].is_practice) !== 1) return { error: 'Only the practice quiz can be cleared' };
  await db.batch(
    [
      { sql: 'DELETE FROM quiz_submissions WHERE quiz_id = ?', args: [quizId] },
      { sql: 'DELETE FROM quiz_attempts WHERE quiz_id = ?', args: [quizId] },
      { sql: 'DELETE FROM crossword_progress WHERE quiz_id = ?', args: [quizId] },
      { sql: 'DELETE FROM learnings WHERE quiz_id = ?', args: [quizId] },
      { sql: 'DELETE FROM learning_skips WHERE quiz_id = ?', args: [quizId] },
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
      { sql: 'DELETE FROM learning_skips WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM crossword_progress WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM users WHERE id = ?', args: [userId] },
    ],
    'write'
  );
  revalidatePath('/', 'layout');
  return { success: true };
}

/** Shows or hides every team's score on the leaderboard. Ranks are always shown. */
export async function adminSetTeamScoresShown(shown: boolean): Promise<Result> {
  if (!(await admin())) return { error: 'Admin access required' };
  await setSetting(getDb(), 'team_scores_shown', shown);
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
