import type { Client } from '@libsql/client';

/** Site-wide switches the admin controls, stored in the settings table. */
export type SettingKey = 'team_scores_shown';

export async function getSetting(db: Client, key: SettingKey): Promise<boolean> {
  const row = (await db.execute({ sql: 'SELECT value FROM settings WHERE key = ?', args: [key] })).rows[0];
  return row ? String(row.value) === '1' : false;
}

export async function setSetting(db: Client, key: SettingKey, value: boolean) {
  await db.execute({
    sql: 'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    args: [key, value ? '1' : '0'],
  });
}
