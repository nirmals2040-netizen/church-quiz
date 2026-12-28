import { createClient, Client } from '@libsql/client';
import { rescoreQuiz } from './rescore';
import { type CrosswordClue, type PuzzleData, buildCrossword, cleanLetters, crosswordAllCorrect, crosswordWordsRight, entriesFromPuzzle, isValidPuzzle, puzzleMatchesClues, PRACTICE_CROSSWORD, QUIZ3_CROSSWORD, QUIZ4_CROSSWORD, QUIZ5_CROSSWORD, SAMPLE_CROSSWORD } from './crossword';

let db: Client | null = null;

export function getDb(): Client {
  if (!db) {
    const url = process.env.TURSO_DATABASE_URL || 'file:local.db';
    const authToken = process.env.TURSO_AUTH_TOKEN || '';
    
    db = createClient({
      url,
      authToken: authToken || undefined,
    });
  }
  return db;
}

/** Adds a column if the table lacks it. Returns true when the column was just added. */
async function addColumn(db: Client, table: string, column: string, definition: string): Promise<boolean> {
  const columns = await db.execute(`PRAGMA table_info(${table})`);
  if (columns.rows.some(c => c.name === column)) return false;
  try {
    await db.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    return true;
  } catch (err) {
    // Another server instance may have added it at the same moment.
    const again = await db.execute(`PRAGMA table_info(${table})`);
    if (again.rows.some(c => c.name === column)) return false;
    throw err;
  }
}

/**
 * Brings databases created by earlier versions up to date. Every step is safe to run again.
 * - users.username: sign-in name (accounts made with an email get the part before the @)
 * - users.is_approved: new registrations wait for the admin; existing accounts stay approved
 * - quizzes.marks_unlocked: members see their own marks only after the admin reveals them
 * - quiz_submissions.raw_score / time_penalty: score before and after the overtime penalty
 * - users.reset_requested_at: when a member last asked the admin for a new password
 * - settings: site-wide switches such as whether team scores are shown on the leaderboard
 * - login_attempts: wrong-password count per sign-in name, for the 15-minute lockout
 * - crossword_puzzles: a puzzle whose squares don't match its clues is laid out again from its words
 * - settings.marking_version: when the marking rules change, every saved quiz is re-marked once
 * - questions.kind: 'mcq' (options, accepted answers as sets of options) or 'blank' (fill in the
 *   blank, accepted answers as words); earlier questions are all multiple choice
 * - crossword_progress.submitted: missing from databases made by the first versions of the app;
 *   crosswords those versions marked complete count as submitted
 */
