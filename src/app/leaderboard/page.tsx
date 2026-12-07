import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function LeaderboardPage() {
  await initDb();
  const session = await getSession();

  const db = getDb();
  
  const teams = await db.execute({
    sql: `SELECT t.id, t.name, t.color, t.total_score,
          (SELECT COUNT(*) FROM quiz_submissions qs JOIN users u ON qs.user_id = u.id WHERE u.team_id = t.id) as total_submissions
          FROM teams t
          ORDER BY t.total_score DESC`,
    args: [],
  });

  const maxScore = Math.max(...teams.rows.map(t => (t.total_score as number) || 0), 1);

  return (
    <main className="min-h-screen bg-gradient-to-b from-stone-900 via-stone-800 to-stone-900">
      {/* Header */}
      <header className="bg-stone-800/50 border-b border-gold/20">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-parchment hover:text-gold transition">
            <span>←</span>
            <span>Back to Dashboard</span>
          </Link>
          {session && (
            <div className="text-right">
              <p className="text-sm text-parchment/60">{session.name}</p>
              <p className="font-bold text-gold">{session.team_name}</p>
            </div>
          )}
        </div>
      </header>

      <section className="max-w-4xl mx-auto px-4 py-12">
        <div className="text-center mb-12">
          <span className="text-6xl">🏆</span>
          <h1 className="text-4xl font-display font-bold text-gold-gradient mt-4">
            Leaderboard
          </h1>
          <p className="text-parchment/60 mt-2">Team rankings across all quizzes</p>
        </div>

        {/* Podium for top 3 */}
        {teams.rows.length >= 3 && (
          <div className="flex items-end justify-center gap-4 mb-12">
            {/* 2nd Place */}
            <div className="text-center">
              <div className="w-20 h-20 rounded-full border-4 flex items-center justify-center text-2xl font-bold mx-auto mb-2"
                style={{ borderColor: teams.rows[1].color as string, backgroundColor: `${teams.rows[1].color}20` }}>
                🥈
              </div>
              <p className="text-parchment font-bold text-sm">{teams.rows[1].name as string}</p>
              <p className="text-gold font-bold">{teams.rows[1].total_score as number} pts</p>
              <div className="w-24 h-24 bg-stone-700 rounded-t-lg mt-2 flex items-center justify-center">
                <span className="text-3xl font-bold text-parchment/60">2</span>
              </div>
            </div>

            {/* 1st Place */}
            <div className="text-center -mt-8">
              <div className="w-24 h-24 rounded-full border-4 border-gold flex items-center justify-center text-3xl font-bold mx-auto mb-2 glow-bush"
                style={{ backgroundColor: `${teams.rows[0].color}30` }}>
                👑
              </div>
              <p className="text-parchment font-bold">{teams.rows[0].name as string}</p>
              <p className="text-gold font-bold text-lg">{teams.rows[0].total_score as number} pts</p>
              <div className="w-24 h-32 bg-gradient-to-t from-gold/20 to-gold/5 rounded-t-lg mt-2 flex items-center justify-center border border-gold/30">
                <span className="text-4xl font-bold text-gold">1</span>
              </div>
            </div>

            {/* 3rd Place */}
            <div className="text-center">
              <div className="w-20 h-20 rounded-full border-4 flex items-center justify-center text-2xl font-bold mx-auto mb-2"
                style={{ borderColor: teams.rows[2].color as string, backgroundColor: `${teams.rows[2].color}20` }}>
                🥉
              </div>
              <p className="text-parchment font-bold text-sm">{teams.rows[2].name as string}</p>
              <p className="text-gold font-bold">{teams.rows[2].total_score as number} pts</p>
              <div className="w-24 h-16 bg-stone-700 rounded-t-lg mt-2 flex items-center justify-center">
                <span className="text-3xl font-bold text-parchment/60">3</span>
              </div>
            </div>
          </div>
        )}

        {/* Full Rankings */}
        <div className="space-y-3">
          {teams.rows.map((team, index) => {
            const score = (team.total_score as number) || 0;
            const percentage = (score / maxScore) * 100;
            
            return (
              <div key={team.id as number} className="bg-stone-800/50 border border-stone-700 rounded-lg p-4 flex items-center gap-4">
                <span className="text-2xl font-bold text-parchment/40 w-8 text-center">
                  {index + 1}
                </span>
                <div
                  className="w-4 h-4 rounded-full flex-shrink-0"
                  style={{ backgroundColor: team.color as string }}
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-parchment font-bold">{team.name as string}</span>
                    <span className="text-gold font-bold">{score} pts</span>
                  </div>
                  <div className="w-full bg-stone-700 rounded-full h-2">
                    <div
                      className="h-2 rounded-full transition-all duration-1000"
                      style={{
                        width: `${percentage}%`,
                        backgroundColor: team.color as string,
                      }}
                    />
                  </div>
                  <p className="text-parchment/40 text-xs mt-1">
                    {team.total_submissions as number} quiz submissions
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
