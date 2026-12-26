import { createStore } from "../store";

/**
 * Languages this browser turned out not to recognise, as "engine:language".
 * Browsers offer different languages (am-ET works in some and not in others)
 * and only say so when recognition starts, so the answer is remembered here.
 */
const store = createStore<string[]>("voxbridge_unsupported", [], (value) => value as string[]);

/** Languages only some browsers recognise. The others may stay silent instead of saying so. */
export const UNCERTAIN_LANGUAGES = new Set(["am", "om"]);

export const useUnsupported = store.use;

export const markUnsupported = (engineId: string, language: string) =>
  store.set([...new Set([...store.get(), `${engineId}:${language}`])]);
