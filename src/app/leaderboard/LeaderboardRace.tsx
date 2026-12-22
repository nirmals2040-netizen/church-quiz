'use client';

import { motion } from 'framer-motion';
import type { PublicStanding } from '@/lib/standings';

const fmt = (n: number) => String(Math.round(n * 100) / 100);
const MEDALS = ['#f2c14e', '#c9ced6', '#cd8a4a'];

function Standard({ team, mine }: { team: PublicStanding; mine: boolean }) {
  return (
    <div className="relative flex flex-col items-center" title={team.score === null ? `${team.name}: rank ${team.rank}` : `${team.name}: ${fmt(team.score)}`}>
      <div className="relative flex items-start">
        {/* Pole */}
        <div className="h-14 w-1 rounded-full bg-gradient-to-b from-[#c9a15a] to-[#5b3a1e] shadow" />
        {/* Swallow-tailed banner in the team's colour (Numbers 2:2) */}
        <motion.div
          className="banner-wave -ml-px mt-0.5 flex h-9 w-12 items-center justify-center pr-2 font-display text-sm font-bold text-white shadow-md"
          style={{
            background: `linear-gradient(180deg, ${team.color}, ${team.color}cc)`,
            clipPath: 'polygon(0 0, 100% 0, 78% 50%, 100% 100%, 0 100%)',
          }}
        >
          {team.name.replace(/^Team\s+/i, '').charAt(0)}
        </motion.div>
        <span
          className="absolute -left-3 -top-3 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-stone-900 shadow"
          style={{ background: MEDALS[team.rank - 1] || '#efe3c6' }}
        >
          {team.rank}
        </span>
      </div>
      {mine && <span className="mt-0.5 rounded-full bg-gold px-1.5 text-[9px] font-bold uppercase tracking-wider text-stone-900">You</span>}
    </div>
  );
}

