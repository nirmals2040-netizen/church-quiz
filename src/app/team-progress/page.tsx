import { getDb, initDb } from '@/lib/db';
import { canSeeTeamProgress, getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/PageHeader';
import { formatScore, getStandings } from '@/lib/standings';
import { getSetting } from '@/lib/settings';

export const dynamic = 'force-dynamic';

const round = (n: number) => Math.round(n * 10) / 10;

function stats(values: { name: string; score: number }[]) {
  if (values.length === 0) return null;
  const scores = values.map(v => v.score);
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const sd = Math.sqrt(scores.reduce((a, b) => a + (b - mean) ** 2, 0) / scores.length);
  const high = values.reduce((a, b) => (b.score > a.score ? b : a));
  const low = values.reduce((a, b) => (b.score < a.score ? b : a));
  return { mean: round(mean), sd: round(sd), high, low };
}

export default async function TeamProgressPage({ searchParams }: { searchParams: { team?: string } }) {
  await initDb();
  const viewer = await getSession();
  if (!viewer) redirect('/login');
  if (!canSeeTeamProgress(viewer)) redirect('/');

  const db = getDb();
  const teamsResult = await db.execute('SELECT id, name, color FROM teams ORDER BY id');
  // Captains see their own team; the admin can look at any team.
  const requested = Number(searchParams.team);
  const teamId = viewer.is_admin && teamsResult.rows.some(t => Number(t.id) === requested) ? requested : viewer.team_id;
  const team = teamsResult.rows.find(t => Number(t.id) === teamId)!;

  const [quizzes, members, submissions, standings, scoresShown] = await Promise.all([
    db.execute('SELECT id, title, passage_ref, marks_unlocked FROM quizzes ORDER BY sort_order'),
    db.execute({
      sql: `SELECT id, name, username, team_role FROM users
            WHERE team_id = ? AND is_approved = 1 AND is_admin = 0
            ORDER BY CASE team_role WHEN 'captain' THEN 0 WHEN 'vice-captain' THEN 1 ELSE 2 END, name`,
      args: [teamId],
    }),
    db.execute({
      sql: `SELECT qs.user_id, qs.quiz_id, qs.score FROM quiz_submissions qs JOIN users u ON u.id = qs.user_id
            WHERE u.team_id = ? AND u.is_approved = 1 AND u.is_admin = 0`,
      args: [teamId],
    }),
    getStandings(db),
    getSetting(db, 'team_scores_shown'),
  ]);

  const revealed = (quiz: (typeof quizzes.rows)[number]) => viewer.is_admin || Number(quiz.marks_unlocked) === 1;
  const scoreOf = new Map(submissions.rows.map(s => [`${s.user_id}-${s.quiz_id}`, Number(s.score)]));
  const nameOf = new Map(members.rows.map(m => [Number(m.id), String(m.name)]));
  const memberCount = members.rows.length;
  const standing = standings.find(s => s.id === teamId);
  const completion = memberCount && quizzes.rows.length ? Math.round((submissions.rows.length / (memberCount * quizzes.rows.length)) * 100) : 0;

  const quizStats = quizzes.rows.map(quiz => {
    const done = submissions.rows
      .filter(s => Number(s.quiz_id) === Number(quiz.id))
      .map(s => ({ name: nameOf.get(Number(s.user_id)) || '?', score: Number(s.score) }));
    return { quiz, done: done.length, stats: revealed(quiz) ? stats(done) : null };
  });

  return (
    <main className="page">
      <PageHeader title="Team Progress" subtitle={String(team.name)} user={viewer} />

      <section className="mx-auto max-w-6xl px-4 py-8">
        {viewer.is_admin && (
          <div className="mb-6 flex flex-wrap gap-2">
            {teamsResult.rows.map(t => (
              <Link
                key={Number(t.id)}
                href={`/team-progress?team=${t.id}`}
                className={`btn btn-sm border ${Number(t.id) === teamId ? 'border-transparent text-white' : 'btn-ghost'}`}
                style={Number(t.id) === teamId ? { background: String(t.color) } : undefined}
              >
                {String(t.name)}
              </Link>
            ))}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="surface">
            {scoresShown || viewer.is_admin ? (
              <>
                <p className="ink-soft text-xs uppercase tracking-widest">Team score</p>
                <p className="mt-1 font-display text-3xl font-bold text-gold-dark dark:text-gold">{formatScore(standing?.score ?? 0)}</p>
                <p className="ink-soft text-xs">Rank #{standing?.rank ?? '–'} · average of all members</p>
              </>
            ) : (
              <>
                <p className="ink-soft text-xs uppercase tracking-widest">Team rank</p>
                <p className="mt-1 font-display text-3xl font-bold text-gold-dark dark:text-gold">#{standing?.rank ?? '–'}</p>
                <p className="ink-soft text-xs">The team score is sealed until the admin reveals it</p>
              </>
            )}
          </div>
          <div className="surface">
            <p className="ink-soft text-xs uppercase tracking-widest">Members</p>
            <p className="ink mt-1 font-display text-3xl font-bold">{memberCount}</p>
            <p className="ink-soft text-xs">approved, in {String(team.name)}</p>
          </div>
          <div className="surface">
            <p className="ink-soft text-xs uppercase tracking-widest">Quizzes completed</p>
            <p className="ink mt-1 font-display text-3xl font-bold">{completion}%</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-200 dark:bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-burning-orange to-gold" style={{ width: `${completion}%` }} />
            </div>
          </div>
        </div>

        <h2 className="ink mt-10 font-display text-2xl font-bold">Each quiz</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {quizStats.map(({ quiz, done, stats: s }) => (
            <div key={Number(quiz.id)} className="surface">
              <p className="ink font-bold">{String(quiz.title)}</p>
              <p className="ink-soft text-xs">{String(quiz.passage_ref)}</p>
              <p className="ink-muted mt-3 text-sm">
                <b className="ink">{done}</b> of {memberCount} completed
              </p>
              {s ? (
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div className="surface-inset px-3 py-2"><dt className="ink-soft text-xs">Highest</dt><dd className="ink font-bold">{s.high.score} <span className="ink-soft text-xs font-normal">{s.high.name}</span></dd></div>
                  <div className="surface-inset px-3 py-2"><dt className="ink-soft text-xs">Lowest</dt><dd className="ink font-bold">{s.low.score} <span className="ink-soft text-xs font-normal">{s.low.name}</span></dd></div>
                  <div className="surface-inset px-3 py-2"><dt className="ink-soft text-xs">Average</dt><dd className="ink font-bold">{s.mean}</dd></div>
                  <div className="surface-inset px-3 py-2"><dt className="ink-soft text-xs">Std deviation</dt><dd className="ink font-bold">{s.sd}</dd></div>
                </dl>
              ) : (
                <p className="ink-soft mt-3 text-xs italic">
                  {done === 0 ? 'No one has finished yet.' : 'Scores appear here once the admin reveals the marks for this quiz.'}
                </p>
              )}
            </div>
          ))}
        </div>

        <h2 className="ink mt-10 font-display text-2xl font-bold">Members</h2>
        <div className="surface mt-4 overflow-x-auto !p-0">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-desert/30 dark:border-[#2d3768]">
                <th className="ink-muted sticky left-0 bg-inherit px-4 py-3 text-left">Member</th>
                {quizzes.rows.map((q, i) => (
                  <th key={Number(q.id)} className="ink-muted px-3 py-3 text-center" title={String(q.title)}>
                    Quiz {i + 1}
                    <span className="ink-soft block text-[10px] font-normal">{String(q.passage_ref)}</span>
                  </th>
                ))}
                <th className="ink-muted px-4 py-3 text-right">Done</th>
              </tr>
            </thead>
            <tbody>
              {members.rows.map(m => {
                const finished = quizzes.rows.filter(q => scoreOf.has(`${m.id}-${q.id}`)).length;
                return (
                  <tr key={Number(m.id)} className="border-b border-desert/20 transition-colors hover:bg-white/40 dark:border-[#2d3768]/60 dark:hover:bg-white/5">
                    <td className="px-4 py-3">
                      <p className="ink font-bold">{String(m.name)}</p>
                      <p className="ink-soft text-xs">
                        @{String(m.username)}
                        {String(m.team_role) !== 'member' && <span className="chip-amber ml-1">{String(m.team_role)}</span>}
                      </p>
                    </td>
                    {quizzes.rows.map(q => {
                      const score = scoreOf.get(`${m.id}-${q.id}`);
                      return (
                        <td key={Number(q.id)} className="px-3 py-3 text-center">
                          {score === undefined ? (
                            <span className="chip-stone">not yet</span>
                          ) : revealed(q) ? (
                            <span className={score >= 0 ? 'chip-green' : 'chip-red'}>✓ {score}</span>
                          ) : (
                            <span className="chip-green">✓ done</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="ink px-4 py-3 text-right font-bold">
                      {finished}/{quizzes.rows.length}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {memberCount === 0 && <p className="ink-soft py-8 text-center">No approved members in this team yet.</p>}
        </div>
      </section>
    </main>
  );
}