async function migrate(db: Client) {
  await addColumn(db, 'users', 'username', 'TEXT');
  await addColumn(db, 'users', 'is_approved', 'INTEGER NOT NULL DEFAULT 1');
  await addColumn(db, 'quizzes', 'marks_unlocked', 'INTEGER NOT NULL DEFAULT 0');
  await addColumn(db, 'quiz_submissions', 'raw_score', 'INTEGER');
  await addColumn(db, 'quiz_submissions', 'time_penalty', 'INTEGER NOT NULL DEFAULT 0');
  await addColumn(db, 'users', 'reset_requested_at', 'INTEGER');
  await db.execute('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  await db.execute(`
    CREATE TABLE IF NOT EXISTS login_attempts (
      login TEXT PRIMARY KEY,
      failures INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER NOT NULL DEFAULT 0
    )
  `);
  await addColumn(db, 'questions', 'kind', "TEXT NOT NULL DEFAULT 'mcq'");
  await addColumn(db, 'quizzes', 'is_practice', 'INTEGER NOT NULL DEFAULT 0');
  // A crossword's marks: how many of its words are fully right.
  await addColumn(db, 'crossword_progress', 'score', 'INTEGER NOT NULL DEFAULT 0');

  // When the marking rules change, re-mark every saved quiz once so old submissions follow them.
  const MARKING_VERSION = '3'; // 3: part marks (+1 per option) and +4 for any pick holding a whole answer with nothing wrong
  const marking = await db.execute("SELECT value FROM settings WHERE key = 'marking_version'");
  if (String(marking.rows[0]?.value ?? '') !== MARKING_VERSION) {
    const taken = await db.execute('SELECT DISTINCT quiz_id FROM quiz_submissions');
    for (const row of taken.rows) await rescoreQuiz(db, Number(row.quiz_id));
    await db.execute({
      sql: "INSERT INTO settings (key, value) VALUES ('marking_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      args: [MARKING_VERSION],
    });
  }

  // The sample crossword of the first versions had squares that didn't match its clues, so it could
  // never be solved. Lay out any such puzzle again from its words.
  for (const row of (await db.execute('SELECT quiz_id, puzzle_data FROM crossword_puzzles')).rows) {
    let puzzle: unknown = null;
    try {
      puzzle = JSON.parse(String(row.puzzle_data));
    } catch {
      continue;
    }
    if (!isValidPuzzle(puzzle) || puzzleMatchesClues(puzzle)) continue;
    let { puzzle: rebuilt, unplaced } = buildCrossword(entriesFromPuzzle(puzzle));
    // The old sample's BUSH crosses none of its other words; the new sample asks for HOREB instead.
    if (unplaced.length && puzzle.across.some(c => c.answer === 'BUSH' && /burning but not consumed/.test(c.clue))) {
      rebuilt = buildCrossword(SAMPLE_CROSSWORD).puzzle;
    }
    if (rebuilt) await db.execute({ sql: 'UPDATE crossword_puzzles SET puzzle_data = ? WHERE quiz_id = ?', args: [JSON.stringify(rebuilt), Number(row.quiz_id)] });
  }
  if (await addColumn(db, 'crossword_progress', 'submitted', 'INTEGER NOT NULL DEFAULT 0')) {
    await db.execute('UPDATE crossword_progress SET submitted = 1 WHERE completed = 1');
  }

  const missing = await db.execute('SELECT id, email, name FROM users WHERE username IS NULL OR username = \'\'');
  if (missing.rows.length > 0) {
    const taken = new Set(
      (await db.execute('SELECT username FROM users WHERE username IS NOT NULL')).rows.map(r => String(r.username))
    );
    for (const row of missing.rows) {
      const source = String(row.email || row.name || 'member');
      let base = (source.includes('@') ? source.split('@')[0] : source).toLowerCase().replace(/[^a-z0-9_.]/g, '');
      if (base.length < 3) base = `member${row.id}`;
      let candidate = base;
      for (let n = 2; taken.has(candidate); n++) candidate = `${base}${n}`;
      taken.add(candidate);
      await db.execute({ sql: 'UPDATE users SET username = ? WHERE id = ?', args: [candidate, row.id] });
    }
  }
  await db.execute('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username)');
}

let ready: Promise<Client> | null = null;

/** Creates and migrates the schema once per server instance; later calls reuse that work. */
export function initDb(): Promise<Client> {
  if (!ready) {
    ready = setupDb().catch(err => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

async function setupDb() {
  const db = getDb();

  await db.execute(`
    CREATE TABLE IF NOT EXISTS teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      color TEXT NOT NULL DEFAULT '#ff6b35',
      total_score INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      team_id INTEGER NOT NULL,
      is_admin INTEGER NOT NULL DEFAULT 0,
      team_role TEXT NOT NULL DEFAULT 'member',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (team_id) REFERENCES teams(id)
    )
  `);

  // Add team_role to databases created before role support was introduced.
  const userColumns = await db.execute(`PRAGMA table_info(users)`);
  if (!userColumns.rows.some(column => column.name === 'team_role')) {
    await db.execute(`ALTER TABLE users ADD COLUMN team_role TEXT NOT NULL DEFAULT 'member'`);
  }

  await db.execute(`
    CREATE TABLE IF NOT EXISTS quizzes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      passage_ref TEXT NOT NULL,
      passage_text TEXT NOT NULL,
      is_unlocked INTEGER NOT NULL DEFAULT 0,
      answers_unlocked INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const quizColumns = await db.execute(`PRAGMA table_info(quizzes)`);
  if (!quizColumns.rows.some(column => column.name === 'answers_unlocked')) {
    await db.execute(`ALTER TABLE quizzes ADD COLUMN answers_unlocked INTEGER NOT NULL DEFAULT 0`);
  }

  await db.execute(`
    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quiz_id INTEGER NOT NULL,
      question_text TEXT NOT NULL,
      options TEXT NOT NULL,
      correct_options TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (quiz_id) REFERENCES quizzes(id)
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS crossword_puzzles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quiz_id INTEGER NOT NULL UNIQUE,
      puzzle_data TEXT NOT NULL,
      FOREIGN KEY (quiz_id) REFERENCES quizzes(id)
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS quiz_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      quiz_id INTEGER NOT NULL,
      score INTEGER NOT NULL,
      answers TEXT NOT NULL,
      submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (quiz_id) REFERENCES quizzes(id),
      UNIQUE(user_id, quiz_id)
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS quiz_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      quiz_id INTEGER NOT NULL,
      started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      deadline_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (quiz_id) REFERENCES quizzes(id),
      UNIQUE(user_id, quiz_id)
    )
  `);

  // A member who chose to skip the learning step: their crossword opens all the same.
  await db.execute(`
    CREATE TABLE IF NOT EXISTS learning_skips (
      user_id INTEGER NOT NULL,
      quiz_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, quiz_id)
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS learnings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      quiz_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (quiz_id) REFERENCES quizzes(id)
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS crossword_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      quiz_id INTEGER NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      submitted INTEGER NOT NULL DEFAULT 0,
      progress_data TEXT NOT NULL DEFAULT '{}',
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (quiz_id) REFERENCES quizzes(id),
      UNIQUE(user_id, quiz_id)
    )
  `);

  await migrate(db);

  // Seed default teams if none exist
  const teamCount = await db.execute(`SELECT COUNT(*) as count FROM teams`);
  if (teamCount.rows[0].count === 0) {
    const defaultTeams = [
      { name: 'Canaan Conquerors', color: '#ff6b35' },
      { name: 'Horeb Trekkers', color: '#1565c0' },
      { name: 'Goshen Dwellers', color: '#7b1fa2' },
      { name: 'Midian Shepherds', color: '#2e7d32' },
      { name: 'Elim Refreshers', color: '#c62828' },
      { name: 'Rephidim Warriors', color: '#f57f17' },
    ];
    
    for (const team of defaultTeams) {
      await db.execute({
        sql: 'INSERT INTO teams (name, color) VALUES (?, ?)',
        args: [team.name, team.color],
      });
    }
  }

  // Seed quizzes if none exist
  const quizCount = await db.execute(`SELECT COUNT(*) as count FROM quizzes`);
  if (quizCount.rows[0].count === 0) {
    const quizzes = [
      {
        title: 'Checkpoint 1',
        passage_ref: 'Exodus 1-4',
        passage_text: 'These chapters cover Israel\'s slavery in Egypt, Moses\' birth and calling, and the burning bush encounter.',
        sort_order: 1,
      },
      {
        title: 'Checkpoint 2',
        passage_ref: 'Exodus 5-8',
        passage_text: 'These chapters cover Moses confronting Pharaoh, the first plagues, and God\'s power displayed.',
        sort_order: 2,
      },
      {
        title: 'Checkpoint 3',
        passage_ref: 'Exodus 9-12',
        passage_text: 'These chapters cover the remaining plagues, the institution of Passover, and Israel\'s departure from Egypt.',
        sort_order: 3,
      },
      {
        title: 'Checkpoint 4',
        passage_ref: 'Exodus 13-16',
        passage_text: 'These chapters cover the crossing of the Red Sea, songs of praise, and God\'s provision in the wilderness.',
        sort_order: 4,
      },
      {
        title: 'Checkpoint 5',
        passage_ref: 'Exodus 17-20',
        passage_text: 'These chapters cover water from the rock, battle with Amalek, and the giving of the Ten Commandments at Mount Sinai.',
        sort_order: 5,
      },
    ];

    for (const quiz of quizzes) {
      await db.execute({
        sql: 'INSERT INTO quizzes (title, passage_ref, passage_text, sort_order, is_unlocked) VALUES (?, ?, ?, ?, 1)',
        args: [quiz.title, quiz.passage_ref, quiz.passage_text, quiz.sort_order],
      });
    }

    // Seed sample questions for Quiz 1
    const sampleQuestions = [
      {
        quiz_id: 1,
        question_text: 'Who was the Pharaoh that did not know Joseph?',
        options: JSON.stringify(['A new king arose over Egypt', 'The same Pharaoh from Joseph\'s time', 'A king from Assyria', 'King Nebuchadnezzar']),
        correct_options: JSON.stringify([0]),
        sort_order: 1,
      },
      {
        quiz_id: 1,
        question_text: 'What did the Israelite midwives do when Pharaoh ordered them to kill baby boys?',
        options: JSON.stringify(['They obeyed Pharaoh', 'They feared God and let the boys live', 'They fled Egypt', 'They hid in the desert']),
        correct_options: JSON.stringify([1]),
        sort_order: 2,
      },
      {
        quiz_id: 1,
        question_text: 'Where was Moses when he saw the burning bush?',
        options: JSON.stringify(['In Egypt', 'At Mount Sinai (Horeb)', 'In Midian', 'In the desert of Shur']),
        correct_options: JSON.stringify([1]),
        sort_order: 3,
      },
      {
        quiz_id: 1,
        question_text: 'What sign did God give Moses first to show the people?',
        options: JSON.stringify(['Water turning to blood', 'Staff turning into a snake', 'Hand becoming leprous', 'A voice from heaven']),
        correct_options: JSON.stringify([1]),
        sort_order: 4,
      },
      {
        quiz_id: 1,
        question_text: 'Who was appointed to speak for Moses?',
        options: JSON.stringify(['Miriam', 'Joshua', 'Aaron', 'Hur']),
        correct_options: JSON.stringify([2]),
        sort_order: 5,
      },
      {
        quiz_id: 1,
        question_text: 'What happened when Moses returned to Egypt?',
        options: JSON.stringify(['Pharaoh immediately let Israel go', 'Pharaoh increased the workload of Israel', 'The Israelites immediately believed', 'Moses was arrested']),
        correct_options: JSON.stringify([1]),
        sort_order: 6,
      },
      {
        quiz_id: 1,
        question_text: 'Which of these are among the ten plagues? (Select all that apply)',
        options: JSON.stringify(['Water turned to blood', 'Fire from heaven', 'Frogs', 'Earthquake']),
        correct_options: JSON.stringify([0, 2]),
        sort_order: 7,
      },
      {
        quiz_id: 1,
        question_text: 'What was Moses\' initial excuse for not wanting to go to Pharaoh?',
        options: JSON.stringify(['I am too old', 'I am not eloquent / slow of speech', 'I don\'t know the way', 'The people won\'t listen']),
        correct_options: JSON.stringify([1]),
        sort_order: 8,
      },
      {
        quiz_id: 1,
        question_text: 'How many sons did Jacob/Israel have who went to Egypt?',
        options: JSON.stringify(['10', '12', '7', '70']),
        correct_options: JSON.stringify([1]),
        sort_order: 9,
      },
      {
        quiz_id: 1,
        question_text: 'What did God say His name was when Moses asked?',
        options: JSON.stringify(['El Shaddai', 'I AM WHO I AM', 'Jehovah Jireh', 'The Almighty']),
        correct_options: JSON.stringify([1]),
        sort_order: 10,
      },
    ];

    for (const q of sampleQuestions) {
      await db.execute({
        sql: 'INSERT INTO questions (quiz_id, question_text, options, correct_options, sort_order) VALUES (?, ?, ?, ?, ?)',
        args: [q.quiz_id, q.question_text, q.options, q.correct_options, q.sort_order],
      });
    }

    // Sample questions for Quiz 2 (Exodus 5-8)
    const quiz2Questions = [
      { quiz_id: 2, question_text: 'What did Pharaoh do after Moses asked him to let Israel go?', options: JSON.stringify(['He agreed immediately', 'He increased their workload', 'He imprisoned Moses', 'He fled Egypt']), correct_options: JSON.stringify([1]), sort_order: 1 },
      { quiz_id: 2, question_text: 'What was the first plague?', options: JSON.stringify(['Frogs', 'Water turned to blood', 'Darkness', 'Locusts']), correct_options: JSON.stringify([1]), sort_order: 2 },
      { quiz_id: 2, question_text: 'Which plagues did the magicians replicate? (Select all)', options: JSON.stringify(['Water to blood', 'Frogs', 'Gnats', 'Livestock disease']), correct_options: JSON.stringify([0, 1]), sort_order: 3 },
      { quiz_id: 2, question_text: 'What happened when the magicians could not replicate a plague?', options: JSON.stringify(['They confessed God\'s power', 'Pharaoh still hardened his heart', 'They fled Egypt', 'They asked for more time']), correct_options: JSON.stringify([1]), sort_order: 4 },
      { quiz_id: 2, question_text: 'How many plagues are described in Exodus 5-8?', options: JSON.stringify(['3', '5', '7', '10']), correct_options: JSON.stringify([2]), sort_order: 5 },
      { quiz_id: 2, question_text: 'What sign did Aaron perform with his staff?', options: JSON.stringify(['Parted the Red Sea', 'Struck the ground for gnats', 'Brought water from a rock', 'Made the bush burn']), correct_options: JSON.stringify([1]), sort_order: 6 },
      { quiz_id: 2, question_text: 'Who hardened Pharaoh\'s heart?', options: JSON.stringify(['Only Pharaoh', 'Only God', 'Both Pharaoh and God', 'Aaron']), correct_options: JSON.stringify([2]), sort_order: 7 },
      { quiz_id: 2, question_text: 'What did God use the plagues to show?', options: JSON.stringify(['His power over Egyptian gods', 'That Moses was a great leader', 'That Egypt was weak', 'That Israel deserved freedom']), correct_options: JSON.stringify([0]), sort_order: 8 },
      { quiz_id: 2, question_text: 'What was the plague of flies/gnats distinguished by?', options: JSON.stringify(['It only affected Egyptians', 'It spared Goshen where Israelites lived', 'It lasted only one day', 'It killed firstborn animals']), correct_options: JSON.stringify([1]), sort_order: 9 },
      { quiz_id: 2, question_text: 'What did Moses say when Pharaoh asked for the plague to be removed?', options: JSON.stringify(['I will pray to God for you', 'The plague will stop by itself', 'Tomorrow, as you say', 'It cannot be removed']), correct_options: JSON.stringify([2]), sort_order: 10 },
    ];

    for (const q of quiz2Questions) {
      await db.execute({
        sql: 'INSERT INTO questions (quiz_id, question_text, options, correct_options, sort_order) VALUES (?, ?, ?, ?, ?)',
        args: [q.quiz_id, q.question_text, q.options, q.correct_options, q.sort_order],
      });
    }

    // Sample questions for Quiz 3 (Exodus 9-12)
    const quiz3Questions = [
      { quiz_id: 3, question_text: 'What was the plague that killed livestock?', options: JSON.stringify(['It killed all animals in Egypt', 'It only killed Israelite animals', 'It killed Egyptian livestock but not Israelite', 'It killed wild animals only']), correct_options: JSON.stringify([2]), sort_order: 1 },
      { quiz_id: 3, question_text: 'What did God send that caused painful boils?', options: JSON.stringify(['Fire from heaven', 'Ashes from a furnace', 'Poisonous snakes', 'Contaminated water']), correct_options: JSON.stringify([1]), sort_order: 2 },
      { quiz_id: 3, question_text: 'What was unique about the plague of darkness?', options: JSON.stringify(['It lasted 3 days', 'Israelites had light', 'Both A and B', 'Pharaoh could still see']), correct_options: JSON.stringify([2]), sort_order: 3 },
      { quiz_id: 3, question_text: 'What did the Israelites do on the night of Passover?', options: JSON.stringify(['Ate unleavened bread', 'Applied lamb\'s blood to doorposts', 'Stood ready to leave', 'All of the above']), correct_options: JSON.stringify([3]), sort_order: 4 },
      { quiz_id: 3, question_text: 'What does "Passover" mean?', options: JSON.stringify(['God passed over Egypt', 'God passed over houses with blood', 'Israelites passed through the sea', 'The angel passed over the land']), correct_options: JSON.stringify([1]), sort_order: 5 },
      { quiz_id: 3, question_text: 'How many Israelites approximately left Egypt?', options: JSON.stringify(['About 100,000', 'About 600,000 men plus families', 'About 2 million total', 'About 50,000']), correct_options: JSON.stringify([1]), sort_order: 6 },
      { quiz_id: 3, question_text: 'What did the Israelites take with them from Egypt?', options: JSON.stringify(['Silver and gold from Egyptians', 'Only their livestock', 'Nothing', 'Weapons']), correct_options: JSON.stringify([0]), sort_order: 7 },
      { quiz_id: 3, question_text: 'How long had Israel been in Egypt?', options: JSON.stringify(['100 years', '215 years', '430 years', '500 years']), correct_options: JSON.stringify([2]), sort_order: 8 },
      { quiz_id: 3, question_text: 'What institution did God establish at Passover?', options: JSON.stringify(['The Sabbath', 'The Passover memorial/feast', 'The priesthood', 'Circumcision']), correct_options: JSON.stringify([1]), sort_order: 9 },
      { quiz_id: 3, question_text: 'What happened to the Egyptian firstborn?', options: JSON.stringify(['They were spared', 'They all died', 'They fled with Israel', 'They were imprisoned']), correct_options: JSON.stringify([1]), sort_order: 10 },
    ];

    for (const q of quiz3Questions) {
      await db.execute({
        sql: 'INSERT INTO questions (quiz_id, question_text, options, correct_options, sort_order) VALUES (?, ?, ?, ?, ?)',
        args: [q.quiz_id, q.question_text, q.options, q.correct_options, q.sort_order],
      });
    }

    // Sample questions for Quiz 4 (Exodus 13-16)
    const quiz4Questions = [
      { quiz_id: 4, question_text: 'What guided the Israelites during the day?', options: JSON.stringify(['A cloud', 'A pillar of fire', 'Angels', 'The ark of the covenant']), correct_options: JSON.stringify([0]), sort_order: 1 },
      { quiz_id: 4, question_text: 'What guided them at night?', options: JSON.stringify(['Stars', 'A pillar of fire', 'Moonlight', 'Torches']), correct_options: JSON.stringify([1]), sort_order: 2 },
      { quiz_id: 4, question_text: 'Which sea did Israel cross?', options: JSON.stringify(['Dead Sea', 'Mediterranean Sea', 'Red Sea (Sea of Reeds)', 'Sea of Galilee']), correct_options: JSON.stringify([2]), sort_order: 3 },
      { quiz_id: 4, question_text: 'What happened to Pharaoh\'s army?', options: JSON.stringify(['They retreated', 'They were drowned in the sea', 'They surrendered', 'They fled to Ethiopia']), correct_options: JSON.stringify([1]), sort_order: 4 },
      { quiz_id: 4, question_text: 'Who led Israel in song after crossing?', options: JSON.stringify(['Moses', 'Miriam', 'Aaron', 'Joshua']), correct_options: JSON.stringify([0]), sort_order: 5 },
      { quiz_id: 4, question_text: 'What food did God provide in the wilderness?', options: JSON.stringify(['Manna and quail', 'Only manna', 'Only quail', 'Bread and fish']), correct_options: JSON.stringify([0]), sort_order: 6 },
      { quiz_id: 4, question_text: 'How often did manna appear?', options: JSON.stringify(['Every morning except Sabbath', 'Once a week', 'Only when they prayed', 'Every evening']), correct_options: JSON.stringify([0]), sort_order: 7 },
      { quiz_id: 4, question_text: 'What did the Israelites complain about first in the wilderness?', options: JSON.stringify(['No food', 'No water', 'No shelter', 'No leadership']), correct_options: JSON.stringify([1]), sort_order: 8 },
      { quiz_id: 4, question_text: 'What does "Marah" mean?', options: JSON.stringify(['Sweet', 'Bitter', 'Peace', 'Strength']), correct_options: JSON.stringify([1]), sort_order: 9 },
      { quiz_id: 4, question_text: 'What did God tell Israel to collect on the 6th day?', options: JSON.stringify(['Double portion of manna', 'Extra water', 'More quail', 'Wood for Sabbath']), correct_options: JSON.stringify([0]), sort_order: 10 },
    ];

    for (const q of quiz4Questions) {
      await db.execute({
        sql: 'INSERT INTO questions (quiz_id, question_text, options, correct_options, sort_order) VALUES (?, ?, ?, ?, ?)',
        args: [q.quiz_id, q.question_text, q.options, q.correct_options, q.sort_order],
      });
    }

    // Sample questions for Quiz 5 (Exodus 17-20)
    const quiz5Questions = [
      { quiz_id: 5, question_text: 'Where did Moses strike the rock for water?', options: JSON.stringify(['Sinai', 'Rephidim (Massah/Meribah)', 'Horeb', 'Kadesh']), correct_options: JSON.stringify([1]), sort_order: 1 },
      { quiz_id: 5, question_text: 'Who held up Moses\' hands during the battle with Amalek?', options: JSON.stringify(['Joshua alone', 'Aaron and Hur', 'Caleb and Joshua', 'Aaron alone']), correct_options: JSON.stringify([1]), sort_order: 2 },
      { quiz_id: 5, question_text: 'Who led the Israelite army against Amalek?', options: JSON.stringify(['Moses', 'Aaron', 'Joshua', 'Caleb']), correct_options: JSON.stringify([2]), sort_order: 3 },
      { quiz_id: 5, question_text: 'Who came to meet Moses at Mount Sinai?', options: JSON.stringify(['Pharaoh', 'Jethro (Moses\' father-in-law)', 'King of Edom', 'The elders of Moab']), correct_options: JSON.stringify([1]), sort_order: 4 },
      { quiz_id: 5, question_text: 'What advice did Jethro give Moses?', options: JSON.stringify(['To return to Midian', 'To appoint judges over smaller groups', 'To build an altar', 'To fight the Amalekites']), correct_options: JSON.stringify([1]), sort_order: 5 },
      { quiz_id: 5, question_text: 'On which day did God come down on Mount Sinai?', options: JSON.stringify(['First day', 'Third day', 'Seventh day', 'Fortieth day']), correct_options: JSON.stringify([1]), sort_order: 6 },
      { quiz_id: 5, question_text: 'How many commandments did God give?', options: JSON.stringify(['5', '7', '10', '12']), correct_options: JSON.stringify([2]), sort_order: 7 },
      { quiz_id: 5, question_text: 'Which is the first commandment?', options: JSON.stringify(['Love your neighbor', 'You shall have no other gods before me', 'Remember the Sabbath', 'Honor your parents']), correct_options: JSON.stringify([1]), sort_order: 8 },
      { quiz_id: 5, question_text: 'What did the people do when they heard God\'s voice?', options: JSON.stringify(['They cheered', 'They trembled with fear', 'They ran away', 'They sang']), correct_options: JSON.stringify([1]), sort_order: 9 },
      { quiz_id: 5, question_text: 'What did Moses do after receiving the commandments?', options: JSON.stringify(['He wrote them on stone', 'He went back up the mountain for 40 days', 'He celebrated with the people', 'He returned to Egypt']), correct_options: JSON.stringify([1]), sort_order: 10 },
    ];

    for (const q of quiz5Questions) {
      await db.execute({
        sql: 'INSERT INTO questions (quiz_id, question_text, options, correct_options, sort_order) VALUES (?, ?, ?, ?, ?)',
        args: [q.quiz_id, q.question_text, q.options, q.correct_options, q.sort_order],
      });
    }

    // Seed a simple crossword for Quiz 1, laid out from its words so the squares match the clues.
    const crosswordData = buildCrossword(SAMPLE_CROSSWORD).puzzle;

    await db.execute({
      sql: 'INSERT INTO crossword_puzzles (quiz_id, puzzle_data) VALUES (?, ?)',
      args: [1, JSON.stringify(crosswordData)],
    });
  }

  await addStarterCrosswords(db);
  await addPracticeQuiz(db);
  await renameTeams(db);
  await nameCheckpoints(db);
  await remarkCrosswords(db);
  await dropClueVerses(db, 'practice_clue_verses_dropped', 'WHERE q.is_practice = 1');
  await dropClueVerses(db, 'clue_verses_dropped_all', '');

  return db;
}

