import { randomUUID } from "node:crypto";
import { z } from "zod";
import { AddisError, addisFailure, addisPost } from "../addis.js";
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
        const query = new URLSearchParams({
          language,
          backend: "turbo",
          // Required. A retry repeats it, so the same clip is never charged twice.
          request_id: randomUUID(),
        });
        const response = await addisPost(apiKey, `/scribe/transcribe?${query}`, form, 30_000);
        return responseSchema.parse(response).data.text;
      } catch (error) {
        // A clip with no usable sound is not a failure; nothing was said.
        if (error instanceof AddisError && error.code === "INVALID_AUDIO") return "";
        throw addisFailure(error, "asr_failed", "Addis AI could not process the audio. Try again.");
      }
    },
  };
}
