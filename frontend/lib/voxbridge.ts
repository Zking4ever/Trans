import { useSyncExternalStore } from "react";
import { sendJson } from "./api";

export interface VoxSettings {
  spokenLanguage: string;
  listenerLanguage: string;
  /** An engine id, or "auto". */
  asrMethod: string;
}

export const DEFAULT_SETTINGS: VoxSettings = {
  spokenLanguage: "en",
  listenerLanguage: "am",
  asrMethod: "auto",
};

/** A small value in localStorage that components can subscribe to. */
export function createStore<T>(storageKey: string, fallback: T, parse: (value: unknown) => T) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null = null;
  let cached = fallback;

  const get = (): T => {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch {
      return cached; // Storage is blocked; keep the value for this visit.
    }
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      try {
        cached = raw ? parse(JSON.parse(raw)) : fallback;
      } catch {
        cached = fallback;
      }
    }
    return cached;
  };

  const set = (value: T) => {
    cached = value;
    try {
      const raw = JSON.stringify(value);
      window.localStorage.setItem(storageKey, raw);
      cachedRaw = raw;
    } catch {
      // Storage is blocked or full; `cached` still holds the value.
    }
    listeners.forEach((notify) => notify());
  };

  const subscribe = (notify: () => void) => {
    listeners.add(notify);
    window.addEventListener("storage", notify);
    return () => {
      listeners.delete(notify);
      window.removeEventListener("storage", notify);
    };
  };

  return { get, set, use: () => useSyncExternalStore(subscribe, get, () => fallback) };
}

const settingsStore = createStore<VoxSettings>("voxbridge_settings_v1", DEFAULT_SETTINGS, (value) => ({
  ...DEFAULT_SETTINGS,
  ...(value as Partial<VoxSettings>),
}));

/** Applies the settings saved with the account, without sending them back. */
export const applyAccountSettings = settingsStore.set;

export function useVoxSettings(): [VoxSettings, (patch: Partial<VoxSettings>) => void] {
  const settings = settingsStore.use();
  const updateSettings = (patch: Partial<VoxSettings>) => {
    settingsStore.set({ ...settingsStore.get(), ...patch });
    // The change already works on this device; saving it to the account can fail quietly.
    sendJson("PATCH", "/api/me", patch).catch(() => {});
  };
  return [settings, updateSettings];
}

const TEST_VALID_MS = 12 * 60 * 60 * 1000;

/** The last microphone test that worked: which engine and language, and when. */
const micTestStore = createStore<{ key: string; at: number } | null>(
  "voxbridge_mic_test",
  null,
  (value) => value as { key: string; at: number } | null
);

const micTestKey = (engineId: string, language: string) => `${engineId}:${language}`;

export const markMicTested = (engineId: string, language: string) =>
  micTestStore.set({ key: micTestKey(engineId, language), at: Date.now() });

export const isMicTested = (engineId: string, language: string) => {
  const test = micTestStore.get();
  return test?.key === micTestKey(engineId, language) && Date.now() - test.at < TEST_VALID_MS;
};

/** Re-renders when a test passes. Expiry is checked by isMicTested() when a session starts. */
export function useMicTested(engineId: string | undefined, language: string): boolean {
  const test = micTestStore.use();
  return engineId !== undefined && test?.key === micTestKey(engineId, language);
}

/** Reads a session code from a typed code or a pasted link. */
export function parseSessionCode(input: string): string | null {
  const match = input.match(/(?:^|[^a-z])([a-z]{3})-?([a-z]{4})-?([a-z]{3})(?![a-z])/i);
  return match ? `${match[1]}-${match[2]}-${match[3]}`.toLowerCase() : null;
}

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0]!.toUpperCase())
    .join("");
