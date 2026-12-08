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

  const submittedQuizIds = new Set(submissions.rows.map(r => r.quiz_id as number));
  const teamScore = (teamInfo.rows[0]?.total_score as number) || 0;

  return (
    <main className="min-h-screen bg-gradient-to-b from-parchment via-sand to-parchment">
      {/* Header */}
      <header className="bg-stone-800 text-parchment shadow-xl">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-3xl">🔥</span>
            <h1 className="text-xl sm:text-2xl font-display font-bold text-gold-gradient">Exodus Quiz</h1>
          </div>
          <div className="flex items-center gap-2 sm:gap-4 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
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
            {(['captain', 'vice-captain'].includes(session.team_role) || session.is_admin) && (
              <Link href="/team-progress" className="bg-gold/20 border border-gold/50 rounded-lg px-4 py-2 hover:bg-gold/30 transition">
                📋 Team Progress
              </Link>
            )}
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
      <div className="bg-gradient-to-r from-stone-800 via-stone-700 to-stone-800 py-8 relative overflow-hidden">
        {/* Animated desert wind effect */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute w-full h-full desert-wind">
            <div className="absolute top-10 left-0 w-2 h-2 bg-sand rounded-full" />
            <div className="absolute top-20 left-0 w-1 h-1 bg-sand rounded-full" style={{ animationDelay: '2s' }} />
            <div className="absolute top-32 left-0 w-1.5 h-1.5 bg-sand rounded-full" style={{ animationDelay: '4s' }} />
          </div>
        </div>
        
        <div className="max-w-6xl mx-auto px-4 text-center relative z-10">
          <div className="flex items-center justify-center gap-3 mb-2">
            <span className="text-3xl">⚔️</span>
            <p className="text-parchment/60 text-sm uppercase tracking-widest font-bold">Team Glory</p>
            <span className="text-3xl">⚔️</span>
          </div>
          <div className="relative inline-block">
            <p className="text-6xl font-bold text-gold-gradient animate-pulse">{teamScore}</p>
            <div className="absolute -top-2 -right-4 text-2xl animate-bounce">🔥</div>
          </div>
          <p className="text-parchment/40 text-sm mt-2 italic">
            {submittedQuizIds.size} of {quizzes.rows.length} sacred quests completed
          </p>
        </div>
      </div>

      {/* Exodus wilderness journey */}
      <div className="relative overflow-hidden px-4 py-12 bg-gradient-to-b from-[#e5c27a] via-[#d99b55] to-[#b86f3f]">
        <div className="pointer-events-none absolute inset-0 opacity-40">
          <div className="absolute -left-24 bottom-20 h-40 w-[420px] rotate-6 rounded-[50%] bg-amber-200/80" />
          <div className="absolute -right-32 bottom-52 h-48 w-[520px] -rotate-6 rounded-[50%] bg-orange-300/70" />
          <div className="absolute left-[12%] top-32 h-16 w-16 rounded-full bg-stone-400/30 blur-sm" />
          <div className="absolute right-[18%] top-72 h-20 w-28 rounded-[50%] bg-stone-500/20 blur-sm" />
        </div>
        <div className="relative mx-auto max-w-6xl">
          <h2 className="text-3xl font-display font-bold text-stone-800 mb-8 text-center">
            Your Journey Through Exodus
          </h2>
          
          {/* Zigzag wilderness journey */}
          <div className="relative mx-auto max-w-5xl pb-12">
            <div className="absolute bottom-8 left-1/2 top-8 hidden w-2 -translate-x-1/2 rounded-full border-x border-amber-800/40 bg-gradient-to-b from-burning-orange via-gold to-sea-blue shadow-[0_0_12px_rgba(255,215,0,0.35)] md:block" />

            <div className="space-y-10 md:space-y-14">
              {quizzes.rows.map((quiz: any, i: number) => {
                const isSubmitted = submittedQuizIds.has(quiz.id as number);
                const isUnlocked = (quiz.is_unlocked as number) === 1;
                const alternateRight = i % 2 === 0;

                return (
                  <div key={quiz.id as number} className="relative grid items-center md:grid-cols-2">
                    <div className={`hidden md:block ${alternateRight ? 'order-1' : 'order-2'}`}>
                      <div className="relative mx-auto h-24 w-24">
                        <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-gold bg-burning-orange shadow-[0_0_20px_rgba(255,215,0,0.8)]" />
                        {i === submittedQuizIds.size && isUnlocked && (
                          <div className="journey-traveler absolute left-1/2 top-1/2 z-20 w-[210px] -translate-x-1/2 -translate-y-[92px]" aria-label="Moses leading the Israelites through the wilderness">
                            <div className="relative h-20">
                              <div className="absolute bottom-0 left-1/2 h-14 w-2 rounded-full bg-amber-900 shadow-md" />
                              <div className="absolute bottom-12 left-1/2 h-12 w-12 -translate-x-1/2 rounded-t-full border-2 border-amber-900 bg-gradient-to-b from-emerald-700 to-blue-900 shadow-lg">
                                <div className="absolute left-1/2 top-[-13px] h-7 w-7 -translate-x-1/2 rounded-full border border-amber-900 bg-amber-600">
                                  <span className="absolute left-1/2 top-[-9px] h-4 w-8 -translate-x-1/2 rounded-t-full bg-stone-300" />
                                </div>
                                <div className="absolute left-[-16px] bottom-5 h-1 w-12 rotate-[-18deg] bg-amber-900" />
                              </div>

                              {[
                                ['bg-blue-700', 'left-[18px]'],
                                ['bg-red-700', 'left-[52px]'],
                                ['bg-emerald-700', 'left-[86px]'],
                                ['bg-purple-700', 'left-[120px]'],
                                ['bg-teal-700', 'left-[154px]'],
                              ].map(([shirt, position], personIndex) => (
                                <div key={personIndex} className={`absolute bottom-0 ${position}`}>
                                  <div className="relative h-10 w-7 rounded-t-full border border-amber-900 bg-amber-600">
                                    <div className={`absolute bottom-[-18px] left-1/2 h-20 w-10 -translate-x-1/2 rounded-t-xl border border-stone-600 ${shirt}`}>
                                      <div className="absolute left-[-7px] top-4 h-1 w-6 rotate-[28deg] bg-amber-600" />
                                      <div className="absolute right-[-7px] top-4 h-1 w-6 rotate-[-28deg] bg-amber-600" />
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                            <div className="mx-auto mt-1 w-max rounded-full border border-amber-800 bg-parchment/90 px-2 py-0.5 text-[10px] font-bold text-stone-800 shadow">Moses leads Israel</div>
                          </div>
                        )}
                        {isSubmitted && (
                          <div className="journey-praise absolute left-1/2 top-1/2 whitespace-nowrap -translate-x-1/2 -translate-y-[72px] text-2xl">
                            🎺🙌🎺
                          </div>
                        )}
                      </div>
                    </div>

                    <div className={`${alternateRight ? 'md:order-2 md:pl-10' : 'md:order-1 md:pr-10'}`}>
                      <QuizCard
                        id={quiz.id as number}
                        title={quiz.title as string}
                        passageRef={quiz.passage_ref as string}
                        isUnlocked={isUnlocked}
                        isSubmitted={isSubmitted}
                        score={submissions.rows.find(r => r.quiz_id === quiz.id)?.score as number | undefined}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

