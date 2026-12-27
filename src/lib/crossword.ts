/*
 * Crossword layout. The admin enters words and clues; buildCrossword interlocks them on a grid
 * and numbers the clues, producing the PuzzleData format the crossword page already plays.
 */

export type Direction = 'across' | 'down';

export interface CrosswordClue {
  clue: string;
  answer: string;
  number: number;
  row: number;
  col: number;
  direction: Direction;
}

export interface PuzzleData {
  across: CrosswordClue[];
  down: CrosswordClue[];
  grid: string[][];
}

export interface WordEntry {
  answer: string;
  clue: string;
}

interface Placed {
  answer: string;
  clue: string;
  row: number;
  col: number;
  direction: Direction;
}

export const normalizeAnswer = (answer: string) => answer.toUpperCase().replace(/[^A-Z]/g, '');

const key = (r: number, c: number) => `${r},${c}`;

/**
 * Saving a crossword whose words are unchanged keeps its layout and only updates the clues. Building it
 * afresh would put the words in new places, so letters members already typed would no longer match.
 */
export function updateCrossword(current: PuzzleData | null, entries: WordEntry[]): { puzzle: PuzzleData | null; unplaced: string[] } {
  if (current && isValidPuzzle(current)) {
    const words = entries.map(e => ({ answer: normalizeAnswer(e.answer), clue: e.clue.trim() })).filter(e => e.answer.length >= 2 && e.clue);
    const old = [...current.across, ...current.down].map(c => c.answer);
    const same = words.length === old.length && [...words.map(w => w.answer)].sort().join('|') === [...old].sort().join('|');
    if (same) {
      const clues = new Map<string, string[]>();
      for (const w of words) clues.set(w.answer, [...(clues.get(w.answer) || []), w.clue]);
      const next = (c: CrosswordClue) => ({ ...c, clue: clues.get(c.answer)?.shift() ?? c.clue });
      return { puzzle: { grid: current.grid, across: current.across.map(next), down: current.down.map(next) }, unplaced: [] };
    }
  }
  return buildCrossword(entries);
}

