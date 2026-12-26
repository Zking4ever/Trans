import type { Language } from "../languages.js";

export interface TranslationRequest {
  text: string;
  from: Language;
  to: Language;
  /** Sentences said just before, oldest first. */
  context: string[];
}

/** Implement this and add it to createProviders() to support another service. */
export interface TranslationProvider {
  id: string;
  supports(from: Language, to: Language): boolean;
  translate(request: TranslationRequest): Promise<string>;
}
