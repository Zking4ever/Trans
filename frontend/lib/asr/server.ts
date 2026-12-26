import { api, type ApiError } from "../api";
import type { AsrAdapter } from "./types";

const CHECK_MS = 100;
const SPEECH_LEVEL = 0.015;
const PAUSE_MS = 700;
const MAX_CLIP_MS = 12_000;
/** Silence is thrown away this often, so clips do not start with a long gap. */
const MAX_SILENCE_MS = 4_000;

/**
 * Records short clips, cut where the speaker pauses, and sends each one to the
 * backend, which passes it to the engine with this id. Works in every browser.
 */
export const serverSpeech = (engineId: string): AsrAdapter => ({
  isSupported: () => typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices),

  start({ language, onInterim, onFinal, onError }) {
    let active = true;
    let release = () => {};
    let uploads: Promise<void> = Promise.resolve();

    const fail = (message: string) => {
      if (!active) return;
      active = false;
      release();
      onError(message);
    };

    /** Uploads run one after another so sentences stay in order. */
    const upload = (clip: Blob) => {
      onInterim("…");
      uploads = uploads.then(async () => {
        try {
          const { data } = await api.post<{ text: string }>("/speech/transcribe", clip, {
            params: { engine: engineId, language: language.code },
            headers: { "Content-Type": clip.type },
          });
          onInterim("");
          if (data.text.trim()) onFinal(data.text);
        } catch (error) {
          fail((error as ApiError).message);
        }
      });
    };

    const ready = (async () => {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
      } catch {
        return fail("Microphone access is blocked or no microphone was found.");
      }

      const audio = new AudioContext();
      const analyser = audio.createAnalyser();
      audio.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);

      let heardSpeech = false;
      let startedAt = 0;
      let lastSpeechAt = 0;
      let recorder: MediaRecorder;

      const startClip = () => {
        heardSpeech = false;
        startedAt = Date.now();
        recorder = new MediaRecorder(stream);
        recorder.start();
      };

      /** Ends the clip and sends it if someone spoke. */
      const endClip = () =>
        new Promise<void>((resolve) => {
          const keep = heardSpeech;
          const { mimeType } = recorder;
          recorder.ondataavailable = ({ data }) => {
            if (keep && data.size > 0) upload(new Blob([data], { type: mimeType }));
          };
          recorder.onstop = () => resolve();
          recorder.stop();
        });

      const timer = window.setInterval(() => {
        const now = Date.now();
        analyser.getFloatTimeDomainData(samples);
        const level = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
        if (level > SPEECH_LEVEL) {
          heardSpeech = true;
          lastSpeechAt = now;
        }
        const length = now - startedAt;
        const paused = heardSpeech && now - lastSpeechAt > PAUSE_MS;
        if (paused || length > (heardSpeech ? MAX_CLIP_MS : MAX_SILENCE_MS)) {
          void endClip();
          startClip();
        }
      }, CHECK_MS);

      release = () => {
        release = () => {};
        window.clearInterval(timer);
        void endClip().then(() => {
          stream.getTracks().forEach((track) => track.stop());
          return audio.close();
        });
      };

      startClip();
      if (!active) release();
    })();

    return {
      async stop() {
        active = false;
        await ready;
        release();
        await new Promise((resolve) => window.setTimeout(resolve, 200)); // Lets the last clip queue.
        await uploads;
      },
    };
  },
});
