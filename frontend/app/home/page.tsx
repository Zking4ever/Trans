"use client";

import { Suspense, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MicTest } from "@/components/MicTest";
import { Notice } from "@/components/Notice";
import { StatusScreen } from "@/components/StatusScreen";
import { UserMenu } from "@/components/UserMenu";
import { VoxLogo } from "@/components/VoxLogo";
import { ApiError, sendJson, useAppConfig } from "@/lib/api";
import { resolveEngine } from "@/lib/asr";
import { useUser } from "@/lib/useUser";
import { isMicTested, parseSessionCode, useMicTested, useVoxSettings } from "@/lib/voxbridge";

function HomeControlCenter() {
  const router = useRouter();
  const { user, error: userError } = useUser();
  const config = useAppConfig();
  const [settings, updateSettings] = useVoxSettings();
  const [sessionInput, setSessionInput] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [creating, setCreating] = useState(false);
  const [needsTest, setNeedsTest] = useState(false);
  const testSection = useRef<HTMLElement>(null);

  const engine =
    config && resolveEngine(config, settings.asrMethod, settings.spokenLanguage);
  const micTested = useMicTested(engine?.id, settings.spokenLanguage);

  if (userError) return <StatusScreen message={userError} isError />;
  if (!user || !config) return <StatusScreen message="Loading…" />;

  const language =
    config.languages.find((l) => l.code === settings.spokenLanguage) ?? config.languages[0];
  const canTranslateTo = config.translationTargets.includes(settings.listenerLanguage);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const code = parseSessionCode(sessionInput);
    if (code) router.push(`/session/listener?code=${code}`);
    else setMessage("Enter a session link, or a code like abc-defg-hij.");
  };

  const handleNewSession = async () => {
    if (!engine || !isMicTested(engine.id, language.code)) {
      setNeedsTest(true);
      testSection.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setCreating(true);
    try {
      const { code } = await sendJson<{ code: string }>("POST", "/api/sessions", {
        spokenLanguage: language.code,
        asrMethod: settings.asrMethod,
      });
      router.push(`/session/owner?code=${code}`);
    } catch (error) {
      setMessage((error as ApiError).message);
      setCreating(false);
    }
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
              disabled={creating}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-primary-container px-5 py-2 text-on-primary-container shadow-sm transition-colors duration-state-change hover:bg-primary disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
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
            <UserMenu user={user} />
          </div>
        </div>
      </header>

      {/* Main Control Center */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-8 py-10 flex flex-col gap-8">
        {message && <Notice>{message}</Notice>}
        {needsTest && !micTested && (
          <Notice>Test your microphone first, then start your session.</Notice>
        )}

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
                  To host, test your microphone, then click{" "}
                  <strong>New session</strong> and share the link, code or QR
                  code. To listen, paste a link or code and click{" "}
                  <strong>Join</strong>.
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

        {/* Settings & ASR Test Grid */}
        <div className="grid grid-cols-12 gap-8 items-start">
          {/* Left 7 Columns: Settings (Languages & ASR Method) */}
          <section className="col-span-12 lg:col-span-7 p-7 flex flex-col gap-6">
            <div className="flex items-center gap-3 border-b border-outline-variant pb-4">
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
                      spokenLanguage: e.target.value,
                    })
                  }
                  className="w-full rounded-sm border border-outline bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-tint"
                >
                  {config.languages.map((lang) => (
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
                      listenerLanguage: e.target.value,
                    })
                  }
                  className="w-full rounded-sm border border-outline bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-tint"
                >
                  {config.languages.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
                <span className="font-body text-label-sm text-on-surface-variant">
                  {canTranslateTo
                    ? "Preferred translation when joining"
                    : "Translation into this language is not set up on this server yet"}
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
                  onChange={(e) => updateSettings({ asrMethod: e.target.value })}
                  className="w-full rounded-sm border border-outline bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-tint"
                >
                  <option value="auto">Auto (best for your language)</option>
                  {config.engines.map((option) => (
                    <option key={option.id} value={option.id} disabled={!option.available}>
                      {option.label}
                      {option.available ? "" : " (not available yet)"}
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
                  {engine
                    ? `${engine.description} Test it before you host.`
                    : `No speech recognition is available for ${language.shortLabel} with this method in this browser. You can still listen in ${language.shortLabel}.`}
                </p>
              </div>
            </div>
          </section>

          {/* Right 5 Columns: Test Selected ASR Method */}
          <section
            ref={testSection}
            className="col-span-12 lg:col-span-5 p-7 flex flex-col gap-5"
          >
            <h2 className="font-headline text-title-lg text-on-surface">
              Test ASR Method
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Speak a short sentence to verify microphone capture and live
              transcription quality before you start.
            </p>
            {engine ? (
              <MicTest
                key={`${engine.id}:${language.code}`}
                engine={engine}
                language={language}
              />
            ) : (
              <Notice>
                Choose another spoken language or ASR method to host a session.
              </Notice>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<StatusScreen message="Loading…" />}>
      <HomeControlCenter />
    </Suspense>
  );
}
