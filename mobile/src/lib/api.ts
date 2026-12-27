import { randomUUID } from "expo-crypto";
import { fetch } from "expo/fetch";
import { useEffect, useState } from "react";
import { currentText, errorText } from "./i18n";
import { createStore } from "./store";

/**
 * The website's address. It forwards /api to the backend, and sign-in has to
 * start and end there, so the app uses it for everything.
 */
export const SERVER_URL = (process.env.EXPO_PUBLIC_SERVER_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  ""
);
export const API_URL = `${SERVER_URL}/api`;

const TIMEOUT_MS = 40_000;

export interface Language {
  code: string;
  label: string;
  shortLabel: string;
  /** Tag for the phone's speech recognition, or null when it lacks the language. */
  webSpeech: string | null;
}

export interface AsrEngine {
  id: string;
  label: string;
  shortName: string;
  description: string;
  available: boolean;
  languages: string[];
}

export interface AppConfig {
  languages: Language[];
  /** Languages the server can translate into with the providers it has. */
  translationTargets: string[];
  engines: AsrEngine[];
  /** Languages the server can read captions aloud in. */
  voices: string[];
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message);
  }
}

let token: string | null = null;
let onSignedOut = () => {};

/** Set by auth.tsx: the login to send, and what to do when the server no longer accepts it. */
export function setLogin(next: string | null, signedOut: () => void = () => {}) {
  token = next;
  onSignedOut = signedOut;
}
export const loginToken = () => token;

const guestStore = createStore<string | null>("guest", null, (value) => value as string);

/** Lets people listen without an account: a random key that tells this phone apart. */
export function guestKey(): string {
  const key = guestStore.get() ?? randomUUID();
  if (!guestStore.get()) guestStore.set(key);
  return key;
}

const authHeaders = (): Record<string, string> =>
  token ? { Authorization: `Bearer ${token}` } : { "X-Guest": guestKey() };

/** Turns a failed response into an `ApiError` in the app's language. */
function toApiError(status: number, body: string): ApiError {
  let parsed: { code?: string; message?: string } = {};
  try {
    parsed = JSON.parse(body) ?? {};
  } catch {
    // Not from our backend, for example a proxy's error page.
  }
  if (status === 401 && parsed.code === "signed_out") onSignedOut();
  const { code = status >= 500 ? "unreachable" : "internal", message } = parsed;
  return new ApiError(status, code, errorText(code, message));
}

interface RequestOptions {
  method?: string;
  body?: object | Uint8Array<ArrayBuffer>;
  /** The type of a `Uint8Array` body. Anything else is sent as JSON. */
  contentType?: string;
  signal?: AbortSignal;
}

/** Sends a request. Failures are always an `ApiError`. */
async function send(path: string, options: RequestOptions = {}): Promise<ArrayBuffer> {
  const { method = "GET", body, contentType = "application/json", signal } = options;
  const abort = new AbortController();
  const cancel = () => abort.abort();
  const timer = setTimeout(cancel, TIMEOUT_MS);
  signal?.addEventListener("abort", cancel);
  let status: number;
  let data: ArrayBuffer;
  try {
    const response = await fetch(API_URL + path, {
      method,
      headers: { ...authHeaders(), ...(body ? { "Content-Type": contentType } : {}) },
      body: body instanceof Uint8Array ? body : body && JSON.stringify(body),
      signal: abort.signal,
    });
    status = response.status;
    data = await response.arrayBuffer();
  } catch {
    throw new ApiError(0, "unreachable", errorText("unreachable"));
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
  if (status < 200 || status >= 300) throw toApiError(status, textOf(data));
  return data;
}

const textOf = (data: ArrayBuffer) => new TextDecoder().decode(data);

async function sendForJson<T>(path: string, options?: RequestOptions): Promise<T> {
  const text = textOf(await send(path, options));
  try {
    return JSON.parse(text) as T;
  } catch {
    // Not our backend, for example a Wi-Fi sign-in page.
    throw new ApiError(0, "unreachable", errorText("unreachable"));
  }
}

/** The shared client for backend calls. */
export const api = {
  get: <T>(path: string) => sendForJson<T>(path),
  post: <T>(path: string, body: object = {}) => sendForJson<T>(path, { method: "POST", body }),
  patch: <T>(path: string, body: object) => sendForJson<T>(path, { method: "PATCH", body }),
  text: async (path: string) => textOf(await send(path)),
  /** Downloads a file, such as a caption read aloud. */
  bytes: async (path: string, signal?: AbortSignal) => new Uint8Array(await send(path, { signal })),
  /** Uploads a clip of speech. */
  upload: <T>(path: string, body: Uint8Array<ArrayBuffer>, contentType: string) =>
    sendForJson<T>(path, { method: "POST", body, contentType }),
};

/** Kept on the phone, so the app opens at once and even without a connection. */
const configStore = createStore<AppConfig | null>("config", null, (value) => value as AppConfig);

/** Languages and engines the server offers, refreshed each time the app starts. */
export function useAppConfig() {
  const config = configStore.use();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    api.get<AppConfig>("/config").then(
      (next) => {
        const valid = Array.isArray(next?.languages);
        if (valid) configStore.set(next);
        if (current) setError(valid ? null : currentText("error.unreachable"));
      },
      (reason: ApiError) => current && setError(reason.message)
    );
    return () => {
      current = false;
    };
  }, [attempt]);
  return { config, error, retry: () => setAttempt((count) => count + 1) };
}
