import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import Link from 'next/link';
import { LogoutButton } from '@/components/LogoutButton';
import { JourneyMap, type JourneyQuiz } from '@/components/journey/JourneyMap';
import { ThemeToggle } from '@/components/journey/ThemeToggle';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  await initDb();
  const session = await getSession();
  
  if (!session) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-b from-stone-900 via-stone-800 to-stone-900 relative overflow-hidden">
        {/* Animated background effects */}
        <div className="absolute inset-0">
          {/* Stars */}
          <div className="absolute top-10 left-20 w-1 h-1 bg-white rounded-full animate-pulse" />
          <div className="absolute top-32 right-40 w-1 h-1 bg-white rounded-full animate-pulse" style={{ animationDelay: '1s' }} />
          <div className="absolute top-48 left-60 w-0.5 h-0.5 bg-white rounded-full animate-pulse" style={{ animationDelay: '2s' }} />
          <div className="absolute top-20 right-20 w-0.5 h-0.5 bg-white rounded-full animate-pulse" style={{ animationDelay: '0.5s' }} />
          
          {/* Burning Bush Glow */}
          <div className="absolute top-20 left-1/2 -translate-x-1/2 w-64 h-64 bg-burning-orange/20 rounded-full blur-3xl animate-glow" />
          <div className="absolute top-32 left-1/2 -translate-x-1/2 w-48 h-48 bg-burning-red/15 rounded-full blur-2xl animate-pulse" />
          
          {/* Desert sand particles */}
          <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-sand/10 to-transparent" />
        </div>
        
        <div className="relative z-10 text-center max-w-2xl">
          {/* Burning Bush Icon */}
          <div className="relative inline-block mb-8">
            <div className="text-8xl animate-bounce" style={{ animationDuration: '3s' }}>🔥</div>
            <div className="absolute -top-4 -right-4 text-4xl animate-pulse">✨</div>
            <div className="absolute -bottom-2 -left-4 text-3xl animate-pulse" style={{ animationDelay: '1s' }}>✨</div>
          </div>
          
          {/* Title with dramatic styling */}
          <h1 className="text-6xl font-display font-bold text-gold-gradient mb-4 animate-pulse" style={{ animationDuration: '3s' }}>
            Exodus Quest
          </h1>
          
          {/* Decorative divider */}
          <div className="flex items-center justify-center gap-4 mb-6">
            <div className="h-px w-24 bg-gradient-to-r from-transparent via-gold to-transparent" />
            <span className="text-gold text-2xl">⚔️</span>
            <div className="h-px w-24 bg-gradient-to-l from-transparent via-gold to-transparent" />
          </div>
          
          {/* Subtitle */}
          <p className="text-parchment/90 text-xl mb-4 font-serif italic">
            &quot;I AM WHO I AM&quot;
          </p>
          <p className="text-parchment/70 text-lg mb-8 font-serif">
            Journey through the wilderness. Study God&apos;s Word.
          </p>
          
          {/* Call to action buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/login" className="btn-primary text-xl px-8 py-4 transform hover:scale-110 transition-all">
              <span className="relative z-10">⚔️ Enter the Quest</span>
            </Link>
            <Link href="/register" className="btn-secondary text-xl px-8 py-4 transform hover:scale-110 transition-all">
              <span className="relative z-10">📜 Join Your Team</span>
            </Link>
          </div>
        </div>

        {/* Red Sea waves at bottom */}
        <div className="absolute bottom-0 left-0 right-0 h-32 overflow-hidden">
          <svg viewBox="0 0 1200 120" className="absolute bottom-0 w-full text-sea-blue/30 animate-wave">
            <path d="M0,60 C200,120 400,0 600,60 C800,120 1000,0 1200,60 L1200,120 L0,120 Z" fill="currentColor" />
          </svg>
          <svg viewBox="0 0 1200 120" className="absolute bottom-0 w-full text-sea-blue/20 animate-wave" style={{ animationDelay: '1s' }}>
            <path d="M0,80 C200,140 400,20 600,80 C800,140 1000,20 1200,80 L1200,120 L0,120 Z" fill="currentColor" />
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

  const teamScore = (teamInfo.rows[0]?.total_score as number) || 0;

  const journey: JourneyQuiz[] = quizzes.rows.map(quiz => {
    const submission = submissions.rows.find(r => r.quiz_id === quiz.id);
    return {
      id: quiz.id as number,
      title: quiz.title as string,
      passageRef: quiz.passage_ref as string,
      isUnlocked: (quiz.is_unlocked as number) === 1,
      isSubmitted: Boolean(submission),
      score: submission ? (submission.score as number) : undefined,
    };
  });
  const completed = journey.filter(q => q.isSubmitted).length;

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#e7c58c] transition-colors duration-1000 dark:bg-[#0d1330]">
      <header className="relative z-30 border-b border-black/10 bg-gradient-to-r from-[#3b2614] via-[#4a3019] to-[#3b2614] text-parchment shadow-xl transition-colors duration-1000 dark:border-orange-500/20 dark:from-[#070b1f] dark:via-[#121a3d] dark:to-[#070b1f]">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-gold-gradient sm:text-3xl">Exodus Quest</h1>
              <p className="font-serif text-xs italic text-parchment/60">From Egypt to Sinai &middot; Exodus 1&ndash;20</p>
            </div>
            <div className="rounded-xl border border-gold/30 bg-black/20 px-4 py-1.5 text-center">
              <p className="text-[10px] uppercase tracking-widest text-parchment/60">Team glory</p>
              <p className="font-display text-2xl font-bold leading-none text-gold">{teamScore}</p>
            </div>
          </div>
          <nav className="flex items-center gap-2 overflow-x-auto pb-1 text-sm lg:pb-0">
            <div className="mr-1 whitespace-nowrap rounded-lg bg-black/20 px-3 py-1.5">
              <span className="text-parchment/60">{session.name}</span>
              <span className="mx-1.5 text-parchment/30">|</span>
              <span className="font-bold text-gold">{session.team_name}</span>
            </div>
            <span className="whitespace-nowrap rounded-lg bg-black/20 px-3 py-1.5 text-parchment/80">
              {completed}/{journey.length} checkpoints
            </span>
            <Link href="/leaderboard" className="whitespace-nowrap rounded-lg border border-sea-light/60 bg-sea-blue/20 px-3 py-1.5 transition hover:bg-sea-blue/30">
              Leaderboard
            </Link>
            {(['captain', 'vice-captain'].includes(session.team_role) || session.is_admin) && (
              <Link href="/team-progress" className="whitespace-nowrap rounded-lg border border-gold/50 bg-gold/20 px-3 py-1.5 transition hover:bg-gold/30">
                Team Progress
              </Link>
            )}
            {session.is_admin && (
              <Link href="/admin" className="whitespace-nowrap rounded-lg border border-burning-orange bg-burning-orange/20 px-3 py-1.5 transition hover:bg-burning-orange/30">
                Admin
              </Link>
            )}
            <ThemeToggle />
            <LogoutButton />
          </nav>
        </div>
      </header>

      <JourneyMap quizzes={journey} userId={session.id} />
    </main>
  );
}
