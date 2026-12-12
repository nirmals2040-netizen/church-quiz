'use client';

import { submitQuiz } from '@/lib/actions';
import { scoreQuestion, overtimePenalty } from '@/lib/scoring';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

interface Question {
  id: number;
  text: string;
  options: string[];
  correct?: number[];
}

interface Props {
  quizId: number;
  questions: Question[];
  submitted: boolean;
  savedAnswers: Record<number, number[]> | null;
  result: { score: number; raw: number; penalty: number } | null;
  answersUnlocked: boolean;
  deadlineMs: number | null;
  hasCrossword: boolean;
  crosswordDone: boolean;
}

const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

function Rules() {
  return (
    <div className="surface mb-6">
      <h2 className="ink font-display text-xl font-bold">How marks are given</h2>
      <p className="ink-soft mt-1 text-sm">A question can have more than one correct option. Choose every option you think is right.</p>
      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <p className="surface-inset ink-muted px-3 py-2"><b className="text-green-700 dark:text-green-400">+4</b> all the correct options, nothing wrong</p>
        <p className="surface-inset ink-muted px-3 py-2"><b className="text-green-700 dark:text-green-400">+1</b> for each correct option, if you chose only some</p>
        <p className="surface-inset ink-muted px-3 py-2"><b className="text-red-600 dark:text-red-400">−1</b> if you choose any wrong option</p>
        <p className="surface-inset ink-muted px-3 py-2"><b className="ink">0</b> if you leave it blank</p>
      </div>
      <p className="ink-muted mt-3 text-sm">
        ⏳ You have <b>5 minutes</b>. You can keep going after that, but <b className="text-red-600 dark:text-red-400">1 mark</b> is taken off for every minute (or part of one) over.
      </p>
    </div>
  );
}

export function QuizPageClient({ quizId, questions, submitted, savedAnswers, result, answersUnlocked, deadlineMs, hasCrossword, crosswordDone }: Props) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<number, number[]>>(savedAnswers || {});
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  // The clock starts once the page is in the browser. Reading it on the server as well would give
  // a time a second or more off by the time the page arrives, and React would redraw the whole page.
  const [now, setNow] = useState<number | null>(null);

  // Ticks are kept on the phone as they are made, so a reload or an accidental close brings them
  // back. The key includes this member's deadline, which is unique to their attempt, so two people
  // sharing a phone never see each other's ticks. Nothing is sent to the server until Submit.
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
        const ids = new Set(questions.map(q => q.id));
        const picks = JSON.parse(saved) as Record<string, number[]>;
        // Keep only questions that still exist, in case the admin changed the quiz meanwhile.
        setAnswers(Object.fromEntries(Object.entries(picks).filter(([id, v]) => ids.has(Number(id)) && Array.isArray(v))));
      }
    } catch {
      // Private browsing or full storage: the quiz still works, ticks just aren't kept.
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
  const answered = questions.filter(q => (answers[q.id] || []).length > 0).length;

  const toggle = (questionId: number, option: number) => {
    if (submitted) return;
    setConfirming(false);
    setAnswers(prev => {
      const current = prev[questionId] || [];
      return {
        ...prev,
        [questionId]: current.includes(option) ? current.filter(i => i !== option) : [...current, option].sort(),
      };
    });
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
            <p className="ink-muted mt-2">Your marks are sealed for now. The admin will reveal them when everyone has finished.</p>
          )}
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {hasCrossword && (
              <Link href={`/quiz/${quizId}/crossword`} className="btn-sea">
                {crosswordDone ? 'Crossword ✓' : 'Next: the crossword →'}
              </Link>
            )}
            {(!hasCrossword || crosswordDone) && (
              <Link href={`/quiz/${quizId}/learnings`} className="btn-fire">
                Share your learning →
              </Link>
            )}
            <Link href="/" className="btn-ghost">Back to the map</Link>
          </div>
          {!answersUnlocked && <p className="ink-soft mt-4 text-xs">The answer key will appear here when the admin unlocks it.</p>}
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
          const chosen = answers[q.id] || [];
          const marks = q.correct ? scoreQuestion(q.correct, chosen) : null;
          return (
            <li key={q.id} className="surface">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-burning-orange to-burning-red text-sm font-bold text-white shadow">
                  {qi + 1}
                </span>
                <div className="flex-1">
                  <h3 className="ink pt-1 text-lg font-bold">{q.text}</h3>
                  {!submitted && <p className="ink-soft text-xs">Select all that apply</p>}
                </div>
                {marks !== null && (
                  <span className={marks > 0 ? 'chip-green' : marks < 0 ? 'chip-red' : 'chip-stone'}>
                    {marks > 0 ? `+${marks}` : marks}
                  </span>
                )}
              </div>
              <div className="mt-4 grid gap-2 sm:pl-12">
                {q.options.map((option, oi) => {
                  const picked = chosen.includes(oi);
                  const isRight = q.correct?.includes(oi);
                  let tone = picked
                    ? 'border-burning-orange bg-burning-orange/10 ring-2 ring-burning-orange/25'
                    : 'border-stone-300 hover:border-burning-orange/70 hover:bg-burning-orange/5 dark:border-[#34407a]';
                  if (q.correct) {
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
                        {picked ? '✓' : String.fromCharCode(65 + oi)}
                      </span>
                      <span className="ink flex-1">{option}</span>
                      {q.correct && isRight && <span className="text-sm font-bold text-green-700 dark:text-green-400">Correct</span>}
                      {q.correct && picked && !isRight && <span className="text-sm font-bold text-red-600 dark:text-red-400">Wrong</span>}
                    </button>
                  );
                })}
              </div>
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
