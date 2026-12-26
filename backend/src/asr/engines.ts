import { z } from "zod";
import type { Config } from "../config.js";
import { AppError } from "../errors.js";
import { getLanguage, LANGUAGES } from "../languages.js";
import { addisAsr } from "./addis.js";

/** What the frontend needs to know to offer an engine. */
export interface AsrEngineInfo {
  id: string;
  label: string;
  shortName: string;
  description: string;
  available: boolean;
  /** Language codes the engine can recognise. */
  languages: string[];
}

/** Recognition that runs on, or behind, this server. */
export interface ServerAsr {
  languages: string[];
  transcribe(audio: Buffer, mimeType: string, language: string): Promise<string>;
}

/** Websites record webm or mp4, and the phone app sends wav. */
export const clipExtension = (mimeType: string) =>
  mimeType.includes("wav") ? "wav" : mimeType.includes("mp4") ? "m4a" : "webm";

const responseSchema = z.object({ text: z.string() });

/**
 * Sends audio to any speech-to-text server that replies with `{ "text": ... }`.
 *  - openai: multipart upload, as used by OpenAI-compatible Whisper servers
 *  - raw:    audio bytes as the body, as used by Hugging Face endpoints
 */
function httpAsr(config: Config): ServerAsr | null {
  const { ASR_HTTP_URL: urlTemplate, ASR_HTTP_TOKEN: token } = config;
  if (!urlTemplate) return null;
  const languages = config.ASR_HTTP_LANGUAGES.map((code) => getLanguage(code).code);

  return {
    languages,
    async transcribe(audio, mimeType, language) {
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      let body: FormData | Blob;
      const blob = new Blob([new Uint8Array(audio)], { type: mimeType });
      if (config.ASR_HTTP_FORMAT === "openai") {
        body = new FormData();
        body.set("file", blob, `speech.${clipExtension(mimeType)}`);
        body.set("model", config.ASR_HTTP_MODEL);
        body.set("language", language);
      } else {
        body = blob;
        headers["Content-Type"] = mimeType;
      }

      const response = await fetch(urlTemplate.replaceAll("{language}", language), {
        method: "POST",
        headers,
        body,
        signal: AbortSignal.timeout(30_000),
      }).catch(() => null);
      if (!response?.ok) {
        throw new AppError(502, "asr_failed", "The speech recognition server did not respond.");
      }
      return responseSchema.parse(await response.json()).text;
    },
  };
}

/** Server engines by id. Each id also needs an entry in listEngines(). */
export type ServerEngines = Record<string, ServerAsr | null>;

export const createServerEngines = (config: Config): ServerEngines => ({
  addis: config.ADDIS_API_KEY ? addisAsr(config.ADDIS_API_KEY) : null,
  server: httpAsr(config),
});

/**
 * Engines shown in the app. "Auto" uses the first one that can recognise the
 * language. Each id has a matching adapter in frontend/lib/asr.
 */
export function listEngines(serverEngines: ServerEngines): AsrEngineInfo[] {
  const fromServer = (id: string) => ({
    available: Boolean(serverEngines[id]),
    languages: serverEngines[id]?.languages ?? [],
  });
  return [
    {
      id: "webspeech",
      label: "Browser Speech Recognition",
      shortName: "Browser",
      description: "Uses the recognition built into Chrome, Edge and Safari. Nothing to install.",
      available: true,
      languages: LANGUAGES.filter((language) => language.webSpeech).map(({ code }) => code),
    },
    {
      id: "addis",
      label: "Addis AI (Ethiopian languages)",
      shortName: "Addis AI",
      description:
        "Made for Amharic, Afaan Oromo, Sidama and Tigrinya. Sends short audio clips to Addis AI, in any browser.",
      ...fromServer("addis"),
    },
    {
      id: "server",
      label: "Own Speech Server",
      shortName: "Own server",
      description: "Sends short audio clips to the speech server set up for this app.",
      ...fromServer("server"),
    },
    {
      id: "whisper",
      label: "Whisper WebGPU",
      shortName: "Whisper WebGPU",
      description: "Runs on your own graphics card.",
      available: false,
      languages: [],
    },
    {
      id: "vosk",
      label: "Vosk WASM",
      shortName: "Vosk WASM",
      description: "Lightweight offline recognition.",
      available: false,
      languages: [],
    },
  ];
}
