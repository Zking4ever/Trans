import { createStore } from "./store";

/**
 * The session to open next: from a link, or to return to after signing in. Saved, because
 * Android may close the app while Google sign-in is open in the browser.
 */
const store = createStore<{ code: string; at: number } | null>(
  "pending_join",
  null,
  (value) => value as { code: string; at: number }
);

const VALID_MS = 60 * 60 * 1000;

export const rememberJoin = (code: string) => store.set({ code, at: Date.now() });

export const pendingJoin = () => {
  const pending = store.get();
  return pending && Date.now() - pending.at < VALID_MS ? pending.code : null;
};

export const forgetJoin = () => store.set(null);