export function buildCrossword(entries: WordEntry[]): { puzzle: PuzzleData | null; unplaced: string[] } {
  const words = entries
    .map(e => ({ answer: normalizeAnswer(e.answer), clue: e.clue.trim() }))
    .filter(e => e.answer.length >= 2 && e.clue)
    .sort((a, b) => b.answer.length - a.answer.length);

  if (words.length === 0) return { puzzle: null, unplaced: [] };

  const letters = new Map<string, string>();
  const dirs = new Map<string, Set<Direction>>();
  const placed: Placed[] = [];

  const put = (w: { answer: string; clue: string }, row: number, col: number, direction: Direction) => {
    for (let i = 0; i < w.answer.length; i++) {
      const r = direction === 'down' ? row + i : row;
      const c = direction === 'across' ? col + i : col;
      letters.set(key(r, c), w.answer[i]);
      if (!dirs.has(key(r, c))) dirs.set(key(r, c), new Set());
      dirs.get(key(r, c))!.add(direction);
    }
    placed.push({ ...w, row, col, direction });
  };

  /** Returns the number of crossings, or -1 if the word cannot go here. */
  const fit = (answer: string, row: number, col: number, direction: Direction) => {
    const dr = direction === 'down' ? 1 : 0;
    const dc = direction === 'across' ? 1 : 0;
    if (letters.has(key(row - dr, col - dc))) return -1;
    if (letters.has(key(row + dr * answer.length, col + dc * answer.length))) return -1;
    let crossings = 0;
    for (let i = 0; i < answer.length; i++) {
      const r = row + dr * i;
      const c = col + dc * i;
      const existing = letters.get(key(r, c));
      if (existing) {
        if (existing !== answer[i] || dirs.get(key(r, c))!.has(direction)) return -1;
        crossings++;
      } else if (letters.has(key(r + dc, c + dr)) || letters.has(key(r - dc, c - dr))) {
        // A new letter may not sit right beside another word running the same way.
        return -1;
      }
    }
    return crossings;
  };

  const bounds = () => {
    let minR = Infinity, maxR = -Infinity, minC = Infinity, maxC = -Infinity;
    letters.forEach((_, k) => {
      const [r, c] = k.split(',').map(Number);
      minR = Math.min(minR, r); maxR = Math.max(maxR, r);
      minC = Math.min(minC, c); maxC = Math.max(maxC, c);
    });
    return { minR, maxR, minC, maxC };
  };

  put(words[0], 0, 0, 'across');
  let pending = words.slice(1);

  // A word that cannot cross anything yet may fit once later words are down, so try twice.
  for (let pass = 0; pass < 2 && pending.length; pass++) {
    const still: typeof pending = [];
    for (const w of pending) {
      let best: { row: number; col: number; direction: Direction; score: number } | null = null;
      for (const p of placed) {
        for (let i = 0; i < p.answer.length; i++) {
          for (let j = 0; j < w.answer.length; j++) {
            if (p.answer[i] !== w.answer[j]) continue;
            const direction: Direction = p.direction === 'across' ? 'down' : 'across';
            const crossR = p.direction === 'down' ? p.row + i : p.row;
            const crossC = p.direction === 'across' ? p.col + i : p.col;
            const row = direction === 'down' ? crossR - j : crossR;
            const col = direction === 'across' ? crossC - j : crossC;
            const crossings = fit(w.answer, row, col, direction);
            if (crossings < 1) continue;
            const b = bounds();
            const endR = direction === 'down' ? row + w.answer.length - 1 : row;
            const endC = direction === 'across' ? col + w.answer.length - 1 : col;
            const area =
              (Math.max(b.maxR, endR) - Math.min(b.minR, row) + 1) * (Math.max(b.maxC, endC) - Math.min(b.minC, col) + 1);
            const score = crossings * 1000 - area;
            if (!best || score > best.score) best = { row, col, direction, score };
          }
        }
      }
      if (best) put(w, best.row, best.col, best.direction);
      else still.push(w);
    }
    pending = still;
  }

  const { minR, maxR, minC, maxC } = bounds();
  const grid: string[][] = Array.from({ length: maxR - minR + 1 }, () => Array(maxC - minC + 1).fill(''));
  letters.forEach((letter, k) => {
    const [r, c] = k.split(',').map(Number);
    grid[r - minR][c - minC] = letter;
  });

  // Number clues in reading order; an across and a down word starting on one square share its number.
  const starts = placed
    .map(p => ({ ...p, row: p.row - minR, col: p.col - minC }))
    .sort((a, b) => a.row - b.row || a.col - b.col);
  const numbers = new Map<string, number>();
  const across: CrosswordClue[] = [];
  const down: CrosswordClue[] = [];
  for (const p of starts) {
    const k = key(p.row, p.col);
    if (!numbers.has(k)) numbers.set(k, numbers.size + 1);
    const clue: CrosswordClue = { ...p, number: numbers.get(k)! };
    (p.direction === 'across' ? across : down).push(clue);
  }

  return { puzzle: { across, down, grid }, unplaced: pending.map(w => w.answer) };
}

/** Recovers the word list from a saved puzzle so the admin can edit it. */
export const entriesFromPuzzle = (puzzle: PuzzleData): WordEntry[] =>
  [...puzzle.across, ...puzzle.down]
    .sort((a, b) => a.number - b.number)
    .map(c => ({ answer: c.answer, clue: c.clue }));

export function isValidPuzzle(value: unknown): value is PuzzleData {
  const p = value as PuzzleData;
  return !!p && Array.isArray(p.grid) && Array.isArray(p.across) && Array.isArray(p.down);
}

// ───────────── Playing and marking ─────────────

/** A clue as members see it: where it starts and how long it is, never the answer. */
export interface PublicClue {
  number: number;
  clue: string;
  length: number;
  row: number;
  col: number;
  direction: Direction;
}

/** The puzzle as sent to members' phones: which squares exist and the clues, with no letters. */
export interface PublicPuzzle {
  cells: boolean[][];
  across: PublicClue[];
  down: PublicClue[];
}

const publicClue = (c: CrosswordClue): PublicClue => ({
  number: c.number,
  clue: c.clue,
  length: c.answer.length,
  row: c.row,
  col: c.col,
  direction: c.direction,
});

export function publicPuzzle(puzzle: PuzzleData): PublicPuzzle {
  return {
    cells: puzzle.grid.map(row => row.map(letter => Boolean(letter))),
    across: puzzle.across.map(publicClue),
    down: puzzle.down.map(publicClue),
  };
}

