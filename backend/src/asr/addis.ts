import { z } from "zod";
import { addisPost, AddisError } from "../addis.js";
import { AppError } from "../errors.js";
import type { ServerAsr } from "./engines.js";

const responseSchema = z.object({ data: z.object({ text: z.string() }) });

/** Addis Scribe, the Addis AI speech-to-text service. */
export function addisAsr(apiKey: string): ServerAsr {
  return {
    languages: ["am", "om", "sid", "ti", "sw", "en", "fr"],
    async transcribe(audio, mimeType, language) {
      const form = new FormData();
      const extension = mimeType.includes("mp4") ? "m4a" : "webm";
      form.set("audio", new Blob([new Uint8Array(audio)], { type: mimeType }), `speech.${extension}`);
      try {
        const query = new URLSearchParams({ language, backend: "turbo" });
        const response = await addisPost(apiKey, `/scribe/transcribe?${query}`, form, 30_000);
        return responseSchema.parse(response).data.text;
      } catch (error) {
        const status = error instanceof AddisError ? error.status : 0;
        const message =
          status === 401 || status === 403
            ? "Addis AI did not accept the server's API key."
            : status === 402
              ? "The Addis AI account has run out of credit."
              : "Addis AI could not process the audio. Try again.";
        throw new AppError(502, "asr_failed", message, { cause: error });
      }
    },
  };
}
