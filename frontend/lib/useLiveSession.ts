import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "./api";
import { guestKey } from "./guest";
import { errorText } from "./i18n";

export interface SessionState {
  code: string;
  joinUrl: string;
  ownerName: string;
  status: "waiting" | "live" | "ended";
  spokenLanguage: string;
  asrMethod: string;
  startedAt: number | null;
  endedAt: number | null;
  hostOnline: boolean;
  /** Changes whenever the microphone changes hands. */
  turn: number;
  /** The listener who has the microphone. While set, the host is silent. */
  guest: { id: string; name: string; language: string; micOn: boolean } | null;
}

export interface Segment {
  id: number;
  speaker: string;
  language: string;
  text: string;
  createdAt: number;
  translation: string | null;
  translationFailed?: boolean;
}

export interface Listener {
  id: string;
  name: string;
  language: string;
  handRaised: boolean;
  /** Listening without an account. */
  isGuest: boolean;
}

interface State {
  connected: boolean;
  error: string | null;
  role: "owner" | "listener" | null;
  session: SessionState | null;
  segments: Segment[];
  /** The language the translations in `segments` are in. */
  translatedTo: string | null;
  interim: string;
  listeners: Listener[];
  handRaised: boolean;
  /** The turn this tab's microphone was switched on in. A new turn switches it off. */
  micTurn: number | null;
  /** Another tab of the same person took over the microphone. */
  replaced: boolean;
}

interface JoinResult {
  role: "owner" | "listener";
  state: SessionState;
  segments: Segment[];
  listeners?: Listener[];
  handRaised?: boolean;
}

type Reply<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

type Action =
  | Partial<State>
  | { addSegment: Omit<Segment, "translation"> }
  | { translation: { segmentId: number; language: string; text: string | null } };

const MAX_SEGMENTS = 200;
const INTERIM_MS = 150;

const INITIAL: State = {
  connected: false,
  error: null,
  role: null,
  session: null,
  segments: [],
  translatedTo: null,
  interim: "",
  listeners: [],
  handRaised: false,
  micTurn: null,
  replaced: false,
};

function reducer(state: State, action: Action): State {
  if ("addSegment" in action) {
    const segment = { ...action.addSegment, translation: null };
    return {
      ...state,
      interim: "",
      segments: [...state.segments, segment].slice(-MAX_SEGMENTS),
    };
  }
  if ("translation" in action) {
    const { segmentId, language, text } = action.translation;
    // The host reads listeners' speech in the session's own language.
    if (state.role === "owner" && language !== state.session?.spokenLanguage) return state;
    return {
      ...state,
      segments: state.segments.map((segment) =>
        segment.id === segmentId
          ? { ...segment, translation: text, translationFailed: text === null }
          : segment
      ),
    };
  }
  return { ...state, ...action };
}

/**
 * Connects to a session, and keeps it in sync through reconnects. `visitor` says
 * who is joining: a user, a guest, or nobody yet.
 */
