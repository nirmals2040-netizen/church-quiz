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

  // Create the server-side attempt deadline when a ten-question quiz is opened.
  let deadlineMs: number | null = null;
  if (!alreadySubmitted && questions.rows.length === 10) {
    const existingAttempt = await db.execute({
      sql: 'SELECT deadline_at FROM quiz_attempts WHERE user_id = ? AND quiz_id = ?',
      args: [currentUser.id, quizId],
    });

    if (existingAttempt.rows.length > 0) {
      deadlineMs = Number(existingAttempt.rows[0].deadline_at);
    } else {
      deadlineMs = Date.now() + (5 * 60 * 1000);
      await db.execute({
        sql: 'INSERT INTO quiz_attempts (user_id, quiz_id, deadline_at) VALUES (?, ?, ?) ON CONFLICT(user_id, quiz_id) DO NOTHING',
        args: [currentUser.id, quizId, deadlineMs],
      });

      const savedAttempt = await db.execute({
        sql: 'SELECT deadline_at FROM quiz_attempts WHERE user_id = ? AND quiz_id = ?',
        args: [currentUser.id, quizId],
      });
      if (savedAttempt.rows.length > 0) {
        deadlineMs = Number(savedAttempt.rows[0].deadline_at);
      }
    }
  }

  const answersUnlocked = (quizData.answers_unlocked as number) === 1;

  // Get correct answers only after the admin unlocks the answer key.
  let correctAnswers: Record<number, number[]> = {};
  if (alreadySubmitted && answersUnlocked) {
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
        {/* Ancient Scroll Container */}
        <div className="card-parchment-scroll mb-8 relative overflow-hidden transform transition-all duration-500 hover:shadow-3xl">
          {/* Burning bush glow effect */}
          <div className="absolute -top-10 -right-10 w-40 h-40 bg-burning-orange/20 rounded-full blur-3xl animate-glow" />
          <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-burning-red/10 rounded-full blur-3xl animate-pulse" />
          
          {/* Scroll header */}
          <div className="relative z-10 flex items-center gap-4 mb-6 pt-4">
            <div className="relative">
              <span className="text-5xl">📜</span>
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-burning-orange rounded-full animate-ping opacity-75" />
            </div>
            <div className="flex-1">
              <h1 className="text-3xl font-display font-bold text-stone-800 mb-1">{quizData.title as string}</h1>
              <div className="flex items-center gap-2">
                <div className="h-px flex-1 bg-gradient-to-r from-desert to-transparent" />
                <p className="text-stone-600 font-serif italic">📖 {quizData.passage_ref as string}</p>
                <div className="h-px flex-1 bg-gradient-to-l from-desert to-transparent" />
              </div>
            </div>
          </div>
          
          {/* Sacred text area */}
          <div className="relative z-10 bg-gradient-to-br from-white/60 via-parchment/40 to-white/60 rounded-lg p-8 border-2 border-desert/40 shadow-inner">
            {/* Decorative corners */}
            <div className="absolute top-2 left-2 text-2xl text-desert/30">❧</div>
            <div className="absolute top-2 right-2 text-2xl text-desert/30 rotate-180">❧</div>
            <div className="absolute bottom-2 left-2 text-2xl text-desert/30 rotate-180">❧</div>
            <div className="absolute bottom-2 right-2 text-2xl text-desert/30">❧</div>
            
            <p className="text-stone-700 leading-relaxed text-lg font-serif text-center italic">
              {quizData.passage_text as string}
            </p>
          </div>
          
          {/* Bible reference footer */}
          <div className="relative z-10 mt-6 pt-4 border-t-2 border-desert/30">
            <div className="flex items-center justify-center gap-3">
              <span className="text-desert">✦</span>
              <p className="text-sm text-stone-600 italic text-center">
                Read the full passage in your Bible or on{' '}
                <a 
                  href={`https://www.biblegateway.com/passage/?search=Exodus+${(quizData.passage_ref as string).match(/\d+/)?.[0]}&version=NIV`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sea-blue hover:text-sea-light hover:underline font-bold transition-colors"
                >
                  BibleGateway (NIV) ↗
                </a>
              </p>
              <span className="text-desert">✦</span>
            </div>
          </div>
        </div>

        {/* Quiz Section */}
        {alreadySubmitted ? (
          <div className="card-parchment-scroll text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-gold/10 via-transparent to-gold/10" />
            <div className="relative z-10 pt-4 pb-4">
              <div className="relative inline-block">
                <span className="text-6xl">🏆</span>
                <div className="absolute -top-2 -right-2 w-6 h-6 bg-gold rounded-full animate-ping opacity-75" />
              </div>
              <h2 className="text-3xl font-display font-bold text-stone-800 mt-4 mb-2">Quest Complete!</h2>
              <div className="flex items-center justify-center gap-4 my-4">
                <div className="h-px w-16 bg-gradient-to-r from-transparent to-gold" />
                {answersUnlocked ? (
                  <p className="text-5xl font-bold text-gold-dark animate-pulse">🔥 {previousScore} pts</p>
                ) : (
                  <p className="text-xl font-bold text-stone-600 italic">Score hidden until the answer key is unlocked</p>
                )}
                <div className="h-px w-16 bg-gradient-to-l from-transparent to-gold" />
              </div>
              <p className="text-stone-600 italic">
                {answersUnlocked ? 'Use View Answer Key when you are ready.' : 'Your submitted answers are saved. Results will be revealed by the admin.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="card-parchment-scroll relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-burning-orange/10 rounded-full blur-2xl animate-pulse" />
            <div className="relative z-10 pt-4 pb-4">
              <div className="flex items-center gap-3 mb-3">
                <span className="text-4xl animate-bounce">🔥</span>
                <h2 className="text-3xl font-display font-bold text-stone-800">The Trial Begins!</h2>
              </div>
              <div className="flex items-center gap-2 my-3">
                <div className="flex-1 h-px bg-gradient-to-r from-burning-orange to-transparent" />
                <span className="text-burning-orange">⚔️</span>
                <div className="flex-1 h-px bg-gradient-to-l from-burning-orange to-transparent" />
              </div>
              <p className="text-stone-700 text-center font-serif italic">
                +4 points for each correct answer • −2 for each wrong answer<br/>
                <span className="text-sm text-stone-500">Select all correct options to earn the full reward</span>
              </p>
            </div>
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
          deadlineMs={deadlineMs}
          answersUnlocked={answersUnlocked}
        />
      </section>
    </main>
  );
}

