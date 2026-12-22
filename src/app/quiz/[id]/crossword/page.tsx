import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/PageHeader';
import { hasSharedLearning, hasSubmittedQuiz } from '@/lib/progress';
import { cleanLetters, isValidPuzzle, publicPuzzle } from '@/lib/crossword';
import { CROSSWORD_MARKS } from '@/lib/scoring';
import { CrosswordClient } from './CrosswordClient';
import { AdminCrossword } from '@/components/admin/AdminPreview';

export const dynamic = 'force-dynamic';

export default async function CrosswordPage({ params }: { params: { id: string } }) {
  await initDb();
  const user = await getSession();
  if (!user) redirect('/login');

  const quizId = parseInt(params.id);
  const db = getDb();
  const quiz = (await db.execute({ sql: 'SELECT title, passage_ref, marks_unlocked, sort_order, is_practice FROM quizzes WHERE id = ?', args: [quizId] })).rows[0];
  if (!quiz) redirect('/');
  if (user.is_admin) {
    return (
      <main className="page">
        <PageHeader title={`Crossword · ${String(quiz.passage_ref)}`} subtitle={`${String(quiz.title)} · answers`} user={user} />
        <section className="mx-auto max-w-4xl px-4 py-8">
          <AdminCrossword db={db} quizId={quizId} />
        </section>
      </main>
    );
  }
  // The last checkpoint of the journey: finishing its crossword ends the journey.
  const lastOrder = Number((await db.execute('SELECT MAX(sort_order) AS n FROM quizzes WHERE is_practice = 0')).rows[0].n);
  const isFinal = Number(quiz.is_practice) !== 1 && Number(quiz.sort_order) === lastOrder;

  const [quizDone, learningDone, puzzleRow, progressRow] = await Promise.all([
    hasSubmittedQuiz(user.id, quizId),
    hasSharedLearning(user.id, quizId),
    db.execute({ sql: 'SELECT puzzle_data FROM crossword_puzzles WHERE quiz_id = ?', args: [quizId] }).then(r => r.rows[0]),
    db
      .execute({ sql: 'SELECT progress_data, completed, submitted FROM crossword_progress WHERE user_id = ? AND quiz_id = ?', args: [user.id, quizId] })
      .then(r => r.rows[0]),
  ]);
  const puzzle = puzzleRow ? JSON.parse(String(puzzleRow.puzzle_data)) : null;
  const submitted = Boolean(progressRow) && Number(progressRow.submitted) === 1;

  let saved = {};
  try {
    saved = progressRow ? JSON.parse(String(progressRow.progress_data)) : {};
  } catch {
    saved = {};
  }

  return (
    <main className="page">
      <PageHeader title={`Crossword · ${String(quiz.passage_ref)}`} subtitle={String(quiz.title)} user={user} />
      <section className="mx-auto max-w-4xl px-4 py-8">
        {!quizDone || !learningDone ? (
          <div className="surface py-12 text-center">
            <p className="text-4xl">🔒</p>
            <h2 className="ink mt-3 font-display text-2xl font-bold">The crossword opens after your learning</h2>
            <p className="ink-muted mt-2">Submit this checkpoint&apos;s quiz, then share your learning with your team. After that, the crossword opens.</p>
            <Link href={quizDone ? `/quiz/${quizId}/learnings` : `/quiz/${quizId}`} className="btn-fire mt-6">
              {quizDone ? 'Share your learning' : 'Go to the quiz'}
            </Link>
          </div>
        ) : !isValidPuzzle(puzzle) ? (
          <div className="surface py-12 text-center">
            <p className="text-4xl">🧩</p>
            <p className="ink mt-3 font-bold">There is no crossword for this checkpoint yet.</p>
            <Link href="/" className="btn-fire mt-6">Back to the map</Link>
          </div>
        ) : (
          // Only the shape of the grid and the clues go to the phone: never the answers.
          <CrosswordClient
            quizId={quizId}
            userId={user.id}
            puzzle={publicPuzzle(puzzle)}
            saved={cleanLetters(puzzle, saved)}
            isSubmitted={submitted}
            isFinal={isFinal}
            marks={submitted && Number(quiz.marks_unlocked) === 1 ? (Number(progressRow.completed) === 1 ? CROSSWORD_MARKS : 0) : null}
          />
        )}
      </section>
    </main>
  );
}
