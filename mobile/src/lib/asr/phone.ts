import { ExpoSpeechRecognitionModule as Speech } from "expo-speech-recognition";
import { Platform } from "react-native";
import { currentText, type TextKey } from "../i18n";
import { markUnsupported, UNCERTAIN_LANGUAGES } from "./support";
import { type AsrAdapter, takeMicrophone } from "./types";

const FATAL_ERRORS: Record<string, TextKey> = {
  "not-allowed": "speech.blocked",
  "service-not-allowed": "speech.notAllowed",
  "audio-capture": "speech.noMicrophone",
  "language-not-supported": "speech.unsupported",
};
/** Ordinary pauses in a talk, not problems. */
const SILENCE_ERRORS = ["no-speech", "speech-timeout"];

const MAX_FAILED_STARTS = 5;
/** Times someone may speak without a single word coming back. */
const MAX_SILENT_RUNS = 2;

/** Older Android versions stop after each sentence, so there it is restarted each time. */
const canContinue = Platform.OS !== "android" || Platform.Version >= 33;

/** The speech recognition built into the phone. */
export const phoneSpeech: AsrAdapter = {
  isSupported: () => Speech.isRecognitionAvailable(),

  allow: async () => (await Speech.requestPermissionsAsync()).granted,

  start({ language, onInterim, onFinal, onError }) {
    let active = true;
    let interim = "";
    let failedStarts = 0;
    let lastError = "";
    let heardSpeech = false;
    let recognisedAnything = false;
    let silentRuns = 0;
    let running = false;
    let restartTimer: ReturnType<typeof setTimeout> | undefined;
    let markStopped = () => {};
    const stopped = new Promise<void>((resolve) => {
      markStopped = resolve;
    });

    const finish = () => {
      active = false;
      clearTimeout(restartTimer);
      subscriptions.forEach((subscription) => subscription.remove());
      markStopped();
    };

    const unsupported = () => {
      finish();
      markUnsupported("webspeech", language.code);
      onError(currentText("speech.unsupported"), { unsupported: true });
    };

    const listen = () => {
      if (!active) return;
      running = true;
      Speech.start({
        lang: language.webSpeech ?? language.code,
        interimResults: true,
        continuous: canContinue,
        addsPunctuation: true,
      });
    };

    const subscriptions = [
      Speech.addListener("speechstart", () => {
        if (running) heardSpeech = true;
      }),

      Speech.addListener("result", ({ isFinal, results }) => {
        if (!running) return;
        const transcript = results[0]?.transcript ?? "";
        if (transcript) recognisedAnything = true;
        failedStarts = 0;
        interim = isFinal ? "" : transcript;
        if (isFinal && transcript) onFinal(transcript);
        onInterim(interim);
      }),

      Speech.addListener("error", ({ error }) => {
        if (!running) return;
        lastError = error;
        const message = FATAL_ERRORS[error];
        if (!message || !active) return;
        if (error === "language-not-supported") return unsupported();
        finish();
        onError(currentText(message));
      }),

      Speech.addListener("end", () => {
        if (!running) return;
        running = false;
        // Words still pending when recognition stops would otherwise be lost.
        // The server removes any overlap with what is recognised next.
        if (interim) onFinal(interim);
        interim = "";
        if (!active) return finish();

        if (heardSpeech && !recognisedAnything) silentRuns++;
        heardSpeech = false;
        if (silentRuns >= MAX_SILENT_RUNS && UNCERTAIN_LANGUAGES.has(language.code)) {
          return unsupported();
        }

        // Phones stop after a silence, so start again.
        if (lastError && !SILENCE_ERRORS.includes(lastError)) failedStarts++;
        if (failedStarts >= MAX_FAILED_STARTS) {
          finish();
          onError(
            currentText(lastError === "network" ? "speech.unreachable" : "speech.keepsStopping")
          );
          return;
        }
        lastError = "";
        restartTimer = setTimeout(listen, 100 + failedStarts * 500);
      }),
    ];

    void takeMicrophone(stopped).then(listen);

    return {
      stop() {
        if (active) {
          active = false;
          clearTimeout(restartTimer);
          if (running) {
            Speech.stop();
            setTimeout(finish, 2000); // In case the phone never reports the end.
          } else finish();
        }
        return stopped;
      },
    };
  },
};
