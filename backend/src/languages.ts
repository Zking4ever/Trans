/**
 * Every language the product knows about. The frontend loads this list from
 * GET /api/config, so adding a language here is enough to make it selectable.
 */
export interface Language {
  code: string;
  label: string;
  shortLabel: string;
  /**
   * Tag for the browser's SpeechRecognition, or null when Chrome does not
   * offer the language. Chrome's list has Amharic but not Afaan Oromoo or Sidaamu.
   * Other browsers may offer fewer; the frontend notices and uses another engine.
   */
  webSpeech: string | null;
  /** Code used by Google Translate, or null when it does not offer the language. */
  googleTranslate: string | null;
}

const lang = (
  code: string,
  label: string,
  shortLabel: string,
  webSpeech: string | null,
  googleTranslate: string | null = code
): Language => ({ code, label, shortLabel, webSpeech, googleTranslate });

export const LANGUAGES: readonly Language[] = [
  lang("en", "English", "English", "en-US"),
  lang("am", "Amharic (አማርኛ)", "Amharic", "am-ET"),
  lang("om", "Afaan Oromo (Afaan Oromoo)", "Afaan Oromo", null),
  lang("sid", "Sidama (Sidaamu Afoo)", "Sidama", null, null),
  lang("ti", "Tigrinya (ትግርኛ)", "Tigrinya", null),
  lang("so", "Somali (Soomaali)", "Somali", null),
  lang("sw", "Swahili (Kiswahili)", "Swahili", "sw-KE"),
  lang("ar", "Arabic (العربية)", "Arabic", "ar-EG"),
  lang("fr", "French (Français)", "French", "fr-FR"),
  lang("es", "Spanish (Español)", "Spanish", "es-ES"),
  lang("de", "German (Deutsch)", "German", "de-DE"),
  lang("it", "Italian (Italiano)", "Italian", "it-IT"),
  lang("pt", "Portuguese (Português)", "Portuguese", "pt-BR"),
  lang("tr", "Turkish (Türkçe)", "Turkish", "tr-TR"),
  lang("ru", "Russian (Русский)", "Russian", "ru-RU"),
  lang("hi", "Hindi (हिन्दी)", "Hindi", "hi-IN"),
  lang("zh", "Chinese (中文)", "Chinese", "cmn-Hans-CN", "zh-CN"),
  lang("ja", "Japanese (日本語)", "Japanese", "ja-JP"),
  lang("ko", "Korean (한국어)", "Korean", "ko-KR"),
];

const byCode = new Map(LANGUAGES.map((language) => [language.code, language]));

export const isLanguage = (code: string) => byCode.has(code);

export function getLanguage(code: string): Language {
  const language = byCode.get(code);
  if (!language) throw new Error(`Unknown language: ${code}`);
  return language;
}
