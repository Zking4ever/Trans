import { z } from "zod";
import type { TranslationProvider } from "./types.js";

const responseSchema = z.object({
  responseStatus: z.coerce.number(),
  responseDetails: z.string().nullish(),
  responseData: z.object({ translatedText: z.string().nullable() }),
});

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

/** The service escapes text as HTML; Afaan Oromoo words like "har'a" depend on undoing that. */
export const decodeEntities = (text: string) =>
  text.replace(/&(?:#(\d{1,6})|(\w+));/g, (match, number?: string, name?: string) =>
    number ? String.fromCodePoint(Number(number)) : (ENTITIES[name!] ?? match)
  );

const MAX_BYTES = 480; // The service refuses queries above 500 bytes.

/** Splits on word boundaries so each part fits in one request. */
export function splitByBytes(text: string, max = MAX_BYTES): string[] {
  const parts: string[] = [];
  let current = "";
  for (const word of text.split(/(?<=\s)|(?<=[。、！？])/u)) {
    if (current && Buffer.byteLength(current + word) > max) {
      parts.push(current.trim());
      current = "";
    }
    current += word;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

/**
 * Free public service that needs no key. Good for trying the app out, but it has
 * a small daily quota and the text leaves for a third party, so it is opt-in.
 */
export function myMemoryTranslate(): TranslationProvider {
  async function translatePart(text: string, pair: string) {
    const query = new URLSearchParams({ q: text, langpair: pair });
    const response = await fetch(`https://api.mymemory.translated.net/get?${query}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`MyMemory returned ${response.status}`);
    const body = responseSchema.parse(await response.json());
    if (body.responseStatus !== 200 || !body.responseData.translatedText) {
      throw new Error(`MyMemory: ${body.responseDetails || body.responseStatus}`);
    }
    return decodeEntities(body.responseData.translatedText);
  }

  return {
    id: "mymemory",
    supports: (from, to) => Boolean(from.googleTranslate && to.googleTranslate),
    async translate({ text, from, to }) {
      const pair = `${from.googleTranslate}|${to.googleTranslate}`;
      const parts = await Promise.all(splitByBytes(text).map((part) => translatePart(part, pair)));
      return parts.join(" ");
    },
  };
}
