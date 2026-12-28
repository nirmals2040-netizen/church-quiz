'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { Fragment, useMemo, useState, useTransition } from 'react';
import {
  adminAddQuestion,
  adminApproveUser,
  adminClearPractice,
  adminDeleteCrossword,
  adminDeleteQuestion,
  adminDeleteTeam,
  adminDeleteUser,
  adminDismissResetRequest,
  adminRejectUser,
  adminResetUser,
  adminSaveCrossword,
  adminSetPassword,
  adminSetQuizFlag,
  adminSetTeamScoresShown,
  adminSetTeamRole,
  adminUpdateQuestion,
} from '@/lib/actions';
import { entriesFromPuzzle, PuzzleData, updateCrossword, WordEntry } from '@/lib/crossword';
import type { TeamStanding } from '@/lib/standings';
import { LocalTime } from '@/components/LocalTime';

export interface AdminQuestion {
  id: number;
  kind: 'mcq' | 'blank';
  text: string;
  /** Multiple choice: the options. */
  options: string[];
  /** Multiple choice: the accepted answers, each a set of option numbers. */
  sets: number[][];
  /** Fill in the blank: the accepted answers. */
  accepted: string[];
}

const letter = (i: number) => String.fromCharCode(65 + i);
/** "A + C or D" */
const describeSets = (sets: number[][]) => sets.map(set => set.map(letter).join(' + ')).join('  or  ');

export interface AdminQuiz {
  id: number;
  title: string;
  passageRef: string;
  open: boolean;
  answers: boolean;
  marks: boolean;
  /** The practice quiz: never on the map and never counted for marks. */
  practice: boolean;
  /** Practice quiz only: each member's practice run. */
  practiceResults: PracticeResult[];
  crossword: PuzzleData | null;
  questions: AdminQuestion[];
}

export interface PracticeResult {
  name: string;
  team: string;
  mcq: number | null;
  /** Crossword marks (1 per fully right word), once submitted. */
  crossword: number | null;
  learning: boolean;
}

export interface AdminUser {
  id: number;
  name: string;
  username: string;
  teamId: number;
  teamName: string;
  isAdmin: boolean;
  role: 'member' | 'captain' | 'vice-captain';
  approved: boolean;
  createdAt: string;
  /** When the member asked for a new password (ms), or null. */
  resetRequestedAt: number | null;
  quizCount: number;
  totalScore: number;
}

export type AdminTeam = TeamStanding & { accounts: number };

type Tab = 'quizzes' | 'users' | 'teams';

/** Runs a server action, refreshes the page data, and reports any error. */
function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  const run = <R extends { error?: string }>(fn: () => Promise<R>, after?: (res: R) => void) =>
    start(async () => {
      setError('');
      const res = await fn().catch(() => ({ error: 'Couldn’t reach the server just now. Please try again.' }) as R);
      if (res?.error) setError(res.error);
      else {
        after?.(res);
        router.refresh();
      }
    });
  return { run, pending, error, setError };
}

