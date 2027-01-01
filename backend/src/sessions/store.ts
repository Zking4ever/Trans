import { randomInt, randomUUID } from "node:crypto";
import type { Person } from "../auth/guests.js";
import type { Db } from "../db.js";

export type SessionStatus = "waiting" | "live" | "ended";

export interface Session {
  id: string;
  code: string;
  ownerId: string;
  ownerName: string;
  status: SessionStatus;
  spokenLanguage: string;
  asrMethod: string;
  startedAt: number | null;
  endedAt: number | null;
}

export interface Segment {
  id: number;
  speaker: string;
  language: string;
  text: string;
  createdAt: number;
}

export interface TranslatedSegment extends Segment {
  translation: string | null;
}

const SESSION_SELECT = `
  SELECT s.id, s.code, s.owner_id AS "ownerId", u.name AS "ownerName", s.status,
         s.spoken_language AS "spokenLanguage", s.asr_method AS "asrMethod",
         s.started_at AS "startedAt", s.ended_at AS "endedAt"
  FROM sessions s JOIN users u ON u.id = s.owner_id`;

const CODE_LETTERS = "abcdefghijkmnpqrstuvwxyz"; // No "l" or "o": easy to misread.
export const CODE_PATTERN = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/;

function randomCode(): string {
  const part = (length: number) =>
    Array.from({ length }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("");
  return `${part(3)}-${part(4)}-${part(3)}`;
}

export class SessionStore {
  constructor(private readonly db: Db) {}

  async create(ownerId: string, spokenLanguage: string, asrMethod: string): Promise<Session> {
    const sql = `INSERT INTO sessions (id, code, owner_id, spoken_language, asr_method, created_at)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (code) DO NOTHING`;
    for (;;) {
      const code = randomCode();
      const { rowCount } = await this.db.query(sql, [
        randomUUID(),
        code,
        ownerId,
        spokenLanguage,
        asrMethod,
        Date.now(),
      ]);
      if (rowCount === 1) return (await this.findByCode(code))!;
    }
  }

  async findByCode(code: string): Promise<Session | undefined> {
    const { rows } = await this.db.query<Session>(`${SESSION_SELECT} WHERE s.code = $1`, [code]);
    return rows[0];
  }

  async listLive(): Promise<Session[]> {
    const { rows } = await this.db.query<Session>(`${SESSION_SELECT} WHERE s.status = 'live'`);
    return rows;
  }

  async start(session: Session): Promise<void> {
    session.startedAt ??= Date.now();
    session.status = "live";
    await this.db.query("UPDATE sessions SET status = 'live', started_at = $1 WHERE id = $2", [
      session.startedAt,
      session.id,
    ]);
  }

  async end(session: Session): Promise<void> {
    session.endedAt = Date.now();
    session.status = "ended";
    await this.db.query("UPDATE sessions SET status = 'ended', ended_at = $1 WHERE id = $2", [
      session.endedAt,
      session.id,
    ]);
  }

  async updateSettings(session: Session, spokenLanguage: string, asrMethod: string): Promise<void> {
    session.spokenLanguage = spokenLanguage;
    session.asrMethod = asrMethod;
    await this.db.query("UPDATE sessions SET spoken_language = $1, asr_method = $2 WHERE id = $3", [
      spokenLanguage,
      asrMethod,
      session.id,
    ]);
  }

  async recordParticipant(sessionId: string, person: Person, language: string): Promise<void> {
    const now = Date.now();
    const [table, column] = person.isGuest
      ? ["guest_participants", "guest_id"]
      : ["participants", "user_id"];
    await this.db.query(
      `INSERT INTO ${table} (session_id, ${column}, language, joined_at, last_seen_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (session_id, ${column}) DO UPDATE SET
         language = excluded.language, last_seen_at = excluded.last_seen_at`,
      [sessionId, person.id, language, now, now]
    );
  }

  async wasParticipant(sessionId: string, personId: string): Promise<boolean> {
    const { rows } = await this.db.query(
      `SELECT 1 FROM participants WHERE session_id = $1 AND user_id = $2
       UNION ALL
       SELECT 1 FROM guest_participants WHERE session_id = $1 AND guest_id = $2`,
      [sessionId, personId]
    );
    return rows.length > 0;
  }

  async addSegment(
    sessionId: string,
    speaker: { userId: string; name: string },
    language: string,
    text: string,
    rawText: string
  ): Promise<Segment> {
    const createdAt = Date.now();
    const { rows } = await this.db.query<{ id: number }>(
      `INSERT INTO segments (session_id, speaker_id, language, text, raw_text, created_at)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [sessionId, speaker.userId, language, text, rawText, createdAt]
    );
    return { id: Number(rows[0]!.id), speaker: speaker.name, language, text, createdAt };
  }

  /** The latest segments, oldest first, with their translation into `language` if there is one. */
  async recentSegments(
    sessionId: string,
    language: string,
    limit = 50
  ): Promise<TranslatedSegment[]> {
    const { rows } = await this.db.query<TranslatedSegment>(
      `SELECT g.id, u.name AS speaker, g.language, g.text, g.created_at AS "createdAt",
              t.text AS translation
       FROM segments g
       JOIN sessions s ON s.id = g.session_id
       JOIN users u ON u.id = COALESCE(g.speaker_id, s.owner_id)
       LEFT JOIN translations t ON t.segment_id = g.id AND t.language = $1
       WHERE g.session_id = $2 ORDER BY g.id DESC LIMIT $3`,
      [language, sessionId, limit]
    );
    return rows.reverse();
  }

  /** A caption's text in `language`, whether spoken in it or translated into it. */
  async findCaption(
    sessionId: string,
    segmentId: number,
    language: string
  ): Promise<string | undefined> {
    const { rows } = await this.db.query<{ text: string | null }>(
      `SELECT CASE WHEN g.language = $1 THEN g.text ELSE t.text END AS text
       FROM segments g
       LEFT JOIN translations t ON t.segment_id = g.id AND t.language = $1
       WHERE g.id = $2 AND g.session_id = $3`,
      [language, segmentId, sessionId]
    );
    return rows[0]?.text ?? undefined;
  }

  async saveTranslation(
    segmentId: number,
    language: string,
    text: string,
    provider: string
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO translations (segment_id, language, text, provider, created_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (segment_id, language) DO UPDATE SET
         text = excluded.text, provider = excluded.provider, created_at = excluded.created_at`,
      [segmentId, language, text, provider, Date.now()]
    );
  }
}
