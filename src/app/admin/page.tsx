import { getDb, initDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui/PageHeader';
import { COUNTED_QUIZ, getStandings } from '@/lib/standings';
import { getSetting } from '@/lib/settings';
import { isValidPuzzle, PuzzleData } from '@/lib/crossword';
import { CROSSWORD_MARKS, parseBlankAnswers, parseMcqSets } from '@/lib/scoring';
import { AdminClient, AdminQuiz, AdminTeam, AdminUser } from './AdminClient';

export const dynamic = 'force-dynamic';

export default async function AdminPage({ searchParams }: { searchParams: { tab?: string } }) {
  await initDb();
  const session = await getSession();
  if (!session || !session.is_admin) redirect('/');

  const db = getDb();
  const [quizzes, questions, puzzles, users, teamCounts, standings, practiceRows] = await Promise.all([
    db.execute('SELECT * FROM quizzes ORDER BY sort_order'),
    db.execute('SELECT id, quiz_id, kind, question_text, options, correct_options FROM questions ORDER BY quiz_id, sort_order'),
    db.execute('SELECT quiz_id, puzzle_data FROM crossword_puzzles'),
    db.execute(`SELECT u.id, u.name, u.username, u.team_id, u.is_admin, u.team_role, u.is_approved, u.created_at, u.reset_requested_at, t.name AS team_name,
                  (SELECT COUNT(*) FROM quiz_submissions WHERE user_id = u.id AND ${COUNTED_QUIZ}) AS quiz_count,
                  (SELECT COALESCE(SUM(score), 0) FROM quiz_submissions WHERE user_id = u.id AND ${COUNTED_QUIZ})
                    + (SELECT COALESCE(SUM(CASE WHEN submitted = 1 AND completed = 1 THEN ${CROSSWORD_MARKS} ELSE 0 END), 0) FROM crossword_progress WHERE user_id = u.id AND ${COUNTED_QUIZ}) AS total_score
                FROM users u JOIN teams t ON t.id = u.team_id
                ORDER BY u.is_approved, t.id, u.name`),
    db.execute('SELECT team_id, COUNT(*) AS n FROM users GROUP BY team_id'),
    getStandings(db),
    // Each member's practice run: MCQ marks, crossword and learning. Shown to the admin only, never totalled.
    db.execute(`SELECT q.id AS quiz_id, u.name, t.name AS team_name, s.score,
                  c.submitted AS cw_submitted, c.completed AS cw_completed,
                  (SELECT COUNT(*) FROM learnings l WHERE l.user_id = u.id AND l.quiz_id = q.id) AS learnings
                FROM quizzes q
                JOIN users u ON u.is_admin = 0 AND u.is_approved = 1
                JOIN teams t ON t.id = u.team_id
                LEFT JOIN quiz_submissions s ON s.user_id = u.id AND s.quiz_id = q.id
                LEFT JOIN crossword_progress c ON c.user_id = u.id AND c.quiz_id = q.id
                WHERE q.is_practice = 1
                ORDER BY s.score IS NULL, s.score DESC, t.id, u.name`),
  ]);

  const puzzleOf = new Map<number, PuzzleData>();
  for (const p of puzzles.rows) {
    const data = JSON.parse(String(p.puzzle_data));
    if (isValidPuzzle(data)) puzzleOf.set(Number(p.quiz_id), data);
  }

  const adminQuizzes: AdminQuiz[] = quizzes.rows.map(q => ({
    id: Number(q.id),
    title: String(q.title),
    passageRef: String(q.passage_ref),
    open: Number(q.is_unlocked) === 1,
    answers: Number(q.answers_unlocked) === 1,
    marks: Number(q.marks_unlocked) === 1,
    practice: Number(q.is_practice) === 1,
    practiceResults:
      Number(q.is_practice) === 1
        ? practiceRows.rows
            .filter(r => Number(r.quiz_id) === Number(q.id))
            .map(r => ({
              name: String(r.name),
              team: String(r.team_name),
              mcq: r.score === null ? null : Number(r.score),
              crossword: Number(r.cw_submitted) === 1 ? (Number(r.cw_completed) === 1 ? ('right' as const) : ('wrong' as const)) : null,
              learning: Number(r.learnings) > 0,
            }))
        : [],
    crossword: puzzleOf.get(Number(q.id)) || null,
    questions: questions.rows
      .filter(row => Number(row.quiz_id) === Number(q.id))
      .map(row => {
        const blank = String(row.kind) === 'blank';
        const correct = JSON.parse(String(row.correct_options));
        return {
          id: Number(row.id),
          kind: blank ? ('blank' as const) : ('mcq' as const),
          text: String(row.question_text),
          options: blank ? [] : (JSON.parse(String(row.options)) as string[]),
          sets: blank ? [] : parseMcqSets(correct),
          accepted: blank ? parseBlankAnswers(correct) : [],
        };
      }),
  }));

  const adminUsers: AdminUser[] = users.rows.map(u => ({
    id: Number(u.id),
    name: String(u.name),
    username: String(u.username),
    teamId: Number(u.team_id),
    // The admin belongs to no team: they run the quiz and never take it.
    teamName: Number(u.is_admin) === 1 ? 'No team' : String(u.team_name),
    isAdmin: Number(u.is_admin) === 1,
    role: String(u.team_role) as AdminUser['role'],
    approved: Number(u.is_approved) === 1,
    createdAt: String(u.created_at),
    resetRequestedAt: u.reset_requested_at === null ? null : Number(u.reset_requested_at),
    quizCount: Number(u.quiz_count),
    totalScore: Number(u.total_score),
  }));

  const countOf = new Map(teamCounts.rows.map(r => [Number(r.team_id), Number(r.n)]));
  const adminTeams: AdminTeam[] = standings.map(t => ({ ...t, accounts: countOf.get(t.id) || 0 }));

  const tab = ['quizzes', 'users', 'teams'].includes(searchParams.tab || '') ? (searchParams.tab as 'quizzes' | 'users' | 'teams') : 'quizzes';

  return (
    <main className="page">
      <PageHeader title="Admin" subtitle="Quizzes, members and teams" user={session} />
      <section className="mx-auto max-w-6xl px-4 py-8">
        <AdminClient initialTab={tab} quizzes={adminQuizzes} users={adminUsers} teams={adminTeams} myId={session.id} teamScoresShown={await getSetting(db, 'team_scores_shown')} />
      </section>
    </main>
  );
}
