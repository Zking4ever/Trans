"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { VoxLogo } from "@/components/VoxLogo";
import { Waveform } from "@/components/Waveform";
import {
  ASR_METHODS,
  AsrMethodId,
  LanguageCode,
  LISTENER_LANGUAGES,
  SPOKEN_LANGUAGES,
  generateSessionCode,
  parseSessionCode,
  useVoxSettings,
} from "@/lib/voxbridge";

export default function HomeControlCenterPage() {
  const router = useRouter();
  const [sessionInput, setSessionInput] = useState("");
  const [settings, updateSettings] = useVoxSettings();
  const [isTesting, setIsTesting] = useState(false);
  const [verifiedAt, setVerifiedAt] = useState<string | null>(null);
  const [testTranscript, setTestTranscript] = useState(
    '"Testing microphone input — audio levels and recognition look clear."'
  );
  const [showGuide, setShowGuide] = useState(false);

  const selectedMethod =
    ASR_METHODS.find((m) => m.id === settings.asrMethod) ?? ASR_METHODS[0];

  const testStatus = isTesting
    ? `${selectedMethod.shortName} · Listening...`
    : verifiedAt === selectedMethod.id
      ? `${selectedMethod.shortName} · Verified just now`
      : `${selectedMethod.shortName} · ${selectedMethod.accuracyLabel}`;

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const code = parseSessionCode(sessionInput);
    router.push(`/session/listener?code=${encodeURIComponent(code)}`);
  };

  const handleNewSession = () => {
    const code = generateSessionCode();
    router.push(`/session/owner?code=${encodeURIComponent(code)}`);
  };

  const handleTestAsr = () => {
    if (isTesting) return;
    setIsTesting(true);
    setTestTranscript('"Listening for microphone input..."');

    window.setTimeout(() => {
      setIsTesting(false);
      setVerifiedAt(selectedMethod.id);
      setTestTranscript(
        '"Testing microphone input — audio levels and recognition look clear."'
      );
    }, 1500);
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Google Meet-Style Header with Session Controls */}
      <header className="w-full border-b border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-4 px-8 py-2">
          <VoxLogo href="/" />

          {/* Center Session Join & Create Bar */}
          <form
            onSubmit={handleJoin}
            className="flex flex-1 flex-wrap items-center justify-center gap-3 max-w-2xl"
          >
            <div className="relative flex flex-1 items-center min-w-[200px] max-w-sm">
              <span
                aria-hidden="true"
                className="material-symbols-outlined pointer-events-none absolute left-3.5 text-[20px] text-on-surface-variant"
              >
                keyboard
              </span>
              <input
                id="session-code-input"
                type="text"
                value={sessionInput}
                onChange={(e) => setSessionInput(e.target.value)}
                placeholder="Enter a code or link"
                aria-label="Enter a session code or link"
                className="w-full rounded-full border border-outline bg-surface-container-lowest py-2 pl-11 pr-4 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-tint"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest px-5 py-2 text-primary transition-colors duration-state-change hover:bg-primary-tint hover:text-on-primary-tint focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
            >
              <span className="font-body text-label-lg">Join</span>
            </button>

            <button
              type="button"
              onClick={handleNewSession}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-primary-container px-5 py-2 text-on-primary-container shadow-sm transition-colors duration-state-change hover:bg-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-[20px]"
                aria-hidden="true"
              >
                video_call
              </span>
              <span className="font-body text-label-lg">New session</span>
            </button>
          </form>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowGuide((prev) => !prev)}
              aria-label="Help and ASR guide"
              aria-expanded={showGuide}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container-low hover:text-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">
                help
              </span>
            </button>
            <div
              role="img"
              aria-label="Account: Maya Kapoor"
              title="Maya Kapoor"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary text-on-primary ring-2 ring-surface-container-lowest"
            >
              <span className="font-body text-label-sm">MK</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Control Center */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-8 py-10 flex flex-col gap-8">
        {showGuide && (
          <div className="rounded-xl border border-primary-tint bg-surface-container-low p-5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span
                className="material-symbols-outlined text-[22px] text-primary mt-0.5"
                aria-hidden="true"
              >
                tips_and_updates
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-title-md text-on-surface">
                  Quick ASR &amp; Session Guide
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  Click <strong>New session</strong> to host as a speaker and
                  broadcast live captions, or enter a room code (e.g.{" "}
                  <code className="font-mono text-mono-md text-primary">
                    kxp-mnbq-rst
                  </code>
                  ) and click <strong>Join</strong> to open the listener view.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="rounded-full px-3 py-1 font-body text-label-sm text-primary hover:bg-primary-tint cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Main Control Center
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Configure your speech languages, choose a browser ASR method, and
              test recognition accuracy before starting or joining a session.
            </p>
          </div>
          <span
            role="status"
            className="inline-flex items-center gap-2 rounded-full bg-success-container px-3.5 py-1.5 text-on-success-container"
          >
            <span className="h-2 w-2 rounded-full bg-success" />
            <span className="font-body text-label-sm">
              Browser Mic Connected
            </span>
          </span>
        </div>

        {/* Settings & ASR Test Grid */}
        <div className="grid grid-cols-12 gap-8 items-start">
          {/* Left 7 Columns: Settings (Languages & ASR Method) */}
          <section className="col-span-12 lg:col-span-7 rounded-xl border border-outline-variant bg-surface-container-lowest p-7 shadow-sm flex flex-col gap-6">
            <div className="flex items-center gap-3 border-b border-outline-variant pb-4">
              <span
                className="material-symbols-outlined text-[22px] text-primary"
                aria-hidden="true"
              >
                settings
              </span>
              <h2 className="font-headline text-headline-md text-on-surface">
                Settings
              </h2>
            </div>

            {/* Languages Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <label className="flex flex-col gap-2">
                <span className="flex items-center gap-2 font-body text-label-lg text-on-surface">
                  <span
                    className="material-symbols-outlined text-[18px] text-on-surface-variant"
                    aria-hidden="true"
                  >
                    language
                  </span>
                  Spoken Language
                </span>
                <select
                  value={settings.spokenLanguage}
                  onChange={(e) =>
                    updateSettings({
                      spokenLanguage: e.target.value as LanguageCode,
                    })
                  }
                  className="w-full rounded-sm border border-outline bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-tint"
                >
                  {SPOKEN_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
                <span className="font-body text-label-sm text-on-surface-variant">
                  Language you speak when hosting
                </span>
              </label>

              <label className="flex flex-col gap-2">
                <span className="flex items-center gap-2 font-body text-label-lg text-on-surface">
                  <span
                    className="material-symbols-outlined text-[18px] text-on-surface-variant"
                    aria-hidden="true"
                  >
                    translate
                  </span>
                  Default Listener Language
                </span>
                <select
                  value={settings.listenerLanguage}
                  onChange={(e) =>
                    updateSettings({
                      listenerLanguage: e.target.value as LanguageCode,
                    })
                  }
                  className="w-full rounded-sm border border-outline bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-tint"
                >
                  {LISTENER_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
                <span className="font-body text-label-sm text-on-surface-variant">
                  Preferred translation when joining
                </span>
              </label>
            </div>

            {/* ASR Method Selection */}
            <div className="flex flex-col gap-3 border-t border-outline-variant pt-5">
              <label className="flex flex-col gap-2">
                <span className="flex items-center gap-2 font-body text-label-lg text-on-surface">
                  <span
                    className="material-symbols-outlined text-[18px] text-on-surface-variant"
                    aria-hidden="true"
                  >
                    graphic_eq
                  </span>
                  ASR Method
                </span>
                <select
                  id="asr-method-select"
                  value={settings.asrMethod}
                  onChange={(e) => {
                    const nextMethod = e.target.value as AsrMethodId;
                    updateSettings({ asrMethod: nextMethod });
                    setVerifiedAt(null);
                  }}
                  className="w-full rounded-sm border border-outline bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-tint"
                >
                  {ASR_METHODS.map((method) => (
                    <option key={method.id} value={method.id}>
                      {method.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="rounded-md bg-surface-container-low p-4 flex items-start gap-3">
                <span
                  className="material-symbols-outlined text-[20px] text-primary mt-0.5"
                  aria-hidden="true"
                >
                  info
                </span>
                <p className="font-body text-body-md text-on-surface-variant">
                  {selectedMethod.description} Run a quick test on the right to
                  verify recognition quality on your device.
                </p>
              </div>
            </div>
          </section>

          {/* Right 5 Columns: Test Selected ASR Method */}
          <section className="col-span-12 lg:col-span-5 rounded-xl border border-outline-variant bg-surface-container-lowest p-7 shadow-sm flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-headline text-title-lg text-on-surface">
                Test ASR Method
              </h2>
              <span className="font-mono text-mono-md text-primary tabular-nums">
                {selectedMethod.latencyMs} ms
              </span>
            </div>

            <p className="font-body text-body-md text-on-surface-variant">
              Speak a short sentence to verify microphone capture and live
              transcription quality before you start.
            </p>

            {/* Compact Waveform Preview */}
            <div className="rounded-lg border border-outline-variant bg-surface-container-low p-5 flex flex-col items-center gap-4">
              <Waveform variant="compact" active={isTesting} />
              <p
                id="asr-test-transcript"
                className="font-body text-body-md text-on-surface text-center"
              >
                {testTranscript}
              </p>
            </div>

            <div className="flex items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-2 text-success">
                <span
                  className="material-symbols-outlined text-[18px]"
                  aria-hidden="true"
                >
                  verified
                </span>
                <span id="asr-test-status" className="font-body text-label-sm">
                  {testStatus}
                </span>
              </div>
              <button
                id="asr-test-btn"
                type="button"
                onClick={handleTestAsr}
                disabled={isTesting}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-primary-tint px-6 py-2.5 text-on-primary-tint transition-colors duration-state-change hover:bg-secondary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60 cursor-pointer"
              >
                <span
                  className="material-symbols-outlined text-[18px]"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  {isTesting ? "graphic_eq" : "play_arrow"}
                </span>
                <span className="font-body text-label-lg">
                  {isTesting ? "Testing..." : "Test"}
                </span>
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
