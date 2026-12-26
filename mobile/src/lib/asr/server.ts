import {
  AudioModule,
  type AudioStream,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from "expo-audio";
import { api, type ApiError } from "../api";
import { currentText } from "../i18n";
import { type AsrAdapter, takeMicrophone } from "./types";
import { toWav } from "./wav";

const SAMPLE_RATE = 16_000;
const SPEECH_LEVEL = 0.01;
const PAUSE_MS = 700;
const MAX_CLIP_MS = 12_000;
/** Kept from before someone speaks, so the first sound is not cut off. */
const LEAD_IN_MS = 400;
/** One lost clip should not end a talk; several in a row mean something is wrong. */
const MAX_FAILURES = 3;

function levelOf(samples: Int16Array) {
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  return Math.sqrt(sum / samples.length) / 32768;
}

/**
 * Listens to the microphone, cuts it into clips where the speaker pauses, and
 * sends each one to the backend, which passes it to the engine with this id.
 */
export const serverSpeech = (engineId: string): AsrAdapter => ({
  isSupported: () => true,

  allow: async () => (await requestRecordingPermissionsAsync()).granted,

  start({ language, onInterim, onFinal, onError }) {
    let active = true;
    let failures = 0;
    let stream: AudioStream | null = null;
    let uploads: Promise<void> = Promise.resolve();

    let clip: Int16Array[] = [];
    let clipMs = 0;
    let quietMs = 0;
    let heardSpeech = false;
    let sampleRate = SAMPLE_RATE;

    const transcribe = async (wav: Uint8Array<ArrayBuffer>) => {
      const path = `/speech/transcribe?engine=${engineId}&language=${language.code}`;
      const send = () => api.upload<{ text: string }>(path, wav, "audio/wav");
      try {
        return await send();
      } catch (error) {
        // Mostly a passing problem. A refused key or empty account will not get better.
        if ((error as ApiError).code.startsWith("addis_")) throw error;
        return send();
      }
    };

    /** Uploads run one after another so sentences stay in order. */
    const endClip = () => {
      const wav = heardSpeech ? toWav(clip, sampleRate) : null;
      clip = [];
      clipMs = quietMs = 0;
      heardSpeech = false;
      if (!wav) return;
      onInterim("…");
      uploads = uploads.then(async () => {
        try {
          const { text } = await transcribe(wav);
          failures = 0;
          onInterim("");
          if (text.trim()) onFinal(text);
        } catch (error) {
          onInterim("");
          const { code, message } = error as ApiError;
          if (++failures >= MAX_FAILURES || code.startsWith("addis_")) fail(message);
        }
      });
    };

    const hear = (samples: Int16Array) => {
      const ms = (samples.length / sampleRate) * 1000;
      clip.push(samples);
      clipMs += ms;
      if (levelOf(samples) > SPEECH_LEVEL) {
        heardSpeech = true;
        quietMs = 0;
      } else quietMs += ms;

      if (heardSpeech) {
        if (quietMs > PAUSE_MS || clipMs > MAX_CLIP_MS) endClip();
        return;
      }
      while (clip.length > 1 && clipMs > LEAD_IN_MS) {
        clipMs -= (clip.shift()!.length / sampleRate) * 1000;
      }
    };

    let markReleased = () => {};
    const released = new Promise<void>((resolve) => {
      markReleased = resolve;
    });
    const release = () => {
      active = false;
      const current = stream;
      stream = null;
      if (!current) return;
      current.stop();
      endClip();
      current.release();
      // Otherwise iPhones keep playing sound through the earpiece.
      void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true })
        .catch(() => {})
        .then(markReleased);
    };

    const fail = (message: string) => {
      if (!active) return;
      release();
      onError(message);
    };

    const ready = takeMicrophone(released).then(async () => {
      if (!active) return markReleased();
      try {
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        // eslint-disable-next-line import/namespace -- A native class the linter cannot see.
        stream = new AudioModule.AudioStream({
          sampleRate: SAMPLE_RATE,
          channels: 1,
          encoding: "int16",
        });
        stream.addListener("audioStreamBuffer", (buffer) => {
          sampleRate = buffer.sampleRate;
          hear(new Int16Array(buffer.data.slice(0)));
        });
        await stream.start();
      } catch {
        fail(currentText("speech.noMicrophone"));
        markReleased();
      }
    });

    return {
      async stop() {
        active = false;
        await ready;
        release();
        await uploads;
      },
    };
  },
});
