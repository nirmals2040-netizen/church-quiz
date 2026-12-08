'use server';

import { getDb, initDb } from '@/lib/db';
import { createToken, SessionUser } from '@/lib/auth';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';

export async function registerUser(formData: FormData) {
  await initDb();
  const db = getDb();
  
  const name = formData.get('name') as string;
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const teamId = parseInt(formData.get('teamId') as string);

  if (!name || !email || !password || !teamId) {
    return { error: 'All fields are required' };
  }

  if (password.length < 6) {
    return { error: 'Password must be at least 6 characters' };
  }

  // Check if email already exists
  const existing = await db.execute({
    sql: 'SELECT id FROM users WHERE email = ?',
    args: [email],
  });

  if (existing.rows.length > 0) {
    return { error: 'Email already registered' };
  }

  // Check if this is the first user (make them admin)
  const userCount = await db.execute({
    sql: 'SELECT COUNT(*) as count FROM users',
    args: [],
  });
  const isFirstUser = (userCount.rows[0]?.count as number) === 0;

  // Hash password
  const passwordHash = await bcrypt.hash(password, 10);

  // Create user (first user becomes admin)
  const result = await db.execute({
    sql: 'INSERT INTO users (name, email, password_hash, team_id, is_admin) VALUES (?, ?, ?, ?, ?)',
    args: [name, email, passwordHash, teamId, isFirstUser ? 1 : 0],
  });

  // Get the user with team info
  const user = await db.execute({
    sql: `SELECT u.id, u.name, u.email, u.team_id, u.is_admin, u.team_role, t.name as team_name 
          FROM users u JOIN teams t ON u.team_id = t.id 
          WHERE u.id = ?`,
    args: [Number(result.lastInsertRowid)],
  });

  const userData = user.rows[0];
  
  const sessionUser: SessionUser = {
    id: Number(userData.id),
    name: userData.name as string,
    email: userData.email as string,
    team_id: Number(userData.team_id),
    team_name: userData.team_name as string,
    is_admin: (userData.is_admin as number) === 1,
    team_role: (userData.team_role as 'member' | 'captain' | 'vice-captain') || 'member',
  };

  const token = await createToken(sessionUser);
  
  const cookieStore = cookies();
  cookieStore.set('quiz_session', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: '/',
  });

  revalidatePath('/');
  return { success: true };
}

export async function loginUser(formData: FormData) {
  await initDb();
  const db = getDb();
  
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { error: 'Email and password are required' };
  }

  const result = await db.execute({
    sql: `SELECT u.id, u.name, u.email, u.password_hash, u.team_id, u.is_admin, u.team_role, t.name as team_name 
          FROM users u JOIN teams t ON u.team_id = t.id 
          WHERE u.email = ?`,
    args: [email],
  });

  if (result.rows.length === 0) {
    return { error: 'Invalid email or password' };
  }

  const user = result.rows[0];
  const isValid = await bcrypt.compare(password, user.password_hash as string);

  if (!isValid) {
    return { error: 'Invalid email or password' };
  }

  const sessionUser: SessionUser = {
    id: user.id as number,
    name: user.name as string,
    email: user.email as string,
    team_id: user.team_id as number,
    team_name: user.team_name as string,
    is_admin: (user.is_admin as number) === 1,
    team_role: (user.team_role as 'member' | 'captain' | 'vice-captain') || 'member',
  };

  const token = await createToken(sessionUser);
  
  const cookieStore = cookies();
  cookieStore.set('quiz_session', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7,
    path: '/',
  });

  revalidatePath('/');
  return { success: true };
}

export async function logoutUser() {
  const cookieStore = cookies();
  cookieStore.delete('quiz_session');
  revalidatePath('/');
}

export async function submitQuiz(quizId: number, answers: Record<number, number[]>, _timedOut = false) {
  await initDb();
  const db = getDb();
  
  const { requireAuth } = await import('@/lib/auth');
  let session: SessionUser;
  try {
    session = await requireAuth();
  } catch {
    return { error: 'You must be logged in' };
  }

  const questionCount = await db.execute({
    sql: 'SELECT COUNT(*) as count FROM questions WHERE quiz_id = ?',
    args: [quizId],
  });

  if (Number(questionCount.rows[0].count) === 10) {
    const attempt = await db.execute({
      sql: 'SELECT deadline_at FROM quiz_attempts WHERE user_id = ? AND quiz_id = ?',
      args: [session.id, quizId],
    });

    if (attempt.rows.length === 0) {
      return { error: 'Your quiz attempt has not started' };
    }

    if (Date.now() > Number(attempt.rows[0].deadline_at)) {
      return { error: 'The five-minute quiz time has expired' };
    }
  }

  // Check if already submitted
  const existing = await db.execute({
    sql: 'SELECT id FROM quiz_submissions WHERE user_id = ? AND quiz_id = ?',
    args: [session.id, quizId],
  });

  if (existing.rows.length > 0) {
    return { error: 'You have already submitted this quiz' };
  }

  // Get questions with correct answers
  const questions = await db.execute({
    sql: 'SELECT id, correct_options FROM questions WHERE quiz_id = ? ORDER BY sort_order',
    args: [quizId],
  });

  // Score: +4 per correct question, -2 per wrong question
  let score = 0;
  for (const q of questions.rows) {
    const correctOptions = JSON.parse(q.correct_options as string) as number[];
    const userAnswers = answers[q.id as number] || [];
    
    // Per question: +4 if exactly matches, -2 otherwise
    const isCorrect = correctOptions.length === userAnswers.length && 
      correctOptions.every(opt => userAnswers.includes(opt)) &&
      userAnswers.every(opt => correctOptions.includes(opt));
    
    if (isCorrect) {
      score += 4;
    } else if (userAnswers.length > 0) {
      score -= 2;
    }
  }

  // Save submission and update the team atomically.
  await db.batch([
    {
      sql: 'INSERT INTO quiz_submissions (user_id, quiz_id, score, answers) VALUES (?, ?, ?, ?)',
      args: [session.id, quizId, score, JSON.stringify(answers)],
    },
    {
      sql: 'UPDATE teams SET total_score = total_score + ? WHERE id = ?',
      args: [score, session.team_id],
    },
  ], 'write');

  revalidatePath('/');
  return { success: true, score };
}

