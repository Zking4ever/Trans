"use client";

import { useEffect, useRef, useState } from "react";
import { Waveform } from "@/components/Waveform";
import { sendJson, type AsrEngine, type Language } from "@/lib/api";
import { getAdapter, type Recognizer } from "@/lib/asr";
import { markMicTested, useMicTested } from "@/lib/voxbridge";

const MAX_TEST_MS = 15_000;

/**
 * Runs the real recogniser and shows the cleaned text listeners would get.
 * Give it a `key` of engine and language so changing either starts afresh.
 */
export function MicTest({ engine, language }: { engine: AsrEngine; language: Language }) {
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
    const cleaned = await sendJson<{ text: string }>("POST", "/api/speech/clean", {
      language: language.code,
      results: heard,
    }).catch(() => ({ text: heard.join(" ").trim() }));

    setText(cleaned.text);
    if (cleaned.text) markMicTested(engine.id, language.code);
    else {
      // Some browsers stay silent instead of saying they lack a language such as am-ET.
      setError(
        `Nothing was recognised. Check your microphone, or choose another ASR method for ${language.shortLabel}.`
      );
    }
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
    ? "Listening… say a sentence, then press Done."
    : tested
      ? "Your microphone is ready."
      : `Press Test and say a sentence in ${language.shortLabel}.`;

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-lg border border-outline-variant bg-surface-container-low p-5 flex flex-col items-center gap-4">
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

      <div className="flex items-center justify-between gap-4 pt-1">
        <div
          id="asr-test-status"
          className={`flex items-center gap-2 ${tested ? "text-success" : "text-on-surface-variant"}`}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {tested ? "verified" : "mic"}
          </span>
          <span className="font-body text-label-sm">
            {engine.shortName} · {tested ? "Tested" : "Not tested yet"}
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
            {listening ? "Done" : phase === "checking" ? "Checking…" : tested ? "Test again" : "Test"}
          </span>
        </button>
      </div>
    </div>
  );
}
