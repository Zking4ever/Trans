import { afterEach, expect, it, vi } from "vitest";
import { addisAsr } from "../src/asr/addis.js";
import { getLanguage } from "../src/languages.js";
import { addisTranslate } from "../src/translation/addis.js";
import { loadConfig } from "../src/config.js";
import { createProviders, Translator } from "../src/translation/translator.js";
import type { TranslationProvider } from "../src/translation/types.js";
import { addisVoice } from "../src/voice/addis.js";

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const failure = (code: string) => ({ status: "error", error: { code, message: code } });
const stubFetch = (...responses: Response[]) => {
  const mock = vi.fn<typeof fetch>();
  for (const response of responses) mock.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", mock);
  return mock;
};

afterEach(() => vi.unstubAllGlobals());

it("translates Amharic to Sidama in the documented format", async () => {
  const mock = stubFetch(reply(200, { status: "success", data: { translation: "Keere" } }));
  const provider = addisTranslate("sk_test");
  const request = { text: "ሰላም", from: getLanguage("am"), to: getLanguage("sid"), context: [] };
  expect(await provider.translate(request)).toBe("Keere");

  const [url, init] = mock.mock.calls[0]!;
  expect(url).toBe("https://api.addisassistant.com/api/v1/translate");
  expect(init?.headers).toMatchObject({ "x-api-key": "sk_test" });
  expect(JSON.parse(init?.body as string)).toEqual({
    text: "ሰላም",
    source_language: "am",
    target_language: "sid",
  });
});

it("sends audio to Scribe and retries once when it is busy", async () => {
  const mock = stubFetch(reply(429, failure("BUSY")), reply(200, { data: { text: "Akkam jirtu" } }));
  const text = await addisAsr("sk_test").transcribe(Buffer.alloc(8), "audio/webm;codecs=opus", "om");
  expect(text).toBe("Akkam jirtu");
  expect(mock).toHaveBeenCalledTimes(2);
  const [url, init] = mock.mock.calls[1]!;
  expect(url).toContain("/api/v1/scribe/transcribe?language=om");
  // Scribe refuses requests without an id, and a retry must reuse it.
  const id = (call: unknown[]) => new URL(String(call[0])).searchParams.get("request_id");
  expect(id(mock.mock.calls[0]!)).toMatch(/^[\w-]{36}$/);
  expect(id(mock.mock.calls[1]!)).toBe(id(mock.mock.calls[0]!));
  expect(((init?.body as FormData).get("audio") as File).name).toBe("speech.webm");
});

it("explains when the account is out of credit", async () => {
  stubFetch(reply(402, failure("INSUFFICIENT_CREDITS")));
  await expect(addisAsr("sk_test").transcribe(Buffer.alloc(8), "audio/webm", "am")).rejects.toThrow(
    "run out of credit"
  );
});

it("goes through English when no provider has the pair", async () => {
  const tag = (id: string, codes: string[]): TranslationProvider => ({
    id,
    supports: (from, to) => codes.includes(from.code) && codes.includes(to.code),
    translate: async ({ text, to }) => `${to.code}(${text})`,
  });
  const translator = new Translator([tag("addis", ["en", "sid"]), tag("google", ["en", "fr"])], {
    warn: () => {},
  });
  expect(await translator.translate("bonjour", "fr", "sid")).toEqual({
    text: "sid(en(bonjour))",
    provider: "google+addis",
  });
});

it("makes a voice clip and downloads it", async () => {
  const mock = stubFetch(
    reply(200, { data: { audio_url: "https://files.example/clip.mp3" } }),
    new Response("mp3 bytes")
  );
  const audio = await addisVoice("sk_test").speak("Keere", "sid", "caption-1");
  expect(audio.toString()).toBe("mp3 bytes");
  const [url, init] = mock.mock.calls[0]!;
  expect(url).toBe("https://api.addisassistant.com/api/v1/voice/generations");
  expect(JSON.parse(init?.body as string)).toEqual({
    text: "Keere",
    voice_id: "sid-tigist",
    language: "sid",
    output_format: "mp3_44100",
    client_request_id: "caption-1",
  });
  // The signed address belongs to another host, which must not see the key.
  expect(mock.mock.calls[1]![1]?.headers).toBeUndefined();
});

it("uses Addis AI whenever its key is set, first unless the order says otherwise", () => {
  const ids = (providers: string) =>
    createProviders(
      loadConfig({
        DATABASE_URL: ":memory:",
        ADDIS_API_KEY: "sk_test",
        TRANSLATION_PROVIDERS: providers,
      })
    ).map((provider) => provider.id);
  expect(ids("google,claude,mymemory")).toEqual(["addis", "mymemory"]);
  expect(ids("mymemory,addis")).toEqual(["mymemory", "addis"]);
});
