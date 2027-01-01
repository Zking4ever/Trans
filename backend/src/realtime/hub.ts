import type { FastifyBaseLogger } from "fastify";
import type { Server, Socket } from "socket.io";
import { z } from "zod";
import type { Person } from "../auth/guests.js";
import { type Config, joinUrl } from "../config.js";
import { AppError } from "../errors.js";
import { isLanguage } from "../languages.js";
import { CODE_PATTERN, type Segment, type Session, type SessionStore } from "../sessions/store.js";
import { cleanText, TranscriptCleaner } from "../text/cleaner.js";
import type { Translator } from "../translation/translator.js";

interface Listener {
  person: Person;
  handRaised: boolean;
  /** One person can have several tabs open, each with its own language. */
  tabs: Map<string, string>;
}

/** Someone whose speech becomes the captions: the host, or a listener given the microphone. */
interface Speaker {
  userId: string;
  name: string;
  language: string;
  /** The one tab whose microphone is used; a second one would double the text. */
  tab: string | null;
  micOn: boolean;
  cleaner: TranscriptCleaner;
}

/** State that only matters while people are connected. */
interface LiveSession {
  session: Session;
  hostTabs: Set<string>;
  host: Speaker;
  /** The listener who has the microphone. The host is silent until it comes back. */
  guest: Speaker | null;
  /** Changes whenever the microphone changes hands, so nobody's mic stays on by accident. */
  turn: number;
  /** Who spoke before this turn. Their last words may still be on the way. */
  previous: { speaker: Speaker; until: number } | null;
  guestTimer: NodeJS.Timeout | null;
  listeners: Map<string, Listener>;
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
const LAST_WORDS_MS = 8000;
/** A listener who loses the connection keeps the microphone this long. */
const GUEST_GRACE_MS = 15_000;

const language = z.string().refine(isLanguage, "Unknown language");
const speech = z.object({ text: z.string().max(4000) });
const schemas = {
  join: z.object({ code: z.string().regex(CODE_PATTERN), language }),
  empty: z.unknown(),
  language: z.object({ language }),
  hand: z.object({ raised: z.boolean() }),
  person: z.object({ userId: z.string() }),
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
  ) {}

  async init(): Promise<void> {
    // Sessions left live by a restart end too, unless their host comes back.
    for (const session of await this.sessions.listLive()) {
      if (!this.live.has(session.id)) this.scheduleEnd(this.open(session));
    }
  }

  close(): void {
    for (const live of this.live.values()) {
      if (live.endTimer) clearTimeout(live.endTimer);
      if (live.guestTimer) clearTimeout(live.guestTimer);
    }
  }

