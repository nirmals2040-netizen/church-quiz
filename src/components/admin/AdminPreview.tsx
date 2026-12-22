import Link from 'next/link';
import type { Client } from '@libsql/client';
import { answerKeyOf } from '@/lib/rescore';
import { isValidPuzzle, type PuzzleData } from '@/lib/crossword';
import { LocalTime } from '@/components/LocalTime';

const letter = (i: number) => String.fromCharCode(65 + i);

/** A note at the top of the admin's preview pages: the admin runs the quiz but never takes it. */
function AdminNote({ quizId }: { quizId: number }) {
  return (
    <div className="surface mb-6 flex flex-wrap items-center justify-between gap-3 border-gold/60">
      <p className="ink-muted text-sm">
        👁️ <b className="ink">Admin preview.</b> You run the quiz, so you see everything but don&apos;t take part.
      </p>
      <div className="flex flex-wrap gap-2">
        <Link href={`/quiz/${quizId}`} className="btn-ghost btn-sm">Questions</Link>
        <Link href={`/quiz/${quizId}/learnings`} className="btn-ghost btn-sm">Learnings</Link>
        <Link href={`/quiz/${quizId}/crossword`} className="btn-ghost btn-sm">Crossword</Link>
        <Link href="/admin" className="btn-gold btn-sm">Edit in Admin</Link>
      </div>
    </div>
  );
}