function Switch({ on, onChange, label, hint, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="surface-inset group flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:-translate-y-0.5 hover:shadow-md disabled:opacity-60"
    >
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-300 ${on ? 'bg-green-500' : 'bg-stone-300 dark:bg-stone-600'}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all duration-300 ${on ? 'left-6' : 'left-1'}`} />
      </span>
      <span className="min-w-0">
        <span className="ink block text-sm font-bold">{label}</span>
        <span className="ink-soft block text-xs">{hint}</span>
      </span>
    </button>
  );
}

function ErrorNote({ error }: { error: string }) {
  if (!error) return null;
  return <p className="mt-3 rounded-xl border border-red-400 bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>;
}

// ───────────── Questions ─────────────

function QuestionForm({ initial, onSave, onCancel, saving }: { initial?: AdminQuestion; onSave: (q: Omit<AdminQuestion, 'id'>) => void; onCancel: () => void; saving: boolean }) {
  const [kind, setKind] = useState<'mcq' | 'blank'>(initial?.kind || 'mcq');
  const [text, setText] = useState(initial?.text || '');
  const [options, setOptions] = useState<string[]>(initial?.options.length ? initial.options : ['', '', '', '']);
  const [sets, setSets] = useState<number[][]>(initial?.sets.length ? initial.sets : [[]]);
  const [accepted, setAccepted] = useState<string[]>(initial?.accepted.length ? initial.accepted : ['']);

  const removeOption = (i: number) => {
    setOptions(options.filter((_, j) => j !== i));
    setSets(sets.map(set => set.filter(o => o !== i).map(o => (o > i ? o - 1 : o))));
  };
  const toggleInSet = (si: number, o: number) =>
    setSets(sets.map((set, j) => (j !== si ? set : set.includes(o) ? set.filter(x => x !== o) : [...set, o].sort((a, b) => a - b))));

  return (
    <div className="surface-inset mt-3 p-4">
      <div className="mb-3 flex gap-2">
        {(['mcq', 'blank'] as const).map(k => (
          <button key={k} type="button" onClick={() => setKind(k)} className={kind === k ? 'btn-fire btn-sm' : 'btn-ghost btn-sm'}>
            {k === 'mcq' ? 'Multiple choice' : 'Fill in the blank'}
          </button>
        ))}
      </div>
      <label className="label">Question</label>
      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        rows={2}
        className="input"
        placeholder={kind === 'mcq' ? 'Who held up Moses’ hands during the battle?' : 'Moses’ father-in-law was called ______.'}
      />

      {kind === 'mcq' ? (
        <>
          <p className="label mt-3">Options</p>
          <div className="space-y-2">
            {options.map((opt, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-stone-300 font-bold text-stone-500 dark:border-stone-600">
                  {letter(i)}
                </span>
                <input
                  value={opt}
                  onChange={e => setOptions(options.map((o, j) => (j === i ? e.target.value : o)))}
                  className="input"
                  placeholder={`Option ${letter(i)}`}
                />
                {options.length > 2 && (
                  <button type="button" onClick={() => removeOption(i)} className="btn-ghost btn-sm !px-2.5" aria-label={`Remove option ${letter(i)}`}>
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
          {options.length < 6 && (
            <button type="button" onClick={() => setOptions([...options, ''])} className="btn-ghost btn-sm mt-2">
              + Option
            </button>
          )}

          <p className="label mt-4">Accepted answers</p>
          <p className="ink-soft mb-2 text-xs">
            Tick the options that make up each accepted answer. With “A + C” or “D”: A + C, D, A + D or A + C + D get +4 (a whole answer, nothing
            wrong); A alone or C alone get +1 (part of an answer); anything with B (in no answer) gets −1; picking nothing is 0.
          </p>
          <div className="space-y-2">
            {sets.map((set, si) => (
              <div key={si} className="flex flex-wrap items-center gap-2">
                <span className="ink-soft w-16 text-xs font-bold">{si === 0 ? 'Answer' : 'or'}</span>
                {options.map((_, o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => toggleInSet(si, o)}
                    aria-label={`Accepted answer ${si + 1}: option ${letter(o)}`}
                    aria-pressed={set.includes(o)}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border-2 font-bold transition ${
                      set.includes(o) ? 'border-green-500 bg-green-500 text-white' : 'border-stone-300 text-stone-500 hover:border-green-500 dark:border-stone-600'
                    }`}
                  >
                    {letter(o)}
                  </button>
                ))}
                {sets.length > 1 && (
                  <button type="button" onClick={() => setSets(sets.filter((_, j) => j !== si))} className="btn-ghost btn-sm !px-2.5" aria-label={`Remove accepted answer ${si + 1}`}>
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setSets([...sets, []])} className="btn-ghost btn-sm mt-2">
            + Another accepted answer
          </button>
        </>
      ) : (
        <>
          <p className="label mt-4">Accepted answers</p>
          <p className="ink-soft mb-2 text-xs">
            Any one of these gets +4. Capitals and extra spaces don’t matter, but spelling must match exactly. Anything else is −1; leaving it empty is 0.
          </p>
          <div className="space-y-2">
            {accepted.map((a, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="ink-soft w-16 text-xs font-bold">{i === 0 ? 'Answer' : 'or'}</span>
                <input
                  value={a}
                  onChange={e => setAccepted(accepted.map((x, j) => (j === i ? e.target.value : x)))}
                  className="input"
                  placeholder={i === 0 ? 'Jethro' : 'Reuel'}
                  aria-label={`Accepted answer ${i + 1}`}
                />
                {accepted.length > 1 && (
                  <button type="button" onClick={() => setAccepted(accepted.filter((_, j) => j !== i))} className="btn-ghost btn-sm !px-2.5" aria-label={`Remove accepted answer ${i + 1}`}>
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setAccepted([...accepted, ''])} className="btn-ghost btn-sm mt-2">
            + Another accepted answer
          </button>
        </>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <span className="flex-1" />
        <button type="button" onClick={onCancel} className="btn-ghost btn-sm">Cancel</button>
        <button
          type="button"
          disabled={saving}
          onClick={() => onSave({ kind, text, options: kind === 'mcq' ? options : [], sets: kind === 'mcq' ? sets.filter(set => set.length) : [], accepted: kind === 'blank' ? accepted : [] })}
          className="btn-fire btn-sm"
        >
          {saving ? 'Saving…' : 'Save question'}
        </button>
      </div>
    </div>
  );
}

// ───────────── Crossword ─────────────

function MiniGrid({ puzzle }: { puzzle: PuzzleData }) {
  const numbers = new Map([...puzzle.across, ...puzzle.down].map(c => [`${c.row}-${c.col}`, c.number]));
  return (
    <div className="inline-block rounded border-2 border-stone-800 bg-stone-800 dark:border-black dark:bg-black">
      {puzzle.grid.map((row, r) => (
        <div key={r} className="flex">
          {row.map((cell, c) => (
            <div key={c} className={`relative flex h-6 w-6 items-center justify-center text-[11px] font-bold ${cell ? 'border border-stone-400 bg-white text-stone-800' : ''}`}>
              {numbers.get(`${r}-${c}`) && <span className="absolute left-0 top-0 text-[6px] leading-none text-stone-500">{numbers.get(`${r}-${c}`)}</span>}
              {cell}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function CrosswordEditor({ quiz }: { quiz: AdminQuiz }) {
  const { run, pending, error } = useAction();
  const [entries, setEntries] = useState<WordEntry[]>(quiz.crossword ? entriesFromPuzzle(quiz.crossword) : [{ answer: '', clue: '' }, { answer: '', clue: '' }, { answer: '', clue: '' }]);
  const [savedNote, setSavedNote] = useState('');
  const preview = useMemo(() => updateCrossword(quiz.crossword, entries), [quiz.crossword, entries]);
  const update = (i: number, field: 'answer' | 'clue', value: string) => {
    setSavedNote('');
    setEntries(entries.map((e, j) => (j === i ? { ...e, [field]: value } : e)));
  };
  const setDirection = (i: number, value: string) => {
    setSavedNote('');
    setEntries(entries.map((e, j) => (j === i ? { ...e, direction: value === 'across' || value === 'down' ? value : undefined } : e)));
  };

  return (
    <div className="mt-2 grid gap-4 lg:grid-cols-[1fr_auto]">
      <div>
        <p className="ink-soft mb-2 text-xs">Type each answer and its clue, and choose whether it goes across or down (or either way). The grid is laid out for you, keeping each word the way you chose; a word that can&apos;t cross another word that way is left out, so try turning a word the other way.</p>
        <div className="space-y-2">
          {entries.map((e, i) => (
            // On a phone the clue takes its own line under the answer and its direction.
            <div key={i} className="flex flex-wrap gap-2 sm:flex-nowrap">
              <input value={e.answer} onChange={ev => update(i, 'answer', ev.target.value.toUpperCase())} className="input w-36 shrink-0 font-mono uppercase" placeholder="ANSWER" />
              <input value={e.clue} onChange={ev => update(i, 'clue', ev.target.value)} className="input order-last min-w-0 basis-full sm:order-none sm:basis-auto" placeholder="Clue" />
              <select
                value={e.direction || ''}
                onChange={ev => setDirection(i, ev.target.value)}
                className="input w-28 flex-1 shrink-0 sm:flex-none"
                aria-label={`Direction of word ${i + 1}`}
              >
                <option value="across">Across</option>
                <option value="down">Down</option>
                <option value="">Either</option>
              </select>
              <button type="button" onClick={() => setEntries(entries.filter((_, j) => j !== i))} className="btn-ghost btn-sm !px-2.5" aria-label="Remove word">×</button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => setEntries([...entries, { answer: '', clue: '' }])} className="btn-ghost btn-sm">+ Word</button>
          <span className="flex-1" />
          {quiz.crossword && (
            <button
              type="button"
              disabled={pending}
              onClick={() => confirm('Remove this crossword? Members’ crossword answers stay saved.') && run(() => adminDeleteCrossword(quiz.id))}
              className="btn-danger btn-sm"
            >
              Remove crossword
            </button>
          )}
          <button
            type="button"
            disabled={pending || !preview.puzzle}
            onClick={() => run(() => adminSaveCrossword(quiz.id, entries), () => setSavedNote('Crossword saved.'))}
            className="btn-sea btn-sm"
          >
            {pending ? 'Saving…' : quiz.crossword ? 'Save changes' : 'Save crossword'}
          </button>
        </div>
        {savedNote && <p className="mt-2 text-sm font-bold text-green-700 dark:text-green-400">{savedNote}</p>}
        <ErrorNote error={error} />
      </div>
      <div className="flex flex-col items-center">
        <p className="ink-soft mb-2 text-xs uppercase tracking-widest">Preview</p>
        {preview.puzzle ? <MiniGrid puzzle={preview.puzzle} /> : <p className="ink-soft text-sm italic">Add words to see the grid</p>}
        {preview.unplaced.length > 0 && (
          <p className="mt-2 max-w-[220px] text-center text-xs text-amber-700 dark:text-amber-300">
            Doesn&apos;t fit: {preview.unplaced.join(', ')}. Try turning a word the other way, or words that share letters.
          </p>
        )}
      </div>
    </div>
  );
}

// ───────────── Quizzes tab ─────────────

/** Who has tried the practice run, and how they did. Only for the admin; it never counts anywhere. */
function PracticeResults({ rows }: { rows: PracticeResult[] }) {
  const [show, setShow] = useState(false);
  const taken = rows.filter(r => r.mcq !== null);
  return (
    <div className="mt-3 rounded-xl border border-desert/30 p-3 dark:border-[#2d3768]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="ink text-sm font-semibold">
          Practice results: {taken.length} of {rows.length} member{rows.length === 1 ? '' : 's'} took it
          {taken.length > 0 && ` · average MCQ ${Math.round((taken.reduce((a, r) => a + (r.mcq || 0), 0) / taken.length) * 100) / 100}`}
        </p>
        {rows.length > 0 && (
          <button type="button" onClick={() => setShow(v => !v)} className="btn-ghost btn-sm">
            {show ? 'Hide results' : 'Show results'}
          </button>
        )}
      </div>
      {show && (
        <div className="mt-2 max-h-96 overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="ink-soft text-xs uppercase">
              <tr>
                <th className="py-1 pr-2">Member</th>
                <th className="py-1 pr-2">Team</th>
                <th className="py-1 pr-2">MCQ</th>
                <th className="py-1 pr-2">Crossword</th>
                <th className="py-1 pr-2">Learning</th>
                <th className="py-1">Total</th>
              </tr>
            </thead>
            <tbody className="ink">
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-desert/20 dark:border-[#2d3768]">
                  <td className="py-1 pr-2">{r.name}</td>
                  <td className="py-1 pr-2">{r.team}</td>
                  <td className="py-1 pr-2">{r.mcq === null ? '—' : r.mcq}</td>
                  <td className="py-1 pr-2">{r.crossword === null ? '—' : r.crossword}</td>
                  <td className="py-1 pr-2">{r.learning ? '✓' : '—'}</td>
                  <td className="py-1 font-semibold">{r.mcq === null ? '—' : r.mcq + (r.crossword ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function QuizCard({ quiz }: { quiz: AdminQuiz }) {
  const { run, pending, error } = useAction();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [section, setSection] = useState<'questions' | 'crossword'>('questions');
  const [notice, setNotice] = useState('');
  /** After a question change, say whose marks were recalculated. */
  const rescored = (res: { rescored?: number }) =>
    setNotice(
      res.rescored
        ? `Marks recalculated for ${res.rescored} member${res.rescored === 1 ? '' : 's'}. Team scores and stats are updated.`
        : 'Saved. No one has taken this quiz yet, so no marks changed.'
    );

  return (
    <div className="surface">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="ink font-display text-xl font-bold">
            {quiz.title}
            {quiz.practice && <span className="chip-amber ml-2 align-middle text-xs">Practice · doesn’t count</span>}
          </h3>
          <p className="ink-soft text-sm">
            {quiz.passageRef} · {quiz.questions.length} question{quiz.questions.length === 1 ? '' : 's'} · {quiz.crossword ? 'crossword ready' : 'no crossword'}
          </p>
        </div>
        <button type="button" onClick={() => setOpen(o => !o)} className="btn-ghost btn-sm">
          {open ? 'Close' : 'Edit questions & crossword'}
        </button>
      </div>

      <div className="mt-4 grid gap-2 md:grid-cols-3">
        <Switch on={quiz.open} disabled={pending} onChange={v => run(() => adminSetQuizFlag(quiz.id, 'open', v))} label={quiz.open ? 'Quiz open' : 'Quiz closed'} hint="Members can take the quiz. Off shows the stone tablets." />
        <Switch on={quiz.answers} disabled={pending} onChange={v => run(() => adminSetQuizFlag(quiz.id, 'answers', v))} label={quiz.answers ? 'Answer key shown' : 'Answer key hidden'} hint="After submitting, members see which options were correct." />
        <Switch on={quiz.marks} disabled={pending} onChange={v => run(() => adminSetQuizFlag(quiz.id, 'marks', v))} label={quiz.marks ? 'Marks shown' : 'Marks hidden'} hint="Members see their own marks, and captains see team stats." />
      </div>
      {quiz.practice && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="ink-soft text-xs">
            While open, members see a practice banner above the map. It never counts for marks, the leaderboard or Team Progress.
          </p>
          <button
            type="button"
            disabled={pending}
            onClick={() => confirm('Clear everyone’s practice answers, learnings and crosswords so they can try it again?') && run(() => adminClearPractice(quiz.id))}
            className="btn-ghost btn-sm text-red-700 dark:text-red-400"
          >
            Clear practice answers
          </button>
        </div>
      )}
      {quiz.practice && <PracticeResults rows={quiz.practiceResults} />}
      <ErrorNote error={error} />

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-5 flex gap-2 border-b border-desert/30 dark:border-[#2d3768]">
              {(['questions', 'crossword'] as const).map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSection(s)}
                  className={`-mb-px border-b-4 px-4 py-2 text-sm font-bold capitalize transition ${section === s ? 'border-burning-orange text-burning-orange' : 'ink-soft border-transparent hover:text-stone-700 dark:hover:text-parchment'}`}
                >
                  {s === 'questions' ? `Questions (${quiz.questions.length})` : 'Crossword'}
                </button>
              ))}
            </div>

            {section === 'questions' ? (
              <div className="mt-3 space-y-2">
                <p className="ink-soft text-xs">
                  Changing, adding or deleting a question re-marks everyone who already took this quiz; their overtime penalty stays the same. Edit the
                  wording or accepted answers freely, but avoid removing or reordering options once people have answered: their picks are stored by position.
                </p>
                {notice && (
                  <p className="rounded-xl border border-green-400 bg-green-50 px-3 py-2 text-sm font-bold text-green-800 dark:bg-green-950/40 dark:text-green-300">
                    {notice}
                  </p>
                )}
                {quiz.questions.map((q, i) =>
                  editing === q.id ? (
                    <QuestionForm
                      key={q.id}
                      initial={q}
                      saving={pending}
                      onCancel={() => setEditing(null)}
                      onSave={v => run(() => adminUpdateQuestion(q.id, v), res => { setEditing(null); rescored(res); })}
                    />
                  ) : (
                    <div key={q.id} className="surface-inset flex flex-col gap-2 p-3 sm:flex-row sm:items-start">
                      <div className="min-w-0 flex-1">
                        <p className="ink font-bold">
                          {i + 1}. {q.text} {q.kind === 'blank' && <span className="chip-amber ml-1 align-middle">Fill in the blank</span>}
                        </p>
                        {q.kind === 'mcq' ? (
                          <>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {q.options.map((o, oi) => (
                                <span key={oi} className={q.sets.some(set => set.includes(oi)) ? 'chip-green' : 'chip-stone'}>
                                  {letter(oi)}. {o}
                                </span>
                              ))}
                            </div>
                            <p className="ink-soft mt-1 text-xs">Accepted: <b className="ink">{describeSets(q.sets)}</b></p>
                          </>
                        ) : (
                          <p className="ink-soft mt-1 text-xs">
                            Accepted: <b className="ink">{q.accepted.join('  or  ')}</b>
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 gap-2 self-end sm:self-auto">
                        <button type="button" onClick={() => setEditing(q.id)} className="btn-ghost btn-sm">Edit</button>
                        <button type="button" disabled={pending} onClick={() => confirm('Delete this question? Everyone who took this quiz will be re-marked without it.') && run(() => adminDeleteQuestion(q.id), rescored)} className="btn-danger btn-sm">
                          Delete
                        </button>
                      </div>
                    </div>
                  )
                )}
                {adding ? (
                  <QuestionForm saving={pending} onCancel={() => setAdding(false)} onSave={v => run(() => adminAddQuestion(quiz.id, v), res => { setAdding(false); rescored(res); })} />
                ) : (
                  <button type="button" onClick={() => setAdding(true)} className="btn-fire btn-sm mt-2">+ Add question</button>
                )}
              </div>
            ) : (
              <CrosswordEditor quiz={quiz} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Lets the admin give a member a new password; it also clears a lockout and any open request. */
function SetPasswordForm({ user, onDone }: { user: AdminUser; onDone?: () => void }) {
  const { run, pending, error } = useAction();
  const [pw, setPw] = useState('');
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState('');
  return (
    <div>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={e => {
          e.preventDefault();
          const value = pw;
          run(() => adminSetPassword(user.id, value), () => {
            setDone(`New password set for @${user.username}. Tell them to sign in with it.`);
            setPw('');
            onDone?.();
          });
        }}
      >
        <label htmlFor={`pw-${user.id}`} className="ink text-sm font-bold">
          New password for {user.name}
        </label>
        <input
          id={`pw-${user.id}`}
          type={shown ? 'text' : 'password'}
          value={pw}
          onChange={e => {
            setPw(e.target.value);
            setDone('');
          }}
          minLength={6}
          required
          autoComplete="new-password"
          className="input !w-56 !py-1.5 text-sm"
          placeholder="At least 6 characters"
        />
        <button type="button" onClick={() => setShown(v => !v)} className="btn-ghost btn-sm">
          {shown ? 'Hide' : 'Show'}
        </button>
        <button type="submit" disabled={pending || pw.length < 6} className="btn-fire btn-sm">
          {pending ? 'Saving…' : 'Set password'}
        </button>
        {done && <span className="text-sm font-bold text-green-700 dark:text-green-400">{done}</span>}
      </form>
      <ErrorNote error={error} />
    </div>
  );
}

// ───────────── Users tab ─────────────

function UsersTab({ users, myId }: { users: AdminUser[]; myId: number }) {
  const { run, pending, error } = useAction();
  const [query, setQuery] = useState('');
  const [pwFor, setPwFor] = useState<number | null>(null);
  const openPassword = (id: number) => setPwFor(pwFor === id ? null : id);
  const helpWanted = users.filter(u => u.approved && u.resetRequestedAt !== null).sort((a, b) => (b.resetRequestedAt || 0) - (a.resetRequestedAt || 0));
  const waiting = users.filter(u => !u.approved);
  const q = query.trim().toLowerCase();
  const members = users.filter(u => u.approved && (!q || u.name.toLowerCase().includes(q) || u.username.includes(q) || u.teamName.toLowerCase().includes(q)));

  return (
    <div className="space-y-6">
      <ErrorNote error={error} />
      {helpWanted.length > 0 && (
        <div className="surface border-2 !border-amber-400/70">
          <h3 className="ink font-display text-xl font-bold">
            Password help requested <span className="chip-amber ml-1 align-middle">{helpWanted.length}</span>
          </h3>
          <p className="ink-soft mt-1 text-sm">These members pressed “Forgot password?”. Set a new password and tell them; that also unlocks them.</p>
          <ul className="mt-3 space-y-2">
            {helpWanted.map(u => (
              <li key={u.id} className="surface-inset p-3">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <p className="ink flex-1 font-bold">
                    {u.name} <span className="ink-soft font-normal">@{u.username} · {u.teamName}</span>
                  </p>
                  <span className="ink-soft text-xs">asked <LocalTime value={u.resetRequestedAt || 0} /></span>
                  <button type="button" disabled={pending} onClick={() => run(() => adminDismissResetRequest(u.id))} className="btn-ghost btn-sm">
                    Dismiss
                  </button>
                </div>
                <SetPasswordForm user={u} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="surface">
        <h3 className="ink font-display text-xl font-bold">
          Waiting for approval {waiting.length > 0 && <span className="chip-red ml-1 align-middle">{waiting.length}</span>}
        </h3>
        {waiting.length === 0 ? (
          <p className="ink-soft mt-2 text-sm">No one is waiting. New registrations appear here (and on your phone, if ntfy is set up).</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {waiting.map(u => (
              <li key={u.id} className="surface-inset flex flex-wrap items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="ink font-bold">{u.name} <span className="ink-soft font-normal">@{u.username}</span></p>
                  <p className="ink-soft text-xs">wants to join {u.teamName} · <LocalTime value={u.createdAt} /></p>
                </div>
                <button type="button" disabled={pending} onClick={() => confirm(`Reject ${u.name}? Their registration will be removed.`) && run(() => adminRejectUser(u.id))} className="btn-danger btn-sm">Reject</button>
                <button type="button" disabled={pending} onClick={() => run(() => adminApproveUser(u.id))} className="btn btn-sm bg-green-600 text-white hover:bg-green-700 focus-visible:ring-green-400/40">Approve</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="surface !p-0">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <h3 className="ink flex-1 font-display text-xl font-bold">Members ({users.filter(u => u.approved).length})</h3>
          <input value={query} onChange={e => setQuery(e.target.value)} className="input max-w-xs" placeholder="Search name, username or team" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-y border-desert/30 dark:border-[#2d3768]">
                {['Member', 'Team', 'Role', 'Quizzes', 'Total', ''].map(h => (
                  <th key={h} className="ink-muted px-4 py-2.5 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {members.map(u => (
                <Fragment key={u.id}>
                <tr className="border-b border-desert/20 transition-colors hover:bg-white/40 dark:border-[#2d3768]/60 dark:hover:bg-white/5">
                  <td className="px-4 py-2.5">
                    <p className="ink font-bold">{u.name} {u.isAdmin && <span className="chip-amber ml-1">admin</span>}</p>
                    <p className="ink-soft text-xs">@{u.username}</p>
                  </td>
                  <td className="ink-muted px-4 py-2.5">{u.teamName}</td>
                  <td className="px-4 py-2.5">
                    <select
                      value={u.role}
                      disabled={pending}
                      onChange={e => run(() => adminSetTeamRole(u.id, e.target.value as AdminUser['role']))}
                      className="input !w-auto !py-1.5 text-sm"
                    >
                      <option value="member">Member</option>
                      <option value="vice-captain">Vice-captain</option>
                      <option value="captain">Captain</option>
                    </select>
                  </td>
                  <td className="ink-muted px-4 py-2.5">{u.quizCount}</td>
                  <td className="ink px-4 py-2.5 font-bold">{u.totalScore}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => openPassword(u.id)} className="btn-ghost btn-sm" aria-expanded={pwFor === u.id}>
                        Password
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => confirm(`Reset ${u.name}? Their quizzes, crosswords and learnings are removed so they start again from the beginning.`) && run(() => adminResetUser(u.id))}
                        className="btn-ghost btn-sm"
                      >
                        Reset
                      </button>
                      {u.id !== myId && (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => confirm(`Delete ${u.name}'s account for good? This cannot be undone.`) && run(() => adminDeleteUser(u.id))}
                          className="btn-danger btn-sm"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                {pwFor === u.id && (
                  <tr className="border-b border-desert/20 bg-white/30 dark:border-[#2d3768]/60 dark:bg-white/5">
                    <td colSpan={6} className="px-4 py-3">
                      <div className="flex flex-wrap items-start gap-2">
                        <SetPasswordForm user={u} />
                        <button type="button" onClick={() => setPwFor(null)} className="btn-ghost btn-sm">
                          Close
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
          {members.length === 0 && <p className="ink-soft py-8 text-center">No members match.</p>}
        </div>
      </div>
    </div>
  );
}

// ───────────── Teams tab ─────────────

function TeamsTab({ teams, scoresShown }: { teams: AdminTeam[]; scoresShown: boolean }) {
  const { run, pending, error } = useAction();
  return (
    <div>
      <div className="mb-5 max-w-xl">
        <Switch
          on={scoresShown}
          disabled={pending}
          onChange={v => run(() => adminSetTeamScoresShown(v))}
          label={scoresShown ? 'Team scores shown' : 'Team scores hidden'}
          hint={
            scoresShown
              ? 'Members see every team’s score on the leaderboard. Turn off to show ranks only.'
              : 'Members see only the ranks, based on all marks. Turn on to reveal every team’s score.'
          }
        />
      </div>
      <ErrorNote error={error} />
      <div className="grid gap-4 md:grid-cols-2">
        {teams.map(t => (
          <div key={t.id} className="surface flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-display text-xl font-bold text-white shadow" style={{ background: t.color }}>
              {t.name.replace(/^Team\s+/i, '').charAt(0)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="ink font-bold">{t.name}</p>
              <p className="ink-soft text-sm">Rank #{t.rank} · {t.members} active member{t.members === 1 ? '' : 's'}</p>
            </div>
            <div className="text-right">
              <p className="font-display text-2xl font-bold text-gold-dark dark:text-gold">{String(Math.round(t.score * 100) / 100)}</p>
              <p className="ink-soft text-xs">average</p>
            </div>
            {t.accounts === 0 && (
              <button type="button" disabled={pending} onClick={() => confirm(`Delete ${t.name}? It has no members.`) && run(() => adminDeleteTeam(t.id))} className="btn-danger btn-sm">
                Delete
              </button>
            )}
          </div>
        ))}
      </div>
      <p className="ink-soft mt-4 text-xs">You always see the full scores here. A team can be deleted once it has no members. Admin accounts are not counted in team averages.</p>
    </div>
  );
}

// ───────────── Shell ─────────────

export function AdminClient({
  initialTab,
  quizzes,
  users,
  teams,
  myId,
  teamScoresShown,
}: {
  initialTab: Tab;
  quizzes: AdminQuiz[];
  users: AdminUser[];
  teams: AdminTeam[];
  myId: number;
  teamScoresShown: boolean;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const waiting = users.filter(u => !u.approved || u.resetRequestedAt !== null).length;

  const choose = (t: Tab) => {
    setTab(t);
    window.history.replaceState(null, '', `/admin?tab=${t}`);
  };

  return (
    <div>
      <div className="mb-6 inline-flex rounded-full border border-desert/40 bg-white/50 p-1 shadow-inner dark:border-[#2d3768] dark:bg-white/5">
        {(['quizzes', 'users', 'teams'] as const).map(t => (
          <button
            key={t}
            type="button"
            onClick={() => choose(t)}
            className={`relative rounded-full px-5 py-2 text-sm font-bold capitalize lg:px-6 lg:py-2.5 lg:text-base transition-colors duration-300 ${tab === t ? 'text-white' : 'ink-muted hover:text-stone-900 dark:hover:text-white'}`}
          >
            {tab === t && <motion.span layoutId="admin-tab" className="absolute inset-0 rounded-full bg-gradient-to-r from-burning-orange to-burning-red shadow" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
            <span className="relative">
              {t}
              {t === 'users' && waiting > 0 && <span className="ml-1.5 rounded-full bg-red-600 px-1.5 text-[11px] text-white">{waiting}</span>}
            </span>
          </button>
        ))}
      </div>

      {tab === 'quizzes' && (
        <div className="space-y-5">
          {quizzes.map(q => (
            <QuizCard key={q.id} quiz={q} />
          ))}
        </div>
      )}
      {tab === 'users' && <UsersTab users={users} myId={myId} />}
      {tab === 'teams' && <TeamsTab teams={teams} scoresShown={teamScoresShown} />}
    </div>
  );
}
