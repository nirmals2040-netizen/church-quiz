const { createClient } = require('@libsql/client');
const path = require('path');

async function makeAdmin() {
  const login = (process.argv[2] || '').trim().toLowerCase();
  
  if (!login) {
    console.error('Usage: node scripts/make-admin.js <username>');
    process.exit(1);
  }

  const dbPath = process.env.TURSO_DATABASE_URL || 'file:local.db';
  const authToken = process.env.TURSO_AUTH_TOKEN || undefined;

  const db = createClient({
    url: dbPath,
    authToken,
  });

  try {
    const result = await db.execute({
      sql: 'UPDATE users SET is_admin = 1, is_approved = 1 WHERE username = ? OR lower(email) = ?',
      args: [login, login],
    });

    if (result.rowsAffected === 0) {
      console.error(`No user "${login}" found.`);
      process.exit(1);
    }

    console.log(`✅ "${login}" is now an admin!`);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }

  await db.close();
}

makeAdmin();
