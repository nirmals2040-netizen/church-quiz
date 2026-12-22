import { getDb, initDb } from '@/lib/db';
import { canSeeTeamProgress, getSession } from '@/lib/auth';
import { formatScore, getStandings } from '@/lib/standings';
import { getSetting } from '@/lib/settings';
import { CROSSWORD_MARKS } from '@/lib/scoring';
import { GearIcon, PeopleIcon, TrophyIcon } from '@/components/ui/icons';
import Link from 'next/link';
import { LogoutButton } from '@/components/LogoutButton';
import { JourneyMap, type JourneyQuiz } from '@/components/journey/JourneyMap';
import { ThemeToggle } from '@/components/journey/ThemeToggle';
import { BurningBush } from '@/components/BurningBush';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  await initDb();
  const session = await getSession();
  
  if (!session) {
    return (
      <main className="page relative flex min-h-screen flex-col items-center justify-center overflow-hidden p-4">
        <div className="absolute right-4 top-4 z-20">
          <ThemeToggle />
        </div>
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {/* Stars (night only) */}
          <div className="hidden dark:block">
            <div className="absolute left-20 top-10 h-1 w-1 animate-pulse rounded-full bg-white" />
            <div className="absolute right-40 top-32 h-1 w-1 animate-pulse rounded-full bg-white" style={{ animationDelay: '1s' }} />
            <div className="absolute left-60 top-48 h-0.5 w-0.5 animate-pulse rounded-full bg-white" style={{ animationDelay: '2s' }} />
            <div className="absolute right-20 top-20 h-0.5 w-0.5 animate-pulse rounded-full bg-white" style={{ animationDelay: '0.5s' }} />
          </div>
          {/* Sun by day, burning-bush glow by night */}
          <div className="absolute left-1/2 top-20 h-64 w-64 -translate-x-1/2 animate-glow rounded-full bg-amber-300/50 blur-3xl dark:bg-burning-orange/20" />
          <div className="absolute left-1/2 top-32 h-48 w-48 -translate-x-1/2 animate-pulse rounded-full bg-orange-300/30 blur-2xl dark:bg-burning-red/15" />
          <svg className="absolute bottom-24 left-0 w-full" viewBox="0 0 1440 160" preserveAspectRatio="none">
            <path d="M0 110 Q 260 50 520 100 T 1040 80 T 1440 100 V160 H0Z" className="fill-[#e2bb7c] dark:fill-[#1d2240]" />
          </svg>
        </div>

        <div className="relative z-10 max-w-2xl text-center">
          <div className="mb-4 inline-block">
            <BurningBush className="h-44 w-44 drop-shadow-[0_0_30px_rgba(255,140,40,0.45)] sm:h-52 sm:w-52" />
          </div>

          <h1 className="mb-4 font-display text-6xl font-bold text-gold-gradient">Exodus Quest</h1>

          <div className="mb-6 flex items-center justify-center gap-4">
            <div className="h-px w-24 bg-gradient-to-r from-transparent via-gold-dark to-transparent dark:via-gold" />
            <span className="text-2xl">🪨</span>
            <div className="h-px w-24 bg-gradient-to-l from-transparent via-gold-dark to-transparent dark:via-gold" />
          </div>

          <p className="ink mb-4 font-serif text-xl italic">&quot;I AM WHO I AM&quot;</p>
          <p className="ink-muted mb-8 font-serif text-lg">Journey through the wilderness. Study God&apos;s Word.</p>

          <div className="flex flex-col justify-center gap-4 sm:flex-row">
            <Link href="/login" className="btn-primary px-8 py-4 text-xl">
              Enter the Quest
            </Link>
            <Link href="/register" className="btn-secondary px-8 py-4 text-xl">
              Join your team
            </Link>
          </div>
        </div>

        {/* Red Sea waves at bottom */}
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-32 overflow-hidden" aria-hidden>
          <svg viewBox="0 0 1200 120" className="absolute bottom-0 w-full animate-wave text-sea-blue/40 dark:text-sea-blue/30">
            <path d="M0,60 C200,120 400,0 600,60 C800,120 1000,0 1200,60 L1200,120 L0,120 Z" fill="currentColor" />
          </svg>
          <svg viewBox="0 0 1200 120" className="absolute bottom-0 w-full animate-wave text-sea-blue/25 dark:text-sea-blue/20" style={{ animationDelay: '1s' }}>
            <path d="M0,80 C200,140 400,20 600,80 C800,140 1000,20 1200,80 L1200,120 L0,120 Z" fill="currentColor" />
          </svg>
        </div>
      </main>
    );
  }

  // Logged in: the journey map
  const db = getDb();
  const [quizzes, submissions, crosswords, puzzles, learnings, standings, pending, scoresShown, practice] = await Promise.all([
    db.execute('SELECT id, title, passage_ref, is_unlocked, marks_unlocked FROM quizzes WHERE is_practice = 0 ORDER BY sort_order'),
    db.execute({ sql: 'SELECT quiz_id, score FROM quiz_submissions WHERE user_id = ?', args: [session.id] }),
    db.execute({ sql: 'SELECT quiz_id, completed FROM crossword_progress WHERE user_id = ? AND submitted = 1', args: [session.id] }),
    db.execute('SELECT quiz_id FROM crossword_puzzles'),
    db.execute({ sql: 'SELECT quiz_id FROM learnings WHERE user_id = ?', args: [session.id] }),
    getStandings(db),
    session.is_admin
      ? db.execute('SELECT COUNT(*) AS n FROM users WHERE is_approved = 0 OR reset_requested_at IS NOT NULL')
      : Promise.resolve(null),
    getSetting(db, 'team_scores_shown'),
    db.execute('SELECT id, title, marks_unlocked FROM quizzes WHERE is_practice = 1 AND is_unlocked = 1 ORDER BY id LIMIT 1'),
  ]);

  const ids = (rows: typeof crosswords.rows) => new Set(rows.map(r => Number(r.quiz_id)));
  const crosswordDone = ids(crosswords.rows);
  const hasPuzzle = ids(puzzles.rows);
  const learningDone = ids(learnings.rows);
  const myTeam = standings.find(t => t.id === session.team_id);
  const pendingCount = pending ? Number(pending.rows[0].n) : 0;

  const journey: JourneyQuiz[] = quizzes.rows.map(quiz => {
    const id = Number(quiz.id);
    const submission = submissions.rows.find(r => Number(r.quiz_id) === id);
    const marksUnlocked = Number(quiz.marks_unlocked) === 1;
    return {
      id,
      title: String(quiz.title),
      passageRef: String(quiz.passage_ref),
      isUnlocked: Number(quiz.is_unlocked) === 1,
      isSubmitted: Boolean(submission),
      // Marks stay hidden until the admin reveals them for this quiz. The crossword's 10 is added in.
      score:
        submission && marksUnlocked
          ? Number(submission.score) +
            (crosswords.rows.some(r => Number(r.quiz_id) === id && Number(r.completed) === 1) ? CROSSWORD_MARKS : 0)
          : undefined,
      marksUnlocked,
      hasCrossword: hasPuzzle.has(id),
      crosswordDone: crosswordDone.has(id),
      learningDone: learningDone.has(id),
    };
  });
  const completed = journey.filter(q => q.isSubmitted).length;

  // The practice run's own marks, for the member alone. Never part of any total.
  const practiceQuiz = practice.rows[0]
    ? (() => {
        const id = Number(practice.rows[0].id);
        const submission = submissions.rows.find(r => Number(r.quiz_id) === id);
        const crosswordRight = crosswords.rows.some(r => Number(r.quiz_id) === id && Number(r.completed) === 1);
        return {
          id,
          title: String(practice.rows[0].title),
          submission,
          score:
            submission && Number(practice.rows[0].marks_unlocked) === 1
              ? Number(submission.score) + (crosswordRight ? CROSSWORD_MARKS : 0)
              : undefined,
        };
      })()
    : null;

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#e7c58c] transition-colors duration-1000 dark:bg-[#0d1330]">
      <header className="relative z-30 border-b border-black/10 bg-gradient-to-r from-[#3b2614] via-[#4a3019] to-[#3b2614] text-parchment shadow-xl transition-colors duration-1000 dark:border-orange-500/20 dark:from-[#070b1f] dark:via-[#121a3d] dark:to-[#070b1f]">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="whitespace-nowrap font-display text-2xl font-bold text-gold-gradient sm:text-3xl">Exodus Quest</h1>
              <p className="font-serif text-xs italic text-parchment/60">From Egypt to Sinai &middot; Exodus 1&ndash;20</p>
            </div>
            {session.is_admin ? (
              <Link
                href="/leaderboard"
                className="rounded-xl border border-gold/30 bg-black/20 px-4 py-1.5 text-center transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/60 hover:bg-black/30"
                title="The team in first place"
              >
                <p className="text-[10px] uppercase tracking-widest text-parchment/60">Leading team</p>
                <p className="font-display text-lg font-bold leading-tight text-gold">{standings.find(t => t.rank === 1)?.name ?? '–'}</p>
              </Link>
            ) : (
            <Link
              href="/leaderboard"
              className="group rounded-xl border border-gold/30 bg-black/20 px-4 py-1.5 text-center transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/60 hover:bg-black/30"
              title={scoresShown || session.is_admin ? "Your team's score: the average of all its members" : 'Your team’s rank'}
            >
              {scoresShown || session.is_admin ? (
                <>
                  <p className="text-[10px] uppercase tracking-widest text-parchment/60">{myTeam ? `Team rank #${myTeam.rank}` : 'Team score'}</p>
                  <p className="font-display text-2xl font-bold leading-none text-gold">{formatScore(myTeam?.score ?? 0)}</p>
                </>
              ) : (
                <>
                  <p className="text-[10px] uppercase tracking-widest text-parchment/60">Team rank</p>
                  <p className="font-display text-2xl font-bold leading-none text-gold">{myTeam ? `#${myTeam.rank}` : '–'}</p>
                </>
              )}
            </Link>
            )}
          </div>
          <nav className="flex items-center gap-2 overflow-x-auto pb-1 text-sm lg:text-base">
            <div className="mr-1 whitespace-nowrap rounded-full bg-black/20 px-3.5 py-2">
              <span className="text-parchment/70">{session.name}</span>
              <span className="mx-1.5 text-parchment/30">|</span>
              <span className="font-bold text-gold">{session.is_admin ? 'Admin' : session.team_name}</span>
            </div>
            {!session.is_admin && (
              <span className="whitespace-nowrap rounded-full bg-black/20 px-3.5 py-2 text-parchment/80">
                {completed}/{journey.length} checkpoints
              </span>
            )}
            <Link href="/leaderboard" className="nav-pill border-sky-300/40 bg-sky-500/15 text-sky-100 hover:bg-sky-500/30">
              <TrophyIcon /> Leaderboard
            </Link>
            {canSeeTeamProgress(session) && (
              <Link href="/team-progress" className="nav-pill border-gold/40 bg-gold/15 text-amber-100 hover:bg-gold/30">
                <PeopleIcon /> Team Progress
              </Link>
            )}
            {session.is_admin && (
              <Link href="/admin" className="nav-pill relative border-orange-400/50 bg-orange-500/15 text-orange-100 hover:bg-orange-500/30">
                <GearIcon /> Admin
                {pendingCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white shadow ring-2 ring-[#3b2614] dark:ring-[#0b1230]">
                    {pendingCount}
                  </span>
                )}
              </Link>
            )}
            <ThemeToggle />
            <LogoutButton />
          </nav>
        </div>
      </header>

      {practiceQuiz && !session.is_admin && (
        <PracticeBanner
          quizId={practiceQuiz.id}
          title={practiceQuiz.title}
          quizDone={Boolean(practiceQuiz.submission)}
          learningDone={learningDone.has(practiceQuiz.id)}
          hasCrossword={hasPuzzle.has(practiceQuiz.id)}
          crosswordDone={crosswordDone.has(practiceQuiz.id)}
          score={practiceQuiz.score}
        />
      )}

      <JourneyMap quizzes={journey} userId={session.id} />
    </main>
  );
}

