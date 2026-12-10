import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui/PageHeader';
import { QUIZ_SECONDS } from '@/lib/scoring';
import { QuizPageClient } from './QuizPageClient';

export const dynamic = 'force-dynamic';

export default async function QuizPage({ params }: { params: { id: string } }) {
  await initDb();
  const user = await getSession();
  if (!user) redirect('/login');

  const quizId = parseInt(params.id);
  const db = getDb();

  const quizResult = await db.execute({ sql: 'SELECT * FROM quizzes WHERE id = ?', args: [quizId] });
  const quiz = quizResult.rows[0];
  if (!quiz) redirect('/');

  const submissionResult = await db.execute({
    sql: 'SELECT score, raw_score, time_penalty, answers FROM quiz_submissions WHERE user_id = ? AND quiz_id = ?',
    args: [user.id, quizId],
  });
  const submission = submissionResult.rows[0];

  // A sealed quiz can still be looked back on by those who already took it.
  if (Number(quiz.is_unlocked) !== 1 && !submission) redirect('/');

  const questionResult = await db.execute({
    sql: 'SELECT id, question_text, options, correct_options FROM questions WHERE quiz_id = ? ORDER BY sort_order',
    args: [quizId],
  });

  const answersUnlocked = Number(quiz.answers_unlocked) === 1;
  const marksUnlocked = Number(quiz.marks_unlocked) === 1;

  // The clock starts the first time the quiz is opened and is kept on the server.
  let deadlineMs: number | null = null;
  if (!submission && questionResult.rows.length > 0) {
    await db.execute({
      sql: 'INSERT INTO quiz_attempts (user_id, quiz_id, deadline_at) VALUES (?, ?, ?) ON CONFLICT(user_id, quiz_id) DO NOTHING',
      args: [user.id, quizId, Date.now() + QUIZ_SECONDS * 1000],
    });
    const attempt = await db.execute({
      sql: 'SELECT deadline_at FROM quiz_attempts WHERE user_id = ? AND quiz_id = ?',
      args: [user.id, quizId],
    });
    deadlineMs = Number(attempt.rows[0].deadline_at);
  }

  const [puzzle, crossword] = await Promise.all([
    db.execute({ sql: 'SELECT 1 FROM crossword_puzzles WHERE quiz_id = ?', args: [quizId] }),
    db.execute({ sql: 'SELECT submitted FROM crossword_progress WHERE user_id = ? AND quiz_id = ?', args: [user.id, quizId] }),
  ]);

  return (
    <main className="page">
      <PageHeader title={String(quiz.title)} subtitle={String(quiz.passage_ref)} user={user} />

      <section className="mx-auto max-w-3xl px-4 py-8">
        <div className="card-parchment-scroll relative mb-8 overflow-hidden">
          <div className="relative z-10 pt-3">
            <p className="text-center text-xs uppercase tracking-[0.3em] text-desert-dark dark:text-gold/80">The passage</p>
            <h2 className="ink mt-1 text-center font-display text-2xl font-bold">{String(quiz.passage_ref)}</h2>
            <p className="ink-muted mx-auto mt-4 max-w-2xl text-center font-serif text-lg italic leading-relaxed">
              {String(quiz.passage_text)}
            </p>
            <p className="ink-soft mt-5 pb-2 text-center text-sm">
              Read the full passage in your Bible or on{' '}
              <a
                href={`https://www.biblegateway.com/passage/?search=${encodeURIComponent(String(quiz.passage_ref))}&version=NIV`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-sea-blue underline-offset-4 hover:underline dark:text-sea-light"
              >
                BibleGateway (NIV) ↗
              </a>
            </p>
          </div>
        </div>

        <QuizPageClient
          quizId={quizId}
          questions={questionResult.rows.map(q => ({
            id: Number(q.id),
            text: String(q.question_text),
            options: JSON.parse(String(q.options)) as string[],
            // Correct options leave the server only once the admin unlocks the answer key.
            correct: submission && answersUnlocked ? (JSON.parse(String(q.correct_options)) as number[]) : undefined,
          }))}
          submitted={Boolean(submission)}
          savedAnswers={submission ? JSON.parse(String(submission.answers)) : null}
          result={
            submission && marksUnlocked
              ? {
                  score: Number(submission.score),
                  raw: submission.raw_score === null ? Number(submission.score) : Number(submission.raw_score),
                  penalty: Number(submission.time_penalty || 0),
                }
              : null
          }
          answersUnlocked={answersUnlocked}
          deadlineMs={deadlineMs}
          hasCrossword={puzzle.rows.length > 0}
          crosswordDone={crossword.rows.length > 0 && Number(crossword.rows[0].submitted) === 1}
        />
      </section>
    </main>
  );
}