export async function saveLearning(quizId: number, content: string) {
  await initDb();
  const db = getDb();
  
  const { requireAuth } = await import('@/lib/auth');
  let session: SessionUser;
  try {
    session = await requireAuth();
  } catch {
    return { error: 'You must be logged in' };
  }

  if (!content.trim()) {
    return { error: 'Learning content cannot be empty' };
  }

  await db.execute({
    sql: 'INSERT INTO learnings (user_id, quiz_id, content) VALUES (?, ?, ?)',
    args: [session.id, quizId, content.trim()],
  });

  revalidatePath(`/quiz/${quizId}/learnings`);
  return { success: true };
}

export async function saveCrosswordProgress(quizId: number, progressData: string, completed: boolean, submitted = false) {
  await initDb();
  const db = getDb();
  
  const { requireAuth } = await import('@/lib/auth');
  let session: SessionUser;
  try {
    session = await requireAuth();
  } catch {
    return { error: 'You must be logged in' };
  }

  // Upsert progress
  const existing = await db.execute({
    sql: 'SELECT id FROM crossword_progress WHERE user_id = ? AND quiz_id = ?',
    args: [session.id, quizId],
  });

  if (existing.rows.length > 0) {
    await db.execute({
      sql: 'UPDATE crossword_progress SET progress_data = ?, completed = ?, submitted = CASE WHEN submitted = 1 OR ? = 1 THEN 1 ELSE 0 END, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND quiz_id = ?',
      args: [progressData, completed ? 1 : 0, submitted ? 1 : 0, session.id, quizId],
    });
  } else {
    await db.execute({
      sql: 'INSERT INTO crossword_progress (user_id, quiz_id, completed, submitted, progress_data) VALUES (?, ?, ?, ?, ?)',
      args: [session.id, quizId, completed ? 1 : 0, submitted ? 1 : 0, progressData],
    });
  }

  return { success: true };
}

// Admin actions
export async function adminToggleQuiz(quizId: number, unlocked: boolean) {
  await initDb();
  const db = getDb();
  
  const { requireAdmin } = await import('@/lib/auth');
  try {
    await requireAdmin();
  } catch {
    return { error: 'Admin access required' };
  }

  await db.execute({
    sql: 'UPDATE quizzes SET is_unlocked = ? WHERE id = ?',
    args: [unlocked ? 1 : 0, quizId],
  });

  revalidatePath('/admin');
  revalidatePath('/');
  return { success: true };
}

export async function adminResetUser(userId: number) {
  await initDb();
  const db = getDb();
  
  const { requireAdmin } = await import('@/lib/auth');
  try {
    await requireAdmin();
  } catch {
    return { error: 'Admin access required' };
  }

  // Get user's submissions to subtract scores
  const submissions = await db.execute({
    sql: 'SELECT quiz_id, score FROM quiz_submissions WHERE user_id = ?',
    args: [userId],
  });

  let totalScoreToSubtract = 0;
  for (const sub of submissions.rows) {
    totalScoreToSubtract += sub.score as number;
  }

  // Get user's team
  const user = await db.execute({
    sql: 'SELECT team_id FROM users WHERE id = ?',
    args: [userId],
  });

  if (user.rows.length > 0) {
    await db.execute({
      sql: 'UPDATE teams SET total_score = total_score - ? WHERE id = ?',
      args: [totalScoreToSubtract, user.rows[0].team_id],
    });
  }

  // Delete submissions and learnings
  await db.execute({ sql: 'DELETE FROM quiz_submissions WHERE user_id = ?', args: [userId] });
  await db.execute({ sql: 'DELETE FROM learnings WHERE user_id = ?', args: [userId] });
  await db.execute({ sql: 'DELETE FROM crossword_progress WHERE user_id = ?', args: [userId] });

  revalidatePath('/admin');
  return { success: true };
}

