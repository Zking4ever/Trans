import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { api } from "./api";
import { guestKey } from "./guest";
import { currentText } from "./i18n";
import type { Segment } from "./useLiveSession";

const languageOf = (voice: SpeechSynthesisVoice) => voice.lang.split(/[-_]/)[0].toLowerCase();

const subscribe = (notify: () => void) => {
  if (!("speechSynthesis" in window)) return () => {};
  window.speechSynthesis.addEventListener("voiceschanged", notify);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", notify);
};

const voiceLanguages = () =>
  "speechSynthesis" in window
    ? window.speechSynthesis.getVoices().map(languageOf).join()
    : "";

/** Whether this device has a voice that can read the language aloud. */
export function useHasVoice(language: string): boolean {
  const available = useSyncExternalStore(subscribe, voiceLanguages, () => "");
  return available.split(",").includes(language);
}

const START_MS = 5000;

/** Speaks with the device's own voice. Fails if the device stays silent. */
function speakOnDevice(text: string, language: string, signal: AbortSignal): Promise<void> {
  const { speechSynthesis } = window;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice =
    speechSynthesis.getVoices().find((voice) => languageOf(voice) === language) ?? null;
  utterance.lang = utterance.voice?.lang ?? language;

  return new Promise<void>((resolve, reject) => {
    const fail = (reason: unknown) => {
      reject(reason);
      speechSynthesis.cancel();
    };
    const silent = () => fail(new Error(currentText("voice.failed")));
    let timer = window.setTimeout(silent, START_MS);
    const abort = () => fail(signal.reason);
    signal.addEventListener("abort", abort);
    const cleanUp = () => {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", abort);
    };
    utterance.onstart = () => {
      window.clearTimeout(timer);
      // Some browsers never report the end, which would hold up every later caption.
      timer = window.setTimeout(() => {
        cleanUp();
        resolve();
        speechSynthesis.cancel();
      }, 10_000 + text.length * 200);
    };
    utterance.onend = () => {
      cleanUp();
      resolve();
    };
    utterance.onerror = () => {
      cleanUp();
      reject(new Error(currentText("voice.failed")));
    };
    speechSynthesis.speak(utterance);
  });
}

const SILENCE =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

let player: HTMLAudioElement | null = null;
const getPlayer = () => (player ??= new Audio());

/**
 * Call from a click. Phones only let an audio element play later on, without a
 * click, if that same element was first played during one.
 */
export function unlockAudio() {
  const audio = getPlayer();
  audio.src = SILENCE;
  audio.play().catch(() => {});
  if ("speechSynthesis" in window) {
    const silence = new SpeechSynthesisUtterance(" ");
    silence.volume = 0;
    window.speechSynthesis.speak(silence);
  }
}

async function play(clip: Blob, signal: AbortSignal) {
  signal.throwIfAborted();
  const audio = getPlayer();
  const url = URL.createObjectURL(clip);
  try {
    await new Promise<void>((resolve, reject) => {
      audio.onended = () => resolve();
      audio.onerror = () => reject(new Error(currentText("voice.failed")));
      signal.addEventListener("abort", () => {
        audio.pause();
        reject(signal.reason);
      });
      audio.src = url;
      audio.play().catch(reject);
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Reads captions one after another. */
interface Reader {
  read(segmentId: number, text: string): void;
  stop(): void;
}

/**
 * Uses the device's voice when it has one, and otherwise the server's (Addis AI).
 * If the device's voice fails, the server's takes over for the rest.
 */
function createReader(
  language: string,
  deviceVoice: boolean,
  /** The session to get clips from, or null when the server lacks the language. */
  sessionCode: string | null,
  onResult: (error: string | null) => void
): Reader {
  const abort = new AbortController();
  const { signal } = abort;
  let useDevice = deviceVoice;
  let queue = Promise.resolve();

  const load = async (segmentId: number) => {
    const { data } = await api.get<Blob>(
      `/sessions/${sessionCode}/captions/${segmentId}/speech`,
      {
        params: { language },
        headers: { "X-Guest": guestKey() }, // Only matters without an account.
        responseType: "blob",
        signal,
      }
    );
    return data;
  };

  return {
    read(segmentId, text) {
      // Loaded early, so it is ready when the caption before it ends.
      const early = useDevice ? null : load(segmentId);
      early?.catch(() => {}); // Reported below, when its turn comes.
      queue = queue.then(async () => {
        if (signal.aborted) return;
        try {
          if (useDevice) {
            try {
              await speakOnDevice(text, language, signal);
              return onResult(null);
            } catch (error) {
              if (signal.aborted || sessionCode === null) throw error;
              useDevice = false;
            }
          }
          await play(await (early ?? load(segmentId)), signal);
          onResult(null);
        } catch (error) {
          if (!signal.aborted) onResult((error as Error).message);
        }
      });
    },
    stop: () => abort.abort(),
  };
}

interface ReadAloudOptions {
  enabled: boolean;
  /** Skips captions for now, for example while this person is speaking. */
  paused: boolean;
  segments: Segment[];
  language: string;
  deviceVoice: boolean;
  /** Where to get the server's voice, or null when it lacks the language. */
  serverSession: string | null;
}

/**
 * Reads captions aloud, in order, starting with the latest one. Returns what
 * went wrong with the last caption, if anything.
 */
export function useReadAloud(options: ReadAloudOptions): string | null {
  const { enabled, paused, segments, language, deviceVoice, serverSession } = options;
  const [error, setError] = useState<string | null>(null);
  const reader = useRef<Reader | null>(null);
  const lastRead = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) return;
    return () => {
      lastRead.current = null;
    };
  }, [enabled, language]);

  useEffect(() => {
    if (!enabled || paused) return;
    const current = createReader(language, deviceVoice, serverSession, setError);
    reader.current = current;
    return () => {
      current.stop();
      reader.current = null;
      setError(null);
    };
  }, [enabled, paused, language, deviceVoice, serverSession]);

  useEffect(() => {
    if (!enabled) return;
    if (paused) {
      lastRead.current = segments.at(-1)?.id ?? 0;
      return;
    }
    lastRead.current ??= segments.at(-2)?.id ?? 0;
    for (const segment of segments) {
      if (segment.id <= lastRead.current) continue;
      const text = segment.language === language ? segment.text : segment.translation;
      if (!text && !segment.translationFailed) break; // Wait for it, to keep the order.
      lastRead.current = segment.id;
      if (text) reader.current?.read(segment.id, text);
    }
  }, [enabled, paused, segments, language, deviceVoice, serverSession]);

  return error;
}
