'use client';

import Link from 'next/link';
import { useState } from 'react';

interface QuizCardProps {
  id: number;
  title: string;
  passageRef: string;
  isUnlocked: boolean;
  isSubmitted: boolean;
  score?: number;
}

export function QuizCard({ id, title, passageRef, isUnlocked, isSubmitted, score }: QuizCardProps) {
  const [rockOpened, setRockOpened] = useState(isSubmitted);

  return (
    <div
      className={`relative overflow-hidden rounded-xl border-4 transition-all duration-500 hover:shadow-3xl hover:-translate-y-1
      ${isSubmitted ? 'ring-4 ring-gold/50 border-gold/60' : ''}
      ${isUnlocked ? 'card-parchment-scroll' : 'border-stone-600 bg-gradient-to-br from-stone-700 via-stone-800 to-stone-900 p-6'}`}
    >
      {!isUnlocked && (
        <div className="relative z-10 flex min-h-[220px] items-center justify-center">
          <div className="text-center">
            <div className="mb-4 flex items-end justify-center gap-1" aria-label="Locked stone tablets">
              <div className="flex h-20 w-16 items-center justify-center rounded-t-lg border-4 border-stone-500 bg-gradient-to-br from-stone-500 to-stone-700 shadow-xl rotate-[-4deg] sm:h-24 sm:w-20">
                <span className="text-2xl text-stone-300">Ⅰ</span>
              </div>
              <div className="flex h-20 w-16 items-center justify-center rounded-t-lg border-4 border-stone-500 bg-gradient-to-br from-stone-500 to-stone-700 shadow-xl rotate-[4deg] sm:h-24 sm:w-20">
                <span className="text-2xl text-stone-300">Ⅱ</span>
              </div>
            </div>
            <h3 className="mb-2 font-display text-xl font-bold text-stone-300 sm:text-2xl">Stone Tablets Sealed</h3>
            <p className="text-sm italic text-stone-400">Complete the previous checkpoint</p>
            <p className="mt-1 text-xs text-stone-500">to open the next chapter</p>
          </div>
        </div>
      )}

      {isUnlocked && (
        <div className="relative z-10">
          {!rockOpened ? (
            <button
              type="button"
              onClick={() => setRockOpened(true)}
              className="flex min-h-[220px] w-full flex-col items-center justify-center rounded-xl border-2 border-stone-400/40 bg-gradient-to-b from-stone-300/40 to-stone-500/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <span className="animate-pulse text-7xl drop-shadow-lg sm:text-8xl">🪨</span>
              <p className="mt-3 font-bold text-stone-700">Strike the Rock</p>
              <p className="text-sm text-stone-500">{title} • Exodus {passageRef}</p>
            </button>
          ) : (
            <div className="relative overflow-hidden rounded-xl border-2 border-desert/40 bg-gradient-to-br from-amber-50 via-parchment to-amber-100 p-4 shadow-inner sm:p-5">
              <div className="absolute inset-x-0 -top-2 h-3 animate-pulse rounded-full bg-gradient-to-r from-sea-blue/30 via-sea-light/60 to-sea-blue/30" />

              {isSubmitted && (
                <div className="mb-4 flex items-center justify-center gap-2 rounded-lg border border-gold/50 bg-gold/15 py-2 text-stone-800">
                  <span className="text-2xl">🙌</span>
                  <span className="font-bold">Checkpoint Complete</span>
                  <span className="text-2xl">🎺</span>
                </div>
              )}

              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-stone-800 sm:text-xl">{title}</h3>
                  <p className="text-sm italic text-stone-600">📖 Exodus {passageRef}</p>
                </div>
                {isSubmitted && (
                  <span className="shrink-0 rounded-full bg-gold px-3 py-1 text-xs font-bold text-stone-800 sm:text-sm">✓ Complete</span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Link href={`/quiz/${id}`} className="btn-primary text-center text-sm !px-3 !py-3">
                  🔥 {isSubmitted ? 'Review Quiz' : 'Begin Quiz'}
                </Link>
                <Link href={`/quiz/${id}/learnings`} className="rounded-lg border-2 border-burning-orange bg-burning-orange/10 px-3 py-3 text-center text-sm font-bold text-burning-orange transition hover:bg-burning-orange/20">
                  📜 Share Learning
                </Link>
                <Link href={`/quiz/${id}/crossword`} className="rounded-lg border-2 border-sea-blue bg-sea-blue/10 px-3 py-3 text-center text-sm font-bold text-sea-blue transition hover:bg-sea-blue/20">
                  🧩 Crossword
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}


