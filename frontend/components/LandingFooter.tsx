"use client";

import { type TextKey, useText } from "@/lib/i18n";
import { Logo } from "./Logo";

const LINKS: { href: string; text: TextKey }[] = [
  { href: "#video", text: "landing.videoTitle" },
  { href: "#features", text: "feature.label" },
  { href: "#use-cases", text: "usecase.label" },
  { href: "#app", text: "app.download" },
  { href: "/auth", text: "landing.signIn" },
];

export function LandingFooter() {
  const { t } = useText();
  return (
    <footer className="bg-surface-container-lowest">
      <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-x-10 gap-y-6 px-4 py-8 sm:px-6">
        <div>
          <Logo href="/" />
          <p className="mt-2 font-body text-body-md text-on-surface-variant">
            {t("landing.title1")} {t("landing.title2")} {t("landing.title3")} {t("landing.title4")}
          </p>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {LINKS.map(({ href, text }) => (
            <li key={href}>
              <a
                href={href}
                className="inline-block rounded-sm py-1.5 font-body text-body-md text-on-surface-variant underline-offset-4 hover:text-on-surface hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                {t(text)}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
