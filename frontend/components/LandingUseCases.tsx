"use client";

import { type TextKey, useText } from "@/lib/i18n";

const USE_CASES: { icon: string; title: TextKey; text: TextKey }[] = [
  { icon: "church", title: "usecase.churchTitle", text: "usecase.churchText" },
  { icon: "co_present", title: "usecase.trainingTitle", text: "usecase.trainingText" },
  { icon: "school", title: "usecase.schoolTitle", text: "usecase.schoolText" },
  { icon: "groups", title: "usecase.eventTitle", text: "usecase.eventText" },
];

export function LandingUseCases() {
  const { t } = useText();
  return (
    <section id="use-cases" aria-labelledby="use-cases-title" className="bg-surface py-14 sm:py-20">
      <div className="mx-auto grid max-w-[1120px] gap-x-16 gap-y-8 px-4 sm:px-6 lg:grid-cols-[2fr_3fr]">
        <h2
          id="use-cases-title"
          className="text-balance font-brand text-[28px] font-semibold leading-9 text-on-surface sm:text-[36px] sm:leading-[44px]"
        >
          {t("usecase.title")}
        </h2>
        <ul className="divide-y divide-outline-variant border-y border-outline-variant">
          {USE_CASES.map(({ icon, title, text }) => (
            <li key={title} className="flex gap-4 py-5 sm:gap-6 sm:py-6">
              <span
                className="material-symbols-outlined shrink-0 text-[28px]! text-primary"
                aria-hidden="true"
              >
                {icon}
              </span>
              <div className="min-w-0">
                <h3 className="font-headline text-title-lg text-on-surface">{t(title)}</h3>
                <p className="mt-1 max-w-[52ch] font-body text-body-lg text-on-surface-variant">
                  {t(text)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
