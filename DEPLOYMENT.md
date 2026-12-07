# Deployment Guide for Church Quiz App

## Quick Deploy to Vercel (Recommended)

### Step 1: Set Up Turso Database

1. **Install Turso CLI:**
   ```bash
   npm install -g @turso/cli
   ```

2. **Login to Turso:**
   ```bash
   turso auth login
   ```

3. **Create a database:**
   ```bash
   turso db create church-quiz-db
   ```

4. **Get your database URL:**
   ```bash
   turso db show church-quiz-db --url
   ```
   Copy this URL - you'll need it for Vercel.

5. **Create an auth token:**
   ```bash
   turso db tokens create church-quiz-db
   ```
   Copy this token - you'll need it for Vercel.

### Step 2: Deploy to Vercel

1. **Push your code to GitHub** (if not already done)

2. **Go to [vercel.com](https://vercel.com) and import your repository**

3. **Configure environment variables** in Vercel project settings:
   - `TURSO_DATABASE_URL` = Your Turso database URL
   - `TURSO_AUTH_TOKEN` = Your Turso auth token
   - `JWT_SECRET` = Generate a random secret: `openssl rand -base64 32`

4. **Deploy!** Vercel will automatically build and deploy your app.

### Step 3: Initialize the Database

After deployment, visit your site once. The database will auto-initialize with:
- 7 default teams
- 5 quizzes with sample questions
- 1 crossword puzzle

### Step 4: Create Admin User

1. Register a user on your deployed site
2. Run this command locally (with your Turso credentials):
   ```bash
   TURSO_DATABASE_URL=your-url TURSO_AUTH_TOKEN=your-token node scripts/make-admin.js your-email@example.com
   ```
   
   Or connect to your Turso database directly:
   ```bash
   turso db shell church-quiz-db
   UPDATE users SET is_admin = 1 WHERE email = 'your-email@example.com';
   ```

## Local Development

```bash
# Install dependencies
npm install

# Set up environment
cp .env.example .env.local
# Edit .env.local with your settings

# Run development server
npm run dev

# Open http://localhost:3000
```

## Environment Variables

### Required:
- `JWT_SECRET` - Random string for JWT signing (use `openssl rand -base64 32`)

### Optional:
- `TURSO_DATABASE_URL` - Defaults to `file:local.db` for local development
- `TURSO_AUTH_TOKEN` - Required for Turso cloud database

## Database Management

### View Data (Turso)
```bash
turso db shell church-quiz-db
.tables
SELECT * FROM teams;
SELECT * FROM quizzes;
```

### Reset Database
```bash
# Delete local database
rm local.db

# Or for Turso
turso db destroy church-quiz-db
turso db create church-quiz-db
```

### Backup Database
```bash
# Local
cp local.db local.db.backup

# Turso
turso db shell church-quiz-db ".dump" > backup.sql
```

## Troubleshooting

### Database not initializing
- Check that `TURSO_DATABASE_URL` is set correctly
- For local: ensure write permissions on `local.db`
- Visit the site once to trigger initialization

### Users can't register
- Verify teams exist: `SELECT * FROM teams;`
- Check email uniqueness in users table

### Admin can't access panel
- Verify `is_admin = 1` in users table
- Run: `UPDATE users SET is_admin = 1 WHERE email = 'your-email@example.com';`

### Build fails on Vercel
- Check all environment variables are set
- Verify Node.js version (use 18+)
- Check build logs in Vercel dashboard

## Performance Tips

### For 200+ users:
1. **Use Turso Cloud** (not local SQLite)
2. **Enable Vercel Edge caching** for static pages
3. **Monitor database connections** in Turso dashboard
4. **Consider read replicas** if needed

### Database Optimization:
```sql
-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_users_team ON users(team_id);
CREATE INDEX IF NOT EXISTS idx_submissions_user ON quiz_submissions(user_id);
CREATE INDEX IF NOT EXISTS idx_submissions_quiz ON quiz_submissions(quiz_id);
CREATE INDEX IF NOT EXISTS idx_learnings_quiz ON learnings(quiz_id);
```

## Security Checklist

- [ ] Change `JWT_SECRET` to a strong random value
- [ ] Use HTTPS (automatic on Vercel)
- [ ] Set up proper CORS if needed
- [ ] Regular database backups
- [ ] Monitor for suspicious activity
- [ ] Keep dependencies updated: `npm audit`

## Scaling

### Current Capacity:
- **Local SQLite**: Good for testing, not for production
- **Turso Free Tier**: Up to 500M row reads/month, 1GB storage
- **Turso Pro**: Unlimited reads, 10GB storage, read replicas

### If you outgrow Turso:
- Consider PlanetScale (MySQL-compatible)
- Or PostgreSQL with Supabase/Neon
- The code is designed to be database-agnostic (uses SQL)

## Support

For issues:
1. Check the README.md
2. Review error logs in Vercel dashboard
3. Check Turso dashboard for database issues
4. Verify environment variables are set correctly

---

**Your church quiz app is ready to deploy! 🎉**
