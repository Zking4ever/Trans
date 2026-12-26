import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { File, Paths } from "expo-file-system";
import * as Speech from "expo-speech";
import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { currentText } from "./i18n";
import type { Segment } from "./useLiveSession";

const languageOf = (tag: string) => tag.split(/[-_]/)[0].toLowerCase();

/** Whether this phone has a voice that can read the language aloud. */
export function useHasVoice(language: string): boolean {
  const [voices, setVoices] = useState<string[]>([]);
  useEffect(() => {
    Speech.getAvailableVoicesAsync().then(
      (found) => setVoices(found.map((voice) => languageOf(voice.language))),
      () => {}
    );
  }, []);
  return voices.includes(language);
}

const START_MS = 5000;

/** Speaks with the phone's own voice. Fails if the phone stays silent. */
function speakOnPhone(text: string, language: string, signal: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const settle = (error?: Error) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
      if (error) reject(error);
      else resolve();
    };
    const failed = () => settle(new Error(currentText("voice.failed")));
    const stop = () => {
      failed();
      void Speech.stop();
    };
    let timer = setTimeout(stop, START_MS);
    signal.addEventListener("abort", stop);
    Speech.speak(text.slice(0, Speech.maxSpeechInputLength), {
      language,
      onStart: () => {
        clearTimeout(timer);
        // If the end is never reported, later captions must not wait forever.
        timer = setTimeout(stop, 10_000 + text.length * 200);
      },
      onDone: () => settle(),
      onStopped: failed,
      onError: failed,
    });
  });
}

/** Plays a clip made by the server. */
async function play(clip: Uint8Array, name: string, signal: AbortSignal) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(clip);
  const player = createAudioPlayer(file.uri);
  try {
    await new Promise<void>((resolve, reject) => {
      const failed = () => reject(new Error(currentText("voice.failed")));
      signal.addEventListener("abort", failed);
      player.addListener("playbackStatusUpdate", ({ didJustFinish, error }) => {
        if (error) failed();
        else if (didJustFinish) resolve();
      });
      if (signal.aborted) failed();
      else player.play();
    });
  } finally {
    player.remove();
    file.delete();
  }
}

/** Reads captions one after another. */
interface Reader {
  read(segmentId: number, text: string): void;
  stop(): void;
}

/**
 * Uses the phone's voice when it has one, and otherwise the server's (Addis AI).
 * If the phone's voice fails, the server's takes over for the rest.
 */
function createReader(
  language: string,
  phoneVoice: boolean,
  /** The session to get clips from, or null when the server lacks the language. */
  sessionCode: string | null,
  onResult: (error: string | null) => void
): Reader {
  const abort = new AbortController();
  const { signal } = abort;
  let usePhone = phoneVoice;
  let queue: Promise<unknown> = setAudioModeAsync({
    playsInSilentMode: true,
    allowsRecording: false,
    interruptionMode: "duckOthers",
  }).catch(() => {});

  const load = (segmentId: number) =>
    api.bytes(`/sessions/${sessionCode}/captions/${segmentId}/speech?language=${language}`, signal);

  return {
    read(segmentId, text) {
      // Loaded early, so it is ready when the caption before it ends.
      const early = usePhone ? null : load(segmentId);
      early?.catch(() => {}); // Reported below, when its turn comes.
      queue = queue.then(async () => {
        if (signal.aborted) return;
        try {
          if (usePhone) {
            try {
              await speakOnPhone(text, language, signal);
              return onResult(null);
            } catch (error) {
              if (signal.aborted || sessionCode === null) throw error;
              usePhone = false;
            }
          }
          await play(await (early ?? load(segmentId)), `caption-${segmentId}.mp3`, signal);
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
  phoneVoice: boolean;
  /** Where to get the server's voice, or null when it lacks the language. */
  serverSession: string | null;
}

/**
 * Reads captions aloud, in order, starting with the latest one. Returns what
 * went wrong with the last caption, if anything.
 */
export function useReadAloud(options: ReadAloudOptions): string | null {
  const { enabled, paused, segments, language, phoneVoice, serverSession } = options;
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
    const current = createReader(language, phoneVoice, serverSession, setError);
    reader.current = current;
    return () => {
      current.stop();
      reader.current = null;
      setError(null);
    };
  }, [enabled, paused, language, phoneVoice, serverSession]);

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
  }, [enabled, paused, segments, language, phoneVoice, serverSession]);

  return error;
}
