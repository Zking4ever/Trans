import { afterEach, expect, it } from "vitest";
import type { GoogleSignIn } from "../src/auth/google.js";
import { next, startApp } from "./helpers.js";

let server: Awaited<ReturnType<typeof startApp>>;
afterEach(() => server?.stop());

const start = (google?: GoogleSignIn) =>
  startApp(google ? { google } : {}, { ADMIN_EMAIL: "Boss@Example.com" });

const call = async (cookie: string, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", url: string, payload?: object) => {
  const response = await server.app.inject({ method, url: `/api${url}`, headers: { cookie }, payload });
  return { status: response.statusCode, body: response.json() };
};

const createSession = async (cookie: string) =>
  (await call(cookie, "POST", "/sessions", { spokenLanguage: "en", asrMethod: "webspeech" })).body
    .code as string;

it("makes the email from the settings an admin, and nobody else", async () => {
  server = await start();
  const boss = (await server.signIn("boss"));
  const user = (await server.signIn("sara"));
  expect((await call(boss.cookie, "GET", "/me")).body.isAdmin).toBe(true);
  expect((await call(user.cookie, "GET", "/me")).body.isAdmin).toBe(false);

  const routes = [
    ["GET", "/admin/stats"], ["GET", "/admin/live"], ["GET", "/admin/users"],
    ["GET", "/admin/admins"], ["GET", "/admin/sessions"],
    ["PATCH", `/admin/users/${boss.id}`], ["DELETE", `/admin/users/${boss.id}`],
    ["PUT", "/admin/admins/sara@example.com"], ["DELETE", "/admin/admins/boss@example.com"],
    ["POST", "/admin/sessions/abc-defg-hij/end"], ["DELETE", "/admin/sessions/abc-defg-hij"],
  ] as const;
  for (const [method, url] of routes) {
    const payload = method === "PATCH" ? { blocked: true } : undefined;
    expect((await call(user.cookie, method, url, payload)).status, url).toBe(403);
    expect((await call("", method, url, payload)).status, url).toBe(401);
  }
});

it("adds admins by email, before or after they sign in, and protects the first one", async () => {
  server = await start();
  const boss = (await server.signIn("boss"));
  const added = await call(boss.cookie, "PUT", "/admin/admins/Tola@Example.com");
  expect(added.body.admins).toMatchObject([
    { email: "boss@example.com", name: "boss", permanent: true },
    { email: "tola@example.com", name: null, addedBy: "boss@example.com", permanent: false },
  ]);
  expect((await call(boss.cookie, "PUT", "/admin/admins/nonsense")).status).toBe(400);

  const tola = (await server.signIn("tola"));
  expect((await call(tola.cookie, "GET", "/admin/stats")).status).toBe(200);
  expect((await call(tola.cookie, "DELETE", "/admin/admins/boss@example.com")).body.code).toBe("first_admin");
  expect((await call(tola.cookie, "DELETE", "/admin/admins/tola@example.com")).body.code).toBe("own_admin");
  expect((await call(boss.cookie, "DELETE", `/admin/users/${tola.id}`)).body.code).toBe("is_admin");

  await call(boss.cookie, "DELETE", "/admin/admins/tola@example.com");
  expect((await call(tola.cookie, "GET", "/admin/stats")).status).toBe(403);
});

it("shows running sessions with their listeners, and ends them for everyone", async () => {
  server = await start();
  const boss = (await server.signIn("boss"));
  const hostUser = (await server.signIn("host"));
  const code = await createSession(hostUser.cookie);
  const host = server.connect(hostUser.cookie);
  await host.emitWithAck("session:join", { code, language: "en" });
  await host.emitWithAck("host:start");
  const guest = server.connectGuest("g".repeat(40));
  await guest.emitWithAck("session:join", { code, language: "am" });

  expect((await call(boss.cookie, "GET", "/admin/live")).body.sessions).toMatchObject([
    { code, ownerName: "host", status: "live", hostOnline: true, speaker: "host", listeners: 1, guests: 1, languages: ["am"] },
  ]);

  const ended = next<{ status: string }>(guest, "session:state", (state) => state.status === "ended");
  expect((await call(boss.cookie, "POST", `/admin/sessions/${code}/end`)).status).toBe(200);
  await ended;
  expect((await call(boss.cookie, "GET", "/admin/live")).body.sessions).toEqual([]);
  const { body } = await call(boss.cookie, "GET", "/admin/sessions?status=ended");
  expect(body).toMatchObject({ total: 1, items: [{ code, ownerEmail: "host@example.com", listeners: 1 }] });

  expect((await call(boss.cookie, "DELETE", `/admin/sessions/${code}`)).status).toBe(200);
  expect((await call(boss.cookie, "GET", "/admin/sessions")).body.total).toBe(0);
});

