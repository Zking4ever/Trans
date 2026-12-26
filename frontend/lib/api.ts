import { useEffect, useState } from "react";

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
    message: string
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, init).catch(() => null);
  const body = await response?.json().catch(() => null);
  if (!response || !body) {
    throw new ApiError(
      response?.status ?? 0,
      "Can't reach the VoxBridge server. Check that it is running and try again."
    );
  }
  if (!response.ok) throw new ApiError(response.status, body.message);
  return body as T;
}

export const sendJson = <T>(method: string, path: string, data: unknown) =>
  api<T>(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

let configRequest: Promise<AppConfig> | null = null;

/** Languages and engines rarely change, so they are fetched once per page load. */
export function useAppConfig(): AppConfig | null {
  const [config, setConfig] = useState<AppConfig | null>(null);
  useEffect(() => {
    configRequest ??= api<AppConfig>("/api/config");
    configRequest.then(setConfig, () => {
      configRequest = null;
    });
  }, []);
  return config;
}