/**
 * One time only per quiz: give Quizzes 3, 4 and 5 a crossword if they have none yet. A setting records
 * that each was done, so a crossword the admin later removes or changes is left as the admin made it.
 */
const STARTER_CROSSWORDS = [
  { sortOrder: 3, flag: 'quiz3_crossword_added', entries: QUIZ3_CROSSWORD },
  { sortOrder: 4, flag: 'quiz4_crossword_added', entries: QUIZ4_CROSSWORD },
  { sortOrder: 5, flag: 'quiz5_crossword_added', entries: QUIZ5_CROSSWORD },
];

async function addStarterCrosswords(db: Client) {
  for (const { sortOrder, flag, entries } of STARTER_CROSSWORDS) {
    const done = await db.execute({ sql: 'SELECT value FROM settings WHERE key = ?', args: [flag] });
    if (done.rows.length) continue;
    const quiz = await db.execute({ sql: 'SELECT id FROM quizzes WHERE sort_order = ? ORDER BY id LIMIT 1', args: [sortOrder] });
    if (!quiz.rows.length) continue;
    const puzzle = buildCrossword(entries).puzzle;
    if (puzzle) {
      await db.execute({
        sql: 'INSERT INTO crossword_puzzles (quiz_id, puzzle_data) VALUES (?, ?) ON CONFLICT(quiz_id) DO NOTHING',
        args: [Number(quiz.rows[0].id), JSON.stringify(puzzle)],
      });
    }
    await db.execute({ sql: "INSERT INTO settings (key, value) VALUES (?, '1') ON CONFLICT(key) DO NOTHING", args: [flag] });
  }
}

