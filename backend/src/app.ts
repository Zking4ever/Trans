import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyServerOptions } from "fastify";
import { Server } from "socket.io";
import { z, ZodError } from "zod";
import { createServerEngines, listEngines, type ServerEngines } from "./asr/engines.js";
import { createGoogleSignIn, type GoogleSignIn } from "./auth/google.js";
import { LOGIN_COOKIE, perPerson, registerAuthRoutes, requireUser } from "./auth/routes.js";
import { UserStore } from "./auth/users.js";
import type { Config } from "./config.js";
import { openDb } from "./db.js";
import { AppError } from "./errors.js";
import { isLanguage, LANGUAGES } from "./languages.js";
import { SessionHub } from "./realtime/hub.js";
import { registerSessionRoutes } from "./sessions/routes.js";
import { SessionStore } from "./sessions/store.js";
import { TranscriptCleaner } from "./text/cleaner.js";
import { createProviders, Translator } from "./translation/translator.js";
import type { TranslationProvider } from "./translation/types.js";
import { addisVoice } from "./voice/addis.js";
import { CaptionVoice, type VoiceProvider } from "./voice/captionVoice.js";

/** Outside services, replaceable in tests. */
export interface Services {
  google?: GoogleSignIn | null;
  translationProviders?: TranslationProvider[];
  serverEngines?: ServerEngines;
  voice?: VoiceProvider;
}

const language = z.string().refine(isLanguage, "Unknown language");
const cleanSchema = z.object({ language, results: z.array(z.string().max(4000)).max(50) });

export async function buildApp(
  config: Config,
  services: Services = {},
  logger: FastifyServerOptions["logger"] = true
) {
  const app = Fastify({ logger, trustProxy: config.TRUST_PROXY });
  const db = openDb(config.DATABASE_PATH);
  const users = new UserStore(db, config.LOGIN_DAYS);
  const sessions = new SessionStore(db);
  const google = services.google === undefined ? createGoogleSignIn(config) : services.google;
  const serverEngines = services.serverEngines ?? createServerEngines(config);
  const voice = new CaptionVoice(
    services.voice ?? (config.ADDIS_API_KEY ? addisVoice(config.ADDIS_API_KEY) : null)
  );
  const translator = new Translator(
    services.translationProviders ?? createProviders(config),
    app.log
  );

  await app.register(helmet);
  await app.register(cookie);
  await app.register(rateLimit, { max: 600, timeWindow: "1 minute" });

  /** Other websites must not act on behalf of a signed-in visitor. */
  const isForeign = (origin: string | undefined) =>
    origin !== undefined && origin !== config.publicOrigin;

  app.addHook("onRequest", async (request) => {
    if (request.method !== "GET" && request.method !== "HEAD" && isForeign(request.headers.origin)) {
      throw new AppError(403, "wrong_origin", `Open the app at ${config.publicOrigin}.`);
    }
  });

  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    if (error instanceof AppError) {
      if (error.cause) request.log.warn({ reason: String(error.cause) }, error.message);
      return reply.code(error.status).send({ code: error.code, message: error.message });
    }
    if (error instanceof ZodError) {
      return reply.code(400).send({ code: "invalid", message: z.prettifyError(error) });
    }
    if (error.statusCode && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ code: "invalid", message: error.message });
    }
    request.log.error({ err: error }, "Request failed");
    return reply.code(500).send({ code: "internal", message: "Something went wrong." });
  });

  app.get("/api/health", async () => ({ ok: true }));

  app.get("/api/config", async () => ({
    languages: LANGUAGES.map(({ code, label, shortLabel, webSpeech }) => ({
      code,
      label,
      shortLabel,
      webSpeech,
    })),
    translationTargets: translator.availableTargets(),
    engines: listEngines(serverEngines),
    voices: voice.languages,
  }));

  registerAuthRoutes(app, { config, users, google });
  registerSessionRoutes(app, { config, users, sessions, voice });

  /** Lets the microphone test show exactly what listeners would get. */
  app.post("/api/speech/clean", async (request) => {
    requireUser(request, users);
    const input = cleanSchema.parse(request.body);
    const cleaner = new TranscriptCleaner();
    const parts = input.results.map((result) => cleaner.push(result, input.language, 0));
    return { text: parts.filter(Boolean).join(" ") };
  });

  app.addContentTypeParser(/^audio\//, { parseAs: "buffer" }, (_request, body, done) =>
    done(null, body)
  );
  app.post<{ Querystring: { engine?: string; language?: string } }>(
    "/api/speech/transcribe",
    { bodyLimit: 5 * 1024 * 1024, config: perPerson(60) },
    async (request) => {
      requireUser(request, users);
      const code = language.parse(request.query.language);
      const engine = new Map(Object.entries(serverEngines)).get(request.query.engine ?? "");
      if (!engine?.languages.includes(code)) {
        throw new AppError(501, "asr_unavailable", "This speech engine is not set up for that language.");
      }
      if (!Buffer.isBuffer(request.body)) throw new AppError(400, "invalid", "Send audio.");
      const mimeType = request.headers["content-type"] ?? "audio/webm";
      return { text: await engine.transcribe(request.body, mimeType, code) };
    }
  );

  const io = new Server(app.server, {
    path: "/api/realtime",
    addTrailingSlash: false,
    serveClient: false,
    maxHttpBufferSize: 100_000,
    allowRequest: (request, allow) => allow(null, !isForeign(request.headers.origin)),
  });
  const hub = new SessionHub(io, sessions, translator, config, app.log);

  io.use((socket, next) => {
    const cookies = app.parseCookie(socket.handshake.headers.cookie ?? "");
    const appToken: unknown = socket.handshake.auth.token; // The phone app has no cookies.
    const user = users.findByToken(
      typeof appToken === "string" ? appToken : cookies[LOGIN_COOKIE]
    );
    if (!user) return next(new Error("signed_out"));
    socket.data.user = user;
    next();
  });
  io.on("connection", (socket) => hub.connect(socket, socket.data.user));

  // preClose runs before Fastify waits for open connections, which sockets would hold up.
  app.addHook("preClose", async () => {
    hub.close();
    await io.close();
  });
  app.addHook("onClose", async () => {
    db.close();
  });

  return { app, users };
}
