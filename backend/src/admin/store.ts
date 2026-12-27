import type { Db } from "../db.js";
import type { SessionStatus } from "../sessions/store.js";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  createdAt: number;
  lastLoginAt: number;
  blockedAt: number | null;
  isAdmin: boolean;
  sessions: number;
  joined: number;
}

export interface AdminSession {
  id: string;
  code: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  status: SessionStatus;
  spokenLanguage: string;
  createdAt: number;
  startedAt: number | null;
  endedAt: number | null;
  listeners: number;
  captions: number;
}

export interface Page<T> {
  total: number;
  items: T[];
}

interface Count {
  key: string;
  count: number;
}

export const PAGE_SIZE = 25;
const DAY_MS = 86_400_000;

const normalize = (email: string) => email.trim().toLowerCase();

/** Finds `text` anywhere, treating % and _ as ordinary characters. */
const contains = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

const LISTENER_COUNT = `
  (SELECT COUNT(*) FROM participants p WHERE p.session_id = s.id) +
  (SELECT COUNT(*) FROM guest_participants g WHERE g.session_id = s.id)`;

/** What administrators see and change across all users and sessions. */
export class AdminStore {
  constructor(private readonly db: Db) {}

  /** Admins are kept by email, so someone can be added before they first sign in. */
  addAdmin(email: string, addedBy: string | null): void {
    this.db
      .prepare(
        `INSERT INTO admins (email, added_by, created_at) VALUES (?, ?, ?)
         ON CONFLICT (email) DO NOTHING`
      )
      .run(normalize(email), addedBy, Date.now());
  }

  removeAdmin(email: string): void {
    this.db.prepare("DELETE FROM admins WHERE email = ?").run(normalize(email));
  }

  listAdmins() {
    return this.db
      .prepare(
        `SELECT a.email, a.created_at AS createdAt, a.added_by AS addedBy,
                MIN(u.name) AS name
         FROM admins a LEFT JOIN users u ON LOWER(u.email) = a.email
         GROUP BY a.email ORDER BY a.created_at, a.email`
      )
      .all() as { email: string; createdAt: number; addedBy: string | null; name: string | null }[];
  }

  private readonly userSelect = `
    SELECT u.id, u.name, u.email, u.created_at AS createdAt, u.last_login_at AS lastLoginAt,
           u.blocked_at AS blockedAt,
           EXISTS (SELECT 1 FROM admins a WHERE a.email = LOWER(u.email)) AS isAdmin,
           (SELECT COUNT(*) FROM sessions s WHERE s.owner_id = u.id) AS sessions,
           (SELECT COUNT(*) FROM participants p WHERE p.user_id = u.id) AS joined
    FROM users u`;

  findUser(id: string): AdminUser | undefined {
    const row = this.db.prepare(`${this.userSelect} WHERE u.id = ?`).get(id) as AdminUser | undefined;
    return row && { ...row, isAdmin: Boolean(row.isAdmin) };
  }

  listUsers(search: string, page: number): Page<AdminUser> {
    const where = "WHERE u.name LIKE @search ESCAPE '\\' OR u.email LIKE @search ESCAPE '\\'";
    const values = { search: contains(search) };
    const rows = this.db
      .prepare(
        `${this.userSelect} ${where} ORDER BY u.created_at DESC, u.id LIMIT @limit OFFSET @offset`
      )
      .all({ ...values, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }) as AdminUser[];
    return {
      total: this.db.prepare(`SELECT COUNT(*) FROM users u ${where}`).pluck().get(values) as number,
      items: rows.map((row) => ({ ...row, isAdmin: Boolean(row.isAdmin) })),
    };
  }

  /** Blocking also signs the person out everywhere. */
  setBlocked(userId: string, blocked: boolean): void {
    this.db.transaction(() => {
      this.db
        .prepare("UPDATE users SET blocked_at = ? WHERE id = ?")
        .run(blocked ? Date.now() : null, userId);
      if (blocked) this.db.prepare("DELETE FROM logins WHERE user_id = ?").run(userId);
    })();
  }

  /** Removes the account, its sessions, and what the person said in other people's sessions. */
  deleteUser(userId: string): void {
    this.db.transaction(() => {
      // Without its speaker, a caption would look as if the host had said it.
      this.db.prepare("DELETE FROM segments WHERE speaker_id = ?").run(userId);
      this.db.prepare("DELETE FROM users WHERE id = ?").run(userId);
    })();
  }