export function useLiveSession(code: string, language: string, visitor: "user" | "guest" | null) {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const socketRef = useRef<Socket | null>(null);
  const languageRef = useRef(language);
  const joinedRef = useRef(false);
  const roleRef = useRef<State["role"]>(null);
  /** How to switch this tab's microphone on again after a dropped connection. */
  const speakingRef = useRef<{ event: string; payload: object; turn: number } | null>(null);
  /** Finished speech not yet confirmed by the server, so a dropped connection loses nothing. */
  const queueRef = useRef<string[]>([]);
  const sendingRef = useRef(false);
  const lastInterimRef = useRef(0);

  const request = useCallback(async <T>(event: string, payload: unknown = {}): Promise<Reply<T>> => {
    try {
      const reply: Reply<T> = await socketRef
        .current!.timeout(8000)
        .emitWithAck(event, payload);
      return reply.ok ? reply : { ...reply, message: errorText(reply.code, reply.message) };
    } catch {
      return { ok: false, code: "offline", message: errorText("offline") };
    }
  }, []);

  const flush = useCallback(async () => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    while (joinedRef.current && queueRef.current.length > 0) {
      const reply = await request("speech:final", { text: queueRef.current[0] });
      if (!reply.ok && reply.code === "offline") break; // Sent again after reconnecting.
      queueRef.current.shift();
    }
    sendingRef.current = false;
  }, [request]);

  const switchLanguage = useCallback(
    async (next: string) => {
      const reply = await request<{ segments: Segment[] }>("listener:language", { language: next });
      if (reply.ok && languageRef.current === next) {
        dispatch({ segments: reply.data.segments, translatedTo: next });
      }
    },
    [request]
  );

  useEffect(() => {
    if (!visitor) return;
    const socket = io({
      path: `${API_BASE_URL}/realtime`,
      addTrailingSlash: false,
      auth: visitor === "guest" ? { guest: guestKey() } : {},
      reconnectionDelayMax: 2000,
    });
    socketRef.current = socket;

    socket.on("connect", async () => {
      const joinedWith = languageRef.current;
      const reply = await request<JoinResult>("session:join", { code, language: joinedWith });
      if (!reply.ok) {
        if (reply.code !== "offline") dispatch({ error: reply.message });
        return;
      }
      const { role, segments, listeners = [], handRaised = false } = reply.data;
      let session = reply.data.state;
      roleRef.current = role;
      const speaking = speakingRef.current;
      if (speaking) {
        const again =
          session.turn === speaking.turn && session.status === "live"
            ? await request<SessionState>(speaking.event, speaking.payload)
            : null;
        if (again?.ok) session = again.data;
        else speakingRef.current = null;
      }
      const micTurn = speakingRef.current?.turn ?? null;
      joinedRef.current = true;
      dispatch({
        connected: true,
        error: null,
        role,
        session,
        segments,
        translatedTo: joinedWith,
        listeners,
        handRaised,
        micTurn,
      });
      void flush();
      if (languageRef.current !== joinedWith) void switchLanguage(languageRef.current);
    });
    socket.on("disconnect", () => {
      joinedRef.current = false;
      dispatch({ connected: false, interim: "" });
    });
    socket.on("connect_error", (error) => {
      if (error.message !== "signed_out") return;
      if (visitor === "guest") dispatch({ error: errorText("signed_out") });
      else window.location.reload(); // Finds out who this is again.
    });
    socket.on("session:state", (session: SessionState) => dispatch({ session }));
    socket.on("session:listeners", (listeners: Listener[]) => dispatch({ listeners }));
    socket.on("listener:hand", ({ raised }: { raised: boolean }) =>
      dispatch({ handRaised: raised })
    );
    socket.on("mic:replaced", () => {
      speakingRef.current = null;
      dispatch({ replaced: true, micTurn: null });
    });
    socket.on("transcript:interim", ({ text }: { text: string }) => dispatch({ interim: text }));
    socket.on("transcript:segment", (segment: Segment) => dispatch({ addSegment: segment }));
    socket.on(
      "transcript:translation",
      (update: { segmentId: number; language: string; text: string | null }) => {
        if (roleRef.current === "owner" || update.language === languageRef.current) {
          dispatch({ translation: update });
        }
      }
    );

    return () => {
      joinedRef.current = false;
      socket.disconnect();
      // Next.js keeps this state after leaving the page, and coming back must not
      // switch the microphone on by itself.
      speakingRef.current = null;
      dispatch({ connected: false, interim: "", micTurn: null });
    };
  }, [code, visitor, request, flush, switchLanguage]);

  // The first language is sent when joining, so only later changes are sent here.
  useEffect(() => {
    if (languageRef.current === language) return;
    languageRef.current = language;
    if (joinedRef.current) void switchLanguage(language);
  }, [language, switchLanguage]);

  /** Switches the microphone on. Returns what went wrong, if anything. */
  const startSpeaking = useCallback(
    async (spokenLanguage: string) => {
      const isHost = roleRef.current === "owner";
      const event = isHost ? "host:start" : "speaker:start";
      const payload = isHost ? {} : { language: spokenLanguage };
      const reply = await request<SessionState>(event, payload);
      if (!reply.ok) return reply.message;
      const { turn } = reply.data;
      speakingRef.current = { event, payload, turn };
      dispatch({ session: reply.data, micTurn: turn, replaced: false });
      return null;
    },
    [request]
  );

  const pauseSpeaking = useCallback(() => {
    if (speakingRef.current?.event === "speaker:start") void request("speaker:pause");
    speakingRef.current = null;
    dispatch({ micTurn: null });
  }, [request]);

  const sendInterim = useCallback((text: string) => {
    const now = Date.now();
    if (!joinedRef.current || now - lastInterimRef.current < INTERIM_MS) return;
    lastInterimRef.current = now;
    socketRef.current?.volatile.emit("speech:interim", { text });
  }, []);

  const sendFinal = useCallback(
    (text: string) => {
      queueRef.current.push(text);
      void flush();
    },
    [flush]
  );

  const micOn =
    state.micTurn !== null &&
    state.micTurn === state.session?.turn &&
    state.session.status === "live";

  // Right after a language change, the old language's translations must not be shown or read.
  const outdated = state.role === "listener" && state.translatedTo !== language;
  const segments = useMemo(
    () =>
      outdated
        ? state.segments.map((segment) => ({ ...segment, translation: null, translationFailed: false }))
        : state.segments,
    [outdated, state.segments]
  );

  return { ...state, segments, micOn, request, startSpeaking, pauseSpeaking, sendInterim, sendFinal };
}
