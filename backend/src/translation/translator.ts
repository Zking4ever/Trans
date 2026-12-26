import type { FastifyBaseLogger } from "fastify";
import type { Config } from "../config.js";
import { getLanguage, LANGUAGES } from "../languages.js";
import { addisTranslate } from "./addis.js";
import { claudeTranslate } from "./claude.js";
import { googleTranslate } from "./google.js";
import { myMemoryTranslate } from "./mymemory.js";
import type { TranslationProvider } from "./types.js";

export interface Translation {
  text: string;
  provider: string;
}

const CACHE_SIZE = 5000;
const PIVOT = "en";
const COOLDOWN_MS = 20_000;

export function createProviders(config: Config): TranslationProvider[] {
  const factories: Record<string, () => TranslationProvider | null> = {
    addis: () => (config.ADDIS_API_KEY ? addisTranslate(config.ADDIS_API_KEY) : null),
    google: () =>
      config.GOOGLE_TRANSLATE_API_KEY ? googleTranslate(config.GOOGLE_TRANSLATE_API_KEY) : null,
    claude: () =>
      config.ANTHROPIC_API_KEY || config.ANTHROPIC_AUTH_TOKEN || config.ANTHROPIC_PROFILE
        ? claudeTranslate(config.CLAUDE_MODEL)
        : null,
    mymemory: () => myMemoryTranslate(),
  };
  // The key alone is enough: no other provider here covers Sidama without its own key.
  const order = new Set(config.TRANSLATION_PROVIDERS);
  const ids = config.ADDIS_API_KEY && !order.has("addis") ? ["addis", ...order] : [...order];
  return ids.flatMap((id) => {
    const factory = factories[id];
    if (!factory) throw new Error(`Unknown translation provider: ${id}`);
    return factory() ?? [];
  });
}

/** Picks a provider per language pair, falls back when one fails, and caches results. */
export class Translator {
  private readonly cache = new Map<string, Promise<Translation>>();
  private readonly pausedUntil = new Map<string, number>();

  constructor(
    private readonly providers: TranslationProvider[],
    private readonly log: Pick<FastifyBaseLogger, "warn">
  ) {}

  /** Languages that can be translated into from at least one other language. */
  availableTargets(): string[] {
    return LANGUAGES.filter((to) =>
      LANGUAGES.some(
        (from) => from.code !== to.code && this.providers.some((p) => p.supports(from, to))
      )
    ).map((language) => language.code);
  }

  translate(text: string, from: string, to: string, context: string[] = []): Promise<Translation> {
    const cacheKey = JSON.stringify([from, to, text]);
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;

    // Storing the promise lets simultaneous requests share one call.
    const pending = this.run(text, from, to, context);
    this.cache.set(cacheKey, pending);
    pending.catch(() => this.cache.delete(cacheKey));
    if (this.cache.size > CACHE_SIZE) this.cache.delete(this.cache.keys().next().value!);
    return pending;
  }

  private async run(text: string, fromCode: string, toCode: string, context: string[]) {
    const from = getLanguage(fromCode);
    const to = getLanguage(toCode);
    const usable = this.providers.filter((provider) => provider.supports(from, to));
    if (usable.length === 0) {
      // For example French to Sidama: no one offers the pair, but both pair with English.
      if (from.code === PIVOT || to.code === PIVOT) {
        throw new Error(`No translation provider for ${from.code} to ${to.code}`);
      }
      const english = await this.translate(text, from.code, PIVOT, context);
      const result = await this.translate(english.text, PIVOT, to.code);
      return { text: result.text, provider: `${english.provider}+${result.provider}` };
    }

    // A provider that just failed is tried last, so captions are not held up by it.
    const paused = (p: TranslationProvider) => Number((this.pausedUntil.get(p.id) ?? 0) > Date.now());
    usable.sort((a, b) => paused(a) - paused(b));

    for (const provider of usable) {
      try {
        const translated = (await provider.translate({ text, from, to, context })).trim();
        if (!translated) throw new Error("Empty translation");
        this.pausedUntil.delete(provider.id);
        return { text: translated, provider: provider.id };
      } catch (error) {
        this.pausedUntil.set(provider.id, Date.now() + COOLDOWN_MS);
        this.log.warn(
          { provider: provider.id, from: from.code, to: to.code, reason: String(error) },
          "Translation provider failed"
        );
      }
    }
    throw new Error("Every translation provider failed");
  }
}
