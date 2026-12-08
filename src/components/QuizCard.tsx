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
    <div className={`relative overflow-hidden transition-all duration-500 hover:shadow-3xl hover:-translate-y-2 hover:rotate-1
      ${isSubmitted ? 'ring-4 ring-gold ring-opacity-50' : ''}
      ${isUnlocked ? 'card-parchment-scroll' : 'bg-gradient-to-br from-stone-700 via-stone-800 to-stone-900 border-4 border-stone-600 rounded-xl shadow-2xl p-6'}`}>

      {!isUnlocked && (
        <div className="relative z-10 flex items-center justify-center min-h-[200px]">
          <div className="text-center">
            <span className="text-6xl block animate-bounce" style={{ animationDuration: '3s' }}>🔒</span>
            <h3 className="text-2xl font-display font-bold text-stone-300 mt-4 mb-2">Sealed Scroll</h3>
            <p className="text-stone-400 text-sm italic">Complete the previous quest</p>
            <p className="text-stone-500 text-xs mt-1">to break the seal</p>
          </div>
        </div>
      )}

      {isUnlocked && (
        <div className="relative z-10 pt-4 pb-4">
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-2xl">📜</span>
                <h3 className="text-xl font-display font-bold text-stone-800">{title}</h3>
              </div>
              <p className="text-stone-600 text-sm italic ml-9">📖 {passageRef}</p>
            </div>
            {isSubmitted && (
              <span className="bg-gradient-to-r from-gold to-gold-dark text-stone-800 px-4 py-2 rounded-full text-sm font-bold shadow-lg">
                🔥 +{score} pts
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 my-4">
            <div className="flex-1 h-px bg-gradient-to-r from-transparent via-desert to-transparent" />
            <span className="text-desert">✦</span>
            <div className="flex-1 h-px bg-gradient-to-r from-transparent via-desert to-transparent" />
          </div>

          <div className="flex gap-2 flex-wrap">
            <Link
              href={`/quiz/${id}`}
              className={`px-4 py-2 rounded-lg font-bold text-sm transition-all transform hover:scale-105 ${
                isSubmitted
                  ? 'bg-sea-blue/10 text-sea-blue border-2 border-sea-blue hover:bg-sea-blue/20'
                  : 'btn-primary text-sm !px-4 !py-2'
              }`}
            >
              {isSubmitted ? '📖 Review Scroll' : '🔥 Begin Quest'}
            </Link>
            <Link
              href={`/quiz/${id}/learnings`}
              className="px-4 py-2 rounded-lg font-bold text-sm bg-burning-orange/10 text-burning-orange border-2 border-burning-orange hover:bg-burning-orange/20 transition-all"
            >
              ✉️ Team Wisdom
            </Link>
            <Link
              href={`/quiz/${id}/crossword`}
              className="px-4 py-2 rounded-lg font-bold text-sm bg-purple-500/10 text-purple-700 border-2 border-purple-500 hover:bg-purple-500/20 transition-all"
            >
              🧩 Sacred Puzzle
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}


