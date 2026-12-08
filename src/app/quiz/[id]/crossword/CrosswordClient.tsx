'use client';

import { saveCrosswordProgress } from '@/lib/actions';
import { useState, useEffect } from 'react';

interface CrosswordClue {
  clue: string;
  answer: string;
  number: number;
  row: number;
  col: number;
  direction: 'across' | 'down';
}

interface PuzzleData {
  across: CrosswordClue[];
  down: CrosswordClue[];
  grid: string[][];
}

interface Props {
  quizId: number;
  puzzleData: PuzzleData;
  savedProgress: Record<string, string>;
  isCompleted: boolean;
}

export function CrosswordClient({ quizId, puzzleData, savedProgress, isCompleted }: Props) {
  const [grid, setGrid] = useState<Record<string, string>>(savedProgress || {});
  const [activeCell, setActiveCell] = useState<string | null>(null);
  const [activeDirection, setActiveDirection] = useState<'across' | 'down'>('across');
  const [completed, setCompleted] = useState(isCompleted);
  const [submitMessage, setSubmitMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const rows = puzzleData.grid.length;
  const cols = puzzleData.grid[0]?.length || 0;

  const handleCellChange = (row: number, col: number, value: string) => {
    const key = `${row}-${col}`;
    const letter = value.toUpperCase().slice(-1);
    
    const newGrid = { ...grid, [key]: letter };
    setGrid(newGrid);

    // Auto-save only; completion is determined by the Submit button.
    saveCrosswordProgress(quizId, JSON.stringify(newGrid), false);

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
        saveCrosswordProgress(quizId, JSON.stringify(currentGrid), true);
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
        saveCrosswordProgress(quizId, JSON.stringify(newGrid), false);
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
    setSaving(true);
    setSubmitMessage('');

    const allCorrect = checkCompletion(grid, false);
    const result = await saveCrosswordProgress(quizId, JSON.stringify(grid), allCorrect, true);

    if (result.error) {
      setSubmitMessage(result.error);
    } else if (allCorrect) {
      setCompleted(true);
      setSubmitMessage('Crossword submitted successfully!');
    } else {
      setCompleted(false);
      setSubmitMessage('Crossword submitted! It is saved with your current answers.');
    }

    setSaving(false);
  };

  return (
    <div className="space-y-8">
      {/* Crossword Grid */}
      <div className="card-parchment">
        <div className="flex justify-center">
          <div className="inline-block">
            {Array.from({ length: rows }).map((_, row) => (
              <div key={row} className="flex">
                {Array.from({ length: cols }).map((_, col) => {
                  const hasCell = puzzleData.grid[row][col];
                  const key = `${row}-${col}`;
                  const isActive = activeCell === key;
                  const clueNumber = getClueNumber(row, col);

                  if (!hasCell) {
                    return (
                      <div key={col} className="w-12 h-12 bg-stone-800 border border-stone-700" />
                    );
                  }

                  return (
                    <div key={col} className="relative w-12 h-12 border-2 border-stone-600">
                      {clueNumber && (
                        <span className="absolute top-0 left-1 text-xs font-bold text-stone-600">
                          {clueNumber}
                        </span>
                      )}
                      <input
                        type="text"
                        maxLength={1}
                        value={grid[key] || ''}
                        onChange={e => handleCellChange(row, col, e.target.value)}
                        onKeyDown={e => handleKeyDown(e, row, col)}
                        onFocus={() => setActiveCell(key)}
                        className={`w-full h-full text-center text-xl font-bold uppercase outline-none transition-colors
                          ${isActive ? 'bg-yellow-100 border-sea-blue' : 'bg-white'}`}
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="text-center mt-6">
          {submitMessage && (
            <p className={`font-bold mb-4 ${completed ? 'text-green-700' : 'text-amber-700'}`}>
              {submitMessage}
            </p>
          )}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving || completed}
            className="btn-primary w-full sm:w-auto disabled:opacity-50"
          >
            {saving ? 'Submitting...' : completed ? 'Crossword Submitted ✓' : 'Submit Crossword'}
          </button>
        </div>

        {completed && (
          <div className="text-center mt-6">
            <span className="text-4xl">🎉</span>
            <p className="text-xl font-bold text-green-600 mt-2">Crossword Complete!</p>
          </div>
        )}
      </div>

      {/* Clues */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card-parchment">
          <h3 className="text-xl font-display font-bold text-stone-800 mb-4 flex items-center gap-2">
            <span>→</span> Across
          </h3>
          <ul className="space-y-2">
            {puzzleData.across.map(clue => (
              <li key={clue.number} className="flex gap-2">
                <span className="font-bold text-burning-orange min-w-[24px]">{clue.number}.</span>
                <span className="text-stone-700">{clue.clue}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card-parchment">
          <h3 className="text-xl font-display font-bold text-stone-800 mb-4 flex items-center gap-2">
            <span>↓</span> Down
          </h3>
          <ul className="space-y-2">
            {puzzleData.down.map(clue => (
              <li key={clue.number} className="flex gap-2">
                <span className="font-bold text-sea-blue min-w-[24px]">{clue.number}.</span>
                <span className="text-stone-700">{clue.clue}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Submit Section */}
      <div className="card-parchment p-4">
        <button
          onClick={handleSubmit}
          className="w-full py-2 px-4 text-lg font-bold text-white bg-blue-600 rounded-md transition-all
            hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50"
        >
          {saving ? 'Saving...' : 'Submit Crossword'}
        </button>
        {submitMessage && (
          <p className={`mt-4 text-center text-lg ${submitMessage.includes('failed') ? 'text-red-600' : 'text-green-600'}`}>
            {submitMessage}
          </p>
        )}
      </div>
    </div>
  );
}
