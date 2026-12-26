import { useCallback, useEffect, useReducer, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "./api";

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
}

export interface Segment {
  id: number;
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
}

interface State {
  connected: boolean;
  error: string | null;
  role: "owner" | "listener" | null;
  session: SessionState | null;
  segments: Segment[];
  interim: string;
  listeners: Listener[];
  handRaised: boolean;
  /** Another tab of the host took over the microphone. */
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
  | { translation: { segmentId: number; text: string | null } };

const MAX_SEGMENTS = 200;
const INTERIM_MS = 150;

const INITIAL: State = {
  connected: false,
  error: null,
  role: null,
  session: null,
  segments: [],
  interim: "",
  listeners: [],
  handRaised: false,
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
    const { segmentId, text } = action.translation;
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

/** Connects to a session once `enabled`, and keeps it in sync through reconnects. */
export function useLiveSession(code: string, language: string, enabled: boolean) {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const socketRef = useRef<Socket | null>(null);
  const languageRef = useRef(language);
  const joinedRef = useRef(false);
  const speakingRef = useRef(false);
  /** Finished speech not yet confirmed by the server, so a dropped connection loses nothing. */
  const queueRef = useRef<string[]>([]);
  const sendingRef = useRef(false);
  const lastInterimRef = useRef(0);

  const request = useCallback(async <T>(event: string, payload: unknown = {}): Promise<Reply<T>> => {
    try {
      return await socketRef.current!.timeout(8000).emitWithAck(event, payload);
    } catch {
      return { ok: false, code: "offline", message: "The connection was lost. Trying again…" };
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
      if (reply.ok && languageRef.current === next) dispatch({ segments: reply.data.segments });
    },
    [request]
  );

  useEffect(() => {
    if (!enabled) return;
    const socket = io({
      path: `${API_BASE_URL}/realtime`,
      addTrailingSlash: false,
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
      const { role, state: session, segments, listeners = [], handRaised = false } = reply.data;
      if (speakingRef.current && session.status !== "ended") await request("host:start");
      joinedRef.current = true;
      dispatch({ connected: true, error: null, role, session, segments, listeners, handRaised });
      void flush();
      if (languageRef.current !== joinedWith) void switchLanguage(languageRef.current);
    });
    socket.on("disconnect", () => {
      joinedRef.current = false;
      dispatch({ connected: false, interim: "" });
    });
    socket.on("connect_error", (error) => {
      if (error.message === "signed_out") window.location.reload(); // Leads to sign-in and back.
    });
    socket.on("session:state", (session: SessionState) => dispatch({ session }));
    socket.on("session:listeners", (listeners: Listener[]) => dispatch({ listeners }));
    socket.on("listener:hand", ({ raised }: { raised: boolean }) =>
      dispatch({ handRaised: raised })
    );
    socket.on("host:replaced", () => {
      speakingRef.current = false;
      dispatch({ replaced: true });
    });
    socket.on("transcript:interim", ({ text }: { text: string }) => dispatch({ interim: text }));
    socket.on("transcript:segment", (segment: Segment) => dispatch({ addSegment: segment }));
    socket.on(
      "transcript:translation",
      (update: { segmentId: number; language: string; text: string | null }) => {
        if (update.language === languageRef.current) dispatch({ translation: update });
      }
    );

    return () => {
      joinedRef.current = false;
      socket.disconnect();
    };
  }, [code, enabled, request, flush, switchLanguage]);

  // The first language is sent when joining, so only later changes are sent here.
  useEffect(() => {
    if (languageRef.current === language) return;
    languageRef.current = language;
    if (joinedRef.current) void switchLanguage(language);
  }, [language, switchLanguage]);

  const startSpeaking = useCallback(async () => {
    const reply = await request("host:start");
    if (!reply.ok) return reply.message;
    speakingRef.current = true;
    dispatch({ replaced: false });
    return null;
  }, [request]);

  const pauseSpeaking = useCallback(() => {
    speakingRef.current = false;
  }, []);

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

  return { ...state, request, startSpeaking, pauseSpeaking, sendInterim, sendFinal };
}
