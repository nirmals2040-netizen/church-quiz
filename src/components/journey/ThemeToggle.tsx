'use client';

import { useTheme } from './useTheme';

export function ThemeToggle() {
  const { isNight, toggle } = useTheme();

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isNight ? 'Switch to day: pillar of cloud' : 'Switch to night: pillar of fire'}
      title={isNight ? 'By night, a pillar of fire. Tap for day.' : 'By day, a pillar of cloud. Tap for night.'}
      className="group relative flex h-10 w-[4.5rem] shrink-0 items-center rounded-full border border-white/30 bg-gradient-to-r from-sky-300 to-amber-100 p-1 shadow-inner transition-colors duration-700 dark:border-orange-400/40 dark:from-indigo-950 dark:to-slate-900"
    >
      <span className="absolute left-2 text-xs opacity-0 transition dark:opacity-80">✦</span>
      <span className="absolute right-2.5 top-1.5 text-[10px] opacity-0 transition dark:opacity-60">✦</span>
      <span
        className={`relative flex h-8 w-8 items-center justify-center rounded-full shadow-md transition-all duration-700 ${
          isNight ? 'translate-x-8 bg-gradient-to-b from-yellow-200 via-orange-400 to-red-600' : 'translate-x-0 bg-white'
        }`}
      >
        {isNight ? (
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
            <path d="M12 2c1 4 5 5.5 5 10.5A5 5 0 0 1 7 12.5C7 9.5 9 8.5 9.5 6c1 1.5 1.5 2.5 1.5 4 1-2 1-5 1-8Z" fill="#fff7d1" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
            <path d="M7 18h10a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.3A3.4 3.4 0 0 0 7 18Z" fill="#9fb3c8" />
          </svg>
        )}
      </span>
    </button>
  );
}