  connect(socket: Socket, person: Person): void {
    let windowStart = 0;
    let events = 0;

    /** Validates the payload and always answers, with either the result or an error. */
    const on = <T>(event: string, schema: z.ZodType<T>, handler: (payload: T) => unknown) => {
      socket.on(event, async (...args: unknown[]) => {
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
          respond({ ok: true, data: (await handler(parsed.data)) ?? null });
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
      const entry = connection?.live.listeners.get(person.id);
      if (!connection || !entry) throw new AppError(403, "not_joined", "Join the session first.");
      return { live: connection.live, entry };
    };

    on("session:join", schemas.join, (input) => this.join(socket, person, input));

    on("listener:language", schemas.language, async (input) => {
      const { live, entry } = listener();
      const { session } = live;
      const previous = entry.tabs.get(socket.id);
      if (previous) socket.leave(languageRoom(session, previous));
      entry.tabs.set(socket.id, input.language);
      socket.join(languageRoom(session, input.language));
      await this.sessions.recordParticipant(session.id, person, input.language);
      this.announceListeners(live);
      return { segments: await this.segmentsFor(session, input.language) };
    });

    on("listener:hand", schemas.hand, ({ raised }) => {
      const { live, entry } = listener();
      if (raised && person.isGuest) {
        throw new AppError(401, "signed_out", "Sign in to raise your hand.");
      }
      if (raised && live.guest?.userId === person.id) return; // Already has the microphone.
      this.setHand(live, entry, raised);
    });

    on("host:give-mic", schemas.person, ({ userId }) => {
      const live = host();
      const entry = live.listeners.get(userId);
      if (!entry?.handRaised) {
        throw new AppError(409, "no_hand", "This person is no longer asking to speak.");
      }
      if (live.session.status !== "live") {
        throw new AppError(409, "not_live", "Start the session before you give someone the mic.");
      }
      this.setHand(live, entry, false);
      this.setGuest(live, {
        userId,
        name: entry.person.name,
        language: [...entry.tabs.values()].at(-1)!,
        tab: null,
        micOn: false,
        cleaner: new TranscriptCleaner(),
      });
    });

    on("host:take-mic", schemas.empty, () => {
      const live = host();
      if (live.guest) this.setGuest(live, null);
    });

    const guest = () => {
      const { live } = listener();
      if (live.guest?.userId !== person.id) {
        throw new AppError(409, "no_mic", "You do not have the microphone right now.");
      }
      return { live, speaker: live.guest };
    };

    on("speaker:start", schemas.language, (input) => {
      const { live, speaker } = guest();
      this.claimMic(speaker, socket.id);
      if (speaker.language !== input.language) speaker.cleaner.reset();
      speaker.language = input.language;
      this.announceState(live);
      return this.describe(live);
    });

    on("speaker:pause", schemas.empty, () => {
      const { live, speaker } = guest();
      if (speaker.tab !== socket.id) return;
      speaker.micOn = false;
      this.announceState(live);
    });

    on("speaker:done", schemas.empty, () => this.setGuest(guest().live, null));

    on("host:lower-hand", schemas.person, ({ userId }) => {
      const live = host();
      const entry = live.listeners.get(userId);
      if (entry) this.setHand(live, entry, false);
    });

    on("host:start", schemas.empty, async () => {
      const live = host();
      if (live.guest) {
        throw new AppError(409, "guest_speaking", `${live.guest.name} has the microphone.`);
      }
      this.claimMic(live.host, socket.id);
      if (live.session.status !== "live") {
        await this.sessions.start(live.session);
        this.announceState(live);
      }
      return this.describe(live);
    });

    on("host:settings", schemas.settings, async ({ spokenLanguage, asrMethod }) => {
      const live = host();
      if (spokenLanguage !== live.session.spokenLanguage) {
        live.host.cleaner.reset();
        live.host.language = spokenLanguage;
      }
      await this.sessions.updateSettings(live.session, spokenLanguage, asrMethod);
      this.announceState(live);
    });

    on("host:end", schemas.empty, () => this.end(host()));

    const speaking = (lastWords: boolean) => {
      const live = this.connections.get(socket.id)?.live;
      if (live?.session.status === "live") {
        const current = live.guest ?? live.host;
        if (current.tab === socket.id) return { live, speaker: current };
        const { previous } = live;
        if (lastWords && previous?.speaker.tab === socket.id && Date.now() < previous.until) {
          return { live, speaker: previous.speaker };
        }
      }
      throw new AppError(409, "not_speaking", "This tab is not the active microphone.");
    };

    on("speech:interim", schemas.speech, ({ text }) => {
      const { live, speaker } = speaking(false);
      this.io
        .to(room(live.session))
        .volatile.emit("transcript:interim", { text: cleanText(text, speaker.language) });
    });

    on("speech:final", schemas.speech, async ({ text }) => {
      const { live, speaker } = speaking(true);
      await this.addSpeech(live, speaker, text);
    });

    socket.on("disconnect", () => this.leave(socket, person));
  }

  /** Sessions with someone in them, or still live, for the admin dashboard. */
  overview() {
    return [...this.live.values()]
      .map((live) => ({
        id: live.session.id,
        code: live.session.code,
        ownerId: live.session.ownerId,
        ownerName: live.session.ownerName,
        status: live.session.status,
        spokenLanguage: live.session.spokenLanguage,
        startedAt: live.session.startedAt,
        hostOnline: live.hostTabs.size > 0,
        speaker: (live.guest ?? live.host).micOn ? (live.guest ?? live.host).name : null,
        listeners: live.listeners.size,
        guests: [...live.listeners.values()].filter(({ person }) => person.isGuest).length,
        languages: [
          ...new Set([...live.listeners.values()].flatMap(({ tabs }) => [...tabs.values()])),
        ],
      }))
      .sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0));
  }

