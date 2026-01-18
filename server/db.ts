import { Pool } from "pg";

let pool: Pool | null = null;
let initPromise: Promise<void> | null = null;

function getDatabaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  return url;
}

function resolveSslOption(url: string) {
  if (process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === "false") {
    return { rejectUnauthorized: false };
  }

  try {
    const parsed = new URL(url);
    const sslMode = parsed.searchParams.get("sslmode");
    if (sslMode === "require") {
      return {
        rejectUnauthorized:
          process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false",
      };
    }
    if (sslMode === "verify-full") {
      return {
        rejectUnauthorized:
          process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false",
      };
    }
  } catch {
    // ignore parsing errors
  }

  if (process.env.DATABASE_SSL === "true") {
    return {
      rejectUnauthorized:
        process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false",
    };
  }

  return undefined;
}

async function migrate(db: Pool) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      full_name TEXT,
      bio TEXT,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  await db.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name TEXT");
  await db.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT");

  await db.query(`
    CREATE TABLE IF NOT EXISTS chat_threads (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      message_count INTEGER NOT NULL DEFAULT 0,
      token_savings INTEGER NOT NULL DEFAULT 0
    );
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL,
      clickers JSONB,
      attachments JSONB
    );
  `);

  await db.query(
    "CREATE INDEX IF NOT EXISTS chat_threads_user_id_idx ON chat_threads(user_id)",
  );
  await db.query(
    "CREATE INDEX IF NOT EXISTS chat_messages_thread_id_idx ON chat_messages(thread_id)",
  );
  await db.query(
    "CREATE INDEX IF NOT EXISTS chat_messages_thread_created_idx ON chat_messages(thread_id, created_at)",
  );
}

async function initDb() {
  const url = getDatabaseUrl();
  pool = new Pool({
    connectionString: url,
    ssl: resolveSslOption(url),
  });

  await migrate(pool);
}

export async function getDb() {
  if (!initPromise) {
    initPromise = initDb();
  }

  await initPromise;
  if (!pool) {
    throw new Error("Database pool not initialized");
  }

  return pool;
}