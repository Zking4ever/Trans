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
  const hostUser = (await server.signIn("host"));
  const code = await createSession(hostUser.cookie);
  const host = server.connect(hostUser.cookie);
  const amharic = server.connect((await server.signIn("sara")).cookie);
  const oromo = server.connect((await server.signIn("tola")).cookie);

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
  const { cookie } = (await server.signIn("host"));
  const code = await createSession(cookie);
  const host = server.connect(cookie);
  const guest = server.connect((await server.signIn("guest")).cookie);
  await host.emitWithAck("session:join", { code, language: "en" });
  await guest.emitWithAck("session:join", { code, language: "am" });
  await host.emitWithAck("host:start");
  const result = next<{ text: string | null }>(guest, "transcript:translation");
  await host.emitWithAck("speech:final", { text: "hello" });
  expect((await result).text).toBeNull();
});

it("lets listeners raise a hand but not control the session", async () => {
  server = await startApp();
  const hostUser = (await server.signIn("host"));
  const guestUser = (await server.signIn("guest"));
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
  const { cookie } = (await server.signIn("host"));
  const code = await createSession(cookie);
  const first = server.connect(cookie);
  const second = server.connect(cookie);
  await first.emitWithAck("session:join", { code, language: "en" });
  await second.emitWithAck("session:join", { code, language: "en" });
  await first.emitWithAck("host:start");
  const replaced = next(first, "mic:replaced");
  await second.emitWithAck("host:start");
  await replaced;
  expect((await first.emitWithAck("speech:final", { text: "hi" })).code).toBe("not_speaking");
});

it("keeps the transcript after the end for those who were there only", async () => {
  server = await startApp();
  const { cookie } = (await server.signIn("host"));
  const guestCookie = (await server.signIn("guest")).cookie;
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
  const stranger = server.connect((await server.signIn("stranger")).cookie);
  expect((await stranger.emitWithAck("session:join", { code, language: "en" })).code).toBe("ended");
});

it("ends a session whose host never comes back", async () => {
  server = await startApp({}, { HOST_GRACE_MINUTES: "0.002" });
  const { cookie } = (await server.signIn("host"));
  const code = await createSession(cookie);
  const host = server.connect(cookie);
  const guest = server.connect((await server.signIn("guest")).cookie);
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
  const { cookie } = (await server.signIn("user"));
  await next(server.connect(cookie, "https://evil.test"), "connect_error");
});

it("voices a caption once for everyone in the session, and for nobody else", async () => {
  const spoken: string[] = [];
  let fail = true;
  server = await startApp({
    translationProviders: [fake("only")],
    voice: {
      languages: ["am"],
      speak: async (text, language) => {
        spoken.push(`${language} ${text}`);
        if (fail) throw new Error("down");
        return Buffer.from("mp3");
      },
    },
  });
  const hostUser = (await server.signIn("host"));
  const guests = [(await server.signIn("sara")), (await server.signIn("tola"))];
  const code = await createSession(hostUser.cookie);
  const host = server.connect(hostUser.cookie);
  await host.emitWithAck("session:join", { code, language: "en" });
  const sockets = guests.map((guest) => server.connect(guest.cookie));
  for (const socket of sockets) await socket.emitWithAck("session:join", { code, language: "am" });
  await host.emitWithAck("host:start");
  const translated = next<{ segmentId: number }>(sockets[0]!, "transcript:translation");
  await host.emitWithAck("speech:final", { text: "hello" });
  const { segmentId } = await translated;

  const listen = (cookie: string, language = "am", id = segmentId) =>
    server.app.inject({
      url: `/api/sessions/${code}/captions/${id}/speech?language=${language}`,
      headers: { cookie },
    });

  // A failure is not remembered.
  expect((await listen(guests[0]!.cookie)).statusCode).toBe(500);
  fail = false;
  spoken.length = 0;

  const clips = await Promise.all(guests.map((guest) => listen(guest.cookie)));
  for (const clip of clips) {
    expect(clip.headers["content-type"]).toBe("audio/mpeg");
    expect(clip.body).toBe("mp3");
  }
  expect(spoken).toEqual(["am [am] Hello"]);

  expect((await listen((await server.signIn("stranger")).cookie)).statusCode).toBe(403);
  expect((await listen(guests[0]!.cookie, "om")).statusCode).toBe(501);
  expect((await listen(guests[0]!.cookie, "am", 9999)).statusCode).toBe(404);
  expect((await listen(guests[0]!.cookie, "am", -1)).statusCode).toBe(400);
});

interface State {
  status: string;
  turn: number;
  guest: { name: string; language: string; micOn: boolean } | null;
}

async function startWithGuests() {
  server = await startApp({ translationProviders: [fake("only")] });
  const users = { host: (await server.signIn("host")), sara: (await server.signIn("sara")), tola: (await server.signIn("tola")) };
  const code = await createSession(users.host.cookie);
  const host = server.connect(users.host.cookie);
  const sara = server.connect(users.sara.cookie);
  const tola = server.connect(users.tola.cookie);
  await host.emitWithAck("session:join", { code, language: "en" });
  await sara.emitWithAck("session:join", { code, language: "am" });
  await tola.emitWithAck("session:join", { code, language: "om" });
  return { users, code, host, sara, tola };
}

