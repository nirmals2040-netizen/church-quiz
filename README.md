# Church Quiz App - Exodus 1-20

A comprehensive quiz platform for your church to study Exodus chapters 1-20. Built with Next.js 14, Turso/libSQL, and deployed on Vercel.

## Features

✅ **5 Quizzes** covering Exodus 1-20 (4 chapters each)  
✅ **Multiple Choice Questions** with +4/-2 scoring  
✅ **Team System** - 7 teams with color coding  
✅ **Learnings Section** - Share insights with envelope UI  
✅ **Crossword Puzzles** - One per quiz  
✅ **Leaderboard** - Real-time team rankings  
✅ **Admin Panel** - Manage quizzes, users, and teams  
✅ **Beautiful UI** - Parchment/desert theme with animations  

## Quick Start (Local Development)

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up environment variables:**
   Create a `.env.local` file:
   ```env
   JWT_SECRET=your-secret-key-change-this
   TURSO_DATABASE_URL=file:local.db
   ```

3. **Run the development server:**
   ```bash
   npm run dev
   ```

4. **Open** [http://localhost:3000](http://localhost:3000)

5. **Create an admin user:**
   - Register a new user
   - Run the admin setup script:
     ```bash
     node scripts/make-admin.js your-username
     ```

## Deploy to Vercel

### Option 1: Turso Cloud Database (Recommended)

1. **Create a Turso database:**
   ```bash
   # Install Turso CLI
   npm install -g @turso/cli
   
   # Login
   turso auth login
   
   # Create database
   turso db create church-quiz-db
   
   # Get connection URL
   turso db show church-quiz-db --url
   
   # Create auth token
   turso db tokens create church-quiz-db
   ```

2. **Deploy to Vercel:**
   ```bash
   # Install Vercel CLI
   npm install -g vercel
   
   # Deploy
   vercel
   ```

3. **Set environment variables in Vercel:**
   - Go to your Vercel project settings
   - Add these environment variables:
     - `TURSO_DATABASE_URL` - Your Turso database URL
     - `TURSO_AUTH_TOKEN` - Your Turso auth token
     - `JWT_SECRET` - A random secret string (use `openssl rand -base64 32`)
     - `NTFY_TOPIC` - (optional) a long, private ntfy.sh topic name. Subscribe to it in the ntfy phone app to get a notification for each new registration.
     - `ADMIN_SECRET` - (optional) enables `/api/make-admin?username=...&secret=...`. Leave unset to keep that route off.

4. **Initialize the database:**
   After deployment, visit your site once to initialize the database (it auto-creates tables on first run).

### Option 2: Local SQLite (Simple but not scalable)

For testing only - not recommended for 200 users:

1. Deploy to Vercel with these env vars:
   - `TURSO_DATABASE_URL=file:local.db`
   - `JWT_SECRET=your-secret`

**Note:** This won't persist data across Vercel deployments. Use Turso for production.

## Database Setup

The database auto-initializes on first run with:
- 7 default teams (Moses, Aaron, Miriam, Joshua, Caleb, Bezalel, Deborah)
- 5 quizzes (Exodus 1-4, 5-8, 9-12, 13-16, 17-20)
- 10 sample questions for Quiz 1
- 1 sample crossword for Quiz 1

## Admin Panel

Access the admin panel at `/admin` (requires admin user):

**Features:**
- ✅ Lock/unlock quizzes
- ✅ Add/edit/delete questions
- ✅ View all users and their scores
- ✅ Reset user progress
- ✅ View team statistics

**To make a user admin:**
```bash
node scripts/make-admin.js username
```

## Customization

### Add Questions

Use the admin panel to add questions to each quiz. Questions support:
- Multiple choice (single or multiple correct answers)
- +4 points for correct, -2 for incorrect

### Add Crosswords

Crosswords are stored in the `crossword_puzzles` table as JSON. Structure:

```json
{
  "across": [
    { "clue": "Clue text", "answer": "ANSWER", "number": 1, "row": 0, "col": 0, "direction": "across" }
  ],
  "down": [
    { "clue": "Clue text", "answer": "ANSWER", "number": 2, "row": 0, "col": 2, "direction": "down" }
  ],
  "grid": [
    ["A", "N", "S", "W", "E", "R"]
  ]
}
```

### Customize Teams

Edit the `teams` table directly or modify the seed data in `src/lib/db.ts`.

### Bible Translation

The app uses passage summaries by default. To add full text:
1. Update the `passage_text` field in the `quizzes` table
2. Ensure you have proper permissions for the translation you use

## Scoring System

- **+4 points** for each correctly answered question (all correct options selected)
- **-2 points** for each incorrectly answered question (wrong options selected)
- Each quiz can be submitted only once per user
- Team score = sum of all team members' scores

## Tech Stack

- **Framework:** Next.js 14 (App Router)
- **Database:** Turso/libSQL (SQLite-compatible)
- **Authentication:** JWT with bcrypt
- **Styling:** Tailwind CSS
- **Animations:** Framer Motion
- **Deployment:** Vercel

## Troubleshooting

**Database not initializing:**
- Check that `TURSO_DATABASE_URL` is set correctly
- For local: ensure write permissions on `local.db`

**Users can't register:**
- Check that teams exist in the database
- Verify username uniqueness

**Admin can't access panel:**
- Run `node scripts/make-admin.js username`
- Check that `is_admin = 1` in the users table

## Support

For issues or questions, check the code comments or open an issue in your repository.

## License

Built for church use. Feel free to modify for your needs.

---

**Built with ❤️ for studying God's Word together**
