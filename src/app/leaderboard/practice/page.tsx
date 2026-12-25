import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui/PageHeader';
import { getStandings, publicStandings } from '@/lib/standings';
import { LeaderboardRace } from '../LeaderboardRace';

export const dynamic = 'force-dynamic';

/** The practice leaderboard: the Practice Quiz alone, ranked like the real one. It never counts. */
export default async function PracticeLeaderboardPage({ searchParams }: { searchParams: { from?: string } }) {
  // The back arrow returns to where the page was opened from: the Leaderboard, or else the journey map.
  const fromLeaderboard = searchParams.from === 'leaderboard';
  await initDb();
  const user = await getSession();
  if (!user) redirect('/login');

  const db = getDb();
  const [standings, practice] = await Promise.all([
    getStandings(db, 'practice'),
    db.execute('SELECT is_unlocked, marks_unlocked FROM quizzes WHERE is_practice = 1 ORDER BY id LIMIT 1'),
  ]);
  const quiz = practice.rows[0];
  if (!quiz || (!user.is_admin && Number(quiz.is_unlocked) !== 1)) redirect('/leaderboard');
  // Practice scores show once the practice quiz's marks are shown; until then, ranks only.
  const scoresShown = user.is_admin || Number(quiz.marks_unlocked) === 1;

  return (
    <main className="page">
      <PageHeader title="Practice Leaderboard" subtitle="Practice only · doesn’t count for marks" backHref={fromLeaderboard ? '/leaderboard' : '/'} backLabel={fromLeaderboard ? 'Leaderboard' : 'Journey map'} user={user} />
      <LeaderboardRace teams={publicStandings(standings, scoresShown)} myTeamId={user.team_id} openQuizzes={1} practice />
    </main>
  );
}
