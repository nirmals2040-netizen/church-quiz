import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/PageHeader';
import { hasSubmittedQuiz } from '@/lib/progress';
import { isValidPuzzle } from '@/lib/crossword';
import { CrosswordClient } from './CrosswordClient';

export const dynamic = 'force-dynamic';

export default async function CrosswordPage({ params }: { params: { id: string } }) {
  await initDb();
  const user = await getSession();
  if (!user) redirect('/login');

  const quizId = parseInt(params.id);
  const db = getDb();
  const quiz = (await db.execute({ sql: 'SELECT title, passage_ref FROM quizzes WHERE id = ?', args: [quizId] })).rows[0];
  if (!quiz) redirect('/');

  const quizDone = await hasSubmittedQuiz(user.id, quizId);
  const puzzleRow = (await db.execute({ sql: 'SELECT puzzle_data FROM crossword_puzzles WHERE quiz_id = ?', args: [quizId] })).rows[0];
  const puzzle = puzzleRow ? JSON.parse(String(puzzleRow.puzzle_data)) : null;
  const progress = (
    await db.execute({
      sql: 'SELECT progress_data, completed, submitted FROM crossword_progress WHERE user_id = ? AND quiz_id = ?',
      args: [user.id, quizId],
    })
  ).rows[0];

  return (
    <main className="page">
      <PageHeader title={`Crossword · ${String(quiz.passage_ref)}`} subtitle={String(quiz.title)} user={user} />
      <section className="mx-auto max-w-4xl px-4 py-8">
        {!quizDone ? (
          <div className="surface py-12 text-center">
            <p className="text-4xl">🔒</p>
            <h2 className="ink mt-3 font-display text-2xl font-bold">The crossword opens after the quiz</h2>
            <p className="ink-muted mt-2">Submit this checkpoint&apos;s quiz first, then come back to solve the crossword.</p>
            <Link href={`/quiz/${quizId}`} className="btn-fire mt-6">Go to the quiz</Link>
          </div>
        ) : !isValidPuzzle(puzzle) ? (
          <div className="surface py-12 text-center">
            <p className="text-4xl">🧩</p>
            <p className="ink mt-3 font-bold">There is no crossword for this checkpoint yet.</p>
            <Link href={`/quiz/${quizId}/learnings`} className="btn-fire mt-6">Share your learning →</Link>
          </div>
        ) : (
          <CrosswordClient
            quizId={quizId}
            puzzleData={puzzle}
            savedProgress={progress ? JSON.parse(String(progress.progress_data)) : {}}
            isSubmitted={Boolean(progress) && Number(progress.submitted) === 1}
            isCompleted={Boolean(progress) && Number(progress.completed) === 1}
          />
        )}
      </section>
    </main>
  );
}
