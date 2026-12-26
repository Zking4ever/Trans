import { useEffect } from "react";
import type { Language } from "../api";
import { getAdapter } from "./index";

interface Handlers {
  sendInterim(text: string): void;
  sendFinal(text: string): void;
  /** Must be stable (useCallback), or the microphone restarts on every render. */
  onError(message: string): void;
  /** Another engine takes over by itself if this one cannot do the language. */
  canSwitch: boolean;
}

/** Runs the microphone while `on`, and restarts it when the engine or language changes. */
export function useRecognizer(
  on: boolean,
  engineId: string | undefined,
  language: Language | undefined,
  { sendInterim, sendFinal, onError, canSwitch }: Handlers
) {
  useEffect(() => {
    if (!on || !engineId || !language) return;
    const recognizer = getAdapter(engineId).start({
      language,
      onInterim: sendInterim,
      onFinal: sendFinal,
      onError: (message, options) => {
        // The engine changes next, which starts the microphone again below.
        if (!(options?.unsupported && canSwitch)) onError(message);
      },
    });
    return () => void recognizer.stop();
  }, [on, engineId, language, sendInterim, sendFinal, onError, canSwitch]);
}
