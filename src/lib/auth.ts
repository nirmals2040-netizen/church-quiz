import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { getDb, initDb } from '@/lib/db';

const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'church-quiz-secret-key-change-in-production');

export type TeamRole = 'member' | 'captain' | 'vice-captain';

export interface SessionUser {
  id: number;
  name: string;
  username: string;
  team_id: number;
  team_name: string;
  is_admin: boolean;
  team_role: TeamRole;
}

/** The cookie only proves who someone is; everything else is read fresh from the database. */
export async function createToken(userId: number): Promise<string> {
  return new SignJWT({ id: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('7d')
    .sign(secret);
}

async function userIdFromToken(token: string): Promise<number | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    const id = Number(payload.id);
    return Number.isFinite(id) ? id : null;
  } catch {
    return null;
  }
}

export async function loadSessionUser(userId: number): Promise<SessionUser | null> {
  await initDb();
  const query = {
    sql: `SELECT u.id, u.name, u.username, u.team_id, u.is_admin, u.team_role, u.is_approved, t.name AS team_name
          FROM users u JOIN teams t ON t.id = u.team_id
          WHERE u.id = ?`,
    args: [userId],
  };
  // Every request looks the member up, so a momentary database hiccup while many people submit at
  // once must not read as "logged out": try a few times before giving up.
  let result;
  for (let attempt = 1; ; attempt++) {
    try {
      result = await getDb().execute(query);
      break;
    } catch (error) {
      if (attempt >= 4) throw error;
      await new Promise(resolve => setTimeout(resolve, 150 * attempt));
    }
  }
  const row = result.rows[0];
  // Deleted accounts and registrations still awaiting approval have no session.
  if (!row || Number(row.is_approved) !== 1) return null;
  return {
    id: Number(row.id),
    name: String(row.name),
    username: String(row.username),
    team_id: Number(row.team_id),
    team_name: String(row.team_name),
    is_admin: Number(row.is_admin) === 1,
    team_role: (String(row.team_role) as TeamRole) || 'member',
  };
}

export async function getSession(): Promise<SessionUser | null> {
  const token = cookies().get('quiz_session')?.value;
  if (!token) return null;
  const id = await userIdFromToken(token);
  if (id === null) return null;
  return loadSessionUser(id);
}

export async function requireAuth(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) {
    throw new Error('Unauthorized');
  }
  return session;
}

export async function requireAdmin(): Promise<SessionUser> {
  const session = await requireAuth();
  if (!session.is_admin) {
    throw new Error('Forbidden: Admin access required');
  }
  return session;
}

export const canSeeTeamProgress = (user: SessionUser) =>
  user.is_admin || user.team_role === 'captain' || user.team_role === 'vice-captain';