  /** Ends a session for everyone in it, as if its host had. */
  async endSession(session: Session): Promise<void> {
    await this.end(this.open(session));
  }

  /** Closes every connection a person has. */
  disconnect(userId: string): void {
    for (const socket of this.io.sockets.sockets.values()) {
      if ((socket.data.person as Person | undefined)?.id === userId) socket.disconnect(true);
    }
  }

  private open(session: Session): LiveSession {
    let live = this.live.get(session.id);
    if (!live) {
      live = {
        session,
        hostTabs: new Set(),
        host: {
          userId: session.ownerId,
          name: session.ownerName,
          language: session.spokenLanguage,
          tab: null,
          micOn: false,
          cleaner: new TranscriptCleaner(),
        },
        guest: null,
        turn: 0,
        previous: null,
        guestTimer: null,
        listeners: new Map(),
        context: [],
        endTimer: null,
      };
      this.live.set(session.id, live);
    }
    return live;
  }

  private async join(socket: Socket, person: Person, input: { code: string; language: string }) {
    const session = await this.sessions.findByCode(input.code);
    if (!session) {
      throw new AppError(404, "not_found", "No session has this code. Check it and try again.");
    }
    const isHost = session.ownerId === person.id;

    if (session.status === "ended") {
      // The transcript stays readable, but only for people who were there.
      if (!isHost && !(await this.sessions.wasParticipant(session.id, person.id))) {
        throw new AppError(410, "ended", "This session has already ended.");
      }
      return {
        role: isHost ? "owner" : "listener",
        state: this.describeSession(session),
        segments: await this.sessions.recentSegments(session.id, input.language),
      };
    }

    this.leave(socket, person); // Joining twice from one tab must not count twice.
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
      let entry = live.listeners.get(person.id);
      if (!entry) {
        entry = { person, handRaised: false, tabs: new Map() };
        live.listeners.set(person.id, entry);
      }
      entry.tabs.set(socket.id, input.language);
      if (live.guest?.userId === person.id && live.guestTimer) clearTimeout(live.guestTimer);
      socket.join(languageRoom(session, input.language));
      await this.sessions.recordParticipant(session.id, person, input.language);
      this.announceListeners(live);
    }

