'use client';

import { saveCrossword, submitCrossword } from '@/lib/actions';
import type { CrosswordLetters, PublicPuzzle } from '@/lib/crossword';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

interface Props {
  quizId: number;
  userId: number;
  puzzle: PublicPuzzle;
  /** Letters saved with the Save button. They are locked and cannot be changed. */
  locked: CrosswordLetters;
  isSubmitted: boolean;
  /** The crossword's marks (10 or 0), once the admin reveals marks for this checkpoint. */
  marks: number | null;
}

const RETRY = 'Couldn’t reach the server just now. Your letters are still here: please try again.';

export function CrosswordClient({ quizId, userId, puzzle, locked, isSubmitted, marks }: Props) {
  const router = useRouter();
  // Letters typed since the last Save. They are kept on this device only until Save or Submit.
  const [draft, setDraft] = useState<CrosswordLetters>({});
  const [activeCell, setActiveCell] = useState<string | null>(null);
  const [activeDirection, setActiveDirection] = useState<'across' | 'down'>('across');
  const [busy, setBusy] = useState<'save' | 'submit' | null>(null);
  const [confirming, setConfirming] = useState<'save' | 'submit' | null>(null);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  const draftKey = `crossword-draft:${quizId}:${userId}`;
  const [draftLoaded, setDraftLoaded] = useState(false);
  const rows = puzzle.cells.length;
  const cols = puzzle.cells[0]?.length || 0;
  const isCell = (r: number, c: number) => Boolean(puzzle.cells[r]?.[c]);
  const isLocked = (k: string) => Boolean(locked[k]);

  useEffect(() => {
    try {
      if (isSubmitted) localStorage.removeItem(draftKey);
      else {
        const saved = JSON.parse(localStorage.getItem(draftKey) || '{}') as CrosswordLetters;
        const clean: CrosswordLetters = {};
        for (const [k, v] of Object.entries(saved)) {
          const [r, c] = k.split('-').map(Number);
          if (isCell(r, c) && /^[A-Z]$/.test(v) && !locked[k]) clean[k] = v;
        }
        setDraft(clean);
      }
    } catch {
      // Private browsing: letters just aren't kept between visits until Save.
    }
    setDraftLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, isSubmitted, locked]);

  useEffect(() => {
    if (!draftLoaded || isSubmitted) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      // see above
    }
  }, [draft, draftKey, draftLoaded, isSubmitted]);

  const letters: CrosswordLetters = { ...draft, ...locked };

  /** Moves along the word to the next square that can still be typed in. */
  const step = (row: number, col: number, direction: 'across' | 'down', by: 1 | -1) => {
    let r = row;
    let c = col;
    for (;;) {
      if (direction === 'across') c += by;
      else r += by;
      if (!isCell(r, c)) return;
      if (!isLocked(`${r}-${c}`)) {
        setActiveCell(`${r}-${c}`);
        return;
      }
    }
  };

  const type = (row: number, col: number, value: string) => {
    const k = `${row}-${col}`;
    if (isSubmitted || isLocked(k)) return;
    // Capital letters only: anything that isn't a letter is ignored.
    const ch = value.toUpperCase().replace(/[^A-Z]/g, '').slice(-1);
    if (!ch) return;
    setConfirming(null);
    setMessage(null);
    setDraft(d => ({ ...d, [k]: ch }));
    step(row, col, activeDirection, 1);
  };

  const onKeyDown = (e: React.KeyboardEvent, row: number, col: number) => {
    const k = `${row}-${col}`;
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (isSubmitted) return;
      if (draft[k]) {
        setDraft(d => {
          const next = { ...d };
          delete next[k];
          return next;
        });
      } else {
        step(row, col, activeDirection, -1);
      }
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveDirection('across');
      const c = col + (e.key === 'ArrowRight' ? 1 : -1);
      if (isCell(row, c)) setActiveCell(`${row}-${c}`);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveDirection('down');
      const r = row + (e.key === 'ArrowDown' ? 1 : -1);
      if (isCell(r, col)) setActiveCell(`${r}-${col}`);
    } else if (e.key === ' ') {
      e.preventDefault();
      setActiveDirection(d => (d === 'across' ? 'down' : 'across'));
    }
  };

  const clueNumber = (row: number, col: number) =>
    [...puzzle.across, ...puzzle.down].find(c => c.row === row && c.col === col)?.number ?? null;

  const send = async (what: 'save' | 'submit') => {
    if (confirming !== what) {
      setConfirming(what);
      return;
    }
    setConfirming(null);
    setBusy(what);
    setMessage(null);
    const res = await (what === 'save' ? saveCrossword : submitCrossword)(quizId, letters).catch(() => ({ error: RETRY }));
    setBusy(null);
    if (res.error) {
      setMessage({ text: res.error, bad: true });
      return;
    }
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // nothing to clear
    }
    setDraft({});
    setMessage({ text: what === 'save' ? 'Saved. Your letters are locked in: you can leave and carry on later.' : 'Crossword submitted.' });
    router.refresh();
  };

  const total = puzzle.cells.flat().filter(Boolean).length;
  const filled = Object.keys(letters).length;
  const unsaved = Object.keys(draft).length;

  return (
    <div className="space-y-6">
      <div className="surface">
        {!isSubmitted && (
          <p className="ink-soft mb-4 text-center text-sm">
            Tap a square and type. Letters are always capitals. Use the arrow keys to move; the space bar switches between across and down. Grey squares
            were saved and can’t be changed.
          </p>
        )}
        <div className="flex justify-center overflow-x-auto pb-2">
          <div className="inline-block rounded-lg border-4 border-stone-800 bg-stone-800 shadow-xl dark:border-[#0b1129] dark:bg-[#0b1129]">
            {Array.from({ length: rows }).map((_, row) => (
              <div key={row} className="flex">
                {Array.from({ length: cols }).map((_, col) => {
                  const k = `${row}-${col}`;
                  if (!isCell(row, col)) return <div key={col} className="h-10 w-10 sm:h-12 sm:w-12" />;
                  const num = clueNumber(row, col);
                  const active = activeCell === k;
                  const lockedHere = isLocked(k);
                  return (
                    <div key={col} className="relative h-10 w-10 border border-stone-500 sm:h-12 sm:w-12 dark:border-[#34407a]">
                      {num && <span className="pointer-events-none absolute left-0.5 top-0 text-[10px] font-bold text-stone-500 dark:text-stone-400">{num}</span>}
                      <input
                        type="text"
                        inputMode="text"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        maxLength={2}
                        value={letters[k] || ''}
                        readOnly={isSubmitted || lockedHere}
                        aria-label={`Row ${row + 1}, column ${col + 1}${lockedHere ? ', saved' : ''}`}
                        onChange={e => type(row, col, e.target.value)}
                        onKeyDown={e => onKeyDown(e, row, col)}
                        onFocus={() => setActiveCell(k)}
                        ref={el => {
                          if (el && active && document.activeElement !== el) el.focus();
                        }}
                        className={`h-full w-full text-center text-lg font-bold uppercase outline-none transition-colors sm:text-xl ${
                          lockedHere
                            ? 'bg-stone-200 text-stone-600 dark:bg-[#2a3160] dark:text-stone-300'
                            : active
                              ? 'bg-amber-100 text-stone-800 dark:bg-[#3a3260] dark:text-parchment'
                              : 'bg-[#fffaf0] text-stone-800 dark:bg-[#1a2148] dark:text-parchment'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 text-center">
          {message && (
            <p className={`mb-3 font-bold ${message.bad ? 'text-red-700 dark:text-red-400' : 'text-green-700 dark:text-green-400'}`}>{message.text}</p>
          )}
          {!isSubmitted ? (
            <>
              <div className="flex flex-wrap justify-center gap-3">
                <button type="button" onClick={() => send('save')} disabled={busy !== null || unsaved === 0} className="btn-ghost px-6 py-3">
                  {busy === 'save' ? 'Saving…' : confirming === 'save' ? 'Yes, save and lock' : 'Save'}
                </button>
                <button type="button" onClick={() => send('submit')} disabled={busy !== null} className="btn-sea px-8 py-3">
                  {busy === 'submit' ? 'Submitting…' : confirming === 'submit' ? 'Yes, submit for good' : 'Submit the crossword'}
                </button>
              </div>
              <p className="ink-soft mt-3 text-xs">
                {confirming === 'save'
                  ? `Saving locks the ${unsaved} new letter${unsaved === 1 ? '' : 's'} you typed: you won’t be able to change them. Then you can leave and carry on later.`
                  : confirming === 'submit'
                    ? `You filled ${filled} of ${total} squares. Submitting is final. 10 marks only if every square is right, otherwise 0.`
                    : `${filled}/${total} squares filled${unsaved ? ` · ${unsaved} not saved yet` : ''} · no time limit · 10 marks if every square is right, otherwise 0`}
              </p>
              {confirming && (
                <button type="button" onClick={() => setConfirming(null)} className="btn-ghost btn-sm mt-2">
                  Not yet
                </button>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <span className="chip-green">Crossword submitted</span>
              {marks !== null ? (
                <p className="font-display text-3xl font-bold text-gold-dark dark:text-gold">
                  {marks} <span className="ink-soft text-base font-normal">marks</span>
                </p>
              ) : (
                <p className="ink-muted text-sm">Your crossword mark will be shown when the admin reveals marks.</p>
              )}
              <Link href="/" className="btn-fire">Back to the map</Link>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {([['Across', puzzle.across, 'text-burning-orange'], ['Down', puzzle.down, 'text-sea-blue dark:text-sea-light']] as const).map(([title, clues, tone]) => (
          <div key={title} className="surface">
            <h3 className="ink mb-3 font-display text-xl font-bold">{title}</h3>
            <ul className="space-y-2">
              {clues.map(clue => (
                <li key={`${title}-${clue.number}`} className="flex gap-2">
                  <span className={`min-w-[24px] font-bold ${tone}`}>{clue.number}.</span>
                  <span className="ink-muted">
                    {clue.clue} <span className="ink-soft text-xs">({clue.length})</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
