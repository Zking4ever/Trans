import { createHash } from "node:crypto";
import { afterEach, expect, it } from "vitest";
import type { GoogleSignIn } from "../src/auth/google.js";
import { safeReturnTo } from "../src/auth/routes.js";
import { next, ORIGIN, startApp } from "./helpers.js";

let server: Awaited<ReturnType<typeof startApp>>;
afterEach(() => server?.stop());

const google: GoogleSignIn = {
  authUrl: ({ state }) => `https://accounts.google.test/?state=${state}`,
  exchange: async ({ code }) => {
    if (code !== "good") throw new Error("bad code");
    return { sub: "g1", email: "abebe@example.com", name: "Abebe", picture: null };
  },
};

const cookiesOf = (response: { cookies: { name: string; value: string }[] }) =>
  Object.fromEntries(response.cookies.map(({ name, value }) => [name, value]));

it.each([
  ["/session/listener?code=abc-defg-hij", "/session/listener?code=abc-defg-hij"],
  ["https://evil.test/", "/home"],
  ["//evil.test/", "/home"],
  ["/\\evil.test/", "/home"],
  ["/\t/evil.test", "/home"],
  [undefined, "/home"],
])("limits where sign-in can return to: %s", (input, expected) => {
  expect(safeReturnTo(input, ORIGIN)).toBe(expected);
});

it("signs in with Google and lands on the session the person was joining", async () => {
  server = await startApp({ google });
  const target = "/session/listener?code=abc-defg-hij";
  const begin = await server.app.inject({ url: "/api/auth/google", query: { returnTo: target } });
  const state = new URL(begin.headers.location as string).searchParams.get("state")!;
  const cookies = cookiesOf(begin);

  const forged = await server.app.inject({
    url: "/api/auth/google/callback?code=good&state=forged",
    cookies,
  });
  expect(forged.headers.location).toContain("error=expired");
  expect(cookiesOf(forged).vox_login).toBeUndefined();

  const failed = await server.app.inject({
    url: `/api/auth/google/callback?code=bad&state=${state}`,
    cookies,
  });
  expect(failed.headers.location).toContain("error=failed");
  expect(failed.headers.location).toContain(encodeURIComponent(target));

  const done = await server.app.inject({
    url: `/api/auth/google/callback?code=good&state=${state}`,
    cookies,
  });
  expect(done.headers.location).toBe(ORIGIN + target);

  const login = { vox_login: cookiesOf(done).vox_login! };
  const me = await server.app.inject({ url: "/api/me", cookies: login });
  expect(me.json()).toMatchObject({ name: "Abebe", email: "abebe@example.com" });

  await server.app.inject({ method: "POST", url: "/api/auth/logout", cookies: login });
  expect((await server.app.inject({ url: "/api/me", cookies: login })).statusCode).toBe(401);
});

it("signs the phone app in with a code that works once and only for that app", async () => {
  server = await startApp({ google });
  const verifier = "a-secret-only-the-app-knows";
  const app = createHash("sha256").update(verifier).digest("base64url");
  const signIn = async (code: string) => {
    const begin = await server.app.inject({ url: "/api/auth/google", query: { app } });
    const state = new URL(begin.headers.location as string).searchParams.get("state")!;
    const done = await server.app.inject({
      url: "/api/auth/google/callback",
      query: code ? { code, state } : { error: "access_denied", state },
      cookies: cookiesOf(begin),
    });
    expect(cookiesOf(done).vox_login).toBeUndefined();
    const url = new URL(done.headers.location as string);
    expect(`${url.protocol}//${url.host}`).toBe("redeemed://auth");
    return url.searchParams;
  };
  const redeem = (code: string, secret: string) =>
    server.app.inject({ method: "POST", url: "/api/auth/app", payload: { code, verifier: secret } });

  expect((await signIn("")).get("error")).toBe("cancelled");
  expect((await signIn("bad")).get("error")).toBe("failed");

  const stolen = (await signIn("good")).get("code")!;
  expect((await redeem(stolen, "a-guess")).statusCode).toBe(401);
  expect((await redeem(stolen, verifier)).statusCode).toBe(401);

  const code = (await signIn("good")).get("code")!;
  const { token } = (await redeem(code, verifier)).json();
  expect((await redeem(code, verifier)).statusCode).toBe(401);

  const headers = { authorization: `Bearer ${token}` };
  expect((await server.app.inject({ url: "/api/me", headers })).json()).toMatchObject({ name: "Abebe" });
  await next(server.connectApp(token), "connect");

  await server.app.inject({ method: "POST", url: "/api/auth/logout", headers });
  expect((await server.app.inject({ url: "/api/me", headers })).statusCode).toBe(401);
  const refused = await next<Error>(server.connectApp(token), "connect_error");
  expect(refused.message).toBe("signed_out");
});

it("creates sessions with a share link and QR code", async () => {
  server = await startApp();
  const { cookie } = (await server.signIn("host"));
  const payload = { spokenLanguage: "am", asrMethod: "webspeech" };

  const signedOut = await server.app.inject({ method: "POST", url: "/api/sessions", payload });
  expect(signedOut.statusCode).toBe(401);

  const foreign = await server.app.inject({
    method: "POST",
    url: "/api/sessions",
    payload,
    headers: { cookie, origin: "https://evil.test" },
  });
  expect(foreign.statusCode).toBe(403);

  const created = await server.app.inject({
    method: "POST",
    url: "/api/sessions",
    payload,
    headers: { cookie, origin: ORIGIN },
  });
  const { code, joinUrl } = created.json();
  expect(joinUrl).toBe(`${ORIGIN}/join/${code}`);

  const info = async (who: string) =>
    (await server.app.inject({ url: `/api/sessions/${code}`, headers: { cookie: who } })).json();
  expect((await info(cookie)).role).toBe("owner");
  expect((await info((await server.signIn("guest")).cookie)).role).toBe("listener");

  const qr = await server.app.inject({ url: `/api/sessions/${code}/qr.svg`, headers: { cookie } });
  expect(qr.headers["content-type"]).toContain("image/svg+xml");
  expect(qr.body).toContain("<svg");
});

it("saves preferences and rejects unknown languages", async () => {
  server = await startApp();
  const { cookie } = (await server.signIn("user"));
  const patch = (payload: object) =>
    server.app.inject({ method: "PATCH", url: "/api/me", headers: { cookie }, payload });
  expect((await patch({ listenerLanguage: "sid" })).json().listenerLanguage).toBe("sid");
  expect((await patch({ listenerLanguage: "xx" })).statusCode).toBe(400);
});

it("sends audio to the server recogniser only for languages it has", async () => {
  server = await startApp({
    serverEngines: {
      addis: {
        languages: ["om"],
        transcribe: async (audio, type, language) => `${language} ${type} ${audio.length}`,
      },
    },
  });
  const { cookie } = (await server.signIn("host"));
  const send = (language: string, engine = "addis") =>
    server.app.inject({
      method: "POST",
      url: `/api/speech/transcribe?engine=${engine}&language=${language}`,
      headers: { cookie, "content-type": "audio/webm" },
      payload: Buffer.alloc(10),
    });
  expect((await send("om")).json().text).toBe("om audio/webm 10");
  expect((await send("en")).statusCode).toBe(501);
  expect((await send("om", "server")).statusCode).toBe(501);
  expect((await send("om", "constructor")).statusCode).toBe(501);
});
