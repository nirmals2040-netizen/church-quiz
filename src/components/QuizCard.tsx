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
  return (
    <article
      className={`relative min-h-[480px] overflow-hidden rounded-[28px] border-4 transition-all duration-500 hover:-translate-y-1 hover:shadow-2xl
        ${isSubmitted ? 'border-gold/70 shadow-[0_18px_35px_rgba(184,134,11,0.25)]' : 'border-stone-700 shadow-[0_18px_35px_rgba(28,25,23,0.35)]'}
        ${isUnlocked
          ? 'bg-gradient-to-b from-stone-800 via-stone-900 to-stone-950'
          : 'bg-gradient-to-b from-[#231d18] via-[#30241d] to-[#1d1916]'}`}
    >
      <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 20% 20%, #8b6914 0, transparent 25%), radial-gradient(circle at 80% 70%, #2e7d32 0, transparent 22%)' }} />

      <div className="absolute left-4 right-4 top-4 flex justify-between text-3xl text-stone-500/60">
        <span>⚿</span>
        <span>✦</span>
      </div>

      <div className="relative z-10 flex min-h-[480px] flex-col items-center px-6 py-8 text-center text-parchment">
        {!isUnlocked ? (
          <>
            <div className="mt-2 h-24 w-24 animate-pulse text-6xl drop-shadow-[0_8px_12px_rgba(0,0,0,0.8)]">🔒</div>

            <div className="my-4 h-px w-[70%] bg-gradient-to-r from-transparent via-gold/70 to-transparent" />

            <h3 className="font-display text-4xl font-bold text-white drop-shadow-lg">Sealed Scroll</h3>

            <div className="my-6 flex w-full items-center gap-3">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/60" />
              <span className="text-xl text-gold">⚔</span>
              <div className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/60" />
            </div>

            <p className="text-xl italic text-parchment/80">Complete the previous quest</p>
            <p className="mt-2 text-base text-parchment/40">to break the seal</p>

            <div className="mt-auto mb-4 h-8 w-16 rounded-t-lg bg-gradient-to-b from-amber-100 to-amber-700 shadow-[0_8px_18px_rgba(184,134,11,0.35)]" />

            <div className="w-full border-t border-gold/20 pt-5">
              <p className="text-base text-parchment/50">📖 {passageRef}</p>
            </div>

            <div className="absolute bottom-5 left-0 right-0 text-gold/70">✦</div>
          </>
        ) : (
          <>
            <div className="mt-2 text-7xl drop-shadow-[0_8px_12px_rgba(0,0,0,0.7)]">
              {isSubmitted ? '🏆' : '🪨'}
            </div>

            <div className="my-5 h-px w-[70%] bg-gradient-to-r from-transparent via-gold/70 to-transparent" />

            <h3 className="font-display text-3xl font-bold text-white">{title}</h3>

            <div className="my-5 flex w-full items-center gap-3">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/60" />
              <span className="text-xl text-gold">{isSubmitted ? '✓' : '⚔'}</span>
              <div className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/60" />
            </div>

            <p className="text-lg italic text-parchment/80">📖 {passageRef}</p>

            {isSubmitted && (
              <p className="mt-4 rounded-full border border-gold/40 bg-gold/10 px-4 py-2 text-sm font-bold text-gold">
                🔥 {score} pts
              </p>
            )}

            <div className="mt-auto grid w-full grid-cols-1 gap-2">
              <Link
                href={`/quiz/${id}`}
                className="btn-primary w-full text-center text-sm !px-3 !py-3"
              >
                {isSubmitted ? '📖 Review Quiz' : '🔥 Begin Quest'}
              </Link>
              <Link
                href={`/quiz/${id}/learnings`}
                className="rounded-lg border-2 border-burning-orange bg-burning-orange/10 px-3 py-3 text-center text-sm font-bold text-burning-orange transition hover:bg-burning-orange/20"
              >
                📜 Share Learning
              </Link>
              <Link
                href={`/quiz/${id}/crossword`}
                className="rounded-lg border-2 border-sea-light bg-sea-blue/10 px-3 py-3 text-center text-sm font-bold text-sea-light transition hover:bg-sea-blue/20"
              >
                🧩 Sacred Puzzle
              </Link>
            </div>

            <div className="absolute bottom-5 left-0 right-0 text-gold/70">✦</div>
          </>
        )}
      </div>

      <div className="absolute bottom-4 left-4 right-4 flex justify-between text-2xl text-stone-500/50">
        <span>⚿</span>
        <span>⚿</span>
      </div>
    </article>
  );
}