/** The church's team names, in team order (the first team created gets the first name). */
const TEAM_NAMES = ['Canaan Conquerors', 'Horeb Trekkers', 'Goshen Dwellers', 'Midian Shepherds', 'Elim Refreshers', 'Rephidim Warriors'];
const TEAM_NAMES_VERSION = '1';

/**
 * One time only: give the six teams their real names, in the order they were created. Members, scores
 * and roles stay with their team. A setting records it, so a name the admin changes later is kept.
 */
async function renameTeams(db: Client) {
  const done = await db.execute("SELECT value FROM settings WHERE key = 'team_names_version'");
  if (done.rows.length && String(done.rows[0].value) === TEAM_NAMES_VERSION) return;
  const teams = await db.execute({ sql: 'SELECT id FROM teams ORDER BY id LIMIT ?', args: [TEAM_NAMES.length] });
  const ids = teams.rows.map(r => Number(r.id));
  await db.batch(
    [
      // Temporary names first, so no new name ever clashes with an old one (names are unique).
      ...ids.map(id => ({ sql: 'UPDATE teams SET name = ? WHERE id = ?', args: [`__renaming_${id}`, id] })),
      ...ids.map((id, i) => ({ sql: 'UPDATE teams SET name = ? WHERE id = ?', args: [TEAM_NAMES[i], id] })),
      {
        sql: "INSERT INTO settings (key, value) VALUES ('team_names_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        args: [TEAM_NAMES_VERSION],
      },
    ],
    'write'
  );
}

