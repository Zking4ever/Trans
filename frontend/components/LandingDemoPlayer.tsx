"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Waveform } from "./Waveform";

const DEMO_SCENES = [
  {
    time: "01:42",
    en: "Welcome to our global product keynote — live captions are active.",
    es: "Bienvenidos a nuestra presentación global — los subtítulos en vivo están activos.",
    ja: "グローバル製品基調講演へようこそ — ライブ字幕が有効です。",
  },
  {
    time: "01:48",
    en: "Every listener chooses their own translation language in real time.",
    es: "Cada oyente elige su propio idioma de traducción en tiempo real.",
    ja: "各リスナーはリアルタイムで自分の翻訳言語を選択できます。",
  },
  {
    time: "01:55",
    en: "Test Whisper WebGPU or Web Speech API directly in your browser.",
    es: "Prueba Whisper WebGPU o Web Speech API directamente en tu navegador.",
    ja: "ブラウザ上でWhisper WebGPUやWeb Speech APIを直接テストできます。",
  },
];

export function LandingHero() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [sceneIndex, setSceneIndex] = useState(0);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setSceneIndex((prev) => (prev + 1) % DEMO_SCENES.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const scene = DEMO_SCENES[sceneIndex];

  return (
    <div className="mx-auto grid w-full max-w-7xl grid-cols-12 items-center gap-12 px-8 py-12">
      {/* Left Column: Video Demonstration */}
      <section
        className="col-span-12 lg:col-span-7"
        aria-label="Product video demonstration"
      >
        <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
          <div className="relative aspect-video w-full bg-surface-container-low flex flex-col justify-between p-6">
            {/* Simulated Live Session Preview Backdrop */}
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 rounded-full bg-surface-container-lowest px-3 py-1 border border-outline-variant shadow-xs">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isPlaying ? "bg-error animate-pulse" : "bg-success"
                  }`}
                />
                <span className="font-mono text-mono-md text-on-surface">
                  {isPlaying ? "LIVE DEMO" : "PREVIEW"}
                </span>
              </div>
              <span className="rounded-full bg-primary-tint px-3 py-1 font-body text-label-sm text-on-primary-tint">
                EN → ES · JA
              </span>
            </div>

            {/* Center Simulated Captions & Waveform */}
            <div className="my-auto flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-lowest/95 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="font-body text-label-sm text-on-surface-variant">
                  Speaker · English (US)
                </span>
                <Waveform variant="header" active={isPlaying} />
              </div>
              <p className="font-body text-title-md text-on-surface">
                “{scene.en}”
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-outline-variant">
                <div className="rounded-sm bg-surface-container-low p-2.5">
                  <span className="font-body text-label-sm text-primary block mb-0.5">
                    Spanish
                  </span>
                  <p className="font-body text-body-md text-on-surface">
                    {scene.es}
                  </p>
                </div>
                <div className="rounded-sm bg-surface-container-low p-2.5">
                  <span className="font-body text-label-sm text-primary block mb-0.5">
                    Japanese
                  </span>
                  <p className="font-body text-body-md text-on-surface">
                    {scene.ja}
                  </p>
                </div>
              </div>
            </div>

            <div className="h-10" aria-hidden="true" />

            {/* Play/Pause Button Overlay */}
            <div
              className={`absolute inset-0 flex flex-col items-center justify-center transition-opacity duration-state-change ${
                isPlaying
                  ? "bg-on-surface/5 opacity-0 hover:opacity-100"
                  : "bg-on-surface/15"
              }`}
            >
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                aria-label={
                  isPlaying
                    ? "Pause product demonstration video"
                    : "Play product demonstration video"
                }
                className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-container text-on-primary-container shadow-md transition-transform duration-state-change hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-primary"
              >
                <span
                  className="material-symbols-outlined text-[32px]"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  {isPlaying ? "pause" : "play_arrow"}
                </span>
              </button>
            </div>

            {/* Video Caption Strip */}
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-4 rounded-md bg-inverse-surface/90 px-4 py-2.5 text-inverse-on-surface">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="material-symbols-outlined text-[18px] text-primary-tint shrink-0"
                  aria-hidden="true"
                >
                  subtitles
                </span>
                <span className="font-body text-body-md truncate">
                  Live Demo: Real-time English speech to Spanish &amp; Japanese
                  captions
                </span>
              </div>
              <span className="font-mono text-mono-md tabular-nums shrink-0">
                {scene.time}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Right Column: Product Introduction & Get Started */}
      <section className="col-span-12 lg:col-span-5 flex flex-col items-start gap-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary-tint px-3.5 py-1.5 text-on-primary-tint">
          <span
            className="material-symbols-outlined text-[16px]"
            aria-hidden="true"
          >
            translate
          </span>
          <span className="font-body text-label-sm">
            Browser-native live transcription
          </span>
        </div>

        <h1 className="font-headline text-display-lg-mobile sm:text-display-lg text-on-surface text-balance">
          Your Speech. In Any Language.
        </h1>

        <p className="font-body text-body-lg text-on-surface-variant text-pretty max-w-prose">
          Host or join live speaking sessions with instant speech recognition
          and multi-language translation right in your browser. Test ASR engines
          before you go live and keep every listener in sync.
        </p>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <Link
            href="/auth"
            className="inline-flex items-center justify-center gap-2.5 rounded-full bg-primary-container px-7 py-3.5 text-on-primary-container shadow-sm transition-colors duration-state-change ease-state-change hover:bg-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="font-body text-label-lg">Get started</span>
            <span
              className="material-symbols-outlined text-[20px]"
              aria-hidden="true"
            >
              arrow_forward
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setIsPlaying((prev) => !prev)}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest px-6 py-3.5 text-primary transition-colors duration-state-change ease-state-change hover:bg-primary-tint hover:text-on-primary-tint focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span
              className="material-symbols-outlined text-[20px]"
              aria-hidden="true"
            >
              {isPlaying ? "pause_circle" : "play_circle"}
            </span>
            <span className="font-body text-label-lg">
              {isPlaying ? "Pause demo" : "Watch demo"}
            </span>
          </button>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-6 border-t border-outline-variant pt-6 w-full">
          <div className="flex items-center gap-2 text-on-surface-variant">
            <span
              className="material-symbols-outlined text-[18px] text-success"
              aria-hidden="true"
            >
              check_circle
            </span>
            <span className="font-body text-body-md">
              40+ target languages
            </span>
          </div>
          <div className="flex items-center gap-2 text-on-surface-variant">
            <span
              className="material-symbols-outlined text-[18px] text-success"
              aria-hidden="true"
            >
              check_circle
            </span>
            <span className="font-body text-body-md">
              Testable browser ASR
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
