# 🚀 Step-by-Step Deployment Guide (For Beginners)

Follow these steps EXACTLY. Don't skip any step!

---

## PART 1: Create a GitHub Account & Upload Your Code

### Step 1: Create GitHub Account
1. Go to https://github.com
2. Click "Sign up" (top right)
3. Enter your email, create a password, pick a username
4. Verify your email (check your inbox)

### Step 2: Create a New Repository
1. Click the "+" icon (top right) → "New repository"
2. Name it: `church-quiz`
3. Keep it "Public" or "Private" (your choice)
4. DO NOT check "Add a README" (we already have one)
5. Click "Create repository"

### Step 3: Upload Your Code to GitHub
1. On your repo page, click "uploading an existing file" link
2. **Drag ALL files from your project folder** into the upload area
   - This includes: package.json, src folder, scripts folder, etc.
   - Make sure you select everything!
3. Scroll down, click "Commit changes"
4. Wait for upload to finish

✅ **DONE!** Your code is now on GitHub.

---

## PART 2: Create a Free Database (Turso)

### Step 4: Create Turso Account
1. Go to https://turso.tech
2. Click "Sign up" (use your GitHub account - easiest!)
3. Verify your email

### Step 5: Install Turso CLI (Command Line Tool)
**On Windows:**
1. Open PowerShell (search "PowerShell" in Start menu)
2. Type this and press Enter:
   ```
   iwr https://get.turso.install.sh | iex
   ```
   (If that doesn't work, try: `winget install turso`)

**On Mac:**
1. Open Terminal app
2. Type:
   ```
   curl -sSfL https://get.turso.install.sh | sh
   ```

### Step 6: Login to Turso
In your terminal/PowerShell, type:
```
turso auth login
```
- It will open a browser window
- Click "Authorize"
- Go back to terminal - it should say "done"

### Step 7: Create Your Database
In terminal, type:
```
turso db create church-quiz-db
```
Wait for it to finish (takes 10 seconds).

### Step 8: Get Your Database URL
Type:
```
turso db show church-quiz-db --url
```
**COPY THIS URL** - you'll need it! It looks like:
`libsql://church-quiz-db-yourname.turso.io`

### Step 9: Get Your Database Token
Type:
```
turso db tokens create church-quiz-db
```
**COPY THIS TOKEN** - you'll need it! It's a long string of letters/numbers.

✅ **DONE!** You now have a free database.

---

## PART 3: Deploy to Vercel (Your Website!)

### Step 10: Create Vercel Account
1. Go to https://vercel.com
2. Click "Sign Up"
3. Click "Continue with GitHub" (easiest!)
4. Authorize Vercel to access your GitHub

### Step 11: Import Your Project
1. Click "Add New..." → "Project"
2. Find "church-quiz" in your repositories
3. Click "Import"
4. **Important:** Framework Preset should auto-detect "Next.js"
5. Leave all other settings as default
6. **BEFORE clicking Deploy**, scroll down to "Environment Variables"

### Step 12: Add Environment Variables
Click "+ Add" and add these 3 variables ONE BY ONE:

**Variable 1:**
- Name: `TURSO_DATABASE_URL`
- Value: (paste the URL you copied in Step 8)

**Variable 2:**
- Name: `TURSO_AUTH_TOKEN`
- Value: (paste the token you copied in Step 9)

**Variable 3:**
- Name: `JWT_SECRET`
- Value: `my-church-quiz-secret-key-2024-change-this`
  (or generate a random one at https://randomkeygen.com/)

### Step 13: Deploy!
1. Click "Deploy"
2. Wait 2-3 minutes
3. You'll see "Congratulations!" with confetti 🎉
4. **COPY YOUR WEBSITE URL** - it looks like:
   `church-quiz-abc123.vercel.app`

✅ **DONE!** Your website is LIVE!

---

## PART 4: Initialize & Set Up Admin

### Step 14: Visit Your Website
1. Open your website URL in a browser
2. The database will auto-create all teams and quizzes
3. You should see the Exodus Quiz landing page!

### Step 15: Register Yourself
1. Click "Register"
2. Fill in:
   - Your name
   - Your email
   - A password (remember it!)
   - Pick any team (you can change later)
3. Click "Register"

### Step 16: Make Yourself Admin
Go back to Turso terminal and type:
```
turso db shell church-quiz-db
```

You'll see a `turso>` prompt. Type:
```sql
UPDATE users SET is_admin = 1 WHERE email = 'your-email-here@example.com';
```
(Replace with YOUR email you used to register)

Press Enter. You should see: `(1) rows updated`

Type:
```
.exit
```

✅ **DONE!** You're now an admin!

### Step 17: Access Admin Panel
1. Go to your website
2. Refresh the page
3. Click "⚙️ Admin" in the top right
4. You're in! You can now:
   - Lock/unlock quizzes
   - Add questions
   - See all users
   - Reset scores

---

## PART 5: Share With Your Church!

### Step 18: Share the Link
Send your website URL to your church group:
- WhatsApp group
- Email
- Church announcement

**Tell them to:**
1. Click the link
2. Click "Register"
3. Pick their team
4. Start the quiz!

### Step 19: Run the Quiz Event
1. Before the event: Go to Admin → Unlock Quiz 1
2. During the event:
   - Everyone reads the passage
   - Everyone takes the quiz
   - Everyone writes learnings
   - Everyone does the crossword
3. Check the Leaderboard for live scores!
4. When ready: Unlock Quiz 2, repeat!

---

## 🆘 Troubleshooting

### "Page shows error"
- Wait 1 minute and refresh
- Check Vercel dashboard for deployment errors

### "Can't register"
- Make sure you visited the site once first (Step 14)
- Check that teams were created (use Turso shell: `SELECT * FROM teams;`)

### "I forgot my password"
- In Turso shell: `SELECT * FROM users;` to see your email
- You'll need to register again with a different email

### "Database not working"
- Check your 3 environment variables in Vercel settings
- Make sure you copied the URL and token correctly (no extra spaces!)

### "I want to change questions"
- Go to Admin panel
- Click on a quiz
- Click "+ Add Question"
- Type your question and options
- Check the boxes for correct answers
- Click Save

---

## 📋 Quick Reference

**Your website URL:** `https://church-quiz-xxxxx.vercel.app`
**Admin panel:** `https://church-quiz-xxxxx.vercel.app/admin`
**Leaderboard:** `https://church-quiz-xxxxx.vercel.app/leaderboard`

**Turso commands:**
- `turso db shell church-quiz-db` - Open database
- `SELECT * FROM teams;` - See all teams
- `SELECT * FROM users;` - See all users
- `.exit` - Close database

**Vercel:**
- Go to vercel.com → your project → Settings → Environment Variables to change settings

---

## 🎉 That's It!

You now have a fully working church quiz app! 

**Total cost: $0** (everything is free tier)
**Time to set up: 30-45 minutes**
**Can handle: 200+ users easily**

Good luck with your Exodus quiz! 📖✨
