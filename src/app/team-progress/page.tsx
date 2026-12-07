import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function TeamProgressPage() {
  await initDb();
  const session = await getSession();

  if (!session) redirect('/login');
  if (!['captain', 'vice-captain'].includes(session.team_role) && !session.is_admin) {
    redirect('/');
  }

  const db = getDb();
  const quizzes = await db.execute({
    sql: 'SELECT id, title, passage_ref, sort_order FROM quizzes ORDER BY sort_order',
    args: [],
  });

  const users = await db.execute({
    sql: `SELECT u.id, u.name, u.email, u.team_role,
          (SELECT COUNT(*) FROM quiz_submissions qs WHERE qs.user_id = u.id) as completed_count,
          (SELECT COALESCE(SUM(score), 0) FROM quiz_submissions qs WHERE qs.user_id = u.id) as total_score
          FROM users u
          WHERE u.team_id = ?
          ORDER BY CASE u.team_role WHEN 'captain' THEN 0 WHEN 'vice-captain' THEN 1 ELSE 2 END, u.name`,
    args: [session.team_id],
  });

  const submissions = await db.execute({
    sql: `SELECT qs.user_id, qs.quiz_id, qs.score
          FROM quiz_submissions qs
          JOIN users u ON u.id = qs.user_id
          WHERE u.team_id = ?`,
    args: [session.team_id],
  });

  const submissionMap = new Map<string, number>();
  submissions.rows.forEach(row => {
    submissionMap.set(`${row.user_id}-${row.quiz_id}`, row.score as number);
  });

  return (
    <main className="min-h-screen bg-gradient-to-b from-parchment via-sand to-parchment">
      <header className="bg-stone-800 text-parchment shadow-xl">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="hover:text-gold transition">← Back to Dashboard</Link>
          <div className="text-right">
            <p className="font-bold text-gold">{session.team_name}</p>
            <p className="text-sm text-parchment/60">Team Progress</p>
          </div>
        </div>
      </header>

      <section className="max-w-6xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-display font-bold text-stone-800">Team Quiz Progress</h1>
          <p className="text-stone-600 mt-2">See which quizzes each team member has completed.</p>
        </div>

        <div className="card-parchment overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead>
              <tr className="border-b-2 border-stone-300">
                <th className="text-left py-3 px-3 text-stone-600">Member</th>
                {quizzes.rows.map(quiz => (
                  <th key={quiz.id as number} className="text-center py-3 px-3 text-stone-600">
                    <div className="text-sm">{quiz.title as string}</div>
                    <div className="text-xs font-normal">{quiz.passage_ref as string}</div>
                  </th>
                ))}
                <th className="text-center py-3 px-3 text-stone-600">Completed</th>
                <th className="text-right py-3 px-3 text-stone-600">Score</th>
              </tr>
            </thead>
            <tbody>
              {users.rows.map(user => (
                <tr key={user.id as number} className="border-b border-stone-200 hover:bg-white/50">
                  <td className="py-4 px-3">
                    <p className="font-bold text-stone-800">{user.name as string}</p>
                    <p className="text-xs text-stone-500">{user.team_role as string}</p>
                  </td>
                  {quizzes.rows.map(quiz => {
                    const score = submissionMap.get(`${user.id}-${quiz.id}`);
                    const complete = score !== undefined;
                    return (
                      <td key={quiz.id as number} className="py-4 px-3 text-center">
                        {complete ? (
                          <span className="inline-flex flex-col items-center rounded-lg bg-green-100 text-green-700 px-3 py-1 border border-green-300">
                            <span className="font-bold">✓ Done</span>
                            <span className="text-xs">{score} pts</span>
                          </span>
                        ) : (
                          <span className="inline-flex rounded-lg bg-stone-200 text-stone-500 px-3 py-1 border border-stone-300">Not done</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="py-4 px-3 text-center font-bold text-stone-700">
                    {user.completed_count as number}/{quizzes.rows.length}
                  </td>
                  <td className="py-4 px-3 text-right font-bold text-gold-dark">
                    {user.total_score as number}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {users.rows.length === 0 && (
            <p className="text-center text-stone-500 py-8">No team members found.</p>
          )}
        </div>
      </section>
    </main>
  );
}
