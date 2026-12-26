import { useSyncExternalStore } from "react";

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
