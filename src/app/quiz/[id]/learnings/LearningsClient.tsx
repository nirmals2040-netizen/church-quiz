'use client';

import { saveLearning, skipLearning } from '@/lib/actions';
import { motion } from 'framer-motion';
import { LocalTime } from '@/components/LocalTime';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

interface Learning {
  id: number;
  content: string;
  userName: string;
  mine: boolean;
  createdAt: string;
}

interface Props {
  quizId: number;
  userId: number;
  hasCrossword: boolean;
  crosswordDone: boolean;
  teamName: string;
  teamColor: string;
  hasSubmitted: boolean;
  /** The member chose to skip sharing a learning. They can still share one later. */
  skipped: boolean;
  learnings: Learning[];
}

function Seal({ color, letter, size = 44 }: { color: string; letter: string; size?: number }) {
  return (
    <span
      className="wax-seal shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.42, background: `radial-gradient(circle at 35% 30%, ${color}, #3a0d08 120%)` }}
      aria-hidden
    >
      {letter}
    </span>
  );
}

export function LearningsClient({ quizId, userId, hasCrossword, crosswordDone, teamName, teamColor, hasSubmitted, skipped, learnings }: Props) {
  const router = useRouter();
  const [content, setContent] = useState('');
  // The draft is kept on this phone or laptop as it is written and sent only when shared, so a
  // reload or a closed tab loses nothing. There is no time limit.
  const draftKey = `learning-draft:${quizId}:${userId}`;
  const [draftLoaded, setDraftLoaded] = useState(false);
  useEffect(() => {
    try {
      if (hasSubmitted) localStorage.removeItem(draftKey);
      else setContent(localStorage.getItem(draftKey) || '');
    } catch {
      // Private browsing: the draft just isn't kept.
    }
    setDraftLoaded(true);
  }, [draftKey, hasSubmitted]);
  useEffect(() => {
    if (!draftLoaded || hasSubmitted) return;
    try {
      if (content) localStorage.setItem(draftKey, content);
      else localStorage.removeItem(draftKey);
    } catch {
      // see above
    }
  }, [content, draftKey, draftLoaded, hasSubmitted]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const share = async () => {
    if (!content.trim()) return;
    setSaving(true);
    setError('');
    const result = await saveLearning(quizId, content).catch(() => ({ error: 'Couldn’t reach the server just now. Your words are still here: please try again.' }));
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // nothing to clear
    }
    setContent('');
    router.refresh();
  };

  const skip = async () => {
    setSaving(true);
    setError('');
    const result = await skipLearning(quizId).catch(() => ({ error: 'Couldn’t reach the server just now. Please try again.' }));
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    router.push(hasCrossword ? `/quiz/${quizId}/crossword` : '/');
    router.refresh();
  };

  return (
    <div className="space-y-10">
      {skipped && !hasSubmitted && (
        <div className="surface flex flex-wrap items-center gap-4">
          <p className="ink-muted flex-1">You skipped sharing a learning. You can still write one below if you like.</p>
          {hasCrossword && (
            <Link href={`/quiz/${quizId}/crossword`} className="btn-sea shrink-0">
              {crosswordDone ? 'Crossword ✓' : 'Go to the crossword →'}
            </Link>
          )}
        </div>
      )}
      {!hasSubmitted ? (
        <div className="scroll-sheet">
          <p className="text-center font-display text-2xl font-bold">What did God teach you?</p>
          <p className="mt-1 text-center text-sm italic opacity-70">
            Write it down like a letter to your people. Only {teamName} will read it. Take your time: there is no time limit, and your draft is kept
            on this device until you share it.
          </p>
          {error && <p className="mt-3 rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">{error}</p>}
          <textarea
            value={content}
            onChange={e => setContent(e.target.value)}
            maxLength={4000}
            rows={7}
            className="scroll-lines mt-4 w-full resize-y bg-transparent px-1 font-serif text-lg italic text-[#3b2412] outline-none placeholder:text-[#3b2412]/40"
            placeholder="From this passage I learned…"
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-xs opacity-60">{content.length}/4000</span>
            <div className="flex flex-wrap items-center justify-end gap-2">
            {!skipped && (
              <button
                type="button"
                onClick={() => confirm('Skip sharing a learning? You can still write one later.') && skip()}
                disabled={saving}
                className="btn border border-[#3b2412]/30 bg-transparent px-5 text-[#3b2412] hover:bg-[#3b2412]/10"
              >
                Skip
              </button>
            )}
            <button type="button" onClick={share} disabled={saving || !content.trim()} className="btn bg-gradient-to-r from-[#8e1b14] to-[#5e0f0b] px-6 text-[#f6dcc8] shadow-md focus-visible:ring-red-900/30">
              {saving ? 'Sealing…' : 'Seal and share with my team'}
            </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="surface flex items-center gap-4">
          <Seal color={teamColor} letter="✓" size={40} />
          <p className="ink-muted flex-1">Your learning is sealed and shared with {teamName}. Thank you!</p>
          {hasCrossword && (
            <Link href={`/quiz/${quizId}/crossword`} className="btn-sea shrink-0">
              {crosswordDone ? 'Crossword ✓' : 'Next: the crossword →'}
            </Link>
          )}
        </div>
      )}

      <div>
        <h2 className="ink mb-6 text-center font-display text-2xl font-bold">
          Letters from {teamName} <span className="ink-soft text-lg">({learnings.length})</span>
        </h2>
        {learnings.length === 0 ? (
          <p className="ink-soft text-center italic">No learnings yet. Yours can be the first.</p>
        ) : (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            {learnings.map((l, i) => (
              <motion.article
                key={l.id}
                initial={{ opacity: 0, y: 16, rotate: i % 2 ? 0.6 : -0.6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.06, 0.6) }}
                className="scroll-sheet"
              >
                <div className="flex items-center gap-3 border-b border-[#7a4f1d]/30 pb-3">
                  <Seal color={teamColor} letter={l.userName.charAt(0).toUpperCase()} />
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-bold">{l.userName}{l.mine && ' (you)'}</p>
                    <p className="text-xs opacity-60"><LocalTime value={l.createdAt} dateOnly /></p>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap break-words font-serif text-lg italic leading-relaxed">{l.content}</p>
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
