import type { FastifyBaseLogger } from "fastify";
import type { Server, Socket } from "socket.io";
import { z } from "zod";
import type { User } from "../auth/users.js";
import { type Config, joinUrl } from "../config.js";
import { AppError } from "../errors.js";
import { isLanguage } from "../languages.js";
import { CODE_PATTERN, type Segment, type Session, type SessionStore } from "../sessions/store.js";
import { cleanText, TranscriptCleaner } from "../text/cleaner.js";
import type { Translator } from "../translation/translator.js";

interface Listener {
  user: User;
  handRaised: boolean;
  /** One person can have several tabs open, each with its own language. */
  tabs: Map<string, string>;
}

/** State that only matters while people are connected. */
interface LiveSession {
  session: Session;
  hostTabs: Set<string>;
  /** The one host tab whose microphone is used; a second one would double the text. */
  speakingTab: string | null;
  listeners: Map<string, Listener>;
  cleaner: TranscriptCleaner;
  /** What was said last, given to the translator as context. */
  context: Segment[];
  endTimer: NodeJS.Timeout | null;
}

interface Connection {
  live: LiveSession;
  isHost: boolean;
}

const CONTEXT_SEGMENTS = 2;
const BACKFILL_SEGMENTS = 5;
const MAX_EVENTS_PER_SECOND = 30;

const language = z.string().refine(isLanguage, "Unknown language");
const speech = z.object({ text: z.string().max(4000) });
const schemas = {
  join: z.object({ code: z.string().regex(CODE_PATTERN), language }),
  empty: z.unknown(),
  language: z.object({ language }),
  hand: z.object({ raised: z.boolean() }),
  lowerHand: z.object({ userId: z.string() }),
  settings: z.object({ spokenLanguage: language, asrMethod: z.string().max(32) }),
  speech,
};

const room = (session: Session) => `session:${session.id}`;
const hostRoom = (session: Session) => `session:${session.id}:host`;
const languageRoom = (session: Session, code: string) => `session:${session.id}:lang:${code}`;

export class SessionHub {
  private readonly live = new Map<string, LiveSession>();
  private readonly connections = new Map<string, Connection>();

  constructor(
    private readonly io: Server,
    private readonly sessions: SessionStore,
    private readonly translator: Translator,
    private readonly config: Config,
    private readonly log: FastifyBaseLogger
  ) {
    // Sessions left live by a restart end too, unless their host comes back.
    for (const session of sessions.listLive()) this.scheduleEnd(this.open(session));
  }

  close(): void {
    for (const live of this.live.values()) if (live.endTimer) clearTimeout(live.endTimer);
  }

