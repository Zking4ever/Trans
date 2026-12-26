import { createStore } from "../voxbridge";

/**
 * Languages this browser turned out not to recognise, as "engine:language".
 * Browsers offer different languages (am-ET works in some and not in others)
 * and only say so when recognition starts, so the answer is remembered here.
 */
const store = createStore<string[]>("voxbridge_unsupported", [], (value) => value as string[]);

export const useUnsupported = store.use;

export const markUnsupported = (engineId: string, language: string) =>
  store.set([...new Set([...store.get(), `${engineId}:${language}`])]);