export async function adminUpdateQuiz(quizId: number, data: { title?: string; passage_ref?: string; passage_text?: string }) {
  await initDb();
  const db = getDb();
  
  const { requireAdmin } = await import('@/lib/auth');
  try {
    await requireAdmin();
  } catch {
    return { error: 'Admin access required' };
  }

  if (data.title) {
    await db.execute({ sql: 'UPDATE quizzes SET title = ? WHERE id = ?', args: [data.title, quizId] });
  }
  if (data.passage_ref) {
    await db.execute({ sql: 'UPDATE quizzes SET passage_ref = ? WHERE id = ?', args: [data.passage_ref, quizId] });
  }
  if (data.passage_text) {
    await db.execute({ sql: 'UPDATE quizzes SET passage_text = ? WHERE id = ?', args: [data.passage_text, quizId] });
  }

  revalidatePath('/admin');
  return { success: true };
}

export async function adminAddQuestion(quizId: number, questionText: string, options: string[], correctOptions: number[]) {
  await initDb();
  const db = getDb();
  
  const { requireAdmin } = await import('@/lib/auth');
  try {
    await requireAdmin();
  } catch {
    return { error: 'Admin access required' };
  }

  const maxOrder = await db.execute({
    sql: 'SELECT MAX(sort_order) as max_order FROM questions WHERE quiz_id = ?',
    args: [quizId],
  });

  const nextOrder = ((maxOrder.rows[0].max_order as number) || 0) + 1;

  await db.execute({
    sql: 'INSERT INTO questions (quiz_id, question_text, options, correct_options, sort_order) VALUES (?, ?, ?, ?, ?)',
    args: [quizId, questionText, JSON.stringify(options), JSON.stringify(correctOptions), nextOrder],
  });

  revalidatePath('/admin');
  return { success: true };
}

export async function adminDeleteQuestion(questionId: number) {
  await initDb();
  const db = getDb();
  
  const { requireAdmin } = await import('@/lib/auth');
  try {
    await requireAdmin();
  } catch {
    return { error: 'Admin access required' };
  }

  await db.execute({ sql: 'DELETE FROM questions WHERE id = ?', args: [questionId] });
  revalidatePath('/admin');
  return { success: true };
}

export async function adminSetTeamRole(userId: number, role: 'member' | 'captain' | 'vice-captain') {
  await initDb();
  const db = getDb();

  const { requireAdmin } = await import('@/lib/auth');
  try {
    await requireAdmin();
  } catch {
    return { error: 'Admin access required' };
  }

  if (!['member', 'captain', 'vice-captain'].includes(role)) {
    return { error: 'Invalid team role' };
  }

  await db.execute({
    sql: 'UPDATE users SET team_role = ? WHERE id = ?',
    args: [role, userId],
  });

  revalidatePath('/admin');
  revalidatePath('/team-progress');
  return { success: true };
}

export async function adminDeleteUser(userId: number) {
  await initDb();
  const db = getDb();

  const { requireAdmin, requireAuth } = await import('@/lib/auth');
  let admin;
  try {
    admin = await requireAuth();
    await requireAdmin();
  } catch {
    return { error: 'Admin access required' };
  }

  if (admin.id === userId) {
    return { error: 'You cannot delete your own admin account' };
  }

  const submissions = await db.execute({
    sql: 'SELECT score FROM quiz_submissions WHERE user_id = ?',
    args: [userId],
  });

  const user = await db.execute({
    sql: 'SELECT team_id FROM users WHERE id = ?',
    args: [userId],
  });

  if (user.rows.length === 0) {
    return { error: 'User not found' };
  }

  let submittedScore = 0;
  for (const submission of submissions.rows) {
    submittedScore += submission.score as number;
  }

  await db.batch([
    { sql: 'UPDATE teams SET total_score = total_score - ? WHERE id = ?', args: [submittedScore, user.rows[0].team_id] },
    { sql: 'DELETE FROM quiz_attempts WHERE user_id = ?', args: [userId] },
    { sql: 'DELETE FROM quiz_submissions WHERE user_id = ?', args: [userId] },
    { sql: 'DELETE FROM learnings WHERE user_id = ?', args: [userId] },
    { sql: 'DELETE FROM crossword_progress WHERE user_id = ?', args: [userId] },
    { sql: 'DELETE FROM users WHERE id = ?', args: [userId] },
  ], 'write');

  revalidatePath('/admin');
  revalidatePath('/');
  revalidatePath('/leaderboard');
  revalidatePath('/team-progress');
  return { success: true };
}

export async function adminToggleAnswers(quizId: number, unlocked: boolean) {
  await initDb();
  const db = getDb();

  const { requireAdmin } = await import('@/lib/auth');
  try {
    await requireAdmin();
  } catch {
    return { error: 'Admin access required' };
  }

  await db.execute({
    sql: 'UPDATE quizzes SET answers_unlocked = ? WHERE id = ?',
    args: [unlocked ? 1 : 0, quizId],
  });

  revalidatePath('/admin');
  revalidatePath(`/quiz/${quizId}`);
  return { success: true };
}