  connect(socket: Socket, user: User): void {
    let windowStart = 0;
    let events = 0;

    /** Validates the payload and always answers, with either the result or an error. */
    const on = <T>(event: string, schema: z.ZodType<T>, handler: (payload: T) => unknown) => {
      socket.on(event, (...args: unknown[]) => {
        // The reply callback comes last, and first when there is no payload.
        const reply = args.at(-1);
        const respond = typeof reply === "function" ? reply : () => {};
        const payload = typeof args[0] === "function" ? undefined : args[0];
        const now = Date.now();
        if (now - windowStart > 1000) {
          windowStart = now;
          events = 0;
        }
        if (++events > MAX_EVENTS_PER_SECOND) {
          respond({ ok: false, code: "too_fast", message: "Too many messages. Slow down." });
          return;
        }
        try {
          const parsed = schema.safeParse(payload);
          if (!parsed.success) throw new AppError(400, "invalid", "That request was not valid.");
          respond({ ok: true, data: handler(parsed.data) ?? null });
        } catch (error) {
          if (error instanceof AppError) {
            respond({ ok: false, code: error.code, message: error.message });
          } else {
            this.log.error({ err: error, event }, "Realtime handler failed");
            respond({ ok: false, code: "internal", message: "Something went wrong." });
          }
        }
      });
    };

    const host = () => {
      const connection = this.connections.get(socket.id);
      if (!connection?.isHost) throw new AppError(403, "not_host", "Only the host can do that.");
      return connection.live;
    };
    const listener = () => {
      const connection = this.connections.get(socket.id);
      const entry = connection?.live.listeners.get(user.id);
      if (!connection || !entry) throw new AppError(403, "not_joined", "Join the session first.");
      return { live: connection.live, entry };
    };

    on("session:join", schemas.join, (input) => this.join(socket, user, input));

    on("listener:language", schemas.language, (input) => {
      const { live, entry } = listener();
      const { session } = live;
      const previous = entry.tabs.get(socket.id);
      if (previous) socket.leave(languageRoom(session, previous));
      entry.tabs.set(socket.id, input.language);
      socket.join(languageRoom(session, input.language));
      this.sessions.recordParticipant(session.id, user.id, input.language);
      this.announceListeners(live);
      return { segments: this.segmentsFor(session, input.language) };
    });

    on("listener:hand", schemas.hand, ({ raised }) => {
      const { live, entry } = listener();
      this.setHand(live, entry, raised);
    });

    on("host:lower-hand", schemas.lowerHand, ({ userId }) => {
      const live = host();
      const entry = live.listeners.get(userId);
      if (entry) this.setHand(live, entry, false);
    });

    on("host:start", schemas.empty, () => {
      const live = host();
      if (live.speakingTab && live.speakingTab !== socket.id) {
        this.io.to(live.speakingTab).emit("host:replaced");
      }
      live.speakingTab = socket.id;
      if (live.session.status !== "live") {
        this.sessions.start(live.session);
        this.announceState(live);
      }
      return this.describe(live);
    });

    on("host:settings", schemas.settings, ({ spokenLanguage, asrMethod }) => {
      const live = host();
      if (spokenLanguage !== live.session.spokenLanguage) {
        live.cleaner.reset();
        live.context = [];
      }
      this.sessions.updateSettings(live.session, spokenLanguage, asrMethod);
      this.announceState(live);
    });

    on("host:end", schemas.empty, () => this.end(host()));

    const speaking = () => {
      const live = host();
      if (live.session.status !== "live" || live.speakingTab !== socket.id) {
        throw new AppError(409, "not_speaking", "This tab is not the active microphone.");
      }
      return live;
    };

    on("speech:interim", schemas.speech, ({ text }) => {
      const { session } = speaking();
      this.io
        .to(room(session))
        .volatile.emit("transcript:interim", { text: cleanText(text, session.spokenLanguage) });
    });

    on("speech:final", schemas.speech, ({ text }) => this.addSpeech(speaking(), text));

    socket.on("disconnect", () => this.leave(socket, user));
  }

  private open(session: Session): LiveSession {
    let live = this.live.get(session.id);
    if (!live) {
      live = {
        session,
        hostTabs: new Set(),
        speakingTab: null,
        listeners: new Map(),
        cleaner: new TranscriptCleaner(),
        context: [],
        endTimer: null,
      };
      this.live.set(session.id, live);
    }
    return live;
  }

  private join(socket: Socket, user: User, input: { code: string; language: string }) {
    const session = this.sessions.findByCode(input.code);
    if (!session) {
      throw new AppError(404, "not_found", "No session has this code. Check it and try again.");
    }
    const isHost = session.ownerId === user.id;

    if (session.status === "ended") {
      // The transcript stays readable, but only for people who were there.
      if (!isHost && !this.sessions.wasParticipant(session.id, user.id)) {
        throw new AppError(410, "ended", "This session has already ended.");
      }
      return {
        role: isHost ? "owner" : "listener",
        state: this.describeSession(session, false),
        segments: this.sessions.recentSegments(session.id, input.language),
      };
    }

    this.leave(socket, user); // Joining twice from one tab must not count twice.
    const live = this.open(session);
    this.connections.set(socket.id, { live, isHost });
    socket.join(room(session));

    if (isHost) {
      socket.join(hostRoom(session));
      live.hostTabs.add(socket.id);
      if (live.endTimer) clearTimeout(live.endTimer);
      live.endTimer = null;
      this.announceState(live);
    } else {
      let entry = live.listeners.get(user.id);
      if (!entry) {
        entry = { user, handRaised: false, tabs: new Map() };
        live.listeners.set(user.id, entry);
      }
      entry.tabs.set(socket.id, input.language);
      socket.join(languageRoom(session, input.language));
      this.sessions.recordParticipant(session.id, user.id, input.language);
      this.announceListeners(live);
    }

    return {
      role: isHost ? "owner" : "listener",
      state: this.describe(live),
      segments: isHost
        ? this.sessions.recentSegments(session.id, session.spokenLanguage)
        : this.segmentsFor(live.session, input.language),
      listeners: isHost ? this.describeListeners(live) : undefined,
      handRaised: live.listeners.get(user.id)?.handRaised ?? false,
    };
  }