/** The practice run: a quiz to try the app with. It isn't on the map and never counts for anyone's marks. */
function PracticeBanner(p: { quizId: number; title: string; quizDone: boolean; learningDone: boolean; hasCrossword: boolean; crosswordDone: boolean; score?: number }) {
  const next = !p.quizDone
    ? { href: `/quiz/${p.quizId}`, label: 'Start the practice' }
    : !p.learningDone
      ? { href: `/quiz/${p.quizId}/learnings`, label: 'Share a practice learning' }
      : p.hasCrossword && !p.crosswordDone
        ? { href: `/quiz/${p.quizId}/crossword`, label: 'Try the practice crossword' }
        : null;
  return (
    <div className="relative z-20 mx-auto mt-4 max-w-7xl px-4">
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-sky-400/50 bg-sky-50/90 px-5 py-4 shadow sm:flex-row sm:items-center sm:justify-between dark:bg-[#15204a]/90">
        <div>
          <p className="font-display text-lg font-bold text-sky-900 dark:text-sky-100">🧭 {p.title}</p>
          <p className="text-sm text-sky-900/80 dark:text-sky-100/80">
            A practice run to get to know the app. It doesn&apos;t count for any marks or for your team.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {p.quizDone && (
            <span className="text-sm font-semibold text-sky-900 dark:text-sky-100">
              {p.score !== undefined ? `Practice marks: ${p.score}` : 'Practice marks will be shown later.'}
            </span>
          )}
          <Link href="/leaderboard/practice" className="btn-ghost btn-sm whitespace-nowrap">
            Practice leaderboard
          </Link>
          {next ? (
            <Link href={next.href} className="btn-sea whitespace-nowrap px-5 py-2">
              {next.label}
            </Link>
          ) : (
            <Link href={`/quiz/${p.quizId}`} className="btn-sea whitespace-nowrap px-5 py-2">
              See your practice results
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