  openSessionsOf(userId: string): string[] {
    return this.db
      .prepare("SELECT code FROM sessions WHERE owner_id = ? AND status != 'ended'")
      .pluck()
      .all(userId) as string[];
  }

  listSessions(filter: {
    search: string;
    status?: SessionStatus;
    ownerId?: string;
    page: number;
  }): Page<AdminSession> {
    const from = `
      FROM sessions s JOIN users u ON u.id = s.owner_id
      WHERE (s.code LIKE @search ESCAPE '\\' OR u.name LIKE @search ESCAPE '\\'
             OR u.email LIKE @search ESCAPE '\\')
        AND (@status IS NULL OR s.status = @status)
        AND (@ownerId IS NULL OR s.owner_id = @ownerId)`;
    const values = {
      search: contains(filter.search),
      status: filter.status ?? null,
      ownerId: filter.ownerId ?? null,
    };
    return {
      total: this.db.prepare(`SELECT COUNT(*) ${from}`).pluck().get(values) as number,
      items: this.db
        .prepare(
          `SELECT s.id, s.code, s.owner_id AS ownerId, u.name AS ownerName, u.email AS ownerEmail,
                  s.status, s.spoken_language AS spokenLanguage, s.created_at AS createdAt,
                  s.started_at AS startedAt, s.ended_at AS endedAt,
                  ${LISTENER_COUNT} AS listeners,
                  (SELECT COUNT(*) FROM segments c WHERE c.session_id = s.id) AS captions
           ${from} ORDER BY s.created_at DESC, s.id LIMIT @limit OFFSET @offset`
        )
        .all({
          ...values,
          limit: PAGE_SIZE,
          offset: (filter.page - 1) * PAGE_SIZE,
        }) as AdminSession[],
    };
  }

  deleteSession(id: string): void {
    this.db.prepare("DELETE FROM sessions WHERE id = ?").run(id);
  }

  /** `utcOffset` is the viewer's, in minutes, so days begin at their midnight. */
  stats(days: number, utcOffset: number) {
    const count = (sql: string, ...values: unknown[]) =>
      this.db.prepare(sql).pluck().get(...values) as number;
    const shift = utcOffset * 60_000;
    const today = Math.floor((Date.now() + shift) / DAY_MS);
    const firstDay = today - days + 1;
    const since = firstDay * DAY_MS - shift;

    const perDay = (table: "users" | "sessions") => {
      const rows = this.db
        .prepare(
          `SELECT CAST((created_at + @shift) / ${DAY_MS} AS INTEGER) AS day, COUNT(*) AS count
           FROM ${table} WHERE created_at >= @since GROUP BY day`
        )
        .all({ shift, since }) as { day: number; count: number }[];
      const counts = new Map(rows.map((row) => [row.day, row.count]));
      return Array.from({ length: days }, (_, index) => ({
        date: new Date((firstDay + index) * DAY_MS).toISOString().slice(0, 10),
        count: counts.get(firstDay + index) ?? 0,
      }));
    };

    return {
      totals: {
        users: count("SELECT COUNT(*) FROM users"),
        sessions: count("SELECT COUNT(*) FROM sessions"),
        listeners:
          count("SELECT COUNT(*) FROM participants") +
          count("SELECT COUNT(*) FROM guest_participants"),
        captions: count("SELECT COUNT(*) FROM segments"),
        translations: count("SELECT COUNT(*) FROM translations"),
      },
      recent: {
        users: count("SELECT COUNT(*) FROM users WHERE created_at >= ?", since),
        sessions: count("SELECT COUNT(*) FROM sessions WHERE created_at >= ?", since),
      },
      usersPerDay: perDay("users"),
      sessionsPerDay: perDay("sessions"),
      spoken: this.db
        .prepare(
          `SELECT spoken_language AS key, COUNT(*) AS count FROM sessions
           WHERE created_at >= ? GROUP BY key ORDER BY count DESC, key`
        )
        .all(since) as Count[],
      listened: this.db
        .prepare(
          `SELECT language AS key, COUNT(*) AS count FROM (
             SELECT language, joined_at FROM participants
             UNION ALL SELECT language, joined_at FROM guest_participants
           ) WHERE joined_at >= ? GROUP BY key ORDER BY count DESC, key`
        )
        .all(since) as Count[],
    };
  }
}
