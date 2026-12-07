import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { QuizPageClient } from './QuizPageClient';

export const dynamic = 'force-dynamic';

export default async function QuizPage({ params }: { params: { id: string } }) {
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

  if ((quizData.is_unlocked as number) !== 1) redirect('/');

  const questions = await db.execute({
    sql: 'SELECT id, question_text, options, sort_order FROM questions WHERE quiz_id = ? ORDER BY sort_order',
    args: [quizId],
  });

  // Check if already submitted
  const submission = await db.execute({
    sql: 'SELECT score, answers FROM quiz_submissions WHERE user_id = ? AND quiz_id = ?',
    args: [currentUser.id, quizId],
  });

  const alreadySubmitted = submission.rows.length > 0;
  const previousScore = alreadySubmitted ? (submission.rows[0].score as number) : null;
  const previousAnswers = alreadySubmitted ? JSON.parse(submission.rows[0].answers as string) : null;

  // Get correct answers if already submitted (for review)
  let correctAnswers: Record<number, number[]> = {};
  if (alreadySubmitted) {
    const allQuestions = await db.execute({
      sql: 'SELECT id, correct_options FROM questions WHERE quiz_id = ?',
      args: [quizId],
    });
    for (const q of allQuestions.rows) {
      correctAnswers[q.id as number] = JSON.parse(q.correct_options as string);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-parchment via-sand to-parchment">
      {/* Header */}
      <header className="bg-stone-800 text-parchment shadow-xl">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 hover:text-gold transition">
            <span>←</span>
            <span>Back to Dashboard</span>
          </Link>
          <div className="text-right">
            <p className="text-sm text-parchment/60">{currentUser.name}</p>
            <p className="font-bold text-gold">{currentUser.team_name}</p>
          </div>
        </div>
      </header>

      {/* Passage Section */}
      <section className="max-w-4xl mx-auto px-4 py-8">
        <div className="card-parchment mb-8 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-burning-orange via-gold to-burning-orange" />
          <div className="flex items-center gap-3 mb-4">
            <span className="text-3xl">📜</span>
            <div>
              <h1 className="text-2xl font-display font-bold text-stone-800">{quizData.title as string}</h1>
              <p className="text-stone-600">📖 {quizData.passage_ref as string}</p>
            </div>
          </div>
          <div className="bg-white/50 rounded-lg p-6 border border-desert/30">
            <p className="text-stone-700 leading-relaxed text-lg font-serif">
              {quizData.passage_text as string}
            </p>
            <div className="mt-4 pt-4 border-t border-desert/20">
              <p className="text-sm text-stone-500 italic">
                📖 Read the full passage in your Bible or on{' '}
                <a 
                  href={`https://www.biblegateway.com/passage/?search=Exodus+${(quizData.passage_ref as string).match(/\d+/)?.[0]}&version=NIV`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sea-blue hover:underline"
                >
                  BibleGateway (NIV)
                </a>
              </p>
            </div>
          </div>
        </div>

        {/* Quiz Section */}
        {alreadySubmitted ? (
          <div className="card-parchment text-center">
            <span className="text-5xl">✅</span>
            <h2 className="text-2xl font-display font-bold text-stone-800 mt-4">Quiz Completed!</h2>
            <p className="text-4xl font-bold text-gold-dark mt-2">Score: {previousScore}</p>
            <p className="text-stone-600 mt-2">You can review your answers below.</p>
          </div>
        ) : (
          <div className="card-parchment">
            <h2 className="text-2xl font-display font-bold text-stone-800 mb-2">📝 Quiz Time!</h2>
            <p className="text-stone-600 mb-6">
              +4 points for each correct answer, −2 for each wrong answer. Select all correct options.
            </p>
          </div>
        )}

        <QuizPageClient
          quizId={quizId}
          questions={questions.rows.map(q => ({
            id: q.id as number,
            question_text: q.question_text as string,
            options: JSON.parse(q.options as string) as string[],
            sort_order: q.sort_order as number,
          }))}
          alreadySubmitted={alreadySubmitted}
          previousAnswers={previousAnswers}
          previousScore={previousScore}
          correctAnswers={correctAnswers}
        />
      </section>
    </main>
  );
}