/** Every question with its right answers, as members see the questions. */
export async function AdminQuestions({ db, quizId }: { db: Client; quizId: number }) {
  const rows = (
    await db.execute({
      sql: 'SELECT id, kind, question_text, options, correct_options FROM questions WHERE quiz_id = ? ORDER BY sort_order, id',
      args: [quizId],
    })
  ).rows;
  const taken = Number(
    (await db.execute({ sql: 'SELECT COUNT(*) AS n FROM quiz_submissions s JOIN users u ON u.id = s.user_id WHERE s.quiz_id = ? AND u.is_admin = 0', args: [quizId] })).rows[0].n
  );
  return (
    <>
      <AdminNote quizId={quizId} />
      <p className="ink-soft mb-4 text-sm">
        {rows.length} question{rows.length === 1 ? '' : 's'} · taken by {taken} member{taken === 1 ? '' : 's'}
      </p>
      <ol className="grid gap-4">
        {rows.map((q, i) => {
          const key = answerKeyOf(q);
          const options = key.kind === 'mcq' ? (JSON.parse(String(q.options)) as string[]) : [];
          const right = key.kind === 'mcq' ? new Set(key.sets.flat()) : new Set<number>();
          return (
            <li key={Number(q.id)} className="surface">
              <p className="ink font-bold">
                {i + 1}. {String(q.question_text)}
              </p>
              {key.kind === 'mcq' ? (
                <>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {options.map((o, j) => (
                      <li
                        key={j}
                        className={`rounded-xl border px-3 py-2 text-sm ${right.has(j) ? 'border-green-500 bg-green-50 font-bold text-green-900 dark:bg-green-900/30 dark:text-green-200' : 'surface-inset ink-muted'}`}
                      >
                        {letter(j)}. {o} {right.has(j) && '✓'}
                      </li>
                    ))}
                  </ul>
                  <p className="ink-soft mt-2 text-xs">Full marks for: {key.sets.map(set => set.map(letter).join(' + ')).join('  or  ')}</p>
                </>
              ) : (
                <p className="mt-3 text-sm">
                  <span className="ink-soft">Accepted answers: </span>
                  <b className="text-green-800 dark:text-green-300">{key.accepted.join(' / ')}</b>
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** Every team's learnings for this checkpoint, read only. */
export async function AdminLearnings({ db, quizId }: { db: Client; quizId: number }) {
  const rows = (
    await db.execute({
      sql: `SELECT l.id, l.content, l.created_at, u.name AS user_name, t.name AS team_name, t.color
            FROM learnings l JOIN users u ON u.id = l.user_id JOIN teams t ON t.id = u.team_id
            WHERE l.quiz_id = ? AND u.is_admin = 0 ORDER BY t.id, l.created_at DESC`,
      args: [quizId],
    })
  ).rows;
  const teams = Array.from(new Set(rows.map(r => String(r.team_name))));
  return (
    <>
      <AdminNote quizId={quizId} />
      {rows.length === 0 ? (
        <p className="ink-soft surface py-10 text-center">No learnings shared yet.</p>
      ) : (
        teams.map(team => {
          const list = rows.filter(r => String(r.team_name) === team);
          return (
            <div key={team} className="mb-8">
              <h2 className="ink mb-3 flex items-center gap-2 font-display text-xl font-bold">
                <span className="h-3 w-3 rounded-full" style={{ background: String(list[0].color) }} />
                {team} <span className="ink-soft text-sm font-normal">· {list.length}</span>
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {list.map(l => (
                  <div key={Number(l.id)} className="surface">
                    <p className="ink whitespace-pre-wrap font-serif">{String(l.content)}</p>
                    <p className="ink-soft mt-2 text-xs">
                      {String(l.user_name)} · <LocalTime value={String(l.created_at)} />
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })
      )}
    </>
  );
}

/** The crossword with its answers filled in, and the clues. */
export async function AdminCrossword({ db, quizId }: { db: Client; quizId: number }) {
  const row = (await db.execute({ sql: 'SELECT puzzle_data FROM crossword_puzzles WHERE quiz_id = ?', args: [quizId] })).rows[0];
  const puzzle: PuzzleData | null = row ? JSON.parse(String(row.puzzle_data)) : null;
  const done = (
    await db.execute({
      sql: `SELECT COUNT(*) AS n, COALESCE(SUM(c.completed), 0) AS right FROM crossword_progress c JOIN users u ON u.id = c.user_id
            WHERE c.quiz_id = ? AND c.submitted = 1 AND u.is_admin = 0`,
      args: [quizId],
    })
  ).rows[0];
  if (!isValidPuzzle(puzzle)) {
    return (
      <>
        <AdminNote quizId={quizId} />
        <p className="ink-soft surface py-10 text-center">There is no crossword for this checkpoint.</p>
      </>
    );
  }
  const numberAt = new Map([...puzzle.across, ...puzzle.down].map(c => [`${c.row}-${c.col}`, c.number]));
  const cols = puzzle.grid[0]?.length || 1;
  return (
    <>
      <AdminNote quizId={quizId} />
      <p className="ink-soft mb-4 text-sm">
        Submitted by {Number(done.n)} member{Number(done.n) === 1 ? '' : 's'} · {Number(done.right)} with every square right
      </p>
      <div className="-mx-4 overflow-x-auto pb-2 sm:mx-0">
        <div className="mx-auto w-max" style={{ ['--cell' as string]: `min(2.5rem, calc((100vw - 3.5rem) / ${cols}))` }}>
          {puzzle.grid.map((r, ri) => (
            <div key={ri} className="flex">
              {r.map((ch, ci) => (
                <div
                  key={ci}
                  className={`relative flex shrink-0 items-center justify-center font-bold ${ch ? 'border border-stone-500 bg-white text-stone-900' : ''}`}
                  style={{ width: 'var(--cell)', height: 'var(--cell)', fontSize: 'calc(var(--cell) * 0.5)' }}
                >
                  {ch && numberAt.has(`${ri}-${ci}`) && (
                    <span className="absolute left-0.5 top-0 text-[9px] font-normal leading-none text-stone-500">{numberAt.get(`${ri}-${ci}`)}</span>
                  )}
                  {ch}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {(['across', 'down'] as const).map(dir => (
          <div key={dir} className="surface">
            <h3 className="ink mb-3 font-display text-xl font-bold capitalize">{dir}</h3>
            <ol className="grid gap-2 text-sm">
              {puzzle[dir].map(c => (
                <li key={`${dir}-${c.number}`} className="ink-muted">
                  <b className="ink">{c.number}.</b> {c.clue} <b className="text-green-800 dark:text-green-300">{c.answer}</b>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </>
  );
}
