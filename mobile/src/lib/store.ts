import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

const loaders: (() => Promise<void>)[] = [];

/** Reads every saved value. Call once, before the first screen shows. */
export const loadStores = () => Promise.all(loaders.map((load) => load()));

/** A small value saved on the phone that components can subscribe to. */
export function createStore<T>(storageKey: string, fallback: T, parse: (value: unknown) => T) {
  const listeners = new Set<() => void>();
  let current = fallback;

  loaders.push(async () => {
    try {
      const raw = await AsyncStorage.getItem(storageKey);
      if (raw !== null) current = parse(JSON.parse(raw));
    } catch {
      // Unreadable; the fallback stays.
    }
  });

  const get = () => current;
  const set = (value: T) => {
    current = value;
    listeners.forEach((notify) => notify());
    AsyncStorage.setItem(storageKey, JSON.stringify(value)).catch(() => {});
  };
  const subscribe = (notify: () => void) => {
    listeners.add(notify);
    return () => void listeners.delete(notify);
  };
  return { get, set, use: () => useSyncExternalStore(subscribe, get, () => fallback) };
}
