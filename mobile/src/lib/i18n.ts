import { getLocales } from "expo-localization";
import { useCallback } from "react";
import am from "./messages/am";
import en from "./messages/en";
import om from "./messages/om";
import sid from "./messages/sid";
import { createStore } from "./store";

/** Languages the app itself is shown in. Captions offer many more. */
export const APP_LANGUAGES = {
  en: { name: "English", short: "EN" },
  am: { name: "አማርኛ", short: "አማ" },
  om: { name: "Afaan Oromoo", short: "OM" },
  sid: { name: "Sidaamu Afoo", short: "SID" },
} as const;

export type AppLanguage = keyof typeof APP_LANGUAGES;
export type TextKey = keyof typeof en;
type Values = Record<string, string | number>;

const MESSAGES: Record<AppLanguage, Record<TextKey, string>> = { en, am, om, sid };

const isAppLanguage = (value: unknown): value is AppLanguage => String(value) in MESSAGES;

/** The phone's own language when we have it, until the person picks one. */
const phoneLanguage =
  getLocales()
    .map(({ languageCode }) => languageCode)
    .find(isAppLanguage) ?? "en";

const store = createStore<AppLanguage>("app_language", phoneLanguage, (value) =>
  isAppLanguage(value) ? value : phoneLanguage
);

export const setAppLanguage = store.set;

const format = (language: AppLanguage, key: TextKey, values: Values = {}) =>
  MESSAGES[language][key].replace(/\{(\w+)\}/g, (_match, name: string) => String(values[name]));

/** The app's text in the chosen language, for components. */
export function useText() {
  const language = store.use();
  const t = useCallback(
    (key: TextKey, values?: Values) => format(language, key, values),
    [language]
  );
  return { t, language };
}

export type Translate = ReturnType<typeof useText>["t"];

/** The same, for code outside components. */
export const currentText = (key: TextKey, values?: Values) => format(store.get(), key, values);

/** A server error in the chosen language, or the server's own words if it is a new one. */
export function errorText(code: string, serverMessage?: string): string {
  const key = `error.${code}`;
  return key in en ? currentText(key as TextKey) : (serverMessage ?? currentText("error.internal"));
}

interface Named {
  id: string;
  label: string;
  shortName: string;
  description: string;
}

/** An engine's texts. New engines fall back to the server's English. */
const engineString = (part: "name" | "label" | "text", field: keyof Named) =>
  (t: Translate, engine: Named): string => {
    const key = `engine.${engine.id}.${part}`;
    return key in en ? t(key as TextKey) : engine[field];
  };
export const engineName = engineString("name", "shortName");
export const engineLabel = engineString("label", "label");
export const engineText = engineString("text", "description");

/** A caption language's name: in English in the English app, otherwise in that language. */
export const languageName = (
  appLanguage: AppLanguage,
  { label, shortLabel }: { label: string; shortLabel: string }
) => (appLanguage === "en" ? shortLabel : (/\((.+)\)$/.exec(label)?.[1] ?? shortLabel));
