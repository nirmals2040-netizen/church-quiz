import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui/PageHeader';
import { getStandings } from '@/lib/standings';
import { LeaderboardRace } from './LeaderboardRace';

export const dynamic = 'force-dynamic';

export default async function LeaderboardPage() {
  await initDb();
  const user = await getSession();
  if (!user) redirect('/login');

  const db = getDb();
  const [standings, quizzes] = await Promise.all([
    getStandings(db),
    db.execute('SELECT COUNT(*) AS n FROM quizzes WHERE is_unlocked = 1'),
  ]);

  return (
    <main className="page">
      <PageHeader title="Leaderboard" subtitle="Every team’s score is the average of all its members" user={user} />
      <LeaderboardRace teams={standings} myTeamId={user.team_id} openQuizzes={Number(quizzes.rows[0].n)} />
    </main>
  );
}
