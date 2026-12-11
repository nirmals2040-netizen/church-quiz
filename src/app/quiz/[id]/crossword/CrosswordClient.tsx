'use client';

import { saveCrosswordProgress } from '@/lib/actions';
import { useCallback, useEffect, useRef, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { PuzzleData } from '@/lib/crossword';

interface Props {
  quizId: number;
  puzzleData: PuzzleData;
  savedProgress: Record<string, string>;
  isCompleted: boolean;
  isSubmitted: boolean;
}

export function CrosswordClient({ quizId, puzzleData, savedProgress, isCompleted, isSubmitted }: Props) {
  const router = useRouter();
  const [submitted, setSubmitted] = useState(isSubmitted);
  const [grid, setGrid] = useState<Record<string, string>>(savedProgress || {});
  const [activeCell, setActiveCell] = useState<string | null>(null);
  const [activeDirection, setActiveDirection] = useState<'across' | 'down'>('across');
  const [completed, setCompleted] = useState(isCompleted);
  const [submitMessage, setSubmitMessage] = useState('');
  const [saving, setSaving] = useState(false);

  // Letters are saved once the member pauses typing, not on every key. Saves from one page go to
  // the server one after another, so saving each letter would build a queue on a slow connection
  // and the Submit button would have to wait behind it.
  const pendingSave = useRef<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushSave = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const data = pendingSave.current;
    pendingSave.current = null;
    if (data) saveCrosswordProgress(quizId, data, false).catch(() => {}); // Submit saves the whole grid anyway
  }, [quizId]);
  const queueSave = (nextGrid: Record<string, string>) => {
    pendingSave.current = JSON.stringify(nextGrid);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flushSave, 1500);
  };
  useEffect(() => {
    // Save what is waiting when the member switches app, locks the phone or leaves the page.
    const onHide = () => document.visibilityState === 'hidden' && flushSave();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      flushSave();
    };
  }, [flushSave]);

  const rows = puzzleData.grid.length;
  const cols = puzzleData.grid[0]?.length || 0;

  const handleCellChange = (row: number, col: number, value: string) => {
    if (submitted) return;
    const key = `${row}-${col}`;
    const letter = value.toUpperCase().slice(-1);
    
    const newGrid = { ...grid, [key]: letter };
    setGrid(newGrid);

    // Auto-save only; completion is determined by the Submit button.
    queueSave(newGrid);

    // Move to next cell
    moveToNext(row, col, activeDirection);
  };

  const moveToNext = (row: number, col: number, direction: 'across' | 'down') => {
    if (direction === 'across') {
      let nextCol = col + 1;
      while (nextCol < cols && !puzzleData.grid[row][nextCol]) {
        nextCol++;
      }
      if (nextCol < cols && puzzleData.grid[row][nextCol]) {
        setActiveCell(`${row}-${nextCol}`);
      }
    } else {
      let nextRow = row + 1;
      while (nextRow < rows && !puzzleData.grid[nextRow][col]) {
        nextRow++;
      }
      if (nextRow < rows && puzzleData.grid[nextRow][col]) {
        setActiveCell(`${nextRow}-${col}`);
      }
    }
  };

  const checkCompletion = (currentGrid: Record<string, string>, persistCompleted = true) => {
    const allClues = [...puzzleData.across, ...puzzleData.down];
    let allCorrect = true;

    for (const clue of allClues) {
      const answer = clue.answer;
      for (let i = 0; i < answer.length; i++) {
        const row = clue.direction === 'down' ? clue.row + i : clue.row;
        const col = clue.direction === 'across' ? clue.col + i : clue.col;
        const key = `${row}-${col}`;
        if (currentGrid[key] !== answer[i]) {
          allCorrect = false;
          break;
        }
      }
      if (!allCorrect) break;
    }

    if (allCorrect) {
      setCompleted(true);
      if (persistCompleted) {
        saveCrosswordProgress(quizId, JSON.stringify(currentGrid), true).catch(() => {});
      }
    }

    return allCorrect;
  };

  const handleKeyDown = (e: React.KeyboardEvent, row: number, col: number) => {
    if (e.key === 'Backspace') {
      const key = `${row}-${col}`;
      if (grid[key]) {
        const newGrid = { ...grid, [key]: '' };
        setGrid(newGrid);
        queueSave(newGrid);
      } else {
        // Move back
        if (activeDirection === 'across' && col > 0) {
          setActiveCell(`${row}-${col - 1}`);
        } else if (activeDirection === 'down' && row > 0) {
          setActiveCell(`${row - 1}-${col}`);
        }
      }
      e.preventDefault();
    } else if (e.key === 'ArrowRight') {
      setActiveDirection('across');
      if (col + 1 < cols && puzzleData.grid[row][col + 1]) {
        setActiveCell(`${row}-${col + 1}`);
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft') {
      setActiveDirection('across');
      if (col > 0 && puzzleData.grid[row][col - 1]) {
        setActiveCell(`${row}-${col - 1}`);
      }
      e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      setActiveDirection('down');
      if (row + 1 < rows && puzzleData.grid[row + 1][col]) {
        setActiveCell(`${row + 1}-${col}`);
      }
      e.preventDefault();
    } else if (e.key === 'ArrowUp') {
      setActiveDirection('down');
      if (row > 0 && puzzleData.grid[row - 1][col]) {
        setActiveCell(`${row - 1}-${col}`);
      }
      e.preventDefault();
    } else if (e.key === ' ') {
      setActiveDirection(activeDirection === 'across' ? 'down' : 'across');
      e.preventDefault();
    }
  };

  const getClueNumber = (row: number, col: number) => {
    const acrossClue = puzzleData.across.find(c => c.row === row && c.col === col);
    const downClue = puzzleData.down.find(c => c.row === row && c.col === col);
    return acrossClue?.number || downClue?.number || null;
  };

  const handleSubmit = async () => {
    // The submit below carries the whole grid, so a letter save still waiting is not needed.
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    pendingSave.current = null;
    setSaving(true);
    setSubmitMessage('');
    const allCorrect = checkCompletion(grid, false);
    const result = await saveCrosswordProgress(quizId, JSON.stringify(grid), allCorrect, true).catch(() => ({ error: 'Couldn’t reach the server just now. Your letters are still here: please press Submit again.' }));
    setSaving(false);
    if (result.error) {
      setSubmitMessage(result.error);
      return;
    }
    setSubmitted(true);
    setCompleted(allCorrect);
    setSubmitMessage(allCorrect ? 'Every word is right. Well done!' : 'Crossword submitted with your answers.');
    router.refresh();
  };

  const filled = Object.values(grid).filter(Boolean).length;
  const totalCells = puzzleData.grid.flat().filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div className="surface">
        <p className="ink-soft mb-4 text-center text-sm">
          Tap a square and type. Use the arrow keys to move; the space bar switches between across and down.
        </p>
        <div className="flex justify-center overflow-x-auto pb-2">
          <div className="inline-block rounded-lg border-4 border-stone-800 bg-stone-800 shadow-xl dark:border-[#0b1129] dark:bg-[#0b1129]">
            {Array.from({ length: rows }).map((_, row) => (
              <div key={row} className="flex">
                {Array.from({ length: cols }).map((_, col) => {
                  const hasCell = puzzleData.grid[row][col];
                  const key = `${row}-${col}`;
                  const isActive = activeCell === key;
                  const clueNumber = getClueNumber(row, col);
                  if (!hasCell) return <div key={col} className="h-10 w-10 sm:h-12 sm:w-12" />;
                  return (
                    <div key={col} className="relative h-10 w-10 border border-stone-500 sm:h-12 sm:w-12 dark:border-[#34407a]">
                      {clueNumber && (
                        <span className="pointer-events-none absolute left-0.5 top-0 text-[10px] font-bold text-stone-500 dark:text-stone-400">{clueNumber}</span>
                      )}
                      <input
                        type="text"
                        inputMode="text"
                        autoComplete="off"
                        maxLength={1}
                        value={grid[key] || ''}
                        readOnly={submitted}
                        aria-label={`Row ${row + 1}, column ${col + 1}`}
                        onChange={e => handleCellChange(row, col, e.target.value)}
                        onKeyDown={e => handleKeyDown(e, row, col)}
                        onFocus={() => setActiveCell(key)}
                        ref={el => {
                          if (el && isActive && document.activeElement !== el) el.focus();
                        }}
                        className={`h-full w-full text-center text-lg font-bold uppercase text-stone-800 outline-none transition-colors sm:text-xl dark:text-parchment ${
                          isActive ? 'bg-amber-100 dark:bg-[#3a3260]' : 'bg-[#fffaf0] dark:bg-[#1a2148]'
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
          {submitMessage && <p className={`mb-3 font-bold ${completed ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-300'}`}>{submitMessage}</p>}
          {!submitted ? (
            <>
              <button type="button" onClick={handleSubmit} disabled={saving} className="btn-sea px-8 py-3">
                {saving ? 'Submitting…' : 'Submit the crossword'}
              </button>
              <p className="ink-soft mt-2 text-xs">{filled}/{totalCells} squares filled · you can submit only once</p>
            </>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <span className="chip-green">Crossword submitted</span>
              <Link href={`/quiz/${quizId}/learnings`} className="btn-fire">Next: share your learning →</Link>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {([['Across', puzzleData.across, 'text-burning-orange'], ['Down', puzzleData.down, 'text-sea-blue dark:text-sea-light']] as const).map(([title, clues, tone]) => (
          <div key={title} className="surface">
            <h3 className="ink mb-3 font-display text-xl font-bold">{title}</h3>
            <ul className="space-y-2">
              {clues.map(clue => (
                <li key={`${title}-${clue.number}`} className="flex gap-2">
                  <span className={`min-w-[24px] font-bold ${tone}`}>{clue.number}.</span>
                  <span className="ink-muted">{clue.clue} <span className="ink-soft text-xs">({clue.answer.length})</span></span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
