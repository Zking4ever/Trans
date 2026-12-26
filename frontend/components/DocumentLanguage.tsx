"use client";

import { useEffect } from "react";
import { useText } from "@/lib/i18n";

/** Tells browsers and screen readers which language the page is in. */
export function DocumentLanguage() {
  const { language } = useText();
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return null;
}
