import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ApiError } from "./api";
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

/** Reads captions one after another. */
interface Reader {
  read(segmentId: number, text: string): void;
  stop(): void;
}

function deviceReader(language: string): Reader {
  const { speechSynthesis } = window;
  return {
    read(_segmentId, text) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language;
      utterance.voice =
        speechSynthesis.getVoices().find((voice) => languageOf(voice) === language) ?? null;
      speechSynthesis.speak(utterance);
    },
    stop: () => speechSynthesis.cancel(),
  };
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
}

async function play(clip: Blob, signal: AbortSignal) {
  signal.throwIfAborted();
  const audio = getPlayer();
  const url = URL.createObjectURL(clip);
  try {
    await new Promise<void>((resolve, reject) => {
      audio.onended = () => resolve();
      audio.onerror = () => reject(new Error("This browser could not play the voice."));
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

/** Plays clips made by the server. The next one loads while the current one plays. */
function serverReader(
  sessionCode: string,
  language: string,
  onResult: (error: string | null) => void
): Reader {
  const abort = new AbortController();
  const { signal } = abort;
  let queue = Promise.resolve();

  const load = async (segmentId: number) => {
    const response = await fetch(
      `/api/sessions/${sessionCode}/captions/${segmentId}/speech?language=${language}`,
      { signal }
    );
    if (response.ok) return response.blob();
    const body = await response.json().catch(() => null);
    throw new ApiError(response.status, body?.message ?? "The voice could not be loaded.");
  };

  return {
    read(segmentId) {
      const clip = load(segmentId);
      clip.catch(() => {}); // Reported below, when its turn comes.
      queue = queue.then(async () => {
        try {
          await play(await clip, signal);
          onResult(null);
        } catch (error) {
          if (!signal.aborted) onResult((error as Error).message);
        }
      });
    },
    stop: () => abort.abort(),
  };
}

/**
 * Reads new captions aloud, in order, from the moment it is turned on. Uses the
 * device's voice, or the server's when `serverSession` is given. Returns what
 * went wrong with the latest caption, if anything.
 */
export function useReadAloud(
  enabled: boolean,
  segments: Segment[],
  language: string,
  serverSession: string | null
): string | null {
  const [error, setError] = useState<string | null>(null);
  const reader = useRef<Reader | null>(null);
  const lastRead = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const current =
      serverSession === null
        ? deviceReader(language)
        : serverReader(serverSession, language, setError);
    reader.current = current;
    return () => {
      current.stop();
      reader.current = null;
      lastRead.current = null;
      setError(null);
    };
  }, [enabled, language, serverSession]);

  useEffect(() => {
    if (!enabled) return;
    if (lastRead.current === null) {
      lastRead.current = segments.at(-1)?.id ?? 0;
      return;
    }
    for (const segment of segments) {
      if (segment.id <= lastRead.current) continue;
      const text = segment.language === language ? segment.text : segment.translation;
      if (!text && !segment.translationFailed) break; // Wait for it, to keep the order.
      lastRead.current = segment.id;
      if (text) reader.current?.read(segment.id, text);
    }
  }, [enabled, segments, language, serverSession]);

  return error;
}