/**
 * One time only: the five quizzes are called Checkpoint 1 to 5, in journey order, instead of by name.
 * The practice quiz keeps its own title. A title the admin changes later is kept.
 */
async function nameCheckpoints(db: Client) {
  const done = await db.execute("SELECT value FROM settings WHERE key = 'checkpoint_titles'");
  if (done.rows.length) return;
  const quizzes = await db.execute('SELECT id FROM quizzes WHERE is_practice = 0 ORDER BY sort_order, id');
  await db.batch(
    [
      ...quizzes.rows.map((q, i) => ({ sql: 'UPDATE quizzes SET title = ? WHERE id = ?', args: [`Checkpoint ${i + 1}`, Number(q.id)] })),
      "INSERT INTO settings (key, value) VALUES ('checkpoint_titles', '1') ON CONFLICT(key) DO NOTHING",
    ],
    'write'
  );
}

/**
 * One time only: marks every submitted crossword again against its puzzle as it stands, the same rule
 * as on submit (1 mark for every fully right word). Puts right any crossword that was marked against
 * a layout the admin's Save had moved, before Save kept the layout.
 */
async function remarkCrosswords(db: Client) {
  // Version 2: crosswords give 1 mark per fully right word (they used to give 10 only if all was right).
  const done = await db.execute("SELECT value FROM settings WHERE key = 'crossword_remark_2'");
  if (done.rows.length) return;
  const [puzzles, rows] = await Promise.all([
    db.execute('SELECT quiz_id, puzzle_data FROM crossword_puzzles'),
    db.execute('SELECT id, quiz_id, progress_data FROM crossword_progress WHERE submitted = 1'),
  ]);
  const puzzleOf = new Map(puzzles.rows.map(p => [Number(p.quiz_id), JSON.parse(String(p.puzzle_data))]));
  const updates = rows.rows.flatMap(row => {
    const puzzle = puzzleOf.get(Number(row.quiz_id));
    if (!isValidPuzzle(puzzle)) return [];
    let letters = {};
    try {
      letters = JSON.parse(String(row.progress_data));
    } catch {
      letters = {};
    }
    const clean = cleanLetters(puzzle, letters);
    return [{ sql: 'UPDATE crossword_progress SET completed = ?, score = ? WHERE id = ?', args: [crosswordAllCorrect(puzzle, clean) ? 1 : 0, crosswordWordsRight(puzzle, clean), Number(row.id)] }];
  });
  await db.batch([...updates, "INSERT INTO settings (key, value) VALUES ('crossword_remark_2', '1') ON CONFLICT(key) DO NOTHING"], 'write');
}

