import type { AppConfig, AsrEngine } from "../api";
import { serverSpeech } from "./server";
import type { AsrAdapter } from "./types";
import { webSpeech } from "./webspeech";

export type { Recognizer } from "./types";

const ADAPTERS: Record<string, AsrAdapter> = {
  webspeech: webSpeech,
  server: serverSpeech,
};

export const getAdapter = (engineId: string): AsrAdapter => ADAPTERS[engineId];

const canRecognise = (engine: AsrEngine, language: string) =>
  engine.available &&
  engine.languages.includes(language) &&
  Boolean(ADAPTERS[engine.id]?.isSupported());

/** The engine to use for a language, or undefined when the chosen method cannot do it. */
export function resolveEngine(
  config: AppConfig,
  method: string,
  language: string
): AsrEngine | undefined {
  return config.engines.find(
    (engine) => (method === "auto" || engine.id === method) && canRecognise(engine, language)
  );
}
