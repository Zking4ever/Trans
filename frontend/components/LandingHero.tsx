"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useText } from "@/lib/i18n";
import { parseSessionCode } from "@/lib/voxbridge";
import { HeroDemo } from "./HeroDemo";
import { LanguageMenu } from "./LanguageMenu";
import { Logo } from "./Logo";

const TITLE = ["landing.title1", "landing.title2", "landing.title3", "landing.title4"] as const;

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const DARK_BUTTON = `inline-flex items-center justify-center rounded-full bg-primary-container font-semibold text-on-primary-container transition-colors duration-state-change hover:bg-primary cursor-pointer ${FOCUS}`;

export function LandingHero() {
  const router = useRouter();
  const { t, language } = useText();
  const [code, setCode] = useState("");
  const [invalid, setInvalid] = useState(false);

  const join = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseSessionCode(code);
    if (parsed) router.push(`/session/listener?code=${parsed}`);
    else setInvalid(true);
  };

  return (
    <div className="font-brand">
      <header className="bg-surface-container-lowest">
        <div className="mx-auto flex min-h-16 max-w-[1120px] items-center justify-between gap-1 px-3 py-2 sm:px-6">
          <Logo href="/" />
          <div className="flex items-center gap-1 sm:gap-2">
            <LanguageMenu />
            <Link href="/auth" className={`${DARK_BUTTON} whitespace-nowrap px-3.5 py-2 text-[13px] leading-5 sm:px-4.5`}>
              {t("landing.signIn")}
            </Link>
          </div>
        </div>
      </header>

      <main className="overflow-hidden bg-surface">
        <div className="mx-auto grid max-w-[1120px] gap-x-8 px-4 sm:px-6 lg:h-[max(645px,calc(100svh-4rem))] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <section className="flex flex-col items-start justify-center gap-7 py-10 sm:py-12">
            <h1
              className={`font-extrabold uppercase text-on-surface ${
                language === "am"
                  ? "text-[clamp(36px,12vw,44px)] leading-[1.12] sm:text-[clamp(44px,6vw,66px)]"
                  : "text-[clamp(38px,14vw,52px)] leading-[0.92] tracking-[-0.03em] sm:text-[clamp(52px,6.6vw,78px)]"
              }`}
            >
              {TITLE.map((line) => (
                <span key={line} className="block">
                  {t(line)}{" "}
                </span>
              ))}
            </h1>

            <p className="max-w-[350px] font-caption text-[15px] leading-[22px] text-on-surface-variant">
              {t("landing.intro")}
            </p>

            <div className="flex flex-wrap gap-2.5">
              <Link href="/auth" className={`${DARK_BUTTON} px-6.5 py-3 text-[14px] leading-5`}>
                {t("landing.start")}
              </Link>
              <form
                onSubmit={join}
                className="flex h-12 w-60 min-w-0 flex-1 items-center gap-1.5 rounded-full border border-outline bg-surface-container pl-4 pr-1 focus-within:ring-2 focus-within:ring-primary"
              >
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined hidden! shrink-0 text-[22px] sm:inline-block! text-on-surface-variant"
                >
                  keyboard
                </span>
                <input
                  id="session-code-input"
                  type="text"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value);
                    setInvalid(false);
                  }}
                  placeholder={t("home.codePlaceholder")}
                  aria-label={t("home.codeLabel")}
                  className="h-full min-w-0 flex-1 bg-transparent px-2 font-body text-[16px] text-on-surface placeholder:text-on-surface-variant focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!code}
                  className="h-10 shrink-0 rounded-full bg-primary-container px-4.5 font-body text-label-lg text-on-primary-container transition-colors duration-state-change hover:bg-primary disabled:bg-surface-dim disabled:text-outline disabled:cursor-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
                >
                  {t("common.join")}
                </button>
              </form>
              {invalid && (
                <p role="alert" className="w-full font-caption text-[13px] leading-5 text-error">
                  {t("common.invalidCode")}
                </p>
              )}
            </div>
          </section>

          <HeroDemo playing={true} />
        </div>
      </main>
    </div>
  );
}
