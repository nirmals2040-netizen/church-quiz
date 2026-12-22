import { getDb, initDb } from '@/lib/db';
import { canSeeTeamProgress, getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/PageHeader';
import { formatScore, getStandings } from '@/lib/standings';
import { getSetting } from '@/lib/settings';
import { CROSSWORD_MARKS } from '@/lib/scoring';

export const dynamic = 'force-dynamic';

const round = (n: number) => Math.round(n * 100) / 100;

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

  const [quizzes, members, submissions, standings, scoresShown, puzzles, crosswords] = await Promise.all([
    // The practice quiz is shown too, while open, but never counts toward completion or the team's score.
    db.execute(`SELECT id, title, passage_ref, marks_unlocked, is_practice FROM quizzes
                WHERE is_practice = 0 OR is_unlocked = 1 ${viewer.is_admin ? 'OR 1 = 1' : ''} ORDER BY is_practice DESC, sort_order`),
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
    db.execute('SELECT quiz_id FROM crossword_puzzles'),
    db.execute({
      sql: `SELECT cp.user_id, cp.quiz_id, cp.completed FROM crossword_progress cp JOIN users u ON u.id = cp.user_id
            WHERE cp.submitted = 1 AND u.team_id = ? AND u.is_approved = 1 AND u.is_admin = 0`,
      args: [teamId],
    }),
  ]);

  const revealed = (quiz: (typeof quizzes.rows)[number]) => viewer.is_admin || Number(quiz.marks_unlocked) === 1;
  const scoreOf = new Map(submissions.rows.map(s => [`${s.user_id}-${s.quiz_id}`, Number(s.score)]));
  const nameOf = new Map(members.rows.map(m => [Number(m.id), String(m.name)]));
  const memberCount = members.rows.length;
  const standing = standings.find(s => s.id === teamId);
  // A quiz is completed only when its questions are submitted and, if it has one, its crossword too.
  const hasCrossword = new Set(puzzles.rows.map(p => Number(p.quiz_id)));
  const crosswordOf = new Map(crosswords.rows.map(c => [`${c.user_id}-${c.quiz_id}`, Number(c.completed) === 1]));
  const isComplete = (userId: unknown, quizId: unknown) =>
    scoreOf.has(`${userId}-${quizId}`) && (!hasCrossword.has(Number(quizId)) || crosswordOf.has(`${userId}-${quizId}`));
  const isPractice = (quiz: (typeof quizzes.rows)[number]) => Number(quiz.is_practice) === 1;
  const counted = quizzes.rows.filter(q => !isPractice(q));
  const completedCount = members.rows.reduce((n, m) => n + counted.filter(q => isComplete(m.id, q.id)).length, 0);
  const completion = memberCount && counted.length ? Math.round((completedCount / (memberCount * counted.length)) * 100) : 0;

  const quizStats = quizzes.rows.map(quiz => {
    const answered = submissions.rows
      .filter(s => Number(s.quiz_id) === Number(quiz.id))
      // Each member's mark for the quiz: the MCQ score plus 10 for a crossword with every square right.
      .map(s => ({
        name: nameOf.get(Number(s.user_id)) || '?',
        score: Number(s.score) + (crosswordOf.get(`${s.user_id}-${s.quiz_id}`) ? CROSSWORD_MARKS : 0),
      }));
    return {
      quiz,
      complete: members.rows.filter(m => isComplete(m.id, quiz.id)).length,
      mcqDone: answered.length,
      crosswordDone: hasCrossword.has(Number(quiz.id)) ? crosswords.rows.filter(c => Number(c.quiz_id) === Number(quiz.id)).length : null,
      stats: revealed(quiz) ? stats(answered) : null,
    };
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
          {quizStats.map(({ quiz, complete, mcqDone, crosswordDone, stats: s }) => (
            <div key={Number(quiz.id)} className={`surface ${isPractice(quiz) ? 'border-sky-400/60' : ''}`}>
              <p className="ink font-bold">
                {String(quiz.title)}
                {isPractice(quiz) && <span className="chip-amber ml-2 align-middle">Practice · doesn’t count</span>}
              </p>
              <p className="ink-soft text-xs">{String(quiz.passage_ref)}</p>
              <p className="ink-muted mt-3 text-sm">
                <b className="ink">{complete}</b> of {memberCount} completed
              </p>
              <p className="ink-soft text-xs">
                MCQ: {mcqDone} of {memberCount}
                {crosswordDone !== null && <> · Crossword: {crosswordDone} of {memberCount}</>}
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
                  {mcqDone === 0 ? 'No one has done the MCQ yet.' : 'Scores will appear here later.'}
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
                {quizzes.rows.map(q => (
                  <th key={Number(q.id)} className="ink-muted px-3 py-3 text-center" title={String(q.title)}>
                    {isPractice(q) ? 'Practice' : String(q.title)}
                    <span className="ink-soft block text-[10px] font-normal">{String(q.passage_ref)}</span>
                  </th>
                ))}
                <th className="ink-muted px-4 py-3 text-right">Done</th>
              </tr>
            </thead>
            <tbody>
              {members.rows.map(m => {
                const finished = counted.filter(q => isComplete(m.id, q.id)).length;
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
                      const crossword = crosswordOf.get(`${m.id}-${q.id}`);
                      return (
                        <td key={Number(q.id)} className={`px-3 py-3 text-center ${isPractice(q) ? 'bg-sky-500/5' : ''}`}>
                          <div className="flex flex-col items-center gap-1">
                            {score === undefined ? (
                              <span className="chip-stone">MCQ: not yet</span>
                            ) : revealed(q) ? (
                              <span className={score >= 0 ? 'chip-green' : 'chip-red'}>MCQ ✓ {score}</span>
                            ) : (
                              <span className="chip-green">MCQ ✓</span>
                            )}
                            {hasCrossword.has(Number(q.id)) &&
                              (crossword === undefined ? (
                                <span className="chip-stone">Crossword: not yet</span>
                              ) : revealed(q) ? (
                                <span className={crossword ? 'chip-green' : 'chip-amber'}>Crossword ✓ {crossword ? '+10' : '0'}</span>
                              ) : (
                                <span className="chip-green">Crossword ✓</span>
                              ))}
                          </div>
                        </td>
                      );
                    })}
                    <td className="ink px-4 py-3 text-right font-bold">
                      {finished}/{counted.length}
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
