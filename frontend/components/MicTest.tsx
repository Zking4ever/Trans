"use client";

import { useEffect, useRef, useState } from "react";
import { Waveform } from "@/components/Waveform";
import { api, type AsrEngine, type Language } from "@/lib/api";
import { getAdapter, type Recognizer } from "@/lib/asr";
import { markUnsupported, UNCERTAIN_LANGUAGES, useUnsupported } from "@/lib/asr/support";
import { languageName, useText } from "@/lib/i18n";
import { markMicTested, useMicTested } from "@/lib/voxbridge";

const MAX_TEST_MS = 15_000;

/**
 * Runs the real recogniser and shows the cleaned text listeners would get.
 * Give it a `key` of engine and language so changing either starts afresh.
 */
export function MicTest({
  engine,
  language,
  canSwitch,
}: {
  engine: AsrEngine;
  language: Language;
  /** Another engine takes over by itself if this one cannot do the language. */
  canSwitch: boolean;
}) {
  const { t, language: siteLanguage } = useText();
  const spoken = languageName(siteLanguage, language);
  const switched =
    useUnsupported().includes(`webspeech:${language.code}`) && engine.id !== "webspeech";
  const tested = useMicTested(engine.id, language.code);
  const [phase, setPhase] = useState<"idle" | "listening" | "checking">("idle");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recognizer = useRef<Recognizer | null>(null);
  const results = useRef<string[]>([]);
  const timer = useRef(0);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      void recognizer.current?.stop();
    },
    []
  );

  const finish = async () => {
    window.clearTimeout(timer.current);
    const current = recognizer.current;
    if (!current) return;
    recognizer.current = null;
    setPhase("checking");
    await current.stop();

    const heard = results.current;
    const cleaned = await api
      .post<{ text: string }>("/speech/clean", { language: language.code, results: heard })
      .then(({ data }) => data.text)
      .catch(() => heard.join(" ").trim());

    setText(cleaned);
    if (cleaned) markMicTested(engine.id, language.code);
    else if (canSwitch && UNCERTAIN_LANGUAGES.has(language.code)) {
      // Some browsers stay silent instead of saying they lack a language such as om-ET.
      // This changes the engine, which starts a fresh test.
      markUnsupported(engine.id, language.code);
    } else setError(t("mic.nothing", { language: spoken }));
    setPhase("idle");
  };

  const begin = () => {
    results.current = [];
    setText("");
    setError(null);
    setPhase("listening");
    recognizer.current = getAdapter(engine.id).start({
      language,
      onInterim: (interim) => setText([...results.current, interim].join(" ").trim()),
      onFinal: (final) => {
        results.current.push(final);
        setText(results.current.join(" ").trim());
      },
      onError: (message) => {
        window.clearTimeout(timer.current);
        recognizer.current = null;
        setError(message);
        setPhase("idle");
      },
    });
    timer.current = window.setTimeout(finish, MAX_TEST_MS);
  };

  const listening = phase === "listening";
  const prompt = listening
    ? t("mic.speakNow", { done: t("mic.done") })
    : tested
      ? t("mic.ready")
      : switched
        ? t("mic.switched", { language: spoken, engine: engine.shortName, test: t("mic.test") })
        : t("mic.prompt", { language: spoken, test: t("mic.test") });

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-lg border border-outline-variant bg-surface-container-low p-4 sm:p-5 flex flex-col items-center gap-4">
        <Waveform variant="compact" active={listening} />
        <p
          id="asr-test-transcript"
          aria-live="polite"
          dir="auto"
          lang={text ? language.code : undefined}
          className="font-body text-body-md text-on-surface text-center"
        >
          {text || prompt}
        </p>
      </div>

      {error && (
        <p role="alert" className="font-body text-body-md text-error">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div
          id="asr-test-status"
          className={`flex items-center gap-2 ${tested ? "text-success" : "text-on-surface-variant"}`}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {tested ? "verified" : "mic"}
          </span>
          <span className="font-body text-label-sm">
            {engine.shortName} · {t(tested ? "mic.tested" : "mic.notTested")}
          </span>
        </div>
        <button
          id="asr-test-btn"
          type="button"
          onClick={listening ? finish : begin}
          disabled={phase === "checking"}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-primary-tint px-6 py-2.5 text-on-primary-tint transition-colors duration-state-change hover:bg-secondary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60 cursor-pointer"
        >
          <span
            className="material-symbols-outlined text-[18px]"
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            {listening ? "check" : "play_arrow"}
          </span>
          <span className="font-body text-label-lg">
            {t(
              listening
                ? "mic.done"
                : phase === "checking"
                  ? "mic.checking"
                  : tested
                    ? "mic.testAgain"
                    : "mic.test"
            )}
          </span>
        </button>
      </div>
    </div>
  );
}