/** A member's letters, keyed "row-col". */
export type CrosswordLetters = Record<string, string>;

/** Keeps only single capital letters in squares the puzzle has. */
export function cleanLetters(puzzle: PuzzleData, letters: unknown): CrosswordLetters {
  const clean: CrosswordLetters = {};
  if (!letters || typeof letters !== 'object') return clean;
  for (const [k, v] of Object.entries(letters as Record<string, unknown>)) {
    const m = /^(\d+)-(\d+)$/.exec(k);
    const letter = String(v ?? '').toUpperCase();
    if (!m || !/^[A-Z]$/.test(letter)) continue;
    if (puzzle.grid[Number(m[1])]?.[Number(m[2])]) clean[k] = letter;
  }
  return clean;
}

/** True when every square of the puzzle holds the right letter. */
export function crosswordAllCorrect(puzzle: PuzzleData, letters: CrosswordLetters): boolean {
  return puzzle.grid.every((row, r) => row.every((letter, c) => !letter || letters[`${r}-${c}`] === letter));
}

/** The crossword's marks: 1 for every word whose squares are all right. */
export function crosswordWordsRight(puzzle: PuzzleData, letters: CrosswordLetters): number {
  return [...puzzle.across, ...puzzle.down].filter(clue =>
    Array.from(clue.answer).every((ch, i) => letters[clue.direction === 'down' ? `${clue.row + i}-${clue.col}` : `${clue.row}-${clue.col + i}`] === ch)
  ).length;
}

/** True when every clue's squares spell its answer. Puzzles made by buildCrossword always do. */
export function puzzleMatchesClues(puzzle: PuzzleData): boolean {
  return [...puzzle.across, ...puzzle.down].every(clue =>
    Array.from(clue.answer).every((ch, i) => {
      const r = clue.direction === 'down' ? clue.row + i : clue.row;
      const c = clue.direction === 'across' ? clue.col + i : clue.col;
      return puzzle.grid[r]?.[c] === ch;
    })
  );
}

/** The sample crossword new databases start with, for Quiz 1. Every word interlocks. */
export const SAMPLE_CROSSWORD: WordEntry[] = [
  { clue: 'The mountain of God where Moses saw the burning bush', answer: 'HOREB' },
  { clue: 'Moses\' brother who spoke for him', answer: 'AARON' },
  { clue: 'The river that turned to blood', answer: 'NILE' },
  { clue: 'God said "I ___ WHO I AM"', answer: 'AM' },
  { clue: 'Moses\' sister who watched over him', answer: 'MIRIAM' },
];

/** A crossword for Quiz 3 (Exodus 9-12). */
export const QUIZ3_CROSSWORD: WordEntry[] = [
  { answer: 'FIRSTBORN', clue: 'At midnight the LORD struck down every ___ in the land of Egypt (Exodus 12:29)' },
  { answer: 'DARKNESS', clue: 'The ninth plague: thick ___ over all Egypt for three days (Exodus 10:22)' },
  { answer: 'PASSOVER', clue: '"It is the LORD\'s ___" (Exodus 12:11)' },
  { answer: 'LOCUSTS', clue: 'The eighth plague, brought by an east wind (Exodus 10:13)' },
  { answer: 'HYSSOP', clue: 'Plant dipped in the blood to strike the lintel and doorposts (Exodus 12:22)' },
  { answer: 'GOSHEN', clue: 'The only land where there was no hail (Exodus 9:26)' },
  { answer: 'SUCCOTH', clue: 'The Israelites journeyed from Rameses to ___ (Exodus 12:37)' },
  { answer: 'BLOOD', clue: 'Put on the doorposts as a sign, so the LORD would pass over (Exodus 12:13)' },
  { answer: 'BOILS', clue: 'Sores that broke out on people and animals from the soot of the furnace (Exodus 9:10)' },
  { answer: 'LAMB', clue: 'Each household took one, without blemish, on the tenth day (Exodus 12:3-5)' },
  { answer: 'HAIL', clue: 'The seventh plague, with fire running along the ground (Exodus 9:23)' },
];