export function LeaderboardRace({
  teams,
  myTeamId,
  openQuizzes,
  practice = false,
}: {
  teams: PublicStanding[];
  myTeamId: number;
  openQuizzes: number;
  /** The practice leaderboard: same race and ranking, from the practice quiz alone. */
  practice?: boolean;
}) {
  const scoresShown = teams.every(t => t.score !== null);
  const leader = Math.max(...teams.map(t => t.score ?? 0), 0);
  const lastRank = Math.max(...teams.map(t => t.rank), 1);
  // The leading team stands at the foot of Sinai. With scores shown the others are placed in
  // proportion to their score; while scores are sealed, by rank alone, so distances give nothing away.
  const position = (team: PublicStanding) =>
    scoresShown
      ? leader <= 0
        ? 4
        : 4 + (Math.max(team.score ?? 0, 0) / leader) * 74
      : lastRank === 1
        ? 4
        : 4 + ((lastRank - team.rank) / (lastRank - 1)) * 74;
  const byLane = [...teams].sort((a, b) => a.id - b.id);

  return (
    <section className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 text-center">
        {practice && <p className="chip-amber mb-2 text-sm">🧭 Practice · doesn&apos;t count for marks</p>}
        <h2 className="ink font-display text-3xl font-bold sm:text-4xl">{practice ? 'Practice Race' : 'The Race to Mount Sinai'}</h2>
        <p className="ink-soft mt-1 font-serif italic">
          &ldquo;Each man shall camp by his own standard, with the banners of their fathers&rsquo; houses.&rdquo; &mdash; Numbers 2:2
        </p>
      </div>

      {/* The race */}
      <div className="relative overflow-hidden rounded-3xl border border-desert/40 shadow-2xl dark:border-[#2d3768]">
        <div className="absolute inset-0 bg-gradient-to-b from-[#8cc3e6] via-[#e9dcc0] to-[#d9ae6d] transition-opacity duration-700 dark:opacity-0" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#060a1c] via-[#1a1d45] to-[#3a2f4a] opacity-0 transition-opacity duration-700 dark:opacity-100" />
        <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-700 dark:opacity-100">
          {Array.from({ length: 40 }, (_, i) => (
            <span key={i} className="star absolute h-0.5 w-0.5 rounded-full bg-white" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 23) % 30}%`, animationDelay: `${(i % 7) * 0.5}s` }} />
          ))}
        </div>

        {/* Egypt on the left, Sinai on the right */}
        <svg viewBox="0 0 1000 400" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          <path d="M 30 120 L 80 60 L 130 120 Z M 100 120 L 135 80 L 170 120 Z" className="fill-[#d7b277] transition-colors duration-700 dark:fill-[#4a3f5c]" />
          <path d="M 820 130 L 880 60 L 905 30 L 925 45 L 960 85 L 1000 110 L 1000 400 L 820 400 Z" className="fill-[#8a5a3c] transition-colors duration-700 dark:fill-[#3b2a3a]" />
          <circle cx="905" cy="28" r="18" className="fill-orange-500/0 transition-all duration-700 dark:fill-orange-500/60" />
        </svg>
        <div className="pointer-events-none absolute right-[6%] top-1 text-center text-[11px] font-bold uppercase tracking-widest text-white/90 drop-shadow">Mount Sinai</div>
        <div className="pointer-events-none absolute left-[3%] top-1 text-[11px] font-bold uppercase tracking-widest text-stone-700 drop-shadow dark:text-white/70">Egypt</div>

        <div className="relative space-y-1 px-3 pb-6 pt-24 sm:px-6">
          {byLane.map((team, lane) => (
            <div key={team.id} className="relative h-[74px]">
              {/* Track */}
              <div className="absolute inset-x-0 bottom-3 h-2.5 rounded-full bg-[#f3dfb3]/70 shadow-inner dark:bg-[#5a4b6e]/50" />
              <div className="absolute inset-x-2 bottom-[15px] border-t-2 border-dashed border-[#9c7744]/40 dark:border-white/15" />
              <motion.div
                className="absolute bottom-3 h-2.5 rounded-full"
                style={{ background: `linear-gradient(90deg, transparent, ${team.color})` }}
                initial={{ width: '0%' }}
                animate={{ width: `${position(team)}%` }}
                transition={{ duration: 1.6, delay: 0.2 + lane * 0.12, ease: 'easeOut' }}
              />
              <motion.div
                className="absolute bottom-4"
                initial={{ left: '2%' }}
                animate={{ left: `${position(team)}%` }}
                transition={{ duration: 1.6, delay: 0.2 + lane * 0.12, ease: [0.3, 1.2, 0.5, 1] }}
              >
                <div className="relative">
                  <Standard team={team} mine={team.id === myTeamId} />
                  {/* Name and score sit beside the flag, on whichever side has room. */}
                  <span
                    className={`absolute bottom-1 flex items-center gap-1.5 whitespace-nowrap rounded-full bg-black/55 py-0.5 text-[11px] font-bold text-white backdrop-blur ${
                      position(team) > 45 ? 'right-full mr-1.5 flex-row-reverse pl-1 pr-2.5' : 'left-full ml-1.5 pl-2.5 pr-1'
                    }`}
                  >
                    <span className="uppercase tracking-wide opacity-85">{team.name.replace(/^Team\s+/i, '')}</span>
                    <span className="rounded-full bg-white/90 px-1.5 text-stone-900">{team.score === null ? `#${team.rank}` : fmt(team.score)}</span>
                  </span>
                </div>
              </motion.div>
            </div>
          ))}
        </div>
      </div>

      {/* Rankings */}
      <ol className="mt-8 grid gap-3">
        {teams.map((team, i) => {
          const gap = team.score === null ? 0 : leader - team.score;
          const mine = team.id === myTeamId;
          const participation = team.members && openQuizzes ? Math.round((team.submissions / (team.members * openQuizzes)) * 100) : 0;
          return (
            <motion.li
              key={team.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 + i * 0.07 }}
              className={`surface flex min-w-0 items-center gap-3 !p-4 sm:gap-4 ${mine ? 'ring-2 ring-gold' : ''}`}
            >
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-xl font-bold text-stone-900 shadow"
                style={{ background: MEDALS[team.rank - 1] || 'transparent' }}
              >
                <span className={team.rank > 3 ? 'ink' : ''}>{team.rank}</span>
              </span>
              <span className="h-10 w-2 shrink-0 rounded-full" style={{ background: team.color }} />
              <div className="min-w-0 flex-1">
                <p className="ink break-words font-display text-lg font-bold leading-snug">
                  {team.name} {mine && <span className="chip-amber ml-1 inline-block align-middle">your team</span>}
                </p>
                <p className="ink-soft text-xs">
                  {team.members} member{team.members === 1 ? '' : 's'} · {team.submissions} quiz{team.submissions === 1 ? '' : 'zes'} taken
                  {openQuizzes > 0 && ` · ${participation}% participation`}
                </p>
              </div>
              {team.score !== null && (
                <div className="shrink-0 whitespace-nowrap text-right">
                  <p className="font-display text-2xl font-bold text-gold-dark dark:text-gold">{fmt(team.score)}</p>
                  <p className="ink-soft text-xs">{team.rank === 1 ? 'leading' : `${fmt(gap)} behind`}</p>
                </div>
              )}
            </motion.li>
          );
        })}
      </ol>
      <p className="ink-soft mt-4 text-center text-xs">
        {practice
          ? 'A practice run of the leaderboard, from the Practice Quiz and its crossword only. It is worked out the same way as the real one, but never counts for your team. '
          : 'Teams are ranked by the average total of all their members, counting every quiz and crossword. '}
        Members who haven&apos;t taken part yet count as 0, so every member matters.
      </p>
    </section>
  );
}
