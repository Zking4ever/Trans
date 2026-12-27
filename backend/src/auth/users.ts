import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Db } from "../db.js";

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  spokenLanguage: string;
  listenerLanguage: string;
  asrMethod: string;
  isAdmin: boolean;
}

export interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
  picture: string | null;
}

export type Preferences = Pick<User, "spokenLanguage" | "listenerLanguage" | "asrMethod">;

const USER_COLUMNS = `
  u.id, u.email, u.name, u.avatar_url AS avatarUrl,
  u.spoken_language AS spokenLanguage,
  u.listener_language AS listenerLanguage,
  u.asr_method AS asrMethod,
  EXISTS (SELECT 1 FROM admins a WHERE a.email = LOWER(u.email)) AS isAdmin`;

/** SQLite has no booleans. */
const toUser = (row: unknown) =>
  row ? { ...(row as User), isAdmin: Boolean((row as User).isAdmin) } : undefined;

/** Only hashes are stored, so a leaked database does not leak usable logins. */
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export class UserStore {
  constructor(
    private readonly db: Db,
    private readonly loginDays: number
  ) {}

  /** Creates the user on first sign-in and refreshes their Google details after that. */
  upsertFromGoogle(profile: GoogleProfile): User {
    const now = Date.now();
    const row = this.db
      .prepare(
        `INSERT INTO users (id, google_sub, email, name, avatar_url, created_at, last_login_at)
         VALUES (@id, @sub, @email, @name, @picture, @now, @now)
         ON CONFLICT (google_sub) DO UPDATE SET
           email = excluded.email, name = excluded.name,
           avatar_url = excluded.avatar_url, last_login_at = excluded.last_login_at
         RETURNING id`
      )
      .get({ id: randomUUID(), now, ...profile }) as { id: string };
    return this.get(row.id)!;
  }

  get(id: string): User | undefined {
    return toUser(this.db.prepare(`SELECT ${USER_COLUMNS} FROM users u WHERE u.id = ?`).get(id));
  }

  isBlocked(id: string): boolean {
    return this.db.prepare("SELECT blocked_at FROM users WHERE id = ?").pluck().get(id) != null;
  }

  updatePreferences(user: User, patch: Partial<Preferences>): User {
    const next = { ...user, ...patch };
    this.db
      .prepare(
        `UPDATE users SET spoken_language = @spokenLanguage,
           listener_language = @listenerLanguage, asr_method = @asrMethod
         WHERE id = @id`
      )
      .run({
        id: next.id,
        spokenLanguage: next.spokenLanguage,
        listenerLanguage: next.listenerLanguage,
        asrMethod: next.asrMethod,
      });
    return next;
  }

  createLogin(userId: string): { token: string; maxAgeSeconds: number } {
    const token = randomBytes(32).toString("base64url");
    const now = Date.now();
    const maxAgeSeconds = Math.round(this.loginDays * 86_400);
    this.db.prepare("DELETE FROM logins WHERE expires_at < ?").run(now);
    this.db
      .prepare("INSERT INTO logins (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
      .run(hashToken(token), userId, now, now + maxAgeSeconds * 1000);
    return { token, maxAgeSeconds };
  }

  findByToken(token: string | undefined): User | undefined {
    if (!token) return undefined;
    return toUser(
      this.db
        .prepare(
          `SELECT ${USER_COLUMNS} FROM logins l JOIN users u ON u.id = l.user_id
           WHERE l.token_hash = ? AND l.expires_at > ?`
        )
        .get(hashToken(token), Date.now())
    );
  }

  /** Starts the login's time limit again. */
  renewLogin(token: string): void {
    this.db
      .prepare("UPDATE logins SET expires_at = ? WHERE token_hash = ?")
      .run(Date.now() + this.loginDays * 86_400_000, hashToken(token));
  }

  deleteLogin(token: string): void {
    this.db.prepare("DELETE FROM logins WHERE token_hash = ?").run(hashToken(token));
  }
}
