import { useCallback } from "react";
import am from "./messages/am";
import en from "./messages/en";
import om from "./messages/om";
import sid from "./messages/sid";
import { createStore } from "./store";

/** Languages the site itself is shown in. Captions offer many more. */
export const SITE_LANGUAGES = {
  en: { name: "English", short: "EN" },
  am: { name: "አማርኛ", short: "አማ" },
  om: { name: "Afaan Oromoo", short: "OM" },
  sid: { name: "Sidaamu Afoo", short: "SID" },
} as const;

export type SiteLanguage = keyof typeof SITE_LANGUAGES;
export type TextKey = keyof typeof en;
type Values = Record<string, string | number>;

const MESSAGES: Record<SiteLanguage, Record<TextKey, string>> = { en, am, om, sid };

const store = createStore<SiteLanguage>("redeemed_site_language", "en", (value) =>
  Object.hasOwn(MESSAGES, String(value)) ? (value as SiteLanguage) : "en"
);

export const setSiteLanguage = store.set;

const format = (language: SiteLanguage, key: TextKey, values: Values = {}) =>
  MESSAGES[language][key].replace(/\{(\w+)\}/g, (_match, name: string) => String(values[name]));

/** The site's text in the chosen language, for components. */
export function useText() {
  const language = store.use();
  const t = useCallback(
    (key: TextKey, values?: Values) => format(language, key, values),
    [language]
  );
  return { t, language };
}

/** The same, for code outside components. */
export const currentText = (key: TextKey, values?: Values) => format(store.get(), key, values);

/** A server error in the chosen language, or the server's own words if it is a new one. */
export function errorText(code: string, serverMessage?: string): string {
  const key = `error.${code}`;
  return key in en ? currentText(key as TextKey) : (serverMessage ?? currentText("error.internal"));
}

type Translate = ReturnType<typeof useText>["t"];

/** An engine's name and description. New engines fall back to the server's English. */
export function engineLabel(t: Translate, engine: { id: string; label: string }): string {
  const key = `engine.${engine.id}.label`;
  return key in en ? t(key as TextKey) : engine.label;
}

export function engineText(t: Translate, engine: { id: string; description: string }): string {
  const key = `engine.${engine.id}.text`;
  return key in en ? t(key as TextKey) : engine.description;
}

/** A caption language's name: in English on the English site, otherwise in that language. */
export const languageName = (
  siteLanguage: SiteLanguage,
  { label, shortLabel }: { label: string; shortLabel: string }
) => (siteLanguage === "en" ? shortLabel : (/\((.+)\)$/.exec(label)?.[1] ?? shortLabel));