it("blocks someone: signed out, disconnected, sessions ended, and unable to sign in", async () => {
  const google: GoogleSignIn = {
    authUrl: ({ state }) => `http://localhost:3000/api/auth/google/callback?code=x&state=${state}`,
    exchange: async () => ({ sub: "host", name: "host", email: "host@example.com", picture: null }),
  };
  server = await start(google);
  const boss = (await server.signIn("boss"));
  const hostUser = (await server.signIn("host"));
  const code = await createSession(hostUser.cookie);
  const host = server.connect(hostUser.cookie);
  await host.emitWithAck("session:join", { code, language: "en" });
  await host.emitWithAck("host:start");

  const signIn = async () => {
    const begin = await server.app.inject({ url: "/api/auth/google" });
    const flow = begin.cookies.find(({ name }) => name === "vox_oauth")!;
    const back = await server.app.inject({
      url: new URL(begin.headers.location!).pathname + new URL(begin.headers.location!).search,
      cookies: { vox_oauth: flow.value },
    });
    return back.headers.location;
  };

  const gone = next(host, "disconnect");
  const blocked = await call(boss.cookie, "PATCH", `/admin/users/${hostUser.id}`, { blocked: true });
  expect(blocked.body.blockedAt).toEqual(expect.any(Number));
  await gone;
  expect((await call(hostUser.cookie, "GET", "/me")).status).toBe(401);
  expect((await call(boss.cookie, "GET", "/admin/live")).body.sessions).toEqual([]);
  expect((await call(boss.cookie, "GET", "/admin/sessions?status=ended")).body.total).toBe(1);
  expect(await signIn()).toContain("error=blocked");

  await call(boss.cookie, "PUT", "/admin/admins/host@example.com");
  await call(boss.cookie, "PATCH", `/admin/users/${hostUser.id}`, { blocked: false });
  expect(await signIn()).toBe("http://localhost:3000/home");
});

it("deletes an account with its sessions and its words in other sessions", async () => {
  server = await start();
  const boss = (await server.signIn("boss"));
  const hostUser = (await server.signIn("host"));
  const sara = (await server.signIn("sara"));
  await createSession(sara.cookie);
  const code = await createSession(hostUser.cookie);
  const host = server.connect(hostUser.cookie);
  const speaker = server.connect(sara.cookie);
  await host.emitWithAck("session:join", { code, language: "en" });
  await host.emitWithAck("host:start");
  await host.emitWithAck("speech:final", { text: "welcome" });
  await speaker.emitWithAck("session:join", { code, language: "en" });
  await speaker.emitWithAck("listener:hand", { raised: true });
  await host.emitWithAck("host:give-mic", { userId: sara.id });
  await speaker.emitWithAck("speaker:start", { language: "en" });
  await speaker.emitWithAck("speech:final", { text: "thank you" });

  expect((await call(boss.cookie, "DELETE", `/admin/users/${sara.id}`)).status).toBe(200);
  const again = await host.emitWithAck("session:join", { code, language: "en" });
  expect(again.data.segments.map((s: { text: string }) => s.text)).toEqual(["Welcome"]);
  expect((await call(boss.cookie, "GET", "/admin/sessions")).body.total).toBe(1);
  expect((await call(boss.cookie, "GET", "/admin/users")).body.total).toBe(2);
});

it("counts, searches and pages", async () => {
  server = await start();
  const boss = (await server.signIn("boss"));
  for (let i = 0; i < 27; i++) (await server.signIn(`user_${i}`));
  await createSession(boss.cookie);

  const { body: stats } = await call(boss.cookie, "GET", "/admin/stats?days=7&utcOffset=180");
  expect(stats.totals).toMatchObject({ users: 28, sessions: 1 });
  expect(stats.usersPerDay).toHaveLength(7);
  expect(stats.usersPerDay.at(-1).count).toBe(28);
  expect(stats.spoken).toEqual([{ key: "en", count: 1 }]);

  expect((await call(boss.cookie, "GET", "/admin/users?page=2")).body).toMatchObject({ total: 28, items: { length: 3 } });
  expect((await call(boss.cookie, "GET", "/admin/users?search=user_2")).body.total).toBe(8);
  expect((await call(boss.cookie, "GET", "/admin/users?search=%25")).body.total).toBe(0);
  expect((await call(boss.cookie, "GET", `/admin/sessions?ownerId=${boss.id}`)).body.total).toBe(1);
});
