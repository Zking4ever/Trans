"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { VoxLogo } from "@/components/VoxLogo";
import { Waveform } from "@/components/Waveform";
import {
  ASR_METHODS,
  AsrMethodId,
  INITIAL_PARTICIPANTS,
  INITIAL_TRANSCRIPT_SEGMENTS,
  LanguageCode,
  Participant,
  SPOKEN_LANGUAGES,
  useVoxSettings,
} from "@/lib/voxbridge";

function formatElapsed(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, "0")).join(":");
}

function SessionOwnerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionCode = searchParams.get("code") || "kxp-mnbq-rst";

  const [settings, updateSettings] = useVoxSettings();
  const [elapsedSeconds, setElapsedSeconds] = useState(24 * 60 + 18);
  const [copied, setCopied] = useState(false);
  const [participants, setParticipants] =
    useState<Participant[]>(INITIAL_PARTICIPANTS);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(sessionCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const toggleHandAck = (id: string) => {
    setParticipants((prev) =>
      prev.map((p) => (p.id === id ? { ...p, handRaised: !p.handRaised } : p))
    );
  };

  const spokenLabel =
    SPOKEN_LANGUAGES.find((l) => l.code === settings.spokenLanguage)?.label ??
    "English (US)";
  const asrLabel =
    ASR_METHODS.find((m) => m.id === settings.asrMethod)?.shortName ??
    "Whisper WebGPU";

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Top Bar */}
      <header className="w-full border-b border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-8">
          <div className="flex items-center gap-4">
            <VoxLogo href="/home" />
            <span className="rounded-full bg-error-container px-3 py-1 font-body text-label-sm text-on-error-container inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-error animate-pulse" />
              Broadcasting Live
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-low px-4 py-1.5">
              <span className="font-mono text-mono-md text-on-surface">
                {sessionCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                aria-label="Copy session code"
                title={copied ? "Copied!" : "Copy session code"}
                className="text-primary hover:text-on-surface transition-colors duration-state-change cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {copied ? "check" : "content_copy"}
                </span>
              </button>
            </div>
            <div
              role="img"
              aria-label="Elena Rostova (Host)"
              title="Elena Rostova (Host)"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary-container text-on-primary-container"
            >
              <span className="font-body text-label-sm">ER</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Workspace: Transcription Area + Right-Hand Management Sidebar */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-8 py-6 grid grid-cols-12 gap-6 items-stretch">
        {/* Left Main Stage: Transcription + Separate Stop Button */}
        <div className="col-span-12 lg:col-span-8 flex flex-col justify-between gap-6">
          <section
            aria-label="Live transcription stage"
            className="flex-1 rounded-xl border border-outline-variant bg-surface-container-lowest p-7 shadow-sm flex flex-col gap-6"
          >
            {/* Waveform + Active ASR Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant pb-5">
              <div className="flex items-center gap-4">
                <Waveform variant="header" active />
                <div>
                  <h1 className="font-headline text-headline-md text-on-surface">
                    Live Transcription
                  </h1>
                  <p className="font-body text-label-sm text-on-surface-variant">
                    Speaking: {spokenLabel} · Engine: {asrLabel}
                  </p>
                </div>
              </div>
              <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
                {formatElapsed(elapsedSeconds)}
              </span>
            </div>

            {/* Large Transcription Stream */}
            <div className="flex-1 flex flex-col gap-5">
              {INITIAL_TRANSCRIPT_SEGMENTS.map((seg) =>
                seg.isLive ? (
                  <div
                    key={seg.id}
                    className="rounded-lg bg-surface-container-low p-5 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-md text-primary tabular-nums">
                        {seg.timestamp}
                      </span>
                      <span className="font-body text-label-sm text-success">
                        Streaming to 18 listeners
                      </span>
                    </div>
                    <p className="font-body text-title-lg text-on-surface leading-relaxed">
                      {seg.text}
                    </p>
                  </div>
                ) : (
                  <div key={seg.id} className="flex flex-col gap-1.5">
                    <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
                      {seg.timestamp}
                    </span>
                    <p className="font-body text-body-lg text-on-surface-variant leading-relaxed">
                      {seg.text}
                    </p>
                  </div>
                )
              )}
            </div>
          </section>

          {/* Stop Button Separate from Management Sidebar */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => router.push("/home")}
              className="inline-flex items-center justify-center gap-2.5 rounded-full bg-error px-8 py-3.5 text-on-error shadow-md transition-opacity duration-state-change hover:opacity-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-[22px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                stop_circle
              </span>
              <span className="font-body text-label-lg">Stop session</span>
            </button>
          </div>
        </div>

        {/* Right-Hand Sidebar: Session Settings & Participant Management */}
        <aside
          aria-label="Session settings and participant management"
          className="col-span-12 lg:col-span-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm flex flex-col gap-6"
        >
          {/* Session Settings Block */}
          <section className="flex flex-col gap-4 border-b border-outline-variant pb-5">
            <div className="flex items-center gap-2">
              <span
                className="material-symbols-outlined text-[20px] text-primary"
                aria-hidden="true"
              >
                tune
              </span>
              <h2 className="font-headline text-title-lg text-on-surface">
                Session Settings
              </h2>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-sm text-on-surface-variant">
                Spoken language
              </span>
              <select
                value={settings.spokenLanguage}
                onChange={(e) =>
                  updateSettings({
                    spokenLanguage: e.target.value as LanguageCode,
                  })
                }
                className="w-full rounded-sm border border-outline bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {SPOKEN_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-sm text-on-surface-variant">
                Active ASR method
              </span>
              <select
                value={settings.asrMethod}
                onChange={(e) =>
                  updateSettings({ asrMethod: e.target.value as AsrMethodId })
                }
                className="w-full rounded-sm border border-outline bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {ASR_METHODS.map((method) => (
                  <option key={method.id} value={method.id}>
                    {method.shortName}
                  </option>
                ))}
              </select>
            </label>
          </section>

          {/* Participant Management Block */}
          <section className="flex-1 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="material-symbols-outlined text-[20px] text-primary"
                  aria-hidden="true"
                >
                  group
                </span>
                <h2 className="font-headline text-title-lg text-on-surface">
                  Participants
                </h2>
              </div>
              <span
                role="status"
                className="inline-flex h-6 min-w-[28px] items-center justify-center rounded-full bg-primary-tint px-2.5 text-on-primary-tint"
              >
                <span className="font-body text-label-sm tabular-nums">
                  18
                </span>
              </span>
            </div>

            <ul className="flex flex-col gap-3">
              {participants.map((p) =>
                p.handRaised ? (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-outline-variant bg-warning-container/40 p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${p.avatarColorClass}`}
                      >
                        <span className="font-body text-label-sm">
                          {p.initials}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-body text-label-lg text-on-surface truncate">
                          {p.name}
                        </p>
                        <p className="font-body text-label-sm text-on-surface-variant">
                          Listening · {p.language}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleHandAck(p.id)}
                      title="Acknowledge raised hand"
                      className="inline-flex items-center gap-1 rounded-full bg-warning-container px-2.5 py-1 text-on-warning-container shrink-0 cursor-pointer hover:opacity-90"
                    >
                      <span
                        className="material-symbols-outlined text-[14px]"
                        aria-hidden="true"
                      >
                        front_hand
                      </span>
                      <span className="font-body text-label-sm">Hand</span>
                    </button>
                  </li>
                ) : (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-lg p-2.5 hover:bg-surface-container-low transition-colors duration-state-change"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${p.avatarColorClass}`}
                      >
                        <span className="font-body text-label-sm">
                          {p.initials}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-body text-label-lg text-on-surface truncate">
                          {p.name}
                        </p>
                        <p className="font-body text-label-sm text-on-surface-variant">
                          Listening · {p.language}
                        </p>
                      </div>
                    </div>
                    <span
                      className="material-symbols-outlined text-[18px] text-success"
                      aria-hidden="true"
                    >
                      headphones
                    </span>
                  </li>
                )
              )}
            </ul>
          </section>
        </aside>
      </main>
    </div>
  );
}

export default function SessionOwnerPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface-variant font-body">
          Loading speaker session...
        </div>
      }
    >
      <SessionOwnerContent />
    </Suspense>
  );
}
