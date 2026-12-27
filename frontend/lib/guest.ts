import { createStore } from "./store";

const store = createStore<string | null>("redeemed_guest", null, (value) =>
  typeof value === "string" ? value : null
);

/** Lets people listen without an account: a random key that tells this browser apart. */
export function guestKey(): string {
  let key = store.get();
  if (!key) {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    key = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    store.set(key);
  }
  return key;
}
