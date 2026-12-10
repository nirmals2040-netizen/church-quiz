import { NextRequest, NextResponse } from 'next/server';
import { getDb, initDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

/**
 * Emergency way to promote an account to admin: /api/make-admin?username=...&secret=...
 * Disabled unless the ADMIN_SECRET environment variable is set (use a long random value).
 */
export async function GET(request: NextRequest) {
  const expected = process.env.ADMIN_SECRET;
  if (!expected || expected.length < 12) {
    return NextResponse.json({ error: 'Disabled. Set ADMIN_SECRET (12+ characters) to enable.' }, { status: 404 });
  }

  const params = request.nextUrl.searchParams;
  const login = (params.get('username') || params.get('email') || '').trim().toLowerCase();
  if (params.get('secret') !== expected) {
    return NextResponse.json({ error: 'Invalid secret' }, { status: 403 });
  }
  if (!login) return NextResponse.json({ error: 'username is required' }, { status: 400 });

  try {
    await initDb();
    const db = getDb();
    const user = await db.execute({ sql: 'SELECT id, name, username FROM users WHERE username = ? OR lower(email) = ?', args: [login, login] });
    if (user.rows.length === 0) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    await db.execute({ sql: 'UPDATE users SET is_admin = 1, is_approved = 1 WHERE id = ?', args: [user.rows[0].id] });
    return NextResponse.json({ success: true, message: `@${user.rows[0].username} is now an admin` });
  } catch {
    return NextResponse.json({ error: 'Failed to make admin' }, { status: 500 });
  }
}
