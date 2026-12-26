import { z } from "zod";
import { addisPost } from "../addis.js";
import type { TranslationProvider } from "./types.js";

const LANGUAGES = new Set(["am", "om", "sid", "ti", "sw", "en"]);

const responseSchema = z.object({ data: z.object({ translation: z.string() }) });

/** Translates between Ethiopian languages, Swahili and English, in any direction. */
export function addisTranslate(apiKey: string): TranslationProvider {
  return {
    id: "addis",
    supports: (from, to) => LANGUAGES.has(from.code) && LANGUAGES.has(to.code),
    async translate({ text, from, to }) {
      const response = await addisPost(
        apiKey,
        "/translate",
        { text, source_language: from.code, target_language: to.code },
        10_000
      );
      return responseSchema.parse(response).data.translation;
    },
  };
}
