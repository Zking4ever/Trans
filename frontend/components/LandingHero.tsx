"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { parseSessionCode } from "@/lib/voxbridge";
import { HeroDemo } from "./HeroDemo";
import { Logo } from "./Logo";

/** To offer another language, add it here with every text translated. */
const TEXTS = {
  en: {
    name: "English",
    signIn: "Sign in",
    title: ["One", "Gospel.", "Every", "Voice."],
    intro:
      "One person speaks. Everyone in the room reads it and hears it in their own language, and can ask questions back.",
    start: "Start a room",
    watch: "Watch demo",
    pause: "Pause demo",
    joinTitle: "Join a room",
    join: "Join",
    hint: "Type the code you were given, or paste the link.",
    invalid: "Enter a link, or a code like abc-defg-hij.",
  },
  am: {
    name: "አማርኛ",
    signIn: "ይግቡ",
    title: ["አንድ", "ወንጌል።", "በሁሉም", "ድምፅ።"],
    intro:
      "አንድ ሰው ይናገራል። በክፍሉ ያሉ ሁሉ በራሳቸው ቋንቋ ያነባሉ፣ ይሰማሉ፣ ጥያቄም መጠየቅ ይችላሉ።",
    start: "ክፍል ይጀምሩ",
    watch: "ማሳያውን ይመልከቱ",
    pause: "ማሳያውን ያቁሙ",
    joinTitle: "ክፍል ይቀላቀሉ",
    join: "ይቀላቀሉ",
    hint: "የተሰጠዎትን ኮድ ይጻፉ ወይም ሊንኩን ያስገቡ።",
    invalid: "ትክክለኛ ሊንክ ወይም ኮድ ያስገቡ፣ ለምሳሌ abc-defg-hij።",
  },
  om: {
    name: "Afaan Oromoo",
    signIn: "Seeni",
    title: ["Wangeela", "tokko.", "Sagalee", "hundaan."],
    intro:
      "Namni tokko ni dubbata. Namoonni kutaa keessa jiran hundi afaan isaaniitiin ni dubbisu, ni dhaga’u, gaaffii gaafachuus ni danda’u.",
    start: "Kutaa jalqabi",
    watch: "Agarsiisa ilaali",
    pause: "Agarsiisa dhaabi",
    joinTitle: "Kutaatti makami",
    join: "Makami",
    hint: "Koodii siif kenname barreessi, yookaan liinkii galchi.",
    invalid: "Liinkii yookaan koodii sirrii galchi, fakkeenyaaf abc-defg-hij.",
  },
};

type TextLanguage = keyof typeof TEXTS;

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const DARK_BUTTON = `inline-flex items-center justify-center rounded-full bg-primary-container font-semibold text-on-primary-container transition-colors duration-state-change hover:bg-primary cursor-pointer ${FOCUS}`;

export function LandingHero() {
  const router = useRouter();
  const [language, setLanguage] = useState<TextLanguage>("en");
  const [playing, setPlaying] = useState(true);
  const [code, setCode] = useState("");
  const [invalid, setInvalid] = useState(false);
  const text = TEXTS[language];

  const join = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseSessionCode(code);
    if (parsed) router.push(`/session/listener?code=${parsed}`);
    else setInvalid(true);
  };

  return (
    <div lang={language} className="font-brand">
      <header className="bg-surface-container-lowest">
        <div className="mx-auto flex min-h-16 max-w-[1120px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-6 py-2">
          <Logo href="/" />
          <div className="flex flex-wrap items-center gap-1">
            <div role="group" aria-label="Page language" className="flex flex-wrap">
              {(Object.keys(TEXTS) as TextLanguage[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  lang={option}
                  aria-pressed={option === language}
                  onClick={() => setLanguage(option)}
                  className={`rounded-full px-3 py-2 text-[13px] font-medium leading-5 transition-colors duration-state-change cursor-pointer ${FOCUS} ${
                    option === language
                      ? "bg-primary-tint text-primary"
                      : "text-on-surface hover:bg-surface-container"
                  }`}
                >
                  {TEXTS[option].name}
                </button>
              ))}
            </div>
            <Link href="/auth" className={`${DARK_BUTTON} ml-2 px-4.5 py-2 text-[13px] leading-5`}>
              {text.signIn}
            </Link>
          </div>
        </div>
      </header>

      <main className="overflow-hidden bg-surface">
        <div className="mx-auto grid max-w-[1120px] gap-x-8 px-6 lg:h-[max(645px,calc(100svh-4rem))] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <section className="flex flex-col items-start justify-center gap-7 py-12">
            <h1
              className={`font-extrabold uppercase text-on-surface ${
                language === "am"
                  ? "text-[clamp(44px,6vw,66px)] leading-[1.12]"
                  : "text-[clamp(52px,6.6vw,78px)] leading-[0.92] tracking-[-0.03em]"
              }`}
            >
              {text.title.map((line) => (
                <span key={line} className="block">
                  {line}{" "}
                </span>
              ))}
            </h1>

            <p className="max-w-[350px] font-caption text-[15px] leading-[22px] text-on-surface-variant">
              {text.intro}
            </p>

            <div className="flex flex-wrap gap-2.5">
              <Link href="/auth" className={`${DARK_BUTTON} px-6.5 py-3 text-[14px] leading-5`}>
                {text.start}
              </Link>
              <button
                type="button"
                onClick={() => setPlaying((on) => !on)}
                className={`inline-flex items-center gap-2 rounded-full border border-outline bg-surface-container-lowest px-5.5 py-3 text-[14px] font-semibold leading-5 text-on-surface transition-colors duration-state-change hover:bg-primary-tint cursor-pointer motion-reduce:hidden ${FOCUS}`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {playing ? "pause" : "play_arrow"}
                </span>
                {playing ? text.pause : text.watch}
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
                  {text.joinTitle}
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
                  {text.join}
                </button>
              </div>
              <p
                id="join-hint"
                role="status"
                className={`mt-2 font-caption text-[12px] leading-4 ${
                  invalid ? "text-error" : "text-on-surface-variant"
                }`}
              >
                {invalid ? text.invalid : text.hint}
              </p>
            </form>
          </section>

          <HeroDemo playing={playing} />
        </div>
      </main>
    </div>
  );
}
