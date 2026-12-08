import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { AdminClient } from './AdminClient';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  await initDb();
  const session = await getSession();
  if (!session || !session.is_admin) redirect('/');

  const db = getDb();

  const quizzes = await db.execute({
    sql: 'SELECT * FROM quizzes ORDER BY sort_order',
    args: [],
  });

  const users = await db.execute({
    sql: `SELECT u.id, u.name, u.email, u.team_id, u.is_admin, u.team_role, t.name as team_name,
          (SELECT COUNT(*) FROM quiz_submissions WHERE user_id = u.id) as quiz_count,
          (SELECT COALESCE(SUM(score), 0) FROM quiz_submissions WHERE user_id = u.id) as total_score
          FROM users u 
          JOIN teams t ON u.team_id = t.id
          ORDER BY u.team_id, u.name`,
    args: [],
  });

  const teams = await db.execute({
    sql: 'SELECT * FROM teams ORDER BY id',
    args: [],
  });

  const questionRows = await db.execute({
    sql: 'SELECT id, quiz_id, question_text, options, correct_options, sort_order FROM questions ORDER BY quiz_id, sort_order',
    args: [],
  });

  return (
    <main className="min-h-screen bg-gradient-to-b from-parchment via-sand to-parchment">
      {/* Header */}
      <header className="bg-stone-800 text-parchment shadow-xl">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 hover:text-gold transition">
            <span>←</span>
            <span>Back to Dashboard</span>
          </Link>
          <div className="flex items-center gap-4">
            <span className="bg-burning-orange/20 border border-burning-orange rounded-lg px-3 py-1 text-sm">
              ⚙️ Admin Panel
            </span>
            <div className="text-right">
              <p className="font-bold text-gold">{session.name}</p>
            </div>
          </div>
        </div>
      </header>

      <section className="max-w-6xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-display font-bold text-stone-800 mb-8">Admin Dashboard</h1>
        
        <AdminClient
          quizzes={quizzes.rows.map(q => ({
            id: q.id as number,
            title: q.title as string,
            passage_ref: q.passage_ref as string,
            passage_text: q.passage_text as string,
            is_unlocked: (q.is_unlocked as number) === 1,
            sort_order: q.sort_order as number,
            questions: questionRows.rows
              .filter(row => Number(row.quiz_id) === Number(q.id))
              .map(row => ({
                id: row.id as number,
                question_text: row.question_text as string,
                options: JSON.parse(row.options as string) as string[],
                correct_options: JSON.parse(row.correct_options as string) as number[],
                sort_order: row.sort_order as number,
              })),
          }))}
          users={users.rows.map(u => ({
            id: u.id as number,
            name: u.name as string,
            email: u.email as string,
            team_id: u.team_id as number,
            team_name: u.team_name as string,
            is_admin: (u.is_admin as number) === 1,
            team_role: (u.team_role as 'member' | 'captain' | 'vice-captain') || 'member',
            quiz_count: u.quiz_count as number,
            total_score: u.total_score as number,
          }))}
          teams={teams.rows.map(t => ({
            id: t.id as number,
            name: t.name as string,
            color: t.color as string,
            total_score: t.total_score as number,
          }))}
          questions={questionRows.rows.map(q => ({
            id: q.id as number,
            quiz_id: q.quiz_id as number,
            question_text: q.question_text as string,
            options: q.options as string,
            correct_options: q.correct_options as string,
            sort_order: q.sort_order as number,
          }))}
        />
      </section>
    </main>
  );
}
