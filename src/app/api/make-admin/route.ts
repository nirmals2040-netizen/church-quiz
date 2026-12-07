import { NextRequest, NextResponse } from 'next/server';
import { getDb, initDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const email = searchParams.get('email');
  const secret = searchParams.get('secret');

  // Simple security check - change this secret!
  if (secret !== 'church-admin-2024') {
    return NextResponse.json({ error: 'Invalid secret' }, { status: 403 });
  }

  if (!email) {
    return NextResponse.json({ error: 'Email is required' }, { status: 400 });
  }

  try {
    await initDb();
    const db = getDb();

    // Check if user exists
    const user = await db.execute({
      sql: 'SELECT id, name, email FROM users WHERE email = ?',
      args: [email],
    });

    if (user.rows.length === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Make user admin
    await db.execute({
      sql: 'UPDATE users SET is_admin = 1 WHERE email = ?',
      args: [email],
    });

    return NextResponse.json({ 
      success: true, 
      message: `User ${email} is now an admin!`,
      user: user.rows[0]
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to make admin' }, { status: 500 });
  }
}