/** A crossword for the practice quiz (Exodus 1-4, NIV wording). */
export const PRACTICE_CROSSWORD: WordEntry[] = [
  { answer: 'MIDWIVES', clue: 'The Hebrew ___ feared God and let the baby boys live (Exodus 1:17)' },
  { answer: 'SANDALS', clue: '"Take off your ___, for the place where you are standing is holy ground" (Exodus 3:5)' },
  { answer: 'BASKET', clue: 'Moses\' mother put him in a papyrus ___ among the reeds (Exodus 2:3)' },
  { answer: 'MIDIAN', clue: 'Moses fled from Pharaoh to live here (Exodus 2:15)' },
  { answer: 'STAFF', clue: '"Take this ___ in your hand so you can perform the signs with it" (Exodus 4:17)' },
  { answer: 'PITHOM', clue: 'One of the two store cities the Israelites built for Pharaoh, with Rameses (Exodus 1:11)' },
  { answer: 'ZIPPORAH', clue: 'The daughter of the priest of Midian whom Moses married (Exodus 2:21)' },
  { answer: 'HOREB', clue: 'The mountain of God, where Moses saw the burning bush (Exodus 3:1)' },
  { answer: 'SNAKE', clue: 'Moses ran from it after he threw his staff on the ground (Exodus 4:3)' },
  { answer: 'AARON', clue: 'Moses\' brother, the Levite, who would speak to the people for him (Exodus 4:14-16)' },
];

/** A crossword for Quiz 4 (Exodus 13-16). */
export const QUIZ4_CROSSWORD: WordEntry[] = [
  { answer: 'CORIANDER', clue: 'Manna was like ___ seed, white (Exodus 16:31)' },
  { answer: 'CHARIOTS', clue: 'Pharaoh took six hundred chosen ___ to pursue Israel (Exodus 14:7)' },
  { answer: 'SABBATH', clue: 'No manna fell on the seventh day, a ___ to the LORD (Exodus 16:25-26)' },
  { answer: 'PILLAR', clue: 'A ___ of cloud by day and of fire by night (Exodus 13:21)' },
  { answer: 'JOSEPH', clue: 'Moses took the bones of ___ with him (Exodus 13:19)' },
  { answer: 'MIRIAM', clue: 'The prophetess who took a tambourine and led the women in song (Exodus 15:20)' },
  { answer: 'MARAH', clue: 'Place where the water was too bitter to drink (Exodus 15:23)' },
  { answer: 'MANNA', clue: 'Bread from heaven that Israel gathered each morning (Exodus 16:31)' },
  { answer: 'ELIM', clue: 'Camp with twelve springs and seventy palm trees (Exodus 15:27)' },
  { answer: 'OMER', clue: 'Measure of manna to gather for each person (Exodus 16:16)' },
];

/** A crossword for Quiz 5 (Exodus 17-20). */
export const QUIZ5_CROSSWORD: WordEntry[] = [
  { answer: 'ZIPPORAH', clue: 'Moses\' wife, brought back to him by her father (Exodus 18:2)' },
  { answer: 'TRUMPET', clue: 'A very loud ___ blast came from the thick cloud on the mountain (Exodus 19:16)' },
  { answer: 'GERSHOM', clue: 'Moses\' son, named because "I have been a sojourner in a foreign land" (Exodus 18:3)' },
  { answer: 'MERIBAH', clue: 'Massah and ___, where Israel tested the LORD (Exodus 17:7)' },
  { answer: 'AMALEK', clue: 'Came and fought with Israel at Rephidim (Exodus 17:8)' },
  { answer: 'JOSHUA', clue: 'Chose men and fought the battle while Moses stood on the hill (Exodus 17:9-10)' },
  { answer: 'JETHRO', clue: 'Priest of Midian, Moses\' father-in-law, who advised him to appoint judges (Exodus 18:1, 18:21)' },
  { answer: 'EAGLES', clue: '"I bore you on ___\' wings and brought you to myself" (Exodus 19:4)' },
  { answer: 'SINAI', clue: 'The mountain where the LORD came down in fire (Exodus 19:18)' },
  { answer: 'COVET', clue: 'The tenth commandment: you shall not ___ (Exodus 20:17)' },
  { answer: 'ROCK', clue: 'Moses struck it at Horeb and water came out (Exodus 17:6)' },
  { answer: 'HUR', clue: 'He and Aaron held up Moses\' hands (Exodus 17:12)' },
];
