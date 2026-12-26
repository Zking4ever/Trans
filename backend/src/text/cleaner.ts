/**
 * Cleans speech-recognition output. Recognisers repeat themselves in two ways:
 *  - inside one result: "I want I want to go to to to school"
 *  - across results: Chrome (mostly on Android, and after an automatic restart)
 *    sends "hello", "hello everyone", "hello everyone welcome" as separate results.
 */

/** Written without spaces between words, so they are compared by character. */
const UNSPACED = new Set(["ja", "zh"]);

const FILLERS: Record<string, Set<string>> = {
  en: new Set(["um", "umm", "uh", "uhh", "erm", "hmm"]),
};

const MAX_PHRASE = 12;
/** A short repeat this soon after the last result is the recogniser, not the speaker. */
const ECHO_MS = 1500;
/** A longer repeat after this pause was really said again. */
const REPEAT_MS = 15_000;

/** Form used for comparing: ignores case and punctuation. */
const key = (token: string) => token.toLowerCase().replace(/[\p{P}\p{S}\s]/gu, "");

const tokenize = (text: string, language: string) =>
  UNSPACED.has(language) ? Array.from(text) : text.split(/\s+/).filter(Boolean);

const join = (tokens: string[], language: string) =>
  tokens.join(UNSPACED.has(language) ? "" : " ");

function normalize(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f\u200b\ufeff]/g, " ")
    // Two word-separators are how many keyboards type an Ethiopic full stop.
    .replace(/(?<=[\u1200-\u137f])\s*(?:፡፡|::)/g, "።")
    .replace(/\s+([,.!?;:።፣፤፥፧])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Collapses phrases said back to back. A single word must appear three times,
 * because doubling is ordinary grammar in Amharic ("ቀስ ቀስ"), Afaan Oromoo
 * ("adda adda") and English ("very very"). Numbers are never touched.
 */
function collapseRepeats(tokens: string[], language: string): string[] {
  const minPhrase = UNSPACED.has(language) ? 4 : 1;
  const result = [...tokens];
  const keys = result.map(key);

  for (let size = MAX_PHRASE; size >= minPhrase; size--) {
    const minCopies = size === 1 ? 3 : 2;
    for (let start = 0; start + size * minCopies <= result.length; start++) {
      const phrase = keys.slice(start, start + size);
      if (phrase.some((word) => !word || /\p{N}/u.test(word))) continue;
      // "very very very very" is one word repeated; leave it to the size-1 pass.
      if (size > 1 && phrase.every((word) => word === phrase[0])) continue;

      let copies = 1;
      while (phrase.every((word, i) => keys[start + copies * size + i] === word)) copies++;
      if (copies < minCopies) continue;

      // Keep the last copy: it carries the punctuation that ends the phrase.
      result.splice(start, (copies - 1) * size);
      keys.splice(start, (copies - 1) * size);
    }
  }
  return result;
}

export function cleanText(raw: string, language: string): string {
  let tokens = tokenize(normalize(raw), language);
  const fillers = FILLERS[language];
  if (fillers) tokens = tokens.filter((token) => !fillers.has(key(token)));
  const text = join(collapseRepeats(tokens, language), language).trim();
  if (!key(text)) return "";
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/** Cleans a stream of final results, removing whatever earlier results already said. */
export class TranscriptCleaner {
  /** Tokens said recently, as comparison keys. */
  private recent: string[] = [];
  private lastLength = 0;
  private lastAt = 0;

  /** Returns the new text, or an empty string when the result added nothing. */
  push(raw: string, language: string, now = Date.now()): string {
    const tokens = tokenize(cleanText(raw, language), language);
    if (tokens.length === 0) return "";

    const keys = tokens.map(key);
    const overlap = this.overlap(keys, UNSPACED.has(language), now - this.lastAt);
    const fresh = keys.slice(overlap);

    this.lastAt = now;
    if (fresh.length === 0) return "";
    this.recent = [...this.recent, ...fresh].slice(-200);
    // An extended result still counts as one utterance, so the next, longer copy matches too.
    this.lastLength = overlap + fresh.length;
    // After an overlap this continues a sentence, so it is not capitalised again.
    return join(tokens.slice(overlap), language);
  }

  reset(): void {
    this.recent = [];
    this.lastLength = 0;
  }

  /** How many leading tokens repeat the end of what was already said. */
  private overlap(keys: string[], unspaced: boolean, elapsed: number): number {
    if (elapsed > REPEAT_MS) return 0;
    const certain = unspaced ? 6 : 3;
    for (let size = Math.min(keys.length, this.recent.length); size > 0; size--) {
      const tail = this.recent.slice(-size);
      if (!tail.every((word, i) => word === keys[i])) continue;
      if (size >= certain) return size;
      // One or two shared words are only an echo if they were the whole last result.
      return size === this.lastLength && elapsed < ECHO_MS ? size : 0;
    }
    return 0;
  }
}
