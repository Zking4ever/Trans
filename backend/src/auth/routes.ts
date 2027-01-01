import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { Config } from "../config.js";
import { AppError } from "../errors.js";
import { isLanguage } from "../languages.js";
import { APP_RETURN_URL, AppSignIn } from "./appSignIn.js";
import type { GoogleSignIn } from "./google.js";
import { GUEST_HEADER, guestFromKey, type Person } from "./guests.js";
import type { User, UserStore } from "./users.js";

/** A rate limit per person, because a whole room can share one internet address. */
export const perPerson = (max: number) => ({
  rateLimit: {
    max,
    timeWindow: "1 minute",
    keyGenerator: (request: FastifyRequest) => loginToken(request) ?? guestOf(request)?.id ?? request.ip,
  },
});

export const LOGIN_COOKIE = "vox_login";
const FLOW_COOKIE = "vox_oauth";
/** Marks a sign-in started by the phone app, for when its cookie has expired. */
const APP_STATE = "app.";

/** The phone app sends its login in a header, because it has no website cookies. */
const appToken = (request: FastifyRequest) =>
  /^Bearer ([\w-]+)$/.exec(request.headers.authorization ?? "")?.[1];

const loginToken = (request: FastifyRequest) => appToken(request) ?? request.cookies[LOGIN_COOKIE];

const guestOf = (request: FastifyRequest) => guestFromKey(request.headers[GUEST_HEADER]);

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
  /** Set when the phone app is signing in. */
  appChallenge: z.string().optional(),
});

const appChallengeSchema = z.string().regex(/^[\w-]{43}$/);
const appTokenSchema = z.object({ code: z.string().max(100), verifier: z.string().max(200) });

const language = z.string().refine(isLanguage, "Unknown language");
const preferencesSchema = z
  .object({ spokenLanguage: language, listenerLanguage: language, asrMethod: z.string().max(32) })
  .partial();

const sameText = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function requireUser(request: FastifyRequest, users: UserStore): Promise<User> {
  const user = await users.findByToken(loginToken(request));
  if (!user) throw new AppError(401, "signed_out", "Please sign in to continue.");
  return user;
}

/** For listening, which needs no account. */
export async function requirePerson(request: FastifyRequest, users: UserStore): Promise<Person> {
  return (await users.findByToken(loginToken(request))) ?? guestOf(request) ?? requireUser(request, users);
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
  const appSignIn = new AppSignIn();

  const backToApp = (reply: FastifyReply, params: { code: string } | { error: string }) =>
    reply.redirect(`${APP_RETURN_URL}?${new URLSearchParams(params)}`);

  const backToSignIn = (reply: FastifyReply, error: string, returnTo: string) =>
    reply.redirect(
      `${config.publicOrigin}/auth?${new URLSearchParams({ error, next: returnTo })}`
    );

  app.get<{ Querystring: { returnTo?: string; app?: string } }>("/api/auth/google", async (request, reply) => {
    const { app: appChallenge } = request.query;
    if (appChallenge !== undefined) {
      appChallengeSchema.parse(appChallenge);
      if (!google) return backToApp(reply, { error: "not_configured" });
    }
    const returnTo = safeReturnTo(request.query.returnTo, config.publicOrigin);
    if (!google) return backToSignIn(reply, "not_configured", returnTo);

    const flow = {
      state: (appChallenge ? APP_STATE : "") + random(),
      nonce: random(),
      codeVerifier: random(),
      returnTo,
      appChallenge,
    };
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

      const { code, state: returnedState } = request.query;
      const flow = flowSchema.safeParse(stored);
      const returnTo = safeReturnTo(flow.data?.returnTo, config.publicOrigin);
      const fromApp =
        flow.data?.appChallenge !== undefined || String(returnedState).startsWith(APP_STATE);
      const fail = (error: string) =>
        fromApp ? backToApp(reply, { error }) : backToSignIn(reply, error, returnTo);

      if (!google || !flow.success) return fail("expired");
      const { state, nonce, codeVerifier, appChallenge } = flow.data;
      if (!code) return fail("cancelled");
      if (typeof returnedState !== "string" || !sameText(returnedState, state)) {
        return fail("expired");
      }

      try {
        const user = await users.upsertFromGoogle(await google.exchange({ code, nonce, codeVerifier }));
        if (await users.isBlocked(user.id)) return fail("blocked");
        if (appChallenge) {
          return backToApp(reply, { code: appSignIn.createCode(user.id, appChallenge) });
        }
        const login = await users.createLogin(user.id);
        reply.setCookie(LOGIN_COOKIE, login.token, { ...cookie, maxAge: login.maxAgeSeconds });
        return reply.redirect(config.publicOrigin + returnTo);
      } catch (error) {
        request.log.error({ err: error }, "Google sign-in failed");
        return fail("failed");
      }
    }
  );

  /** The app swaps the code it was opened with for a login of its own. */
  app.post("/api/auth/app", { config: perPerson(20) }, async (request) => {
    const { code, verifier } = appTokenSchema.parse(request.body);
    const userId = appSignIn.redeem(code, verifier);
    if (!userId) throw new AppError(401, "sign_in_expired", "That sign-in took too long. Try again.");
    if (!(await users.get(userId)) || (await users.isBlocked(userId))) {
      throw new AppError(403, "blocked", "This account has been blocked.");
    }
    return { token: (await users.createLogin(userId)).token };
  });

  app.post("/api/auth/logout", async (request, reply) => {
    const token = loginToken(request);
    if (token) await users.deleteLogin(token);
    reply.clearCookie(LOGIN_COOKIE, cookie);
    return { ok: true };
  });

  app.get("/api/me", async (request) => {
    const user = await requireUser(request, users);
    // The app asks on every start, which keeps people signed in until they sign out.
    const token = appToken(request);
    if (token) await users.renewLogin(token);
    return user;
  });

  app.patch("/api/me", async (request) =>
    users.updatePreferences(await requireUser(request, users), preferencesSchema.parse(request.body))
  );
}
