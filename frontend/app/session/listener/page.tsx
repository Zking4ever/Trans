"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { VoxLogo } from "@/components/VoxLogo";
import { Waveform } from "@/components/Waveform";
import {
  LISTENER_LANGUAGES,
  LISTENER_TRANSLATIONS,
  LanguageCode,
  useVoxSettings,
} from "@/lib/voxbridge";

function SessionListenerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionCode = searchParams.get("code") || "kxp-mnbq-rst";

  const [settings, updateSettings] = useVoxSettings();
  const [isListening, setIsListening] = useState(true);
  const [handRaised, setHandRaised] = useState(false);

  const language = settings.listenerLanguage;

  const handleLanguageChange = (nextLang: LanguageCode) => {
    updateSettings({ listenerLanguage: nextLang });
  };

  const translation =
    LISTENER_TRANSLATIONS[language] ?? LISTENER_TRANSLATIONS.es;

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Top Bar: Logo + Language Selector at the Top */}
      <header className="w-full border-b border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-8">
          <div className="flex items-center gap-4">
            <VoxLogo href="/home" />

            {/* Language Selector at the Top */}
            <div className="flex items-center gap-2 border-l border-outline-variant pl-4">
              <span
                className="material-symbols-outlined text-[18px] text-primary"
                aria-hidden="true"
              >
                translate
              </span>
              <label htmlFor="listener-language" className="sr-only">
                Translation language
              </label>
              <select
                id="listener-language"
                value={language}
                onChange={(e) =>
                  handleLanguageChange(e.target.value as LanguageCode)
                }
                className="rounded-full border border-outline-variant bg-surface-container-low px-4 py-1.5 font-body text-label-lg text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-tint"
              >
                {LISTENER_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-2 rounded-full bg-surface-container-low px-3.5 py-1.5 font-mono text-mono-md text-on-surface-variant">
              <span className="h-2 w-2 rounded-full bg-success" />
              {sessionCode}
            </span>
            <div
              role="img"
              aria-label="Maya Kapoor"
              title="Maya Kapoor"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary-container text-on-primary-container"
            >
              <span className="font-body text-label-sm">MK</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Listener Stage */}
      <main className="flex-1 mx-auto w-full max-w-5xl px-8 py-8 flex flex-col justify-between gap-6">
        {/* 1. Visually Prominent Waveform */}
        <section
          aria-label="Live speaker audio waveform"
          className="rounded-xl border border-outline-variant bg-surface-container-lowest px-8 py-7 shadow-sm flex flex-col items-center gap-3"
        >
          <div className="flex w-full items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-error" />
              <span className="font-body text-label-lg text-on-surface">
                Speaker: Elena Rostova
              </span>
            </div>
            <span className="font-body text-label-sm text-on-surface-variant tabular-nums">
              {isListening ? "Live Audio · 24:18" : "Audio Muted · 24:18"}
            </span>
          </div>

          <Waveform variant="prominent" active={isListening} />
        </section>

        {/* 2. Two Stacked Text Panels: Original Speech First, Translation Directly Below */}
        <div className="flex flex-col gap-4 flex-1">
          {/* Original Speech Transcription (Appears First) */}
          <article className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm flex flex-col gap-3">
            <header className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span
                  className="material-symbols-outlined text-[20px] text-on-surface-variant"
                  aria-hidden="true"
                >
                  record_voice_over
                </span>
                <h2 className="font-headline text-title-lg text-on-surface">
                  Live Speech Transcription
                </h2>
              </div>
              <span className="rounded-full bg-surface-container-low px-3 py-1 font-body text-label-sm text-on-surface-variant">
                Original · English
              </span>
            </header>
            <p className="font-body text-body-lg text-on-surface leading-relaxed">
              &ldquo;Before we open the floor to questions, let&apos;s look at
              how regional teams can customize their ASR engine directly in the
              browser without installing any desktop plugins.&rdquo;
            </p>
          </article>

          {/* Translation Panel (Appears Directly Below Original) */}
          <article className="rounded-xl border border-primary-tint bg-surface-container-low p-6 shadow-sm flex flex-col gap-3">
            <header className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span
                  className="material-symbols-outlined text-[20px] text-primary"
                  aria-hidden="true"
                >
                  translate
                </span>
                <h2 className="font-headline text-title-lg text-on-surface">
                  Translated Text
                </h2>
              </div>
              <span
                id="target-lang-badge"
                className="rounded-full bg-primary-tint px-3 py-1 font-body text-label-sm text-on-primary-tint"
              >
                {translation.label}
              </span>
            </header>
            <p
              id="translated-caption-text"
              className="font-body text-body-lg text-on-surface leading-relaxed"
            >
              {translation.text}
            </p>
          </article>
        </div>

        {/* 3. Bottom Control Group: Listen, Raise Hand, Stop (Google Meet-style Dock) */}
        <footer className="flex items-center justify-center pt-2">
          <div className="inline-flex items-center gap-3 rounded-full border border-outline-variant bg-surface-container-lowest px-5 py-3 shadow-md">
            <button
              id="btn-listen"
              type="button"
              aria-pressed={isListening}
              onClick={() => setIsListening((prev) => !prev)}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer ${
                isListening
                  ? "bg-primary-container text-on-primary-container hover:bg-primary"
                  : "border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low"
              }`}
            >
              <span
                className="material-symbols-outlined text-[20px]"
                aria-hidden="true"
              >
                {isListening ? "headphones" : "headset_off"}
              </span>
              <span className="font-body text-label-lg">
                {isListening ? "Listen" : "Muted"}
              </span>
            </button>

            <button
              id="btn-raise-hand"
              type="button"
              aria-pressed={handRaised}
              onClick={() => setHandRaised((prev) => !prev)}
              className={`inline-flex items-center gap-2 rounded-full border border-outline-variant px-5 py-2.5 transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer ${
                handRaised
                  ? "bg-warning-container text-on-warning-container"
                  : "bg-surface-container-lowest text-on-surface hover:bg-surface-container-low"
              }`}
            >
              <span
                className="material-symbols-outlined text-[20px]"
                aria-hidden="true"
              >
                front_hand
              </span>
              <span className="font-body text-label-lg">
                {handRaised ? "Hand raised" : "Raise hand"}
              </span>
            </button>

            <button
              id="btn-stop"
              type="button"
              onClick={() => router.push("/home")}
              className="inline-flex items-center gap-2 rounded-full bg-error px-6 py-2.5 text-on-error transition-opacity duration-state-change hover:opacity-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-error cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-[20px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                stop_circle
              </span>
              <span className="font-body text-label-lg">Stop</span>
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
}

export default function SessionListenerPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface-variant font-body">
          Loading listener session...
        </div>
      }
    >
      <SessionListenerContent />
    </Suspense>
  );
}
