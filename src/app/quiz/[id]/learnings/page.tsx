import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/PageHeader';
import { learningUnlocked } from '@/lib/progress';
import { LearningsClient } from './LearningsClient';
import { AdminLearnings } from '@/components/admin/AdminPreview';

export const dynamic = 'force-dynamic';

export default async function LearningsPage({ params }: { params: { id: string } }) {
  await initDb();
  const user = await getSession();
  if (!user) redirect('/login');

  const quizId = parseInt(params.id);
  const db = getDb();
  const quiz = (await db.execute({ sql: 'SELECT title, passage_ref FROM quizzes WHERE id = ?', args: [quizId] })).rows[0];
  if (!quiz) redirect('/');

  if (user.is_admin) {
    return (
      <main className="page">
        <PageHeader title={`Learnings · ${String(quiz.passage_ref)}`} subtitle="Every team’s learnings" user={user} />
        <section className="mx-auto max-w-5xl px-4 py-8">
          <AdminLearnings db={db} quizId={quizId} />
        </section>
      </main>
    );
  }

  const unlocked = await learningUnlocked(user.id, quizId);
  const [learnings, team, puzzle, crossword] = await Promise.all([
    unlocked
      ? db.execute({
          // Only the writer's own team ever sees these.
          sql: `SELECT l.id, l.content, l.created_at, l.user_id, u.name AS user_name
                FROM learnings l JOIN users u ON u.id = l.user_id
                WHERE l.quiz_id = ? AND u.team_id = ?
                ORDER BY l.created_at DESC`,
          args: [quizId, user.team_id],
        })
      : null,
    db.execute({ sql: 'SELECT color FROM teams WHERE id = ?', args: [user.team_id] }),
    db.execute({ sql: 'SELECT 1 FROM crossword_puzzles WHERE quiz_id = ?', args: [quizId] }),
    db.execute({ sql: 'SELECT submitted FROM crossword_progress WHERE user_id = ? AND quiz_id = ?', args: [user.id, quizId] }),
  ]);

  return (
    <main className="page">
      <PageHeader title={`Learnings · ${String(quiz.passage_ref)}`} subtitle={`Shared only with ${user.team_name}`} user={user} />
      <section className="mx-auto max-w-4xl px-4 py-8">
        {!unlocked ? (
          <div className="surface py-12 text-center">
            <p className="text-4xl">🔒</p>
            <h2 className="ink mt-3 font-display text-2xl font-bold">Not yet</h2>
            <p className="ink-muted mt-2">Submit the quiz first. After that you can write your learning and read your team&apos;s.</p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href={`/quiz/${quizId}`} className="btn-fire">Go to the quiz</Link>
            </div>
          </div>
        ) : (
          <LearningsClient
            quizId={quizId}
            userId={user.id}
            hasCrossword={puzzle.rows.length > 0}
            crosswordDone={crossword.rows.length > 0 && Number(crossword.rows[0].submitted) === 1}
            teamName={user.team_name}
            teamColor={String(team.rows[0]?.color || '#8e1b14')}
            hasSubmitted={learnings!.rows.some(l => Number(l.user_id) === user.id)}
            learnings={learnings!.rows.map(l => ({
              id: Number(l.id),
              content: String(l.content),
              userName: String(l.user_name),
              mine: Number(l.user_id) === user.id,
              createdAt: String(l.created_at),
            }))}
          />
        )}
      </section>
    </main>
  );
}