/**
 * Takes the verse references off the end of crossword clues, once per flag: first the practice
 * crossword, then every crossword. Only the clue text changes, so the layout and everyone's letters
 * stay as they are.
 */
async function dropClueVerses(db: Client, flag: string, where: string) {
  const done = await db.execute({ sql: 'SELECT value FROM settings WHERE key = ?', args: [flag] });
  if (done.rows.length) return;
  const rows = await db.execute(`SELECT cp.quiz_id, cp.puzzle_data FROM crossword_puzzles cp JOIN quizzes q ON q.id = cp.quiz_id ${where}`);
  const updates = rows.rows.flatMap(row => {
    let puzzle: PuzzleData;
    try {
      puzzle = JSON.parse(String(row.puzzle_data));
    } catch {
      return [];
    }
    if (!isValidPuzzle(puzzle)) return [];
    const strip = (c: CrosswordClue) => ({ ...c, clue: c.clue.replace(/\s*\((?:Exodus|Ex\.?)\s+[^)]*\)\s*$/, '') });
    const next = { ...puzzle, across: puzzle.across.map(strip), down: puzzle.down.map(strip) };
    return [{ sql: 'UPDATE crossword_puzzles SET puzzle_data = ? WHERE quiz_id = ?', args: [JSON.stringify(next), Number(row.quiz_id)] }];
  });
  await db.batch([...updates, { sql: "INSERT INTO settings (key, value) VALUES (?, '1') ON CONFLICT(key) DO NOTHING", args: [flag] }], 'write');
}

