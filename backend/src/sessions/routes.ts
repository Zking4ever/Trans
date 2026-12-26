import type { FastifyInstance } from "fastify";
import QRCode from "qrcode";
import { z } from "zod";
import { requireUser } from "../auth/routes.js";
import type { UserStore } from "../auth/users.js";
import type { Config } from "../config.js";
import { AppError } from "../errors.js";
import { isLanguage } from "../languages.js";
import { CODE_PATTERN, type SessionStore } from "./store.js";

const createSchema = z.object({
  spokenLanguage: z.string().refine(isLanguage, "Unknown language"),
  asrMethod: z.string().max(32),
});

export function registerSessionRoutes(
  app: FastifyInstance,
  { config, users, sessions }: { config: Config; users: UserStore; sessions: SessionStore }
) {
  const joinUrl = (code: string) => `${config.publicOrigin}/join/${code}`;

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
      return { code: session.code, joinUrl: joinUrl(session.code) };
    }
  );

  app.get<{ Params: { code: string } }>("/api/sessions/:code", async (request) => {
    const user = requireUser(request, users);
    const session = find(request.params.code);
    return {
      code: session.code,
      joinUrl: joinUrl(session.code),
      status: session.status,
      role: session.ownerId === user.id ? "owner" : "listener",
    };
  });

  app.get<{ Params: { code: string } }>("/api/sessions/:code/qr.svg", async (request, reply) => {
    requireUser(request, users);
    const session = find(request.params.code);
    const svg = await QRCode.toString(joinUrl(session.code), { type: "svg", margin: 1 });
    return reply.type("image/svg+xml").send(svg);
  });
}
