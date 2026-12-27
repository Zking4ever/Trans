import { api } from "./api";
import { createStore } from "./store";

export interface Settings {
  spokenLanguage: string;
  listenerLanguage: string;
  /** An engine id, or "auto". */
  asrMethod: string;
}

const DEFAULT_SETTINGS: Settings = {
  spokenLanguage: "en",
  listenerLanguage: "am",
  asrMethod: "auto",
};

const settingsStore = createStore<Settings>("settings", DEFAULT_SETTINGS, (value) => ({
  ...DEFAULT_SETTINGS,
  ...(value as Partial<Settings>),
}));

/** Changes the account does not have yet, such as those made before signing in. */
const unsavedStore = createStore<Partial<Settings> | null>(
  "unsaved_settings",
  null,
  (value) => value as Partial<Settings> | null
);

function saveToAccount(patch: Partial<Settings>) {
  unsavedStore.set({ ...unsavedStore.get(), ...patch });
  // The change already works on this phone; saving it to the account can fail quietly.
  api.patch("/me", patch).then(
    () => unsavedStore.set(null),
    () => {}
  );
}

/** Applies the settings saved with the account, except where this phone has newer ones. */
export function applyAccountSettings({ spokenLanguage, listenerLanguage, asrMethod }: Settings) {
  const unsaved = unsavedStore.get();
  settingsStore.set({ spokenLanguage, listenerLanguage, asrMethod, ...unsaved });
  if (unsaved) saveToAccount(unsaved);
}

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const settings = settingsStore.use();
  const update = (patch: Partial<Settings>) => {
    settingsStore.set({ ...settingsStore.get(), ...patch });
    saveToAccount(patch);
  };
  return [settings, update];
}

/** Whether the introduction has been seen. */
export const onboardedStore = createStore("onboarded", false, Boolean);

const TEST_VALID_MS = 12 * 60 * 60 * 1000;

/** The last microphone test that worked: which engine and language, and when. */
const micTestStore = createStore<{ key: string; at: number } | null>(
  "mic_test",
  null,
  (value) => value as { key: string; at: number } | null
);

const micTestKey = (engineId: string, language: string) => `${engineId}:${language}`;

export const markMicTested = (engineId: string, language: string) =>
  micTestStore.set({ key: micTestKey(engineId, language), at: Date.now() });

export const isMicTested = (engineId: string | undefined, language: string) => {
  const test = micTestStore.get();
  return (
    engineId !== undefined &&
    test?.key === micTestKey(engineId, language) &&
    Date.now() - test.at < TEST_VALID_MS
  );
};

/** Re-renders when a test passes. Expiry is checked by isMicTested() when a session starts. */
export function useMicTested(engineId: string | undefined, language: string): boolean {
  const test = micTestStore.use();
  return engineId !== undefined && test?.key === micTestKey(engineId, language);
}

/** Reads a session code from a typed code, a pasted link or a scanned QR code. */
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
