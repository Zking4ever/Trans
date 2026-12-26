import type { AppConfig, AsrEngine } from "../api";
import { phoneSpeech } from "./phone";
import { serverSpeech } from "./server";
import { useUnsupported } from "./support";
import { currentText } from "../i18n";
import type { AsrAdapter } from "./types";

export type { Recognizer } from "./types";

const ADAPTERS: Record<string, AsrAdapter> = {
  webspeech: phoneSpeech,
  addis: serverSpeech("addis"),
  server: serverSpeech("server"),
};

export const getAdapter = (engineId: string): AsrAdapter => ADAPTERS[engineId];

const canUse = (engine: AsrEngine, language: string) =>
  engine.available &&
  engine.languages.includes(language) &&
  Boolean(ADAPTERS[engine.id]?.isSupported());

/** Whether "auto" has another engine to move on to when this one cannot do the language. */
export const canSwitchEngine = (
  config: AppConfig | null,
  method: string,
  language: string,
  engineId: string | undefined
) =>
  method === "auto" &&
  engineId === "webspeech" &&
  Boolean(config?.engines.some((engine) => engine.id !== engineId && canUse(engine, language)));

/**
 * The engine to use for a language, or undefined when the chosen method cannot
 * do it. With "auto" it moves on to the next engine if this phone turns out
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
      canUse(engine, language) &&
      !(method === "auto" && unsupported.includes(`${engine.id}:${language}`))
  );
}

/** Asks for the microphone before it is switched on. Returns what went wrong, if anything. */
export const askForMicrophone = async (engineId: string) =>
  (await getAdapter(engineId).allow().catch(() => false)) ? null : currentText("speech.blocked");