/** The practice quiz's content: Exodus 1-4, worded as in the NIV (the quiz links to the NIV). */
const PRACTICE = {
  title: 'Practice Quiz',
  passageRef: 'Exodus 1-4',
  passageText: 'A practice run on Exodus 1-4, from Israel in Egypt to the call of Moses. It does not count for any marks.',
  // True / False questions are multiple choice with the two options True and False.
  questions: [
    { kind: 'mcq', text: "Why did Pharaoh's daughter name the baby Moses?", options: ['Because she drew him out of the water', 'Because he was a beautiful child', 'Because he cried in the basket', 'Because his family were Levites'], correct: [[0]] },
    { kind: 'mcq', text: 'Where did Moses run to after he killed the Egyptian?', options: ['Midian', 'Goshen', 'Canaan', 'Sinai'], correct: [[0]] },
    { kind: 'mcq', text: 'Which signs did God give Moses to show the Israelites that the LORD had appeared to him? (Pick every right one.)', options: ['His staff became a snake', 'His hand became leprous, as white as snow', 'Water from the Nile became blood on the ground', 'Frogs came up out of the river'], correct: [[0, 1, 2]] },
    { kind: 'mcq', text: 'What were the names of the two Hebrew midwives?', options: ['Shiphrah and Puah', 'Miriam and Zipporah', 'Rachel and Leah', 'Jochebed and Miriam'], correct: [[0]] },
    { kind: 'mcq', text: "True or false: Aaron, Moses' brother, would speak to the people for him.", options: ['True', 'False'], correct: [[0]] },
    { kind: 'mcq', text: 'True or false: Pharaoh told the Hebrew midwives to let the baby girls live.', options: ['True', 'False'], correct: [[0]] },
    { kind: 'mcq', text: 'True or false: Moses married Miriam, the daughter of the priest of Midian.', options: ['True', 'False'], correct: [[1]] },
    { kind: 'mcq', text: 'True or false: Moses agreed straight away the first time God asked him to go to Pharaoh.', options: ['True', 'False'], correct: [[1]] },
    { kind: 'blank', text: 'God said to Moses, "I AM WHO I ______."', options: [], correct: ['AM'] },
    { kind: 'blank', text: "Moses' father-in-law, the priest of Midian, was called ______.", options: [], correct: ['Jethro', 'Reuel'] },
    { kind: 'blank', text: 'The Egyptians made the lives of the Israelites bitter with hard work in brick and ______.', options: [], correct: ['mortar'] },
    { kind: 'blank', text: 'Zipporah gave birth to a son, and Moses named him ______.', options: [], correct: ['Gershom'] },
  ] as { kind: 'mcq' | 'blank'; text: string; options: string[]; correct: unknown }[],
};

