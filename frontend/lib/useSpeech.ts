import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Segment } from "./useLiveSession";

const subscribe = (notify: () => void) => {
  if (!("speechSynthesis" in window)) return () => {};
  window.speechSynthesis.addEventListener("voiceschanged", notify);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", notify);
};

const voiceLanguages = () =>
  "speechSynthesis" in window
    ? window.speechSynthesis
        .getVoices()
        .map((voice) => voice.lang.split(/[-_]/)[0].toLowerCase())
        .join()
    : "";

/** Whether this device has a voice that can read the language aloud. */
export function useHasVoice(language: string): boolean {
  const available = useSyncExternalStore(subscribe, voiceLanguages, () => "");
  return available.split(",").includes(language);
}

/** Reads new captions aloud, in order, from the moment it is turned on. */
export function useReadAloud(enabled: boolean, segments: Segment[], language: string) {
  const lastRead = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) return;
    return () => {
      lastRead.current = null;
      window.speechSynthesis.cancel();
    };
  }, [enabled, language]);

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
      if (!text) continue;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language;
      utterance.voice =
        window.speechSynthesis
          .getVoices()
          .find((voice) => voice.lang.split(/[-_]/)[0].toLowerCase() === language) ?? null;
      window.speechSynthesis.speak(utterance);
    }
  }, [enabled, segments, language]);
}
