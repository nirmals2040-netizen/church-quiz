import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { CrosswordClient } from './CrosswordClient';

export const dynamic = 'force-dynamic';

export default async function CrosswordPage({ params }: { params: { id: string } }) {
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

  // Get crossword puzzle
  const crossword = await db.execute({
    sql: 'SELECT puzzle_data FROM crossword_puzzles WHERE quiz_id = ?',
    args: [quizId],
  });

  let puzzleData = null;
  if (crossword.rows.length > 0) {
    puzzleData = JSON.parse(crossword.rows[0].puzzle_data as string);
  }

  // Get user's progress
  const progress = await db.execute({
    sql: 'SELECT progress_data, completed FROM crossword_progress WHERE user_id = ? AND quiz_id = ?',
    args: [currentUser.id, quizId],
  });

  const savedProgress = progress.rows.length > 0 ? JSON.parse(progress.rows[0].progress_data as string) : {};
  const isCompleted = progress.rows.length > 0 && (progress.rows[0].completed as number) === 1;

  const quizSubmission = await db.execute({
    sql: 'SELECT id FROM quiz_submissions WHERE user_id = ? AND quiz_id = ?',
    args: [currentUser.id, quizId],
  });

  const learning = await db.execute({
    sql: 'SELECT id FROM learnings WHERE user_id = ? AND quiz_id = ?',
    args: [currentUser.id, quizId],
  });

  const prerequisitesComplete = quizSubmission.rows.length > 0 && learning.rows.length > 0;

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
          <span className="text-5xl">🧩</span>
          <h1 className="text-3xl font-display font-bold text-stone-800 mt-4">
            Crossword: {quizData.title as string}
          </h1>
          <p className="text-stone-600 mt-2">📖 {quizData.passage_ref as string}</p>
          {isCompleted && (
            <p className="text-green-600 font-bold mt-2">✅ Completed!</p>
          )}
        </div>

        {!prerequisitesComplete ? (
          <div className="card-parchment text-center py-12">
            <span className="text-4xl">🔒</span>
            <h2 className="text-2xl font-bold text-stone-800 mt-4">Crossword Locked</h2>
            <p className="text-stone-600 mt-3">Complete the quiz and share your learning before opening the crossword.</p>
            <div className="flex flex-col sm:flex-row justify-center gap-3 mt-6">
              {quizSubmission.rows.length === 0 && (
                <Link href={`/quiz/${quizId}`} className="btn-primary">Complete the Quiz</Link>
              )}
              {learning.rows.length === 0 && (
                <Link href={`/quiz/${quizId}/learnings`} className="btn-secondary">Share Your Learning</Link>
              )}
            </div>
          </div>
        ) : puzzleData ? (
          <CrosswordClient
            quizId={quizId}
            puzzleData={puzzleData}
            savedProgress={savedProgress}
            isCompleted={isCompleted}
          />
        ) : (
          <div className="card-parchment text-center py-12">
            <span className="text-4xl">🚧</span>
            <p className="text-stone-600 mt-4">Crossword puzzle coming soon!</p>
          </div>
        )}
      </section>
    </main>
  );
}
