const { createClient } = require('@libsql/client');
const path = require('path');

async function makeAdmin() {
  const email = process.argv[2];
  
  if (!email) {
    console.error('Usage: node scripts/make-admin.js <email>');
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
      sql: 'UPDATE users SET is_admin = 1 WHERE email = ?',
      args: [email],
    });

    if (result.rowsAffected === 0) {
      console.error(`User with email "${email}" not found.`);
      process.exit(1);
    }

    console.log(`✅ User "${email}" is now an admin!`);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }

  await db.close();
}

makeAdmin();
