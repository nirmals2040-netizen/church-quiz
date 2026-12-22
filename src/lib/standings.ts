import type { Client } from '@libsql/client';
import { CROSSWORD_MARKS } from './scoring';

/** Quizzes that count: the practice quiz never adds to anyone's marks. */
export const COUNTED_QUIZ = 'quiz_id IN (SELECT id FROM quizzes WHERE is_practice = 0)';
/** The practice quiz alone, for its own separate leaderboard. */
export const PRACTICE_QUIZ = 'quiz_id IN (SELECT id FROM quizzes WHERE is_practice = 1)';

/** Each member's crossword marks: 10 for every submitted crossword with every square right. */
const crosswordTotals = (quizFilter: string) => `SELECT user_id, SUM(CASE WHEN submitted = 1 AND completed = 1 THEN ${CROSSWORD_MARKS} ELSE 0 END) AS total
  FROM crossword_progress WHERE ${quizFilter} GROUP BY user_id`;
export const CROSSWORD_TOTALS = crosswordTotals(COUNTED_QUIZ);

export interface TeamStanding {
  id: number;
  name: string;
  color: string;
  members: number;
  /** Average of every approved member's total (quizzes and crosswords); members yet to play count as 0. */
  score: number;
  submissions: number;
  rank: number;
}

/**
 * Team ranking. Admin accounts are left out so the person running the quiz does not pull their
 * team's average down. Ties share a rank.
 */
export async function getStandings(db: Client, scope: 'counted' | 'practice' = 'counted'): Promise<TeamStanding[]> {
  // The practice leaderboard is worked out exactly like the real one, from the practice quiz alone.
  const quizFilter = scope === 'practice' ? PRACTICE_QUIZ : COUNTED_QUIZ;
  const result = await db.execute(`
    SELECT t.id, t.name, t.color,
      COUNT(u.id) AS members,
      COALESCE(SUM(s.total), 0) + COALESCE(SUM(c.total), 0) AS total,
      COALESCE(SUM(s.count), 0) AS submissions
    FROM teams t
    LEFT JOIN users u ON u.team_id = t.id AND u.is_approved = 1 AND u.is_admin = 0
    LEFT JOIN (
      SELECT user_id, SUM(score) AS total, COUNT(*) AS count FROM quiz_submissions WHERE ${quizFilter} GROUP BY user_id
    ) s ON s.user_id = u.id
    LEFT JOIN (${crosswordTotals(quizFilter)}) c ON c.user_id = u.id
    GROUP BY t.id
  `);

  const teams = result.rows.map(row => {
    const members = Number(row.members);
    return {
      id: Number(row.id),
      name: String(row.name),
      color: String(row.color),
      members,
      score: members ? Math.round((Number(row.total) / members) * 100) / 100 : 0,
      submissions: Number(row.submissions),
      rank: 0,
    };
  });

  // Teams with the same score share a rank and are simply listed in alphabetical order.
  teams.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  teams.forEach((team, i) => {
    // Tied teams share a rank and the next team takes the very next number: 1, 2, 2, 2, 2, 3.
    team.rank = i === 0 ? 1 : team.score === teams[i - 1].score ? teams[i - 1].rank : teams[i - 1].rank + 1;
  });
  return teams;
}

/** What members may see of a team: the score only once the admin has revealed team scores. */
export type PublicStanding = Omit<TeamStanding, 'score'> & { score: number | null };

export function publicStandings(teams: TeamStanding[], scoresShown: boolean): PublicStanding[] {
  return teams.map(t => ({ ...t, score: scoresShown ? t.score : null }));
}

export function formatScore(score: number) {
  return String(Math.round(score * 100) / 100);
}
