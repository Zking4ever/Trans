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
  u.id, u.email, u.name, u.avatar_url AS "avatarUrl",
  u.spoken_language AS "spokenLanguage",
  u.listener_language AS "listenerLanguage",
  u.asr_method AS "asrMethod",
  (a.email IS NOT NULL) AS "isAdmin"`;

const toUser = (row: User | undefined) =>
  row ? { ...row, isAdmin: Boolean(row.isAdmin) } : undefined;

/** Only hashes are stored, so a leaked database does not leak usable logins. */
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export class UserStore {
  constructor(
    private readonly db: Db,
    private readonly loginDays: number
  ) {}

  /** Creates the user on first sign-in and refreshes their Google details after that. */
  async upsertFromGoogle(profile: GoogleProfile): Promise<User> {
    const now = Date.now();
    const { rows } = await this.db.query<{ id: string }>(
      `INSERT INTO users (id, google_sub, email, name, avatar_url, created_at, last_login_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (google_sub) DO UPDATE SET
         email = excluded.email, name = excluded.name,
         avatar_url = excluded.avatar_url, last_login_at = excluded.last_login_at
       RETURNING id`,
      [randomUUID(), profile.sub, profile.email, profile.name, profile.picture, now, now]
    );
    return (await this.get(rows[0]!.id))!;
  }

  async get(id: string): Promise<User | undefined> {
    const { rows } = await this.db.query<User>(
      `SELECT ${USER_COLUMNS} FROM users u LEFT JOIN admins a ON a.email = LOWER(u.email) WHERE u.id = $1`,
      [id]
    );
    return toUser(rows[0]);
  }

  async isBlocked(id: string): Promise<boolean> {
    const { rows } = await this.db.query<{ blocked_at: number | null }>(
      "SELECT blocked_at FROM users WHERE id = $1",
      [id]
    );
    return rows[0]?.blocked_at != null;
  }

  async updatePreferences(user: User, patch: Partial<Preferences>): Promise<User> {
    const next = { ...user, ...patch };
    await this.db.query(
      `UPDATE users SET spoken_language = $1,
         listener_language = $2, asr_method = $3
       WHERE id = $4`,
      [next.spokenLanguage, next.listenerLanguage, next.asrMethod, next.id]
    );
    return next;
  }

  async createLogin(userId: string): Promise<{ token: string; maxAgeSeconds: number }> {
    const token = randomBytes(32).toString("base64url");
    const now = Date.now();
    const maxAgeSeconds = Math.round(this.loginDays * 86_400);
    await this.db.query("DELETE FROM logins WHERE expires_at < $1", [now]);
    await this.db.query(
      "INSERT INTO logins (token_hash, user_id, created_at, expires_at) VALUES ($1, $2, $3, $4)",
      [hashToken(token), userId, now, now + maxAgeSeconds * 1000]
    );
    return { token, maxAgeSeconds };
  }

  async findByToken(token: string | undefined): Promise<User | undefined> {
    if (!token) return undefined;
    const { rows } = await this.db.query<User>(
      `SELECT ${USER_COLUMNS} FROM logins l
       JOIN users u ON u.id = l.user_id
       LEFT JOIN admins a ON a.email = LOWER(u.email)
       WHERE l.token_hash = $1 AND l.expires_at > $2`,
      [hashToken(token), Date.now()]
    );
    return toUser(rows[0]);
  }

  /** Starts the login's time limit again. */
  async renewLogin(token: string): Promise<void> {
    await this.db.query("UPDATE logins SET expires_at = $1 WHERE token_hash = $2", [
      Date.now() + this.loginDays * 86_400_000,
      hashToken(token),
    ]);
  }

  async deleteLogin(token: string): Promise<void> {
    await this.db.query("DELETE FROM logins WHERE token_hash = $1", [hashToken(token)]);
  }
}
