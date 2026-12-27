'use client';

import { startQuiz, submitQuiz } from '@/lib/actions';
import { AnswerKey, overtimePenalty, scoreAnswer } from '@/lib/scoring';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export interface QuizQuestion {
  id: number;
  kind: 'mcq' | 'blank';
  text: string;
  options: string[];
  /** The answer key: sent only once the member has submitted and the admin has unlocked it. */
  key?: AnswerKey;
}

type Answers = Record<number, number[] | string>;

interface Props {
  quizId: number;
  questions: QuizQuestion[];
  submitted: boolean;
  savedAnswers: Answers | null;
  result: { score: number; raw: number; penalty: number } | null;
  answersUnlocked: boolean;
  deadlineMs: number | null;
  learningDone: boolean;
  hasCrossword: boolean;
  crosswordDone: boolean;
}

const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
const letter = (i: number) => String.fromCharCode(65 + i);
const isAnswered = (a: number[] | string | undefined) => (typeof a === 'string' ? a.trim() !== '' : Boolean(a && a.length));
const RETRY = 'Couldn’t reach the server just now. Please try again.';

function Rules() {
  return (
    <div className="surface mb-6">
      <h2 className="ink font-display text-xl font-bold">How marks are given</h2>
      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <p className="surface-inset ink-muted px-3 py-2"><b className="text-green-700 dark:text-green-400">+4</b> right answer</p>
        <p className="surface-inset ink-muted px-3 py-2"><b className="text-green-700 dark:text-green-400">+1</b> for each correct option, if you chose only some (multiple choice)</p>
        <p className="surface-inset ink-muted px-3 py-2"><b className="text-red-600 dark:text-red-400">−1</b> wrong answer, or any wrong option chosen</p>
        <p className="surface-inset ink-muted px-3 py-2"><b className="ink">0</b> left blank</p>
      </div>
      <ul className="ink-muted mt-3 list-disc space-y-1 pl-5 text-sm">
        <li><b>Multiple choice:</b> a question can have more than one correct option. Choose every option you think is right.</li>
        <li><b>Fill in the blank:</b> capitals don’t matter, but spelling does. Type carefully.</li>
      </ul>
      <p className="ink-muted mt-3 text-sm">
        ⏳ You have <b>5 minutes</b> from pressing Start. You can keep going after that, but <b className="text-red-600 dark:text-red-400">1 mark</b> is taken off for every minute
        (or part of one) over. The clock keeps running if you leave or reload the page.
      </p>
    </div>
  );
}

