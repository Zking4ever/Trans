"use client";

import { useEffect, useRef, useState } from "react";
import { SITE_LANGUAGES, setSiteLanguage, type SiteLanguage, useText } from "@/lib/i18n";

/** Chooses the language of the site itself. */
export function LanguageMenu() {
  const { t, language } = useText();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      root.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((on) => !on)}
        aria-expanded={open}
        aria-label={`${t("common.siteLanguage")}: ${SITE_LANGUAGES[language].name}`}
        className="inline-flex h-10 items-center gap-1.5 rounded-full px-2.5 font-body text-label-lg text-on-surface transition-colors duration-state-change hover:bg-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
      >
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          language
        </span>
        <span className="sm:hidden">{SITE_LANGUAGES[language].short}</span>
        <span className="hidden sm:inline">{SITE_LANGUAGES[language].name}</span>
      </button>
      {open && (
        <ul className="absolute right-0 z-20 mt-1 w-48 rounded-md border border-outline-variant bg-surface-container-lowest p-1.5 shadow-md">
          {(Object.keys(SITE_LANGUAGES) as SiteLanguage[]).map((option) => (
            <li key={option}>
              <button
                type="button"
                lang={option}
                aria-current={option === language || undefined}
                onClick={() => {
                  setSiteLanguage(option);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-sm px-3 py-2.5 text-left font-body text-label-lg cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                  option === language
                    ? "bg-primary-tint text-on-primary-tint"
                    : "text-on-surface hover:bg-surface-container-low"
                }`}
              >
                {SITE_LANGUAGES[option].name}
                {option === language && (
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    check
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
