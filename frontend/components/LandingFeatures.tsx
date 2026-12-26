"use client";

import { type TextKey, useText } from "@/lib/i18n";

const FEATURES: { icon: string; title: TextKey; text: TextKey }[] = [
  { icon: "graphic_eq", title: "feature.speechTitle", text: "feature.speechText" },
  { icon: "translate", title: "feature.translateTitle", text: "feature.translateText" },
  { icon: "front_hand", title: "feature.roomTitle", text: "feature.roomText" },
];

export function LandingFeatures() {
  const { t } = useText();
  return (
    <section
      id="features"
      aria-label={t("feature.label")}
      className="border-t border-outline-variant bg-surface-container-lowest/70 py-10"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 sm:px-8 md:grid-cols-3">
        {FEATURES.map(({ icon, title, text }) => (
          <div
            key={title}
            className="rounded-lg border border-outline-variant bg-surface-container-lowest p-6"
          >
            <div className="mb-2 flex items-center gap-2.5">
              <span
                className="material-symbols-outlined shrink-0 text-[20px] text-primary"
                aria-hidden="true"
              >
                {icon}
              </span>
              <h2 className="font-headline text-title-md text-on-surface">{t(title)}</h2>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">{t(text)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
