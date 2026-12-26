import { currentText, type TextKey } from "../i18n";
import { markUnsupported, UNCERTAIN_LANGUAGES } from "./support";
import type { AsrAdapter } from "./types";

/** TypeScript has no types for SpeechRecognition, so these cover what is used here. */
interface SpeechResultEvent {
  results: ArrayLike<
    ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }
  >;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onspeechstart: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getConstructor(): SpeechRecognitionConstructor | undefined {
  const scope = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

const FATAL_ERRORS: Record<string, TextKey> = {
  "not-allowed": "speech.blocked",
  "service-not-allowed": "speech.notAllowed",
  "audio-capture": "speech.noMicrophone",
  "language-not-supported": "speech.unsupported",
};

const MAX_FAILED_STARTS = 5;
/** Times someone may speak without a single word coming back. */
const MAX_SILENT_RUNS = 2;

export const webSpeech: AsrAdapter = {
  isSupported: () => getConstructor() !== undefined,

  start({ language, onInterim, onFinal, onError }) {
    const recognition = new (getConstructor()!)();
    recognition.lang = language.webSpeech ?? language.code;
    recognition.continuous = true;
    recognition.interimResults = true;

    let active = true;
    let interim = "";
    let finalCount = 0;
    let failedStarts = 0;
    let lastError = "";
    let heardSpeech = false;
    let recognisedAnything = false;
    let silentRuns = 0;
    let restartTimer = 0;
    let markStopped = () => {};
    const stopped = new Promise<void>((resolve) => {
      markStopped = resolve;
    });

    const finish = () => {
      active = false;
      markStopped();
    };

    const unsupported = () => {
      active = false;
      markUnsupported("webspeech", language.code);
      onError(currentText("speech.unsupported"), { unsupported: true });
    };

    recognition.onspeechstart = () => {
      heardSpeech = true;
    };

    recognition.onresult = (event) => {
      recognisedAnything = true;
      failedStarts = 0;
      interim = "";
      for (let i = finalCount; i < event.results.length; i++) {
        const result = event.results[i];
        const { transcript, confidence } = result[0];
        // Android marks every partial result as final, but with zero confidence.
        const reallyFinal =
          result.isFinal && !(confidence === 0 && /android/i.test(navigator.userAgent));
        if (reallyFinal) {
          finalCount = i + 1;
          interim = "";
          onFinal(transcript);
        } else {
          interim += transcript;
        }
      }
      onInterim(interim);
    };

    recognition.onerror = ({ error }) => {
      lastError = error;
      const message = FATAL_ERRORS[error];
      if (!message || !active) return;
      if (error === "language-not-supported") return unsupported();
      active = false;
      onError(currentText(message));
    };

    recognition.onend = () => {
      // Words still pending when the browser stops would otherwise be lost.
      // The server removes any overlap with what is recognised next.
      if (interim) onFinal(interim);
      interim = "";
      finalCount = 0;
      if (!active) return finish();

      if (heardSpeech && !recognisedAnything) silentRuns++;
      heardSpeech = false;
      if (silentRuns >= MAX_SILENT_RUNS && UNCERTAIN_LANGUAGES.has(language.code)) {
        finish();
        return unsupported();
      }

      // Browsers stop after a silence or about a minute, so start again.
      if (lastError && lastError !== "no-speech") failedStarts++;
      if (failedStarts >= MAX_FAILED_STARTS) {
        finish();
        onError(
          currentText(lastError === "network" ? "speech.unreachable" : "speech.keepsStopping")
        );
        return;
      }
      lastError = "";
      restartTimer = window.setTimeout(() => recognition.start(), 150 + failedStarts * 500);
    };

    recognition.start();

    return {
      stop() {
        if (active) {
          active = false;
          window.clearTimeout(restartTimer);
          recognition.stop();
          // onend does not fire when we were waiting to restart.
          window.setTimeout(markStopped, 1500);
        }
        return stopped;
      },
    };
  },
};
