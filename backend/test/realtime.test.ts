import { afterEach, expect, it } from "vitest";
import type { TranslationProvider } from "../src/translation/types.js";
import { next, startApp } from "./helpers.js";

let server: Awaited<ReturnType<typeof startApp>>;
afterEach(() => server?.stop());

const fake = (id: string, broken = false): TranslationProvider => ({
  id,
  supports: () => true,
  translate: async ({ text, to }) => {
    if (broken) throw new Error("down");
    return `[${to.code}] ${text}`;
  },
});

async function createSession(cookie: string, spokenLanguage = "en"): Promise<string> {
  const response = await server.app.inject({
    method: "POST",
    url: "/api/sessions",
    headers: { cookie },
    payload: { spokenLanguage, asrMethod: "webspeech" },
  });
  return response.json().code;
}

it("streams cleaned speech to each listener in their own language", async () => {
  server = await startApp({ translationProviders: [fake("broken", true), fake("backup")] });
  const hostUser = server.signIn("host");
  const code = await createSession(hostUser.cookie);
  const host = server.connect(hostUser.cookie);
  const amharic = server.connect(server.signIn("sara").cookie);
  const oromo = server.connect(server.signIn("tola").cookie);

  await host.emitWithAck("session:join", { code, language: "en" });
  const joined = await amharic.emitWithAck("session:join", { code, language: "am" });
  expect(joined.data).toMatchObject({ role: "listener", state: { status: "waiting" } });
  const listeners = next<{ language: string }[]>(host, "session:listeners", (l) => l.length === 2);
  await oromo.emitWithAck("session:join", { code, language: "om" });
  expect((await listeners).map((l) => l.language).sort()).toEqual(["am", "om"]);

  const early = await host.emitWithAck("speech:final", { text: "too early" });
  expect(early.code).toBe("not_speaking");
  await host.emitWithAck("host:start");

  const segment = next<{ text: string }>(amharic, "transcript:segment");
  const am = next<{ text: string }>(amharic, "transcript:translation");
  const om = next<{ text: string }>(oromo, "transcript:translation");
  await host.emitWithAck("speech:final", { text: "good morning good morning everyone" });
  expect((await segment).text).toBe("Good morning everyone");
  expect((await am).text).toBe("[am] Good morning everyone");
  expect((await om).text).toBe("[om] Good morning everyone");

  // Switching language brings recent captions over.
  const switched = next<{ text: string }>(amharic, "transcript:translation");
  await amharic.emitWithAck("listener:language", { language: "sid" });
  expect((await switched).text).toBe("[sid] Good morning everyone");
});

it("tells listeners when a translation fails", async () => {
  server = await startApp({ translationProviders: [fake("broken", true)] });
  const { cookie } = server.signIn("host");
  const code = await createSession(cookie);
  const host = server.connect(cookie);
  const guest = server.connect(server.signIn("guest").cookie);
  await host.emitWithAck("session:join", { code, language: "en" });
  await guest.emitWithAck("session:join", { code, language: "am" });
  await host.emitWithAck("host:start");
  const result = next<{ text: string | null }>(guest, "transcript:translation");
  await host.emitWithAck("speech:final", { text: "hello" });
  expect((await result).text).toBeNull();
});

it("lets listeners raise a hand but not control the session", async () => {
  server = await startApp();
  const hostUser = server.signIn("host");
  const guestUser = server.signIn("guest");
  const code = await createSession(hostUser.cookie);
  const host = server.connect(hostUser.cookie);
  const guest = server.connect(guestUser.cookie);
  await host.emitWithAck("session:join", { code, language: "en" });
  await guest.emitWithAck("session:join", { code, language: "am" });

  for (const event of ["host:start", "host:end"]) {
    expect((await guest.emitWithAck(event)).code).toBe("not_host");
  }

  const raised = next<{ handRaised: boolean }[]>(host, "session:listeners", (l) => !!l[0]?.handRaised);
  await guest.emitWithAck("listener:hand", { raised: true });
  await raised;
  const lowered = next<{ raised: boolean }>(guest, "listener:hand");
  await host.emitWithAck("host:lower-hand", { userId: guestUser.id });
  expect((await lowered).raised).toBe(false);
});

it("keeps one active microphone per session", async () => {
  server = await startApp();
  const { cookie } = server.signIn("host");
  const code = await createSession(cookie);
  const first = server.connect(cookie);
  const second = server.connect(cookie);
  await first.emitWithAck("session:join", { code, language: "en" });
  await second.emitWithAck("session:join", { code, language: "en" });
  await first.emitWithAck("host:start");
  const replaced = next(first, "host:replaced");
  await second.emitWithAck("host:start");
  await replaced;
  expect((await first.emitWithAck("speech:final", { text: "hi" })).code).toBe("not_speaking");
});

it("keeps the transcript after the end for those who were there only", async () => {
  server = await startApp();
  const { cookie } = server.signIn("host");
  const guestCookie = server.signIn("guest").cookie;
  const code = await createSession(cookie);
  const host = server.connect(cookie);
  const guest = server.connect(guestCookie);
  await host.emitWithAck("session:join", { code, language: "en" });
  await guest.emitWithAck("session:join", { code, language: "en" });
  await host.emitWithAck("host:start");
  await host.emitWithAck("speech:final", { text: "goodbye" });
  const ended = next(guest, "session:state", (s: { status: string }) => s.status === "ended");
  await host.emitWithAck("host:end");
  await ended;

  const again = await guest.emitWithAck("session:join", { code, language: "en" });
  expect(again.data.segments.map((s: { text: string }) => s.text)).toEqual(["Goodbye"]);
  const stranger = server.connect(server.signIn("stranger").cookie);
  expect((await stranger.emitWithAck("session:join", { code, language: "en" })).code).toBe("ended");
});

it("ends a session whose host never comes back", async () => {
  server = await startApp({}, { HOST_GRACE_MINUTES: "0.002" });
  const { cookie } = server.signIn("host");
  const code = await createSession(cookie);
  const host = server.connect(cookie);
  const guest = server.connect(server.signIn("guest").cookie);
  await host.emitWithAck("session:join", { code, language: "en" });
  await guest.emitWithAck("session:join", { code, language: "am" });
  await host.emitWithAck("host:start");
  const ended = next(guest, "session:state", (s: { status: string }) => s.status === "ended");
  host.disconnect();
  await ended;
});

it("refuses connections that are signed out or from another website", async () => {
  server = await startApp();
  const signedOut = next<Error>(server.connect("vox_login=nope"), "connect_error");
  expect((await signedOut).message).toBe("signed_out");
  const { cookie } = server.signIn("user");
  await next(server.connect(cookie, "https://evil.test"), "connect_error");
});