/** Before the quiz starts: the rules and the Start button. The questions are not on the page yet. */
export function StartQuiz({ quizId, questionCount }: { quizId: number; questionCount: number }) {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  const start = async () => {
    setStarting(true);
    setError('');
    const res = await startQuiz(quizId).catch(() => ({ error: RETRY }));
    if (res.error) {
      setError(res.error);
      setStarting(false);
      return;
    }
    router.refresh();
  };

  return (
    <div>
      <Rules />
      <div className="surface py-8 text-center">
        <p className="ink font-display text-2xl font-bold">Ready?</p>
        <p className="ink-muted mt-1">
          {questionCount} question{questionCount === 1 ? '' : 's'}. Read the passage first: your 5 minutes start when you press the button.
        </p>
        {error && <p className="mx-auto mt-4 max-w-md rounded-xl border border-red-400 bg-red-50 px-4 py-3 text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
        <button type="button" onClick={start} disabled={starting} className="btn-fire mt-5 px-10 py-4 text-lg">
          {starting ? 'Starting…' : 'Start quiz'}
        </button>
      </div>
    </div>
  );
}

/** The correct answer, in words, once the answer key is unlocked. */
function correctAnswerText(q: QuizQuestion) {
  if (!q.key) return '';
  if (q.key.kind === 'blank') return q.key.accepted.join(' or ');
  return q.key.sets.map(set => set.map(letter).join(' + ')).join(', or ');
}

export function QuizPageClient({ quizId, questions, submitted, savedAnswers, result, answersUnlocked, deadlineMs, learningDone, hasCrossword, crosswordDone }: Props) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Answers>(savedAnswers || {});
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  // The clock starts once the page is in the browser. Reading it on the server as well would give
  // a time a second or more off by the time the page arrives, and React would redraw the whole page.
  const [now, setNow] = useState<number | null>(null);

  // Answers are kept on the phone as they are given, so a reload or an accidental close brings them
  // back. The key includes this member's deadline, which is unique to their attempt, so two people
  // sharing a phone never see each other's answers. Nothing is sent to the server until Submit.
  const draftKey = deadlineMs ? `quiz-picks:${quizId}:${deadlineMs}` : null;
  const [draftLoaded, setDraftLoaded] = useState(false);

  useEffect(() => {
    if (!draftKey) return;
    try {
      if (submitted) {
        localStorage.removeItem(draftKey);
        return;
      }
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const byId = new Map(questions.map(q => [q.id, q.kind]));
        const picks = JSON.parse(saved) as Record<string, unknown>;
        // Keep only questions that still exist, in case the admin changed the quiz meanwhile.
        const restored: Answers = {};
        for (const [id, v] of Object.entries(picks)) {
          const kind = byId.get(Number(id));
          if (kind === 'blank' && typeof v === 'string') restored[Number(id)] = v;
          if (kind === 'mcq' && Array.isArray(v)) restored[Number(id)] = v.map(Number);
        }
        setAnswers(restored);
      }
    } catch {
      // Private browsing or full storage: the quiz still works, answers just aren't kept.
    }
    setDraftLoaded(true);
  }, [draftKey, submitted, questions]);

  useEffect(() => {
    if (!draftKey || submitted || !draftLoaded) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify(answers));
    } catch {
      // see above
    }
  }, [answers, draftKey, submitted, draftLoaded]);

  useEffect(() => {
    if (submitted || !deadlineMs) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [submitted, deadlineMs]);

  const ticking = deadlineMs !== null && deadlineMs !== undefined && now !== null;
  const remaining = ticking ? Math.max(0, Math.ceil((deadlineMs - now) / 1000)) : 0;
  const overtime = ticking ? Math.max(0, Math.floor((now - deadlineMs) / 1000)) : 0;
  const penalty = ticking ? overtimePenalty(deadlineMs, now) : 0;
  const answered = questions.filter(q => isAnswered(answers[q.id])).length;

  const toggle = (questionId: number, option: number) => {
    if (submitted) return;
    setConfirming(false);
    setAnswers(prev => {
      const current = Array.isArray(prev[questionId]) ? (prev[questionId] as number[]) : [];
      return {
        ...prev,
        [questionId]: current.includes(option) ? current.filter(i => i !== option) : [...current, option].sort((a, b) => a - b),
      };
    });
  };

  const type = (questionId: number, value: string) => {
    if (submitted) return;
    setConfirming(false);
    setAnswers(prev => ({ ...prev, [questionId]: value.slice(0, 200) }));
  };

  const submit = async () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setSubmitting(true);
    setError('');
    const res = await submitQuiz(quizId, answers).catch(() => ({ error: 'Couldn’t reach the server just now. Your answers are still here: please press Submit again.' }));
    if (res.error) {
      setError(res.error);
      setSubmitting(false);
      setConfirming(false);
      return;
    }
    try {
      if (draftKey) localStorage.removeItem(draftKey);
    } catch {
      // nothing to clear
    }
    // Next step: the learning, shared with the team.
    router.push(`/quiz/${quizId}/learnings`);
    router.refresh();
  };

  if (questions.length === 0) {
    return (
      <div className="surface text-center">
        <p className="ink font-bold">The questions for this quiz are still being written.</p>
        <p className="ink-soft mt-1 text-sm">Come back soon.</p>
      </div>
    );
  }

  return (
    <div>
      {!submitted && <Rules />}

      {submitted && (
        <div className="surface mb-6 text-center">
          <p className="text-4xl">📜</p>
          <h2 className="ink mt-2 font-display text-2xl font-bold">Quiz submitted</h2>
          {result ? (
            <div className="mt-3">
              <p className="font-display text-5xl font-bold text-gold-dark dark:text-gold">{result.score}</p>
              <p className="ink-soft text-sm">
                marks{result.penalty > 0 && ` (${result.raw} from answers, −${result.penalty} for finishing late)`}
              </p>
            </div>
          ) : (
            <p className="ink-muted mt-2">Your marks will be shown later.</p>
          )}
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href={`/quiz/${quizId}/learnings`} className="btn-fire">
              {learningDone ? 'Learnings ✓' : 'Next: share your learning →'}
            </Link>
            {hasCrossword && learningDone && (
              <Link href={`/quiz/${quizId}/crossword`} className="btn-sea">
                {crosswordDone ? 'Crossword ✓' : 'Next: the crossword →'}
              </Link>
            )}
            <Link href="/" className="btn-ghost">Back to the map</Link>
          </div>
          {!answersUnlocked && <p className="ink-soft mt-4 text-xs">The answer key will appear here later.</p>}
        </div>
      )}

      {!submitted && deadlineMs && (
        <div className="sticky top-[68px] z-30 mb-6 flex items-center justify-between gap-3 rounded-full border border-black/10 bg-stone-900/90 px-5 py-2.5 text-parchment shadow-lg backdrop-blur dark:border-white/10">
          <span className="text-sm">
            Answered <b>{answered}</b>/{questions.length}
          </span>
          {overtime === 0 ? (
            <span className={`font-mono text-lg font-bold tabular-nums ${ticking && remaining <= 60 ? 'animate-pulse text-red-300' : 'text-gold'}`}>
              ⏳ {ticking ? clock(remaining) : '–:––'}
            </span>
          ) : (
            <span className="font-mono text-sm font-bold tabular-nums text-red-300">
              Over by {clock(overtime)} · −{penalty}
            </span>
          )}
        </div>
      )}

      <ol className="space-y-5">
        {questions.map((q, qi) => {
          const given = answers[q.id];
          const marks = q.key ? scoreAnswer(q.key, given) : null;
          const inAnySet = (o: number) => q.key?.kind === 'mcq' && q.key.sets.some(set => set.includes(o));
          return (
            <li key={q.id} className="surface">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-burning-orange to-burning-red text-sm font-bold text-white shadow">
                  {qi + 1}
                </span>
                <div className="flex-1">
                  <h3 className="ink pt-1 text-lg font-bold">{q.text}</h3>
                  {/* True / false questions (just the options True and False) have one answer, so they get no hint. */}
                  {!submitted && !(q.options.length === 2 && q.options[0] === 'True' && q.options[1] === 'False') && (
                    <p className="ink-soft text-xs">{q.kind === 'mcq' ? 'Select all that apply' : 'Type your answer'}</p>
                  )}
                </div>
                {marks !== null && (
                  <span className={marks > 0 ? 'chip-green' : marks < 0 ? 'chip-red' : 'chip-stone'}>
                    {marks > 0 ? `+${marks}` : marks}
                  </span>
                )}
              </div>

              {q.kind === 'blank' ? (
                <div className="mt-4 sm:pl-12">
                  <input
                    type="text"
                    value={typeof given === 'string' ? given : ''}
                    onChange={e => type(q.id, e.target.value)}
                    readOnly={submitted}
                    maxLength={200}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    aria-label={`Answer to question ${qi + 1}`}
                    placeholder={submitted ? '(left blank)' : 'Your answer'}
                    className={`input text-lg ${
                      marks === null ? '' : marks > 0 ? '!border-green-500' : marks < 0 ? '!border-red-500' : ''
                    }`}
                  />
                </div>
              ) : (
                <div className="mt-4 grid gap-2 sm:pl-12">
                  {q.options.map((option, oi) => {
                    const picked = Array.isArray(given) && given.includes(oi);
                    const isRight = inAnySet(oi);
                    let tone = picked
                      ? 'border-burning-orange bg-burning-orange/10 ring-2 ring-burning-orange/25'
                      : 'border-stone-300 hover:border-burning-orange/70 hover:bg-burning-orange/5 dark:border-[#34407a]';
                    if (q.key) {
                      tone = isRight
                        ? 'border-green-500 bg-green-50 dark:bg-green-900/25'
                        : picked
                          ? 'border-red-500 bg-red-50 dark:bg-red-900/25'
                          : 'border-stone-200 opacity-60 dark:border-[#2d3768]';
                    } else if (submitted && !picked) {
                      tone = 'border-stone-200 opacity-60 dark:border-[#2d3768]';
                    }
                    return (
                      <button
                        key={oi}
                        type="button"
                        onClick={() => toggle(q.id, oi)}
                        disabled={submitted}
                        aria-pressed={picked}
                        className={`flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition-all duration-200 enabled:active:scale-[0.99] ${tone}`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 text-xs font-bold transition-colors ${
                            picked ? 'border-burning-orange bg-burning-orange text-white' : 'border-stone-400 text-stone-500 dark:border-stone-500 dark:text-stone-400'
                          }`}
                        >
                          {picked ? '✓' : letter(oi)}
                        </span>
                        <span className="ink flex-1">{option}</span>
                        {q.key && picked && !isRight && <span className="text-sm font-bold text-red-600 dark:text-red-400">Wrong</span>}
                      </button>
                    );
                  })}
                </div>
              )}

              {q.key && (
                <p className="ink-muted mt-3 text-sm sm:pl-12">
                  Correct answer: <b className="text-green-700 dark:text-green-400">{correctAnswerText(q)}</b>
                </p>
              )}
            </li>
          );
        })}
      </ol>

      {!submitted && (
        <div className="py-10 text-center">
          {error && <p className="mb-4 rounded-xl border border-red-400 bg-red-50 px-4 py-3 text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
          <button type="button" onClick={submit} disabled={submitting} className="btn-fire px-10 py-4 text-lg">
            {submitting ? 'Sealing your answers…' : confirming ? 'Yes, seal my answers' : 'Submit the quiz'}
          </button>
          <p className="ink-soft mt-3 text-sm">
            {confirming
              ? `You answered ${answered} of ${questions.length}. Once sealed, answers cannot be changed.`
              : 'You can submit only once.'}
          </p>
          {confirming && !submitting && (
            <button type="button" onClick={() => setConfirming(false)} className="btn-ghost btn-sm mt-3">
              Keep answering
            </button>
          )}
        </div>
      )}
    </div>
  );
}
