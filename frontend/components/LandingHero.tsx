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
  const [playing, setPlaying] = useState(true);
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
              <button
                type="button"
                onClick={() => setPlaying((on) => !on)}
                className={`inline-flex items-center gap-2 rounded-full border border-outline bg-surface-container-lowest px-5.5 py-3 text-[14px] font-semibold leading-5 text-on-surface transition-colors duration-state-change hover:bg-primary-tint cursor-pointer motion-reduce:hidden ${FOCUS}`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {playing ? "pause" : "play_arrow"}
                </span>
                {t(playing ? "landing.pause" : "landing.watch")}
              </button>
            </div>

            <form
              onSubmit={join}
              className="w-full max-w-[420px] rounded-[20px] bg-surface-container-lowest p-4"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <label
                  htmlFor="join-code"
                  className="text-[14px] font-semibold leading-5 text-on-surface"
                >
                  {t("landing.joinTitle")}
                </label>
                <input
                  id="join-code"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value);
                    setInvalid(false);
                  }}
                  placeholder="abc-defg-hij"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={invalid}
                  aria-describedby="join-hint"
                  className="h-10 min-w-[130px] flex-1 rounded-[12px] border border-outline bg-surface px-3 font-mono text-[14px] text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-tint"
                />
                <button type="submit" className={`${DARK_BUTTON} px-4 py-2 text-[13px] leading-5`}>
                  {t("common.join")}
                </button>
              </div>
              <p
                id="join-hint"
                role="status"
                className={`mt-2 font-caption text-[12px] leading-4 ${
                  invalid ? "text-error" : "text-on-surface-variant"
                }`}
              >
                {t(invalid ? "common.invalidCode" : "landing.joinHint")}
              </p>
            </form>
          </section>

          <HeroDemo playing={playing} />
        </div>
      </main>
    </div>
  );
}
