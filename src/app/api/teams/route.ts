import { getDb, initDb } from '@/lib/db';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  await initDb();
  const db = getDb();
  
  const teams = await db.execute({
    sql: 'SELECT id, name, color FROM teams ORDER BY id',
    args: [],
  });

  return NextResponse.json({ teams: teams.rows });
}
