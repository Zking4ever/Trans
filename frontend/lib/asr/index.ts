import type { AppConfig, AsrEngine } from "../api";
import { serverSpeech } from "./server";
import { useUnsupported } from "./support";
import type { AsrAdapter } from "./types";
import { webSpeech } from "./webspeech";

export type { Recognizer } from "./types";

const ADAPTERS: Record<string, AsrAdapter> = {
  webspeech: webSpeech,
  addis: serverSpeech("addis"),
  server: serverSpeech("server"),
};

export const getAdapter = (engineId: string): AsrAdapter => ADAPTERS[engineId];

/**
 * The engine to use for a language, or undefined when the chosen method cannot
 * do it. With "auto" it moves on to the next engine if this browser turns out
 * not to recognise the language.
 */
export function useEngine(
  config: AppConfig | null,
  method: string,
  language: string
): AsrEngine | undefined {
  const unsupported = useUnsupported();
  return config?.engines.find(
    (engine) =>
      (method === "auto" || engine.id === method) &&
      engine.available &&
      engine.languages.includes(language) &&
      !(method === "auto" && unsupported.includes(`${engine.id}:${language}`)) &&
      Boolean(ADAPTERS[engine.id]?.isSupported())
  );
}
