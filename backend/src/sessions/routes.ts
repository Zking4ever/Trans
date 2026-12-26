import type { FastifyInstance } from "fastify";
import QRCode from "qrcode";
import { z } from "zod";
import { LOGIN_COOKIE, requireUser } from "../auth/routes.js";
import type { UserStore } from "../auth/users.js";
import { type Config, joinUrl } from "../config.js";
import { AppError } from "../errors.js";
import { isLanguage } from "../languages.js";
import type { CaptionVoice } from "../voice/captionVoice.js";
import { CODE_PATTERN, type SessionStore } from "./store.js";

const createSchema = z.object({
  spokenLanguage: z.string().refine(isLanguage, "Unknown language"),
  asrMethod: z.string().max(32),
});

const speechSchema = z.object({
  segmentId: z.coerce.number().int().positive(),
  language: z.string().refine(isLanguage, "Unknown language"),
});

interface Dependencies {
  config: Config;
  users: UserStore;
  sessions: SessionStore;
  voice: CaptionVoice;
}

export function registerSessionRoutes(
  app: FastifyInstance,
  { config, users, sessions, voice }: Dependencies
) {
  const find = (code: string) => {
    const session = CODE_PATTERN.test(code) ? sessions.findByCode(code) : undefined;
    if (!session) {
      throw new AppError(404, "not_found", "No session has this code. Check it and try again.");
    }
    return session;
  };

  app.post(
    "/api/sessions",
    { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const user = requireUser(request, users);
      const { spokenLanguage, asrMethod } = createSchema.parse(request.body);
      const session = sessions.create(user.id, spokenLanguage, asrMethod);
      reply.code(201);
      return { code: session.code, joinUrl: joinUrl(config, session.code) };
    }
  );

  app.get<{ Params: { code: string } }>("/api/sessions/:code", async (request) => {
    const user = requireUser(request, users);
    const session = find(request.params.code);
    return {
      code: session.code,
      joinUrl: joinUrl(config, session.code),
      status: session.status,
      role: session.ownerId === user.id ? "owner" : "listener",
    };
  });

  app.get<{ Params: { code: string } }>("/api/sessions/:code/qr.svg", async (request, reply) => {
    requireUser(request, users);
    const session = find(request.params.code);
    const svg = await QRCode.toString(joinUrl(config, session.code), { type: "svg", margin: 1 });
    return reply.type("image/svg+xml").send(svg);
  });

  /** A caption read aloud. Takes a caption, never free text, because clips cost money. */
  app.get<{ Params: { code: string; segmentId: string }; Querystring: { language?: string } }>(
    "/api/sessions/:code/captions/:segmentId/speech",
    {
      config: {
        rateLimit: {
          max: 60,
          timeWindow: "1 minute",
          // Per person: a whole room often shares one internet address.
          keyGenerator: (request) => request.cookies[LOGIN_COOKIE] ?? request.ip,
        },
      },
    },
    async (request, reply) => {
      const user = requireUser(request, users);
      const session = find(request.params.code);
      if (session.ownerId !== user.id && !sessions.wasParticipant(session.id, user.id)) {
        throw new AppError(403, "not_joined", "Join the session first.");
      }
      const { segmentId, language } = speechSchema.parse({ ...request.params, ...request.query });
      if (!voice.languages.includes(language)) {
        throw new AppError(501, "voice_unavailable", "There is no voice for this language.");
      }
      const text = sessions.findCaption(session.id, segmentId, language);
      if (!text) throw new AppError(404, "not_found", "This caption does not exist.");
      const audio = await voice.speak(session.id, segmentId, language, text);
      return reply.type("audio/mpeg").send(audio);
    }
  );
}
