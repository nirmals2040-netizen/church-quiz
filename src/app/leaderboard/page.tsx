import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui/PageHeader';
import { getStandings, publicStandings } from '@/lib/standings';
import { getSetting } from '@/lib/settings';
import { LeaderboardRace } from './LeaderboardRace';

export const dynamic = 'force-dynamic';

export default async function LeaderboardPage() {
  await initDb();
  const user = await getSession();
  if (!user) redirect('/login');

  const db = getDb();
  const [standings, quizzes, scoresShown] = await Promise.all([
    getStandings(db),
    db.execute('SELECT COUNT(*) AS n FROM quizzes WHERE is_unlocked = 1 AND is_practice = 0'),
    getSetting(db, 'team_scores_shown'),
  ]);

  return (
    <main className="page">
      <PageHeader title="Leaderboard" subtitle={scoresShown ? "Every team’s score is the average of all its members" : "Ranks update as members take part"} user={user} />
      {/* Scores are left out of the page entirely while sealed, so they cannot be read from it. */}
      <LeaderboardRace teams={publicStandings(standings, scoresShown)} myTeamId={user.team_id} openQuizzes={Number(quizzes.rows[0].n)} />
    </main>
  );
}
