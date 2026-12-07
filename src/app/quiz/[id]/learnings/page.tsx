import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { LearningsClient } from './LearningsClient';

export const dynamic = 'force-dynamic';

export default async function LearningsPage({ params }: { params: { id: string } }) {
  await initDb();
  const session = await getSession();
  if (!session) redirect('/login');
  const currentUser = session!;

  const quizId = parseInt(params.id);
  const db = getDb();

  const quiz = await db.execute({
    sql: 'SELECT * FROM quizzes WHERE id = ?',
    args: [quizId],
  });

  if (quiz.rows.length === 0) redirect('/');
  const quizData = quiz.rows[0];

  // Get learnings from team members
  const learnings = await db.execute({
    sql: `SELECT l.id, l.content, l.created_at, u.name as user_name 
          FROM learnings l 
          JOIN users u ON l.user_id = u.id 
          WHERE l.quiz_id = ? AND u.team_id = ?
          ORDER BY l.created_at DESC`,
    args: [quizId, currentUser.team_id],
  });

  // Check if user already submitted a learning
  const userLearning = await db.execute({
    sql: 'SELECT id, content FROM learnings WHERE user_id = ? AND quiz_id = ?',
    args: [currentUser.id, quizId],
  });

  const hasSubmittedLearning = userLearning.rows.length > 0;

  return (
    <main className="min-h-screen bg-gradient-to-b from-parchment via-sand to-parchment">
      {/* Header */}
      <header className="bg-stone-800 text-parchment shadow-xl">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href={`/quiz/${quizId}`} className="flex items-center gap-2 hover:text-gold transition">
            <span>←</span>
            <span>Back to Quiz</span>
          </Link>
          <div className="text-right">
            <p className="text-sm text-parchment/60">{session.name}</p>
            <p className="font-bold text-gold">{session.team_name}</p>
          </div>
        </div>
      </header>

      <section className="max-w-4xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <span className="text-5xl">✉️</span>
          <h1 className="text-3xl font-display font-bold text-stone-800 mt-4">
            Learnings: {quizData.title as string}
          </h1>
          <p className="text-stone-600 mt-2">📖 {quizData.passage_ref as string}</p>
          <p className="text-stone-500 mt-1">Share what God taught you. Read what your team learned.</p>
        </div>

        <LearningsClient
          quizId={quizId}
          hasSubmitted={hasSubmittedLearning}
          learnings={learnings.rows.map(l => ({
            id: l.id as number,
            content: l.content as string,
            user_name: l.user_name as string,
            created_at: l.created_at as string,
          }))}
        />
      </section>
    </main>
  );
}
