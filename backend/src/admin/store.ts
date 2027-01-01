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

/** Normalizes search text for literal substring matching. */
const searchNeedle = (text: string) => text.toLowerCase();

/** What administrators see and change across all users and sessions. */
export class AdminStore {
  constructor(private readonly db: Db) {}

  /** Admins are kept by email, so someone can be added before they first sign in. */
  async addAdmin(email: string, addedBy: string | null): Promise<void> {
    await this.db.query(
      `INSERT INTO admins (email, added_by, created_at) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING`,
      [normalize(email), addedBy, Date.now()]
    );
  }

  async removeAdmin(email: string): Promise<void> {
    await this.db.query("DELETE FROM admins WHERE email = $1", [normalize(email)]);
  }

  async listAdmins() {
    const { rows } = await this.db.query<{
      email: string;
      createdAt: number;
      addedBy: string | null;
      name: string | null;
    }>(
      `SELECT a.email, a.created_at AS "createdAt", a.added_by AS "addedBy",
              MIN(u.name) AS name
       FROM admins a LEFT JOIN users u ON LOWER(u.email) = a.email
       GROUP BY a.email, a.created_at, a.added_by ORDER BY a.created_at, a.email`
    );
    return rows;
  }

  private readonly userSelect = `
    SELECT u.id, u.name, u.email, u.created_at AS "createdAt", u.last_login_at AS "lastLoginAt",
           u.blocked_at AS "blockedAt",
           (a.email IS NOT NULL) AS "isAdmin",
           COALESCE(sc.count, 0) AS sessions,
           COALESCE(pc.count, 0) AS joined
    FROM users u
    LEFT JOIN admins a ON a.email = LOWER(u.email)
    LEFT JOIN (SELECT owner_id, COUNT(*) AS count FROM sessions GROUP BY owner_id) sc ON sc.owner_id = u.id
    LEFT JOIN (SELECT user_id, COUNT(*) AS count FROM participants GROUP BY user_id) pc ON pc.user_id = u.id`;

  async findUser(id: string): Promise<AdminUser | undefined> {
    const { rows } = await this.db.query<AdminUser>(`${this.userSelect} WHERE u.id = $1`, [id]);
    const row = rows[0];
    return row && { ...row, isAdmin: Boolean(row.isAdmin) };
  }

  async listUsers(search: string, page: number): Promise<Page<AdminUser>> {
    const where = "WHERE STRPOS(LOWER(u.name), $1) > 0 OR STRPOS(LOWER(u.email), $1) > 0";
    const searchVal = searchNeedle(search);
    const [{ rows }, countRes] = await Promise.all([
      this.db.query<AdminUser>(
        `${this.userSelect} ${where} ORDER BY u.created_at DESC, u.id LIMIT $2 OFFSET $3`,
        [searchVal, PAGE_SIZE, (page - 1) * PAGE_SIZE]
      ),
      this.db.query<{ total: number }>(`SELECT COUNT(*) AS total FROM users u ${where}`, [
        searchVal,
      ]),
    ]);
    return {
      total: Number(countRes.rows[0]?.total ?? 0),
      items: rows.map((row) => ({ ...row, isAdmin: Boolean(row.isAdmin) })),
    };
  }

