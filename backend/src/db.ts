import pg from "pg";
import type { Pool, QueryResult, QueryResultRow } from "pg";

// Parse Postgres BIGINT (OID 20) as JS number so timestamps and COUNT(*) match numeric types.
pg.types.setTypeParser(20, (value) => Number(value));

export interface Queryable {
  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
}

export interface Db extends Queryable {
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** Append only: each entry runs once, tracked in schema_migrations. */
const MIGRATIONS = [
  `
  CREATE TABLE users (
    id                TEXT PRIMARY KEY,
    google_sub        TEXT NOT NULL UNIQUE,
    email             TEXT NOT NULL,
    name              TEXT NOT NULL,
    avatar_url        TEXT,
    spoken_language   TEXT NOT NULL DEFAULT 'en',
    listener_language TEXT NOT NULL DEFAULT 'am',
    asr_method        TEXT NOT NULL DEFAULT 'auto',
    created_at        BIGINT NOT NULL,
    last_login_at     BIGINT NOT NULL
  );

  CREATE TABLE logins (
    token_hash TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at BIGINT NOT NULL,
    expires_at BIGINT NOT NULL
  );
  CREATE INDEX logins_user ON logins(user_id);

  CREATE TABLE sessions (
    id              TEXT PRIMARY KEY,
    code            TEXT NOT NULL UNIQUE,
    owner_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status          TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','live','ended')),
    spoken_language TEXT NOT NULL,
    asr_method      TEXT NOT NULL,
    created_at      BIGINT NOT NULL,
    started_at      BIGINT,
    ended_at        BIGINT
  );
  CREATE INDEX sessions_owner ON sessions(owner_id, created_at);

  CREATE TABLE participants (
    session_id   TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    language     TEXT NOT NULL,
    joined_at    BIGINT NOT NULL,
    last_seen_at BIGINT NOT NULL,
    PRIMARY KEY (session_id, user_id)
  );

  CREATE TABLE segments (
    id         SERIAL PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    language   TEXT NOT NULL,
    text       TEXT NOT NULL,
    raw_text   TEXT NOT NULL,
    created_at BIGINT NOT NULL
  );
  CREATE INDEX segments_session ON segments(session_id, id);

  CREATE TABLE translations (
    segment_id INTEGER NOT NULL REFERENCES segments(id) ON DELETE CASCADE,
    language   TEXT NOT NULL,
    text       TEXT NOT NULL,
    provider   TEXT NOT NULL,
    created_at BIGINT NOT NULL,
    PRIMARY KEY (segment_id, language)
  );
  `,
  // Who said it. Empty for captions from before listeners could speak: the host.
  "ALTER TABLE segments ADD COLUMN speaker_id TEXT REFERENCES users(id) ON DELETE SET NULL;",
  // People who listened without an account.
  `
  CREATE TABLE guest_participants (
    session_id   TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    guest_id     TEXT NOT NULL,
    language     TEXT NOT NULL,
    joined_at    BIGINT NOT NULL,
    last_seen_at BIGINT NOT NULL,
    PRIMARY KEY (session_id, guest_id)
  );
  `,
  // Admins are kept by email (in lower case), so they can be added before they first sign in.
  `
  CREATE TABLE admins (
    email      TEXT PRIMARY KEY,
    added_by   TEXT,
    created_at BIGINT NOT NULL
  );
  ALTER TABLE users ADD COLUMN blocked_at BIGINT;
  CREATE INDEX users_email ON users(LOWER(email));
  CREATE INDEX segments_speaker ON segments(speaker_id);
  `,
];

async function createPool(databaseUrl: string): Promise<Pool> {
  if (databaseUrl === ":memory:") {
    const { newDb, DataType } = await import("pg-mem");
    const mem = newDb();
    mem.public.registerFunction({
      name: "strpos",
      args: [DataType.text, DataType.text],
      returns: DataType.integer,
      implementation: (str: string, substr: string) => str.indexOf(substr) + 1,
    });
    const { Pool: MemPool } = mem.adapters.createPg();
    return new MemPool() as unknown as Pool;
  }
  return new pg.Pool({ connectionString: databaseUrl });
}

export async function openDb(databaseUrl: string): Promise<Db> {
  const pool = await createPool(databaseUrl);

  const db: Db = {
    query: (sql, params) => pool.query(sql, params),
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn({
          query: (sql, params) => client.query(sql, params),
        });
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };

  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    INTEGER PRIMARY KEY,
      applied_at BIGINT NOT NULL
    )
  `);

  const { rows } = await db.query<{ version: number }>(
    "SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations"
  );
  const current = Number(rows[0]?.version ?? 0);

  for (const [index, sql] of MIGRATIONS.slice(current).entries()) {
    const nextVersion = current + index + 1;
    await db.transaction(async (tx) => {
      await tx.query(sql);
      await tx.query("INSERT INTO schema_migrations (version, applied_at) VALUES ($1, $2)", [
        nextVersion,
        Date.now(),
      ]);
    });
  }

  return db;
}
