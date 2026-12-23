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
  /** Letters last saved with the Save button. They can still be changed until the crossword is submitted. */
  saved: CrosswordLetters;
  isSubmitted: boolean;
  /** The last checkpoint of the journey: once its crossword is submitted, the journey is over. */
  isFinal: boolean;
  /** The crossword's marks (10 or 0), once the admin reveals marks for this checkpoint. */
  marks: number | null;
  /** The correct letters, sent only once the crossword is submitted and the answer key is shown. */
  solution: string[][] | null;
}

const RETRY = 'Couldn’t reach the server just now. Your letters are still here: please try again.';

export function CrosswordClient({ quizId, userId, puzzle, saved, isSubmitted, isFinal, marks, solution }: Props) {
  const router = useRouter();
  // Every letter in the grid as it is now. Changes since the last Save are kept on this device until Save or Submit.
  const [letters, setLetters] = useState<CrosswordLetters>(saved);
  const [activeCell, setActiveCell] = useState<string | null>(null);
  const [activeDirection, setActiveDirection] = useState<'across' | 'down'>('across');
  const [busy, setBusy] = useState<'save' | 'submit' | null>(null);
  const [confirming, setConfirming] = useState<'save' | 'submit' | null>(null);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  const draftKey = `crossword-work:${quizId}:${userId}`;
  // Earlier versions kept only the letters typed since the last Save, under this name.
  const oldDraftKey = `crossword-draft:${quizId}:${userId}`;
  const [draftLoaded, setDraftLoaded] = useState(false);
  const rows = puzzle.cells.length;
  const cols = puzzle.cells[0]?.length || 0;
  const isCell = (r: number, c: number) => Boolean(puzzle.cells[r]?.[c]);

  const clean = (raw: CrosswordLetters) => {
    const out: CrosswordLetters = {};
    for (const [k, v] of Object.entries(raw)) {
      const [r, c] = k.split('-').map(Number);
      if (isCell(r, c) && /^[A-Z]$/.test(v)) out[k] = v;
    }
    return out;
  };

  useEffect(() => {
    let start: CrosswordLetters = saved;
    try {
      if (isSubmitted) {
        localStorage.removeItem(draftKey);
        localStorage.removeItem(oldDraftKey);
      } else {
        const work = localStorage.getItem(draftKey);
        const old = localStorage.getItem(oldDraftKey);
        if (work) start = clean(JSON.parse(work));
        else if (old) start = { ...saved, ...clean(JSON.parse(old)) };
        localStorage.removeItem(oldDraftKey);
      }
    } catch {
      // Private browsing: letters just aren't kept between visits until Save.
    }
    setLetters(start);
    setDraftLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, isSubmitted, saved]);

  // Squares that differ from what was last saved.
  const unsaved = Array.from(new Set([...Object.keys(letters), ...Object.keys(saved)])).filter(k => letters[k] !== saved[k]).length;

  useEffect(() => {
    if (!draftLoaded || isSubmitted) return;
    try {
      if (unsaved) localStorage.setItem(draftKey, JSON.stringify(letters));
      else localStorage.removeItem(draftKey);
    } catch {
      // see above
    }
  }, [letters, unsaved, draftKey, draftLoaded, isSubmitted]);

  /** Moves along the word to the next square that can still be typed in. */
  const step = (row: number, col: number, direction: 'across' | 'down', by: 1 | -1) => {
    let r = row;
    let c = col;
    for (;;) {
      if (direction === 'across') c += by;
      else r += by;
      if (!isCell(r, c)) return;
      setActiveCell(`${r}-${c}`);
      return;
    }
  };

  const type = (row: number, col: number, value: string) => {
    const k = `${row}-${col}`;
    if (isSubmitted) return;
    // Capital letters only: anything that isn't a letter is ignored.
    const ch = value.toUpperCase().replace(/[^A-Z]/g, '').slice(-1);
    if (!ch) return;
    setConfirming(null);
    setMessage(null);
    setLetters(d => ({ ...d, [k]: ch }));
    step(row, col, activeDirection, 1);
  };

  const onKeyDown = (e: React.KeyboardEvent, row: number, col: number) => {
    const k = `${row}-${col}`;
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (isSubmitted) return;
      if (letters[k]) {
        setLetters(d => {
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

  // Which way the typing goes: a square can belong to an across word, a down word, or both.
  const runs = (row: number, col: number, d: 'across' | 'down') =>
    d === 'across' ? isCell(row, col - 1) || isCell(row, col + 1) : isCell(row - 1, col) || isCell(row + 1, col);
  const startsWord = (row: number, col: number, d: 'across' | 'down') =>
    runs(row, col, d) && !(d === 'across' ? isCell(row, col - 1) : isCell(row - 1, col));
  const other = (d: 'across' | 'down') => (d === 'across' ? 'down' : 'across');

  /** Tapping a square: tap the same square again to switch direction; otherwise pick the direction its word runs. */
  const tapCell = (row: number, col: number) => {
    const k = `${row}-${col}`;
    if (activeCell === k) {
      if (runs(row, col, other(activeDirection))) setActiveDirection(other(activeDirection));
      return;
    }
    const cur = activeDirection;
    if (startsWord(row, col, 'across') && startsWord(row, col, 'down')) setActiveDirection('across');
    else if (!runs(row, col, cur) || (startsWord(row, col, other(cur)) && !startsWord(row, col, cur))) {
      if (runs(row, col, other(cur))) setActiveDirection(other(cur));
    }
    setActiveCell(k);
  };

  // The squares of the word being typed, lightly highlighted so the direction is clear.
  const activeWord = new Set<string>();
  if (activeCell) {
    const [ar, ac] = activeCell.split('-').map(Number);
    const dr = activeDirection === 'down' ? 1 : 0;
    const dc = activeDirection === 'across' ? 1 : 0;
    for (let r = ar, c = ac; isCell(r, c); r -= dr, c -= dc) activeWord.add(`${r}-${c}`);
    for (let r = ar, c = ac; isCell(r, c); r += dr, c += dc) activeWord.add(`${r}-${c}`);
  }

  const clueNumber = (row: number, col: number) =>
    [...puzzle.across, ...puzzle.down].find(c => c.row === row && c.col === col)?.number ?? null;

  const send = async (what: 'save' | 'submit') => {
    if (what === 'submit' && confirming !== what) {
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
    setMessage({ text: what === 'save' ? 'Saved. You can leave and carry on later, and still change any letter until you submit.' : 'Crossword submitted.' });
    router.refresh();
  };

  const total = puzzle.cells.flat().filter(Boolean).length;
  const filled = Object.keys(letters).length;
  // After submitting, with the answer key shown: which squares were right, and each word's answer.
  const isRight = (k: string) => {
    const [r, c] = k.split('-').map(Number);
    return Boolean(solution) && letters[k] === solution![r]?.[c];
  };
  const rightCount = solution ? puzzle.cells.flatMap((row, r) => row.map((cell, c) => cell && isRight(`${r}-${c}`))).filter(Boolean).length : 0;
  const answerOf = (clue: { row: number; col: number; length: number; direction: 'across' | 'down' }) =>
    Array.from({ length: clue.length }, (_, i) => (clue.direction === 'down' ? solution?.[clue.row + i]?.[clue.col] : solution?.[clue.row]?.[clue.col + i]) || '').join('');
  const wordRight = (clue: { row: number; col: number; length: number; direction: 'across' | 'down' }) =>
    Array.from({ length: clue.length }, (_, i) => (clue.direction === 'down' ? `${clue.row + i}-${clue.col}` : `${clue.row}-${clue.col + i}`)).every(isRight);

  return (
    <div className="space-y-6">
      <div className="surface">
        {!isSubmitted && (
          <p className="ink-soft mb-4 text-center text-sm">
            Tap a square or a clue and type: the cursor moves along the word, across or down. Tap the same square again to switch direction. You can change any
            letter, even after saving, until you submit.
          </p>
        )}
        {/* Squares shrink to fit the screen, so a wide grid still fits on a phone. If it ever can't,
            the grid scrolls sideways from its left edge (centring with flex would cut that edge off). */}
        <div className="-mx-4 overflow-x-auto pb-2 sm:mx-0" style={{ ['--cell' as string]: `min(3rem, calc((100vw - 3.5rem) / ${cols}))` }}>
          <div className="mx-auto w-max rounded-lg border-4 border-stone-800 bg-stone-800 shadow-xl dark:border-[#0b1129] dark:bg-[#0b1129]">
            {Array.from({ length: rows }).map((_, row) => (
              <div key={row} className="flex">
                {Array.from({ length: cols }).map((_, col) => {
                  const k = `${row}-${col}`;
                  if (!isCell(row, col)) return <div key={col} className="shrink-0" style={{ width: 'var(--cell)', height: 'var(--cell)' }} />;
                  const num = clueNumber(row, col);
                  const active = activeCell === k;
                  return (
                    <div key={col} className="relative shrink-0 border border-stone-500 dark:border-[#34407a]" style={{ width: 'var(--cell)', height: 'var(--cell)' }}>
                      {num && <span className="pointer-events-none absolute left-0.5 top-0 z-10 text-[9px] font-bold leading-none sm:text-[10px] text-stone-500 dark:text-stone-400">{num}</span>}
                      {solution ? (
                        // The result: right squares in green; wrong or empty ones in red with the correct letter, and theirs crossed out in the corner.
                        <div
                          aria-label={`Row ${row + 1}, column ${col + 1}: ${isRight(k) ? 'right' : `should be ${solution[row]?.[col]}`}`}
                          style={{ fontSize: 'calc(var(--cell) * 0.5)' }}
                          className={`relative flex h-full w-full items-center justify-center font-bold leading-none ${
                            isRight(k)
                              ? 'bg-green-100 text-green-900 dark:bg-green-900/50 dark:text-green-100'
                              : 'bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-100'
                          }`}
                        >
                          {solution[row]?.[col]}
                          {!isRight(k) && (
                            <span className="absolute bottom-0 right-0.5 text-[9px] font-bold leading-none text-stone-600 line-through sm:text-[10px] dark:text-stone-300">
                              {letters[k] || '–'}
                            </span>
                          )}
                        </div>
                      ) : (
                      <input
                        type="text"
                        inputMode="text"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        maxLength={2}
                        value={letters[k] || ''}
                        readOnly={isSubmitted}
                        aria-label={`Row ${row + 1}, column ${col + 1}`}
                        onChange={e => type(row, col, e.target.value)}
                        onKeyDown={e => onKeyDown(e, row, col)}
                        onPointerDown={() => !isSubmitted && tapCell(row, col)}
                        onFocus={() => setActiveCell(k)}
                        ref={el => {
                          if (el && active && document.activeElement !== el) el.focus();
                        }}
                        style={{ fontSize: 'calc(var(--cell) * 0.5)' }}
                        className={`block h-full w-full min-w-0 rounded-none border-0 p-0 text-center font-bold uppercase leading-none outline-none transition-colors ${
                          active
                              ? 'bg-amber-200 text-stone-800 dark:bg-[#4a3f7a] dark:text-parchment'
                              : !isSubmitted && activeWord.has(k)
                                ? 'bg-amber-50 text-stone-800 dark:bg-[#2c2a5a] dark:text-parchment'
                                : 'bg-[#fffaf0] text-stone-800 dark:bg-[#1a2148] dark:text-parchment'
                        }`}
                      />
                      )}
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
                  {busy === 'save' ? 'Saving…' : 'Save'}
                </button>
                <button type="button" onClick={() => send('submit')} disabled={busy !== null} className="btn-sea px-8 py-3">
                  {busy === 'submit' ? 'Submitting…' : confirming === 'submit' ? 'Yes, submit for good' : 'Submit the crossword'}
                </button>
              </div>
              <p className="ink-soft mt-3 text-xs">
                {confirming === 'submit'
                    ? `You filled ${filled} of ${total} squares. Submitting is final. 10 marks only if every square is right, otherwise 0.`
                    : `${filled}/${total} squares filled${unsaved ? ` · ${unsaved} change${unsaved === 1 ? '' : 's'} not saved yet` : ''} · no time limit · 10 marks if every square is right, otherwise 0`}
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
              {solution ? (
                <p className="ink-muted max-w-md text-sm">
                  <b className="ink">{rightCount} of {total}</b> squares right.{' '}
                  {rightCount === total
                    ? 'Every square is right. Well done!'
                    : 'Green squares are right. Red squares show the correct letter, with yours crossed out in the corner.'}
                </p>
              ) : (
                <p className="ink-soft text-sm">The correct crossword will be shown here later.</p>
              )}
              {marks !== null ? (
                <p className="font-display text-3xl font-bold text-gold-dark dark:text-gold">
                  {marks} <span className="ink-soft text-base font-normal">marks</span>
                </p>
              ) : (
                <p className="ink-muted text-sm">Your crossword mark will be shown later.</p>
              )}
              {isFinal && <JourneyEnd />}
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
                <li
                  key={`${title}-${clue.number}`}
                  className={`flex gap-2 rounded-lg px-1 ${isSubmitted ? '' : 'cursor-pointer hover:bg-amber-100/50 dark:hover:bg-white/5'}`}
                  onClick={() => {
                    if (isSubmitted) return;
                    // Tapping a clue starts typing at the beginning of its word, in its direction.
                    setActiveDirection(title === 'Across' ? 'across' : 'down');
                    setActiveCell(`${clue.row}-${clue.col}`);
                  }}
                >
                  <span className={`min-w-[24px] font-bold ${tone}`}>{clue.number}.</span>
                  <span className="ink-muted">
                    {clue.clue} <span className="ink-soft text-xs">({clue.length})</span>
                    {solution && (
                      <span className={`ml-1 whitespace-nowrap font-bold ${wordRight(clue) ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}>
                        {wordRight(clue) ? '✓' : '✗'} {answerOf(clue)}
                      </span>
                    )}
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

/** Shown once the last crossword of the journey is submitted. */
function JourneyEnd() {
  return (
    <div className="mt-4 w-full max-w-xl rounded-2xl border border-gold/50 bg-gradient-to-b from-amber-50 to-[#fff4dc] px-6 py-8 text-center shadow-lg dark:from-[#2a2350] dark:to-[#1a2148]">
      <p className="text-5xl">🎉</p>
      <h2 className="mt-3 font-display text-3xl font-bold text-gold-gradient">You have completed the journey!</h2>
      <p className="ink-muted mt-4 font-serif">
        Every checkpoint is done. Well done for walking the whole way!
      </p>
      <p className="ink-muted mt-3 font-serif">
        Thank you for taking part: for every quiz, every learning you shared with your team and every crossword.
      </p>
      <blockquote className="ink mt-5 font-serif italic">
        “You yourselves have seen what I did to the Egyptians, and how I bore you on eagles’ wings and brought you to myself.”
        <span className="ink-soft mt-1 block text-sm not-italic">Exodus 19:4</span>
      </blockquote>
      <p className="mt-6 font-display text-2xl font-bold text-burning-orange">See you at Glorious Promised Land! 🏕️</p>
    </div>
  );
}
