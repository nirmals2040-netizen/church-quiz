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
            <div className="relative mb-5 flex items-end justify-center gap-2" aria-label="Locked stone tablets">
              <div className="flex h-20 w-16 items-center justify-center rounded-t-xl border-4 border-amber-700 bg-gradient-to-br from-emerald-700 via-stone-500 to-amber-800 shadow-[0_10px_20px_rgba(139,105,20,0.55)] rotate-[-5deg] sm:h-24 sm:w-20">
                <span className="font-display text-2xl text-parchment">Ⅰ</span>
              </div>
              <div className="absolute top-7 h-14 w-3 rounded-full border-2 border-gold-dark bg-gradient-to-b from-gold to-burning-orange shadow-lg" />
              <div className="flex h-20 w-16 items-center justify-center rounded-t-xl border-4 border-amber-700 bg-gradient-to-br from-sky-700 via-stone-500 to-amber-800 shadow-[0_10px_20px_rgba(139,105,20,0.55)] rotate-[5deg] sm:h-24 sm:w-20">
                <span className="font-display text-2xl text-parchment">Ⅱ</span>
              </div>
              <div className="absolute -bottom-3 rounded-full border-2 border-gold bg-burning-red px-3 py-1 text-xs font-bold text-white shadow-[0_4px_12px_rgba(211,47,47,0.5)]">⛓ SEALED ⛓</div>
              <div className="absolute -left-4 top-1 rotate-90 text-xl text-gold-dark">⛓</div>
              <div className="absolute -right-4 top-1 rotate-90 text-xl text-gold-dark">⛓</div>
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
              <div className="relative">
                <span className="animate-pulse text-7xl drop-shadow-[0_8px_8px_rgba(69,43,25,0.35)] sm:text-8xl">🪨</span>
                <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-2xl text-burning-red">⚡</span>
              </div>
              <p className="mt-3 font-bold text-burning-red">Strike the Rock</p>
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

              <div className="rock-water absolute inset-x-0 -top-5 h-12 overflow-hidden rounded-b-full bg-gradient-to-b from-sea-light via-sea-blue/70 to-transparent" />
              <div className="absolute left-1/2 top-0 h-12 w-2 -translate-x-1/2 rounded-b-full bg-gradient-to-b from-white via-sea-light to-sea-blue animate-pulse" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}


