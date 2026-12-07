import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import Link from 'next/link';
import { LogoutButton } from '@/components/LogoutButton';
import { QuizCard } from '@/components/QuizCard';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  await initDb();
  const session = await getSession();
  
  if (!session) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-b from-stone-900 via-stone-800 to-stone-900">
        {/* Burning Bush Glow Effect */}
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-40 h-40 bg-burning-orange/20 rounded-full blur-3xl animate-glow" />
        
        <div className="relative z-10 text-center max-w-lg">
          <div className="text-6xl mb-6">🔥</div>
          <h1 className="text-5xl font-display font-bold text-gold-gradient mb-4">
            Exodus Quiz
          </h1>
          <p className="text-parchment/80 text-lg mb-8 font-serif">
            Journey through the wilderness. Study God&apos;s Word. Compete with your team.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/login" className="btn-primary text-lg">
              Sign In
            </Link>
            <Link href="/register" className="btn-secondary text-lg">
              Register
            </Link>
          </div>
        </div>

        {/* Decorative waves */}
        <div className="absolute bottom-0 left-0 right-0 h-20 overflow-hidden">
          <svg viewBox="0 0 1200 120" className="absolute bottom-0 w-full text-sea-blue/20 animate-wave">
            <path d="M0,60 C200,120 400,0 600,60 C800,120 1000,0 1200,60 L1200,120 L0,120 Z" fill="currentColor" />
          </svg>
        </div>
      </main>
    );
  }

  // Logged in - show dashboard
  const db = getDb();
  
  const quizzes = await db.execute({
    sql: 'SELECT * FROM quizzes ORDER BY sort_order',
    args: [],
  });

  const submissions = await db.execute({
    sql: 'SELECT quiz_id, score FROM quiz_submissions WHERE user_id = ?',
    args: [session.id],
  });

  const teamInfo = await db.execute({
    sql: 'SELECT total_score FROM teams WHERE id = ?',
    args: [session.team_id],
  });

  const submittedQuizIds = new Set(submissions.rows.map(r => r.quiz_id as number));
  const teamScore = (teamInfo.rows[0]?.total_score as number) || 0;

  return (
    <main className="min-h-screen bg-gradient-to-b from-parchment via-sand to-parchment">
      {/* Header */}
      <header className="bg-stone-800 text-parchment shadow-xl">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-3xl">🔥</span>
            <h1 className="text-2xl font-display font-bold text-gold-gradient">Exodus Quiz</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm text-parchment/60">Welcome,</p>
              <p className="font-bold">{session.name}</p>
            </div>
            <div className="bg-stone-700 rounded-lg px-4 py-2">
              <p className="text-xs text-parchment/60">Team</p>
              <p className="font-bold text-gold">{session.team_name}</p>
            </div>
            <Link href="/leaderboard" className="bg-sea-blue/20 border border-sea-light rounded-lg px-4 py-2 hover:bg-sea-blue/30 transition">
              🏆 Leaderboard
            </Link>
            {session.is_admin && (
              <Link href="/admin" className="bg-burning-orange/20 border border-burning-orange rounded-lg px-4 py-2 hover:bg-burning-orange/30 transition">
                ⚙️ Admin
              </Link>
            )}
            <LogoutButton />
          </div>
        </div>
      </header>

      {/* Team Score Banner */}
      <div className="bg-gradient-to-r from-stone-800 via-stone-700 to-stone-800 py-6">
        <div className="max-w-6xl mx-auto px-4 text-center">
          <p className="text-parchment/60 text-sm uppercase tracking-wider">Team Score</p>
          <p className="text-5xl font-bold text-gold-gradient">{teamScore}</p>
          <p className="text-parchment/40 text-sm mt-1">
            {submittedQuizIds.size} of {quizzes.rows.length} quizzes completed by you
          </p>
        </div>
      </div>

      {/* Quiz Cards */}
      <div className="max-w-6xl mx-auto px-4 py-12">
        <h2 className="text-3xl font-display font-bold text-stone-800 mb-8 text-center">
          Your Journey Through Exodus
        </h2>
        
        {/* Progress Path */}
        <div className="relative mb-12">
          <div className="absolute top-1/2 left-0 right-0 h-2 bg-stone-300 rounded-full -translate-y-1/2" />
          <div 
            className="absolute top-1/2 left-0 h-2 bg-gradient-to-r from-burning-orange to-gold rounded-full -translate-y-1/2 transition-all duration-1000"
            style={{ width: `${(submittedQuizIds.size / quizzes.rows.length) * 100}%` }}
          />
          <div className="relative flex justify-between">
            {quizzes.rows.map((quiz, i) => {
              const isSubmitted = submittedQuizIds.has(quiz.id as number);
              const isUnlocked = (quiz.is_unlocked as number) === 1;
              return (
                <div key={quiz.id as number} className="flex flex-col items-center">
                  <div className={`w-8 h-8 rounded-full border-4 flex items-center justify-center text-xs font-bold
                    ${isSubmitted ? 'bg-gold border-gold-dark text-stone-800' : 
                      isUnlocked ? 'bg-white border-burning-orange text-burning-orange' : 
                      'bg-stone-200 border-stone-400 text-stone-400'}`}>
                    {isSubmitted ? '✓' : i + 1}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quiz Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {quizzes.rows.map((quiz) => {
            const isSubmitted = submittedQuizIds.has(quiz.id as number);
            const isUnlocked = (quiz.is_unlocked as number) === 1;
            const score = submissions.rows.find(r => r.quiz_id === quiz.id)?.score as number | undefined;
            
            return (
              <QuizCard
                key={quiz.id as number}
                id={quiz.id as number}
                title={quiz.title as string}
                passageRef={quiz.passage_ref as string}
                isUnlocked={isUnlocked}
                isSubmitted={isSubmitted}
                score={score}
              />
            );
          })}
        </div>
      </div>
    </main>
  );
}
