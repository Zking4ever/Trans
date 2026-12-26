import axios, { type AxiosError } from "axios";
import { useEffect, useState } from "react";
import { errorText } from "./i18n";

export interface Language {
  code: string;
  label: string;
  shortLabel: string;
  /** Tag for the browser's SpeechRecognition, or null when it lacks the language. */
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

/**
 * Every backend address starts here. It stays on this site, and next.config.ts
 * forwards it to BACKEND_URL, because sign-in cookies only work on one address.
 */
export const API_BASE_URL = "/api";

/** The shared client for backend calls. Failures are always an `ApiError`. */
export const api = axios.create({ baseURL: API_BASE_URL });

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  if (axios.isCancel(error)) throw error;
  let body: unknown = error.response?.data;
  // Requests for audio get their error message as a Blob too.
  if (body instanceof Blob) body = await body.text().then(JSON.parse).catch(() => null);
  const { code = "unreachable", message } = (body ?? {}) as { code?: string; message?: string };
  throw new ApiError(error.response?.status ?? 0, code, errorText(code, message));
});

let configRequest: Promise<AppConfig> | null = null;

/** Languages and engines rarely change, so they are fetched once per page load. */
export function useAppConfig(): AppConfig | null {
  const [config, setConfig] = useState<AppConfig | null>(null);
  useEffect(() => {
    configRequest ??= api.get<AppConfig>("/config").then(({ data }) => data);
    configRequest.then(setConfig, () => {
      configRequest = null;
    });
  }, []);
  return config;
}