  /** Blocking also signs the person out everywhere. */
  async setBlocked(userId: string, blocked: boolean): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("UPDATE users SET blocked_at = $1 WHERE id = $2", [
        blocked ? Date.now() : null,
        userId,
      ]);
      if (blocked) await tx.query("DELETE FROM logins WHERE user_id = $1", [userId]);
    });
  }

  /** Removes the account, its sessions, and what the person said in other people's sessions. */
  async deleteUser(userId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      // Without its speaker, a caption would look as if the host had said it.
      await tx.query("DELETE FROM segments WHERE speaker_id = $1", [userId]);
      await tx.query("DELETE FROM users WHERE id = $1", [userId]);
    });
  }

  async openSessionsOf(userId: string): Promise<string[]> {
    const { rows } = await this.db.query<{ code: string }>(
      "SELECT code FROM sessions WHERE owner_id = $1 AND status != 'ended'",
      [userId]
    );
    return rows.map((row) => row.code);
  }

  async listSessions(filter: {
    search: string;
    status?: SessionStatus;
    ownerId?: string;
    page: number;
  }): Promise<Page<AdminSession>> {
    const where = `
      WHERE (STRPOS(LOWER(s.code), $1) > 0 OR STRPOS(LOWER(u.name), $1) > 0
             OR STRPOS(LOWER(u.email), $1) > 0)
        AND ($2::text IS NULL OR s.status = $2)
        AND ($3::text IS NULL OR s.owner_id = $3)`;
    const filterParams = [searchNeedle(filter.search), filter.status ?? null, filter.ownerId ?? null];
    const [itemsRes, countRes] = await Promise.all([
      this.db.query<AdminSession>(
        `SELECT s.id, s.code, s.owner_id AS "ownerId", u.name AS "ownerName", u.email AS "ownerEmail",
                s.status, s.spoken_language AS "spokenLanguage", s.created_at AS "createdAt",
                s.started_at AS "startedAt", s.ended_at AS "endedAt",
                COALESCE(pc.count, 0) + COALESCE(gc.count, 0) AS listeners,
                COALESCE(cc.count, 0) AS captions
         FROM sessions s
         JOIN users u ON u.id = s.owner_id
         LEFT JOIN (SELECT session_id, COUNT(*) AS count FROM participants GROUP BY session_id) pc ON pc.session_id = s.id
         LEFT JOIN (SELECT session_id, COUNT(*) AS count FROM guest_participants GROUP BY session_id) gc ON gc.session_id = s.id
         LEFT JOIN (SELECT session_id, COUNT(*) AS count FROM segments GROUP BY session_id) cc ON cc.session_id = s.id
         ${where}
         ORDER BY s.created_at DESC, s.id LIMIT $4 OFFSET $5`,
        [...filterParams, PAGE_SIZE, (filter.page - 1) * PAGE_SIZE]
      ),
      this.db.query<{ total: number }>(
        `SELECT COUNT(*) AS total FROM sessions s JOIN users u ON u.id = s.owner_id ${where}`,
        filterParams
      ),
    ]);
    return {
      total: Number(countRes.rows[0]?.total ?? 0),
      items: itemsRes.rows,
    };
  }

  async deleteSession(id: string): Promise<void> {
    await this.db.query("DELETE FROM sessions WHERE id = $1", [id]);
  }

  /** `utcOffset` is the viewer's, in minutes, so days begin at their midnight. */
  async stats(days: number, utcOffset: number) {
    const count = async (sql: string, ...values: unknown[]) => {
      const { rows } = await this.db.query<{ count: number }>(sql, values);
      return Number(rows[0]?.count ?? 0);
    };
    const shift = utcOffset * 60_000;
    const today = Math.floor((Date.now() + shift) / DAY_MS);
    const firstDay = today - days + 1;
    const since = firstDay * DAY_MS - shift;

    const perDay = async (table: "users" | "sessions") => {
      const { rows } = await this.db.query<{ day: number; count: number }>(
        `SELECT CAST((created_at + $1::bigint) / ${DAY_MS} AS INTEGER) AS day, COUNT(*) AS count
         FROM ${table} WHERE created_at >= $2 GROUP BY day`,
        [shift, since]
      );
      const counts = new Map(rows.map((row) => [Number(row.day), Number(row.count)]));
      return Array.from({ length: days }, (_, index) => ({
        date: new Date((firstDay + index) * DAY_MS).toISOString().slice(0, 10),
        count: counts.get(firstDay + index) ?? 0,
      }));
    };

    const [
      usersTotal,
      sessionsTotal,
      participantsTotal,
      guestsTotal,
      captionsTotal,
      translationsTotal,
      recentUsers,
      recentSessions,
      usersPerDay,
      sessionsPerDay,
      spokenRes,
      listenedRes,
    ] = await Promise.all([
      count("SELECT COUNT(*) AS count FROM users"),
      count("SELECT COUNT(*) AS count FROM sessions"),
      count("SELECT COUNT(*) AS count FROM participants"),
      count("SELECT COUNT(*) AS count FROM guest_participants"),
      count("SELECT COUNT(*) AS count FROM segments"),
      count("SELECT COUNT(*) AS count FROM translations"),
      count("SELECT COUNT(*) AS count FROM users WHERE created_at >= $1", since),
      count("SELECT COUNT(*) AS count FROM sessions WHERE created_at >= $1", since),
      perDay("users"),
      perDay("sessions"),
      this.db.query<Count>(
        `SELECT spoken_language AS key, COUNT(*) AS count FROM sessions
         WHERE created_at >= $1 GROUP BY spoken_language ORDER BY count DESC, key`,
        [since]
      ),
      this.db.query<Count>(
        `SELECT language AS key, COUNT(*) AS count FROM (
           SELECT language, joined_at FROM participants
           UNION ALL SELECT language, joined_at FROM guest_participants
         ) AS sub WHERE joined_at >= $1 GROUP BY language ORDER BY count DESC, key`,
        [since]
      ),
    ]);

    return {
      totals: {
        users: usersTotal,
        sessions: sessionsTotal,
        listeners: participantsTotal + guestsTotal,
        captions: captionsTotal,
        translations: translationsTotal,
      },
      recent: {
        users: recentUsers,
        sessions: recentSessions,
      },
      usersPerDay,
      sessionsPerDay,
      spoken: spokenRes.rows,
      listened: listenedRes.rows,
    };
  }
}
