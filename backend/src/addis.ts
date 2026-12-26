/** Addis AI (https://docs.addisassistant.com): speech and translation for Ethiopian languages. */
import { z } from "zod";
import { AppError } from "./errors.js";

const BASE_URL = "https://api.addisassistant.com/api/v1";
const RETRY_AFTER_MS = 1000;

const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });

export class AddisError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(`Addis AI: ${message} (${status} ${code})`);
  }
}

/** Turns a failure into a message people can act on. */
export function addisFailure(error: unknown, code: string, fallback: string): AppError {
  const status = error instanceof AddisError ? error.status : 0;
  const cause = { cause: error };
  if (status === 401 || status === 403) {
    return new AppError(502, "addis_key", "Addis AI did not accept the server's API key.", cause);
  }
  if (status === 402) {
    return new AppError(502, "addis_credit", "The Addis AI account has run out of credit.", cause);
  }
  return new AppError(502, code, fallback, cause);
}

/** Sends a POST request, trying once more when Addis AI is briefly busy. */
export async function addisPost(
  apiKey: string,
  path: string,
  body: FormData | object,
  timeoutMs: number
): Promise<unknown> {
  const isForm = body instanceof FormData;
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(BASE_URL + path, {
      method: "POST",
      headers: { "x-api-key": apiKey, ...(isForm ? {} : { "Content-Type": "application/json" }) },
      body: isForm ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const json: unknown = await response.json().catch(() => null);
    if (response.ok) return json;
    if (attempt === 1 && (response.status === 429 || response.status >= 500)) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
      continue;
    }
    const { data } = errorSchema.safeParse(json);
    throw new AddisError(
      response.status,
      data?.error.code ?? "unknown",
      data?.error.message ?? "Request failed"
    );
  }
}