it("lets the host hand the microphone to a listener and take it back", async () => {
  const { users, host, sara, tola } = await startWithGuests();
  const give = (userId: string) => host.emitWithAck("host:give-mic", { userId });
  expect((await give(users.sara.id)).code).toBe("no_hand");
  await sara.emitWithAck("listener:hand", { raised: true });
  expect((await give(users.sara.id)).code).toBe("not_live");
  await host.emitWithAck("host:start");
  expect((await sara.emitWithAck("speaker:start", { language: "am" })).code).toBe("no_mic");

  const given = next<State>(tola, "session:state", (s) => s.guest !== null);
  expect((await give(users.sara.id)).ok).toBe(true);
  expect((await given).guest).toMatchObject({ name: "sara", language: "am", micOn: false });

  // The host's last words still count, but the host cannot go on speaking.
  expect((await host.emitWithAck("speech:final", { text: "over to you" })).ok).toBe(true);
  expect((await host.emitWithAck("speech:interim", { text: "and" })).code).toBe("not_speaking");
  expect((await host.emitWithAck("host:start")).code).toBe("guest_speaking");
  expect((await tola.emitWithAck("speaker:start", { language: "om" })).code).toBe("no_mic");

  expect((await sara.emitWithAck("speaker:start", { language: "am" })).data.guest.micOn).toBe(true);
  const said = next<{ speaker: string; language: string }>(tola, "transcript:segment");
  const forTola = next<{ text: string }>(tola, "transcript:translation");
  const forHost = next<{ text: string }>(host, "transcript:translation");
  await sara.emitWithAck("speech:final", { text: "ሰላም" });
  expect(await said).toMatchObject({ speaker: "sara", language: "am" });
  expect((await forTola).text).toBe("[om] ሰላም");
  expect((await forHost).text).toBe("[en] ሰላም");

  const back = next<State>(sara, "session:state", (s) => s.guest === null);
  await host.emitWithAck("host:take-mic");
  await back;
  expect((await sara.emitWithAck("speech:interim", { text: "more" })).code).toBe("not_speaking");
  expect((await host.emitWithAck("host:start")).ok).toBe(true);
});

it("gives the microphone to one listener at a time", async () => {
  const { users, code, host, sara, tola } = await startWithGuests();
  await host.emitWithAck("host:start");
  await sara.emitWithAck("listener:hand", { raised: true });
  await tola.emitWithAck("listener:hand", { raised: true });
  await host.emitWithAck("host:give-mic", { userId: users.sara.id });
  await sara.emitWithAck("speaker:start", { language: "am" });
  const swapped = next<State>(host, "session:state", (s) => s.guest?.name === "tola");
  await host.emitWithAck("host:give-mic", { userId: users.tola.id });
  await swapped;
  expect((await sara.emitWithAck("speaker:start", { language: "am" })).code).toBe("no_mic");

  // A dropped connection does not lose the turn.
  tola.disconnect();
  const again = server.connect(users.tola.cookie);
  const joined = await again.emitWithAck("session:join", { code, language: "om" });
  expect(joined.data.state.guest.name).toBe("tola");
  expect((await again.emitWithAck("speaker:start", { language: "om" })).ok).toBe(true);
  const done = next<State>(host, "session:state", (s) => s.guest === null);
  await again.emitWithAck("speaker:done");
  await done;
});

it("lets guests listen without an account, but not speak or host", async () => {
  server = await startApp({
    translationProviders: [fake("backup")],
    voice: { languages: ["am"], speak: async () => Buffer.from("clip") },
  });
  const hostUser = (await server.signIn("host"));
  const code = await createSession(hostUser.cookie);
  const host = server.connect(hostUser.cookie);
  await host.emitWithAck("session:join", { code, language: "en" });
  await host.emitWithAck("host:start");

  const key = "a".repeat(48);
  const guest = server.connectGuest(key);
  const arrived = next<{ id: string; isGuest: boolean }[]>(host, "session:listeners", (l) => l.length === 1);
  const joined = await guest.emitWithAck("session:join", { code, language: "am" });
  expect(joined.data.role).toBe("listener");
  const [seen] = await arrived;
  expect(seen).toMatchObject({ isGuest: true });
  expect(JSON.stringify(seen)).not.toContain(key); // It would let the host pose as the guest.

  expect((await guest.emitWithAck("listener:hand", { raised: true })).code).toBe("signed_out");
  expect((await guest.emitWithAck("speaker:start", { language: "am" })).code).toBe("no_mic");
  expect((await guest.emitWithAck("host:end")).code).toBe("not_host");

  const segment = next<{ id: number }>(guest, "transcript:segment");
  const translated = next<{ text: string }>(guest, "transcript:translation");
  await host.emitWithAck("speech:final", { text: "hello" });
  expect((await translated).text).toBe("[am] Hello");
  const { id } = await segment;
  const listen = async (guestKey?: string) => {
    const url = `/api/sessions/${code}/captions/${id}/speech?language=am`;
    return (await server.app.inject({ url, headers: guestKey ? { "x-guest": guestKey } : {} })).statusCode;
  };
  expect(await listen(key)).toBe(200);
  expect(await listen("b".repeat(48))).toBe(403);
  expect(await listen()).toBe(401);

  // Afterwards the captions stay readable for the guest who was there, and nobody else.
  await host.emitWithAck("host:end");
  const again = await guest.emitWithAck("session:join", { code, language: "am" });
  expect(again.data.segments).toHaveLength(1);
  const stranger = server.connectGuest("b".repeat(48));
  expect((await stranger.emitWithAck("session:join", { code, language: "am" })).code).toBe("ended");
});

it("notices an ended login instead of treating the person as a guest", async () => {
  server = await startApp();
  const refused = next<Error>(server.connectApp("ended"), "connect_error");
  expect((await refused).message).toBe("signed_out");
  const weak = next<Error>(server.connectGuest("short"), "connect_error");
  expect((await weak).message).toBe("signed_out");
});
