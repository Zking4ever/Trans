import { useEffect } from "react";
import type { Language } from "../api";
import { getAdapter } from "./index";

interface Handlers {
  sendInterim(text: string): void;
  sendFinal(text: string): void;
  /** Must be stable (useCallback), or the microphone restarts on every render. */
  onError(message: string): void;
}

/** Runs the microphone while `on`, and restarts it when the engine or language changes. */
export function useRecognizer(
  on: boolean,
  engineId: string | undefined,
  language: Language | undefined,
  { sendInterim, sendFinal, onError }: Handlers
) {
  useEffect(() => {
    if (!on || !engineId || !language) return;
    const recognizer = getAdapter(engineId).start({
      language,
      onInterim: sendInterim,
      onFinal: sendFinal,
      onError,
    });
    return () => void recognizer.stop();
  }, [on, engineId, language, sendInterim, sendFinal, onError]);
}
