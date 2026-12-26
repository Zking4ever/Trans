import { z } from "zod";
import type { TranslationProvider } from "./types.js";

const responseSchema = z.object({
  data: z.object({ translations: z.array(z.object({ translatedText: z.string() })).min(1) }),
});

export function googleTranslate(apiKey: string): TranslationProvider {
  return {
    id: "google",
    supports: (from, to) => Boolean(from.googleTranslate && to.googleTranslate),
    async translate({ text, from, to }) {
      const response = await fetch("https://translation.googleapis.com/language/translate/v2", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey },
        body: JSON.stringify({
          q: text,
          source: from.googleTranslate,
          target: to.googleTranslate,
          format: "text",
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error(`Google Translate returned ${response.status}`);
      return responseSchema.parse(await response.json()).data.translations[0]!.translatedText;
    },
  };
}
