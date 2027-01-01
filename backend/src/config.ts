import { z } from "zod";

const csv = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

/** Treat `KEY=` in a .env file the same as a missing key. */
const optional = z
  .string()
  .optional()
  .transform((value) => value?.trim() || undefined);

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().default(4000),
  /** Only this machine by default. Render needs 0.0.0.0 to reach the server. */
  HOST: optional,
  /** Address people open in the browser. Used for share links and the Google callback. */
  PUBLIC_URL: z.url().default("http://localhost:3000"),
  /** Neon Postgres connection string (or ":memory:" in tests). */
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  /** Proxies whose X-Forwarded-For header is trusted. */
  TRUST_PROXY: z.string().default("127.0.0.1,::1").transform(csv),

  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  /** The first admin. They can make other people admins on the dashboard. */
  ADMIN_EMAIL: optional.pipe(z.email().toLowerCase().optional()),
  LOGIN_DAYS: z.coerce.number().positive().default(30),

  /** Turns on Addis AI for speech recognition, translation and reading captions aloud. */
  ADDIS_API_KEY: optional,

  /** Tried in order; providers without credentials are skipped. */
  TRANSLATION_PROVIDERS: z.string().default("addis,google,claude").transform(csv),
  GOOGLE_TRANSLATE_API_KEY: optional,
  ANTHROPIC_API_KEY: optional,
  ANTHROPIC_AUTH_TOKEN: optional,
  ANTHROPIC_PROFILE: optional,
  CLAUDE_MODEL: z.string().default("claude-opus-5-6"),

  /** Speech-to-text server. `{language}` in the URL is replaced with the language code. */
  ASR_HTTP_URL: optional,
  ASR_HTTP_FORMAT: z.enum(["openai", "raw"]).default("openai"),
  ASR_HTTP_MODEL: z.string().default("whisper-1"),
  ASR_HTTP_TOKEN: optional,
  ASR_HTTP_LANGUAGES: z.string().default("am,om,sid").transform(csv),

  /** End a live session when its host has been gone this long. */
  HOST_GRACE_MINUTES: z.coerce.number().positive().default(10),
});

export type Config = ReturnType<typeof loadConfig>;

/** The link listeners open. The frontend forwards it to the listener page. */
export const joinUrl = (config: Config, code: string) => `${config.publicOrigin}/join/${code}`;

export function loadConfig(env: Record<string, string | undefined> = process.env) {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid configuration:\n${z.prettifyError(parsed.error)}`);
  }
  const publicOrigin = new URL(parsed.data.PUBLIC_URL).origin;
  return {
    ...parsed.data,
    HOST: parsed.data.HOST ?? (env.RENDER ? "0.0.0.0" : "127.0.0.1"),
    publicOrigin,
    secureCookies: publicOrigin.startsWith("https://"),
  };
}
