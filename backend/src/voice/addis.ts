import { z } from "zod";
import { addisFailure, addisPost } from "../addis.js";
import type { VoiceProvider } from "./captionVoice.js";

/** The example voice Addis AI documents for each language. */
const VOICES: Record<string, string> = {
  am: "am-hamen",
  om: "om-bikila",
  sid: "sid-tigist",
  ti: "ti-berhane",
  sw: "sw-rashid",
};

const responseSchema = z.object({ data: z.object({ audio_url: z.url({ protocol: /^https$/ }) }) });

/** Addis Voices 2. Each clip is billed by its length. */
export function addisVoice(apiKey: string): VoiceProvider {
  return {
    languages: Object.keys(VOICES),
    async speak(text, language, requestId) {
      try {
        const response = await addisPost(
          apiKey,
          "/voice/generations",
          {
            text,
            voice_id: VOICES[language],
            language,
            output_format: "mp3_44100",
            client_request_id: requestId,
          },
          30_000
        );
        const { audio_url } = responseSchema.parse(response).data;
        const audio = await fetch(audio_url, { signal: AbortSignal.timeout(15_000) });
        if (!audio.ok) throw new Error(`Audio download failed (${audio.status})`);
        return Buffer.from(await audio.arrayBuffer());
      } catch (error) {
        throw addisFailure(error, "voice_failed", "Addis AI could not read this caption aloud.");
      }
    },
  };
}
