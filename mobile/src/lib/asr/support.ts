import { createStore } from "../store";

/**
 * Languages this phone turned out not to recognise, as "engine:language".
 * Phones offer different languages (am-ET works on some and not on others)
 * and only say so when recognition starts, so the answer is remembered here.
 */
const store = createStore<string[]>("unsupported_speech", [], (value) => value as string[]);

/** Languages only some phones recognise. The others may stay silent instead of saying so. */
export const UNCERTAIN_LANGUAGES = new Set(["am", "om"]);

export const useUnsupported = store.use;

export const markUnsupported = (engineId: string, language: string) =>
  store.set([...new Set([...store.get(), `${engineId}:${language}`])]);
