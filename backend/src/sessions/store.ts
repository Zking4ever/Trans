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
  SELECT s.id, s.code, s.owner_id AS ownerId, u.name AS ownerName, s.status,
         s.spoken_language AS spokenLanguage, s.asr_method AS asrMethod,
         s.started_at AS startedAt, s.ended_at AS endedAt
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

  create(ownerId: string, spokenLanguage: string, asrMethod: string): Session {
    const insert = this.db.prepare(
      `INSERT INTO sessions (id, code, owner_id, spoken_language, asr_method, created_at)
       VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (code) DO NOTHING`
    );
    for (;;) {
      const code = randomCode();
      const { changes } = insert.run(
        randomUUID(), code, ownerId, spokenLanguage, asrMethod, Date.now()
      );
      if (changes === 1) return this.findByCode(code)!;
    }
  }

  findByCode(code: string): Session | undefined {
    return this.db.prepare(`${SESSION_SELECT} WHERE s.code = ?`).get(code) as Session | undefined;
  }

  listLive(): Session[] {
    return this.db.prepare(`${SESSION_SELECT} WHERE s.status = 'live'`).all() as Session[];
  }

  start(session: Session): void {
    session.startedAt ??= Date.now();
    session.status = "live";
    this.db
      .prepare("UPDATE sessions SET status = 'live', started_at = ? WHERE id = ?")
      .run(session.startedAt, session.id);
  }

  end(session: Session): void {
    session.endedAt = Date.now();
    session.status = "ended";
    this.db
      .prepare("UPDATE sessions SET status = 'ended', ended_at = ? WHERE id = ?")
      .run(session.endedAt, session.id);
  }

  updateSettings(session: Session, spokenLanguage: string, asrMethod: string): void {
    session.spokenLanguage = spokenLanguage;
    session.asrMethod = asrMethod;
    this.db
      .prepare("UPDATE sessions SET spoken_language = ?, asr_method = ? WHERE id = ?")
      .run(spokenLanguage, asrMethod, session.id);
  }

  recordParticipant(sessionId: string, person: Person, language: string): void {
    const now = Date.now();
    const [table, column] = person.isGuest
      ? ["guest_participants", "guest_id"]
      : ["participants", "user_id"];
    this.db
      .prepare(
        `INSERT INTO ${table} (session_id, ${column}, language, joined_at, last_seen_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (session_id, ${column}) DO UPDATE SET
           language = excluded.language, last_seen_at = excluded.last_seen_at`
      )
      .run(sessionId, person.id, language, now, now);
  }

  wasParticipant(sessionId: string, personId: string): boolean {
    return Boolean(
      this.db
        .prepare(
          `SELECT 1 FROM participants WHERE session_id = @sessionId AND user_id = @personId
           UNION ALL
           SELECT 1 FROM guest_participants WHERE session_id = @sessionId AND guest_id = @personId`
        )
        .get({ sessionId, personId })
    );
  }

  addSegment(
    sessionId: string,
    speaker: { userId: string; name: string },
    language: string,
    text: string,
    rawText: string
  ): Segment {
    const createdAt = Date.now();
    const { lastInsertRowid } = this.db
      .prepare(
        `INSERT INTO segments (session_id, speaker_id, language, text, raw_text, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(sessionId, speaker.userId, language, text, rawText, createdAt);
    return { id: Number(lastInsertRowid), speaker: speaker.name, language, text, createdAt };
  }

  /** The latest segments, oldest first, with their translation into `language` if there is one. */
  recentSegments(sessionId: string, language: string, limit = 50): TranslatedSegment[] {
    const rows = this.db
      .prepare(
        `SELECT g.id, u.name AS speaker, g.language, g.text, g.created_at AS createdAt,
                t.text AS translation
         FROM segments g
         JOIN sessions s ON s.id = g.session_id
         JOIN users u ON u.id = COALESCE(g.speaker_id, s.owner_id)
         LEFT JOIN translations t ON t.segment_id = g.id AND t.language = ?
         WHERE g.session_id = ? ORDER BY g.id DESC LIMIT ?`
      )
      .all(language, sessionId, limit) as TranslatedSegment[];
    return rows.reverse();
  }

  /** A caption's text in `language`, whether spoken in it or translated into it. */
  findCaption(sessionId: string, segmentId: number, language: string): string | undefined {
    return this.db
      .prepare(
        `SELECT CASE WHEN g.language = @language THEN g.text ELSE t.text END
         FROM segments g
         LEFT JOIN translations t ON t.segment_id = g.id AND t.language = @language
         WHERE g.id = @segmentId AND g.session_id = @sessionId`
      )
      .pluck()
      .get({ sessionId, segmentId, language }) as string | undefined;
  }

  saveTranslation(segmentId: number, language: string, text: string, provider: string): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO translations (segment_id, language, text, provider, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(segmentId, language, text, provider, Date.now());
  }
}