    return {
      role: isHost ? "owner" : "listener",
      state: this.describe(live),
      segments: isHost
        ? await this.sessions.recentSegments(session.id, session.spokenLanguage)
        : await this.segmentsFor(live.session, input.language),
      listeners: isHost ? this.describeListeners(live) : undefined,
      handRaised: live.listeners.get(person.id)?.handRaised ?? false,
    };
  }

  private leave(socket: Socket, person: Person): void {
    const connection = this.connections.get(socket.id);
    if (!connection) return;
    this.connections.delete(socket.id);
    const { live, isHost } = connection;

    for (const name of socket.rooms) if (name !== socket.id) socket.leave(name);

    if (isHost) {
      live.hostTabs.delete(socket.id);
      if (live.host.tab === socket.id) this.releaseMic(live.host);
      if (live.hostTabs.size === 0 && live.session.status === "live") {
        this.scheduleEnd(live);
        this.announceState(live);
      }
    } else {
      const entry = live.listeners.get(person.id);
      entry?.tabs.delete(socket.id);
      if (entry?.tabs.size === 0) live.listeners.delete(person.id);
      const { guest } = live;
      if (guest?.userId === person.id) {
        if (guest.tab === socket.id) {
          this.releaseMic(guest);
          this.announceState(live);
        }
        if (!live.listeners.has(person.id)) {
          if (live.guestTimer) clearTimeout(live.guestTimer);
          live.guestTimer = setTimeout(() => this.setGuest(live, null), GUEST_GRACE_MS);
          live.guestTimer.unref();
        }
      }
      this.announceListeners(live);
    }

    const empty = live.hostTabs.size === 0 && live.listeners.size === 0;
    if (empty && live.session.status !== "live") this.live.delete(live.session.id);
  }

  private scheduleEnd(live: LiveSession): void {
    if (live.endTimer) clearTimeout(live.endTimer);
    live.endTimer = setTimeout(() => void this.end(live), this.config.HOST_GRACE_MINUTES * 60_000);
    live.endTimer.unref();
  }

  private async end(live: LiveSession): Promise<void> {
    if (live.endTimer) clearTimeout(live.endTimer);
    if (live.guestTimer) clearTimeout(live.guestTimer);
    live.guest = null;
    await this.sessions.end(live.session);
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

  /** Hands the microphone to a listener, or back to the host with `null`. */
  private setGuest(live: LiveSession, guest: Speaker | null): void {
    if (live.session.status !== "live") return;
    if (live.guestTimer) clearTimeout(live.guestTimer);
    live.guestTimer = null;
    // Copied, because the host's own entry is cleared for the next turn.
    live.previous = {
      speaker: { ...(live.guest ?? live.host) },
      until: Date.now() + LAST_WORDS_MS,
    };
    if (!live.guest) this.releaseMic(live.host);
    live.guest = guest;
    live.turn = Math.max(Date.now(), live.turn + 1);
    this.announceState(live);
    this.io.to(room(live.session)).emit("transcript:interim", { text: "" });
  }

  private claimMic(speaker: Speaker, tab: string): void {
    if (speaker.tab && speaker.tab !== tab) this.io.to(speaker.tab).emit("mic:replaced");
    speaker.tab = tab;
    speaker.micOn = true;
  }

  private releaseMic(speaker: Speaker): void {
    speaker.tab = null;
    speaker.micOn = false;
  }

  private async addSpeech(live: LiveSession, speaker: Speaker, raw: string): Promise<void> {
    const { session } = live;
    const text = speaker.cleaner.push(raw, speaker.language);
    if (!text) {
      this.io.to(room(session)).emit("transcript:interim", { text: "" });
      return;
    }
    const segment = await this.sessions.addSegment(session.id, speaker, speaker.language, text, raw);
    this.io.to(room(session)).emit("transcript:segment", segment);

    const context = live.context
      .filter((item) => item.language === segment.language)
      .map((item) => item.text);
    live.context = [...live.context, segment].slice(-CONTEXT_SEGMENTS);

    const targets = new Set([...live.listeners.values()].flatMap((entry) => [...entry.tabs.values()]));
    targets.add(session.spokenLanguage); // The host reads what a listener says.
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
      await this.sessions.saveTranslation(segment.id, target, text, result.provider);
    } catch (error) {
      this.log.warn({ segment: segment.id, target, reason: String(error) }, "Caption not translated");
    }
    // `null` tells listeners the translation failed, so they are not left waiting.
    const readers = this.io.to(languageRoom(session, target));
    (target === session.spokenLanguage ? readers.to(hostRoom(session)) : readers)
      .emit("transcript:translation", { segmentId: segment.id, language: target, text });
  }

  /** Recent captions for someone who just joined or switched language. */
  private async segmentsFor(session: Session, target: string) {
    const segments = await this.sessions.recentSegments(session.id, target);
    for (const segment of segments.slice(-BACKFILL_SEGMENTS)) {
      if (segment.translation === null) void this.translate(session, segment, target);
    }
    return segments;
  }

  private describeSession(session: Session, live?: LiveSession) {
    const guest = live?.guest;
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
      hostOnline: Boolean(live?.hostTabs.size),
      turn: live?.turn ?? 0,
      /** The listener who has the microphone, if any. */
      guest: guest
        ? { id: guest.userId, name: guest.name, language: guest.language, micOn: guest.micOn }
        : null,
    };
  }

  private describe(live: LiveSession) {
    return this.describeSession(live.session, live);
  }

  private describeListeners(live: LiveSession) {
    return [...live.listeners.values()].map(({ person, handRaised, tabs }) => ({
      id: person.id,
      name: person.name,
      isGuest: person.isGuest ?? false,
      avatarUrl: person.avatarUrl,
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
