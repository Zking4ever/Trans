import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { Config } from "../config.js";
import { AppError } from "../errors.js";
import { isLanguage } from "../languages.js";
import type { GoogleSignIn } from "./google.js";
import type { User, UserStore } from "./users.js";

/** A rate limit per person, because a whole room can share one internet address. */
export const perPerson = (max: number) => ({
  rateLimit: {
    max,
    timeWindow: "1 minute",
    keyGenerator: (request: FastifyRequest) => request.cookies[LOGIN_COOKIE] ?? request.ip,
  },
});

export const LOGIN_COOKIE = "vox_login";
const FLOW_COOKIE = "vox_oauth";

const random = () => randomBytes(32).toString("base64url");

/** Allows only paths on our own site, so sign-in cannot be used to send people elsewhere. */
export function safeReturnTo(value: unknown, origin: string): string {
  const fallback = "/home";
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  try {
    const url = new URL(value, origin);
    return url.origin === origin ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}

const flowSchema = z.object({
  state: z.string(),
  nonce: z.string(),
  codeVerifier: z.string(),
  returnTo: z.string(),
});

const language = z.string().refine(isLanguage, "Unknown language");
const preferencesSchema = z
  .object({ spokenLanguage: language, listenerLanguage: language, asrMethod: z.string().max(32) })
  .partial();

const sameText = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function requireUser(request: FastifyRequest, users: UserStore): User {
  const user = users.findByToken(request.cookies[LOGIN_COOKIE]);
  if (!user) throw new AppError(401, "signed_out", "Please sign in to continue.");
  return user;
}

export function registerAuthRoutes(
  app: FastifyInstance,
  { config, users, google }: { config: Config; users: UserStore; google: GoogleSignIn | null }
) {
  const cookie = {
    httpOnly: true,
    sameSite: "lax",
    secure: config.secureCookies,
    path: "/",
  } as const;
  const flowCookie = { ...cookie, path: "/api/auth" };

  const backToSignIn = (reply: FastifyReply, error: string, returnTo: string) =>
    reply.redirect(
      `${config.publicOrigin}/auth?${new URLSearchParams({ error, next: returnTo })}`
    );

  app.get<{ Querystring: { returnTo?: string } }>("/api/auth/google", async (request, reply) => {
    const returnTo = safeReturnTo(request.query.returnTo, config.publicOrigin);
    if (!google) return backToSignIn(reply, "not_configured", returnTo);

    const flow = { state: random(), nonce: random(), codeVerifier: random(), returnTo };
    reply.setCookie(FLOW_COOKIE, JSON.stringify(flow), { ...flowCookie, maxAge: 600 });
    return reply.redirect(
      google.authUrl({
        state: flow.state,
        nonce: flow.nonce,
        codeChallenge: createHash("sha256").update(flow.codeVerifier).digest("base64url"),
      })
    );
  });

  app.get<{ Querystring: { code?: string; state?: string } }>(
    "/api/auth/google/callback",
    async (request, reply) => {
      let stored: unknown;
      try {
        stored = JSON.parse(request.cookies[FLOW_COOKIE] ?? "null");
      } catch {
        stored = null;
      }
      reply.clearCookie(FLOW_COOKIE, flowCookie);

      const flow = flowSchema.safeParse(stored);
      if (!google || !flow.success) return backToSignIn(reply, "expired", "/home");
      const { state, nonce, codeVerifier } = flow.data;
      const returnTo = safeReturnTo(flow.data.returnTo, config.publicOrigin);

      const { code, state: returnedState } = request.query;
      if (!code) return backToSignIn(reply, "cancelled", returnTo);
      if (typeof returnedState !== "string" || !sameText(returnedState, state)) {
        return backToSignIn(reply, "expired", returnTo);
      }

      try {
        const user = users.upsertFromGoogle(await google.exchange({ code, nonce, codeVerifier }));
        const login = users.createLogin(user.id);
        reply.setCookie(LOGIN_COOKIE, login.token, { ...cookie, maxAge: login.maxAgeSeconds });
        return reply.redirect(config.publicOrigin + returnTo);
      } catch (error) {
        request.log.error({ err: error }, "Google sign-in failed");
        return backToSignIn(reply, "failed", returnTo);
      }
    }
  );

  app.post("/api/auth/logout", async (request, reply) => {
    const token = request.cookies[LOGIN_COOKIE];
    if (token) users.deleteLogin(token);
    reply.clearCookie(LOGIN_COOKIE, cookie);
    return { ok: true };
  });

  app.get("/api/me", async (request) => requireUser(request, users));

  app.patch("/api/me", async (request) =>
    users.updatePreferences(requireUser(request, users), preferencesSchema.parse(request.body))
  );
}
