import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";

export type Db = Database.Database;

/** Append only: each entry runs once, tracked by SQLite's user_version. */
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
    created_at        INTEGER NOT NULL,
    last_login_at     INTEGER NOT NULL
  );

  CREATE TABLE logins (
    token_hash TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX logins_user ON logins(user_id);

  CREATE TABLE sessions (
    id              TEXT PRIMARY KEY,
    code            TEXT NOT NULL UNIQUE,
    owner_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status          TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','live','ended')),
    spoken_language TEXT NOT NULL,
    asr_method      TEXT NOT NULL,
    created_at      INTEGER NOT NULL,
    started_at      INTEGER,
    ended_at        INTEGER
  );
  CREATE INDEX sessions_owner ON sessions(owner_id, created_at);

  CREATE TABLE participants (
    session_id   TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    language     TEXT NOT NULL,
    joined_at    INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL,
    PRIMARY KEY (session_id, user_id)
  );

  CREATE TABLE segments (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    language   TEXT NOT NULL,
    text       TEXT NOT NULL,
    raw_text   TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX segments_session ON segments(session_id, id);

  CREATE TABLE translations (
    segment_id INTEGER NOT NULL REFERENCES segments(id) ON DELETE CASCADE,
    language   TEXT NOT NULL,
    text       TEXT NOT NULL,
    provider   TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (segment_id, language)
  );
  `,
  // Who said it. Empty for captions from before listeners could speak: the host.
  "ALTER TABLE segments ADD COLUMN speaker_id TEXT REFERENCES users(id) ON DELETE SET NULL",
  // People who listened without an account.
  `
  CREATE TABLE guest_participants (
    session_id   TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    guest_id     TEXT NOT NULL,
    language     TEXT NOT NULL,
    joined_at    INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL,
    PRIMARY KEY (session_id, guest_id)
  );
  `,
  // Admins are kept by email (in lower case), so they can be added before they first sign in.
  `
  CREATE TABLE admins (
    email      TEXT PRIMARY KEY,
    added_by   TEXT,
    created_at INTEGER NOT NULL
  );
  ALTER TABLE users ADD COLUMN blocked_at INTEGER;
  CREATE INDEX users_email ON users(LOWER(email));
  CREATE INDEX segments_speaker ON segments(speaker_id);
  `,
];

export function openDb(path: string): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  const version = db.pragma("user_version", { simple: true }) as number;
  MIGRATIONS.slice(version).forEach((sql, index) => {
    db.transaction(() => {
      db.exec(sql);
      db.pragma(`user_version = ${version + index + 1}`);
    })();
  });
  return db;
}