  private leave(socket: Socket, user: User): void {
    const connection = this.connections.get(socket.id);
    if (!connection) return;
    this.connections.delete(socket.id);
    const { live, isHost } = connection;

    for (const name of socket.rooms) if (name !== socket.id) socket.leave(name);

    if (isHost) {
      live.hostTabs.delete(socket.id);
      if (live.speakingTab === socket.id) live.speakingTab = null;
      if (live.hostTabs.size === 0 && live.session.status === "live") {
        this.scheduleEnd(live);
        this.announceState(live);
      }
    } else {
      const entry = live.listeners.get(user.id);
      entry?.tabs.delete(socket.id);
      if (entry?.tabs.size === 0) live.listeners.delete(user.id);
      this.announceListeners(live);
    }

    const empty = live.hostTabs.size === 0 && live.listeners.size === 0;
    if (empty && live.session.status !== "live") this.live.delete(live.session.id);
  }

  private scheduleEnd(live: LiveSession): void {
    if (live.endTimer) clearTimeout(live.endTimer);
    live.endTimer = setTimeout(() => this.end(live), this.config.HOST_GRACE_MINUTES * 60_000);
    live.endTimer.unref();
  }

  private end(live: LiveSession): void {
    if (live.endTimer) clearTimeout(live.endTimer);
    this.sessions.end(live.session);
    this.announceState(live);
    this.live.delete(live.session.id);
    for (const [id, connection] of this.connections) {
      if (connection.live === live) this.connections.delete(id);
    }
    this.io.in(room(live.session)).socketsLeave(room(live.session));
  }

  private setHand(live: LiveSession, entry: Listener, raised: boolean): void {
    entry.handRaised = raised;
    for (const tab of entry.tabs.keys()) this.io.to(tab).emit("listener:hand", { raised });
    this.announceListeners(live);
  }

  private addSpeech(live: LiveSession, raw: string): void {
    const { session } = live;
    const text = live.cleaner.push(raw, session.spokenLanguage);
    if (!text) {
      this.io.to(room(session)).emit("transcript:interim", { text: "" });
      return;
    }
    const segment = this.sessions.addSegment(session.id, session.spokenLanguage, text, raw);
    this.io.to(room(session)).emit("transcript:segment", segment);

    const context = live.context.map((item) => item.text);
    live.context = [...live.context, segment].slice(-CONTEXT_SEGMENTS);

    const targets = new Set([...live.listeners.values()].flatMap((entry) => [...entry.tabs.values()]));
    for (const target of targets) void this.translate(session, segment, target, context);
  }

  private async translate(
    session: Session,
    segment: Segment,
    target: string,
    context: string[] = []
  ): Promise<void> {
    if (target === segment.language) return;
    let text: string | null = null;
    try {
      const result = await this.translator.translate(segment.text, segment.language, target, context);
      text = result.text;
      this.sessions.saveTranslation(segment.id, target, text, result.provider);
    } catch (error) {
      this.log.warn({ segment: segment.id, target, reason: String(error) }, "Caption not translated");
    }
    // `null` tells listeners the translation failed, so they are not left waiting.
    this.io
      .to(languageRoom(session, target))
      .emit("transcript:translation", { segmentId: segment.id, language: target, text });
  }

  /** Recent captions for someone who just joined or switched language. */
  private segmentsFor(session: Session, target: string) {
    const segments = this.sessions.recentSegments(session.id, target);
    for (const segment of segments.slice(-BACKFILL_SEGMENTS)) {
      if (segment.translation === null) void this.translate(session, segment, target);
    }
    return segments;
  }

  private describeSession(session: Session, hostOnline: boolean) {
    const { code, ownerName, status, spokenLanguage, asrMethod, startedAt, endedAt } = session;
    return {
      code,
      joinUrl: joinUrl(this.config, code),
      ownerName,
      status,
      spokenLanguage,
      asrMethod,
      startedAt,
      endedAt,
      hostOnline,
    };
  }

  private describe(live: LiveSession) {
    return this.describeSession(live.session, live.hostTabs.size > 0);
  }

  private describeListeners(live: LiveSession) {
    return [...live.listeners.values()].map(({ user, handRaised, tabs }) => ({
      id: user.id,
      name: user.name,
      avatarUrl: user.avatarUrl,
      language: [...tabs.values()].at(-1),
      handRaised,
    }));
  }

  private announceState(live: LiveSession): void {
    this.io.to(room(live.session)).emit("session:state", this.describe(live));
  }

  private announceListeners(live: LiveSession): void {
    this.io.to(hostRoom(live.session)).emit("session:listeners", this.describeListeners(live));
  }
}