/**
 * A practice quiz to try the app with (and to test the server with everyone at once). It starts
 * closed; the admin opens it. It is never on the map and never counts for anyone's marks.
 * The quiz is made once; its content is put in once per PRACTICE_VERSION. A new version replaces
 * the questions and the crossword and clears the practice answers given to the old ones.
 */
const PRACTICE_VERSION = '4'; // 2: Jonah 1-4; 3: Exodus 1-20, with multiple choice, true / false and fill in the blank; 4: Exodus 1-4 only

async function addPracticeQuiz(db: Client) {
  const version = await db.execute("SELECT value FROM settings WHERE key = 'practice_quiz_version'");
  if (String(version.rows[0]?.value ?? '') === PRACTICE_VERSION) return;

  let quizId: number;
  const existing = await db.execute('SELECT id FROM quizzes WHERE is_practice = 1 ORDER BY id LIMIT 1');
  if (existing.rows.length) {
    quizId = Number(existing.rows[0].id);
  } else {
    const created = await db.execute({
      sql: `INSERT INTO quizzes (title, passage_ref, passage_text, sort_order, is_unlocked, is_practice) VALUES (?, ?, ?, 0, 0, 1) RETURNING id`,
      args: [PRACTICE.title, PRACTICE.passageRef, PRACTICE.passageText],
    });
    quizId = Number(created.rows[0].id);
  }

  const puzzle = buildCrossword(PRACTICE_CROSSWORD).puzzle;
  await db.batch(
    [
      { sql: 'UPDATE quizzes SET title = ?, passage_ref = ?, passage_text = ? WHERE id = ?', args: [PRACTICE.title, PRACTICE.passageRef, PRACTICE.passageText, quizId] },
      { sql: 'DELETE FROM quiz_submissions WHERE quiz_id = ?', args: [quizId] },
      { sql: 'DELETE FROM quiz_attempts WHERE quiz_id = ?', args: [quizId] },
      { sql: 'DELETE FROM learning_skips WHERE quiz_id = ?', args: [quizId] },
      { sql: 'DELETE FROM learnings WHERE quiz_id = ?', args: [quizId] },
      { sql: 'DELETE FROM crossword_progress WHERE quiz_id = ?', args: [quizId] },
      { sql: 'DELETE FROM questions WHERE quiz_id = ?', args: [quizId] },
      { sql: 'DELETE FROM crossword_puzzles WHERE quiz_id = ?', args: [quizId] },
      ...PRACTICE.questions.map((q, i) => ({
        sql: 'INSERT INTO questions (quiz_id, kind, question_text, options, correct_options, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
        args: [quizId, q.kind, q.text, JSON.stringify(q.options), JSON.stringify(q.correct), i + 1],
      })),
      ...(puzzle ? [{ sql: 'INSERT INTO crossword_puzzles (quiz_id, puzzle_data) VALUES (?, ?)', args: [quizId, JSON.stringify(puzzle)] }] : []),
      {
        sql: "INSERT INTO settings (key, value) VALUES ('practice_quiz_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        args: [PRACTICE_VERSION],
      },
    ],
    'write'
  );
}
