import { createHash } from "node:crypto";

export interface VoiceProvider {
  languages: string[];
  /** Returns MP3 audio. Repeating a `requestId` must not be billed again. */
  speak(text: string, language: string, requestId: string): Promise<Buffer>;
}

/** Clips are roughly 100 KB each. */
const CACHE_SIZE = 200;

/** Reads captions aloud, making each clip once however many people listen to it. */
export class CaptionVoice {
  private readonly clips = new Map<string, Promise<Buffer>>();

  constructor(private readonly provider: VoiceProvider | null) {}

  get languages(): string[] {
    return this.provider?.languages ?? [];
  }

  speak(sessionId: string, segmentId: number, language: string, text: string): Promise<Buffer> {
    if (!this.provider) throw new Error("No voice provider");
    // The same caption always gets the same id, so a clip made again after a
    // restart is recognised by the provider instead of being charged twice.
    const id = createHash("sha256")
      .update(JSON.stringify([sessionId, segmentId, language, text]))
      .digest("base64url");
    const existing = this.clips.get(id);
    if (existing) return existing;

    const clip = this.provider.speak(text, language, id);
    this.clips.set(id, clip);
    clip.catch(() => this.clips.delete(id));
    if (this.clips.size > CACHE_SIZE) this.clips.delete(this.clips.keys().next().value!);
    return clip;
  }
}
