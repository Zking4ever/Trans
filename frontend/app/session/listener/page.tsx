"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Elapsed } from "@/components/Elapsed";
import { LanguageMenu } from "@/components/LanguageMenu";
import { Notice } from "@/components/Notice";
import { StatusScreen } from "@/components/StatusScreen";
import { UserMenu } from "@/components/UserMenu";
import { Logo } from "@/components/Logo";
import { Waveform } from "@/components/Waveform";
import { useAppConfig } from "@/lib/api";
import { canSwitchEngine, useEngine } from "@/lib/asr";
import { useRecognizer } from "@/lib/asr/useRecognizer";
import { useEndedRedirect } from "@/lib/useEndedRedirect";
import { useText } from "@/lib/i18n";
import { useLiveSession } from "@/lib/useLiveSession";
import { unlockAudio, useHasVoice, useReadAloud } from "@/lib/useSpeech";
import { useUser } from "@/lib/useUser";
import { useVoxSettings } from "@/lib/voxbridge";

/** Captions kept on screen, newest last. */
const VISIBLE_SEGMENTS = 4;

function SessionListenerContent() {
  const router = useRouter();
  const sessionCode = useSearchParams().get("code") ?? "";

  const { t } = useText();
  const { user, error: userError } = useUser();
  const config = useAppConfig();
  const [settings, updateSettings] = useVoxSettings();
  const language = settings.listenerLanguage;
  const live = useLiveSession(sessionCode, language, user !== null);
  const { session, role, request, handRaised, micOn, startSpeaking, pauseSpeaking } = live;
  const { sendInterim, sendFinal } = live;

  const [readAloud, setReadAloud] = useState(false);
  // Next.js keeps this page's state after leaving it, so reading aloud is switched off here.
  useEffect(() => () => setReadAloud(false), []);
  const hasDeviceVoice = useHasVoice(language);
  const hasVoice = hasDeviceVoice || Boolean(config?.voices.includes(language));
  const isListening = readAloud && hasVoice;
  const voiceError = useReadAloud({
    enabled: isListening,
    paused: micOn, // Or the microphone would pick up the voice.
    segments: live.segments,
    language,
    deviceVoice: hasDeviceVoice,
    serverSession: config?.voices.includes(language) ? sessionCode : null,
  });

  // The host can hand this listener the microphone. They speak the language they selected.
  const [micError, setMicError] = useState<string | null>(null);
  const engine = useEngine(config, "auto", language);
  const handleMicError = useCallback(
    (message: string) => {
      setMicError(message);
      pauseSpeaking();
    },
    [pauseSpeaking]
  );
  useRecognizer(
    micOn,
    engine?.id,
    config?.languages.find((l) => l.code === language),
    { sendInterim, sendFinal, onError: handleMicError, canSwitch: canSwitchEngine(config, "auto", language, engine?.id) }
  );

  useEndedRedirect(session?.status, sessionCode);

  // Hosts who open their own share link belong on the host page.
  useEffect(() => {
    if (role === "owner") router.replace(`/session/owner?code=${sessionCode}`);
  }, [role, router, sessionCode]);

  if (userError || live.error) return <StatusScreen message={userError ?? live.error!} isError />;
  if (!user || !config || !session || role !== "listener") {
    return <StatusScreen message={t("session.joining")} />;
  }

  const languageName = (code: string) =>
    config.languages.find((l) => l.code === code)?.label ?? code;
  const ended = session.status === "ended";
  const { guest } = session;
  const hasMic = guest?.id === user.id;
  const originalLanguage = guest?.language ?? session.spokenLanguage;
  const speaking =
    session.status === "live" && (guest !== null || session.hostOnline) && live.connected;
  const notice =
    micError ??
    (live.replaced
      ? t("listener.otherTab")
      : hasMic && !engine
        ? t("listener.cannotSpeak", { language: languageName(language) })
        : hasMic && !micOn
          ? t("listener.micGiven")
          : null);

  const toggleMic = async () => {
    if (micOn) return pauseSpeaking();
    setMicError(await startSpeaking(language));
  };

  const changeLanguage = (next: string) => {
    setMicError(null);
    updateSettings({ listenerLanguage: next });
    if (micOn) void startSpeaking(next).then(setMicError);
  };
  const statusLabel = ended
    ? t("session.ended")
    : !live.connected
      ? t("session.reconnecting")
      : session.status === "waiting"
        ? t("session.waiting")
        : speaking
          ? t("session.live")
          : t("session.hostLost");
  const segments = ended ? live.segments : live.segments.slice(-VISIBLE_SEGMENTS);
  const captionClass = (isLatest: boolean) =>
    `font-body text-body-lg leading-relaxed ${
      isLatest || ended ? "text-on-surface" : "text-on-surface-variant"
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Top Bar: Logo + Language Selector at the Top */}
      <header className="w-full border-b border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-8">
          <div className="flex items-center gap-4">
            <Logo href="/home" compact />
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-2 rounded-full bg-surface-container-low px-3.5 py-1.5 font-mono text-mono-md text-on-surface-variant">
              <span
                className={`h-2 w-2 rounded-full ${speaking ? "bg-success" : "bg-outline"}`}
              />
              {session.code}
            </span>
            <LanguageMenu />
            <UserMenu user={user} />
          </div>
        </div>
      </header>

      {/* Main Listener Stage */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-4 sm:py-8 flex flex-col lg:flex-row lg:justify-between gap-6">
        {/* 1. Bottom Control Group: Listen, Raise Hand, Stop (Google Meet-style Dock) */}
        <section className="flex flex-col items-stretch lg:items-start sm:p-2 gap-6 lg:gap-20 lg:pt-10">
            {/* Language Selector at the Top */}
            <div className="flex flex-col gap-2">
              <label htmlFor="listener-language">
                {t("listener.language")}
              </label>
              <select
                id="listener-language"
                value={language}
                onChange={(e) => changeLanguage(e.target.value)}
                className="rounded-full border border-outline-variant bg-surface-container-low px-4 py-1.5 font-body text-label-lg text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-tint"
              >
                {config.languages.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          <div className="inline-flex flex-wrap items-center justify-center gap-2 sm:gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-3 sm:px-5 shadow-md">
            <button
              id="btn-listen"
              type="button"
              aria-pressed={isListening}
              onClick={() => {
                unlockAudio();
                setReadAloud((on) => !on);
              }}
              disabled={!hasVoice}
              title={
                t(hasVoice ? "listener.listenHint" : "listener.noVoiceHint")
              }
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer ${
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
                {t(
                  isListening
                    ? "listener.listening"
                    : hasVoice
                      ? "listener.listen"
                      : "listener.noVoice"
                )}
              </span>
            </button>

            {hasMic ? (
              <>
                <button
                  id="btn-mic"
                  type="button"
                  aria-pressed={micOn}
                  onClick={toggleMic}
                  disabled={!engine || !live.connected}
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 disabled:opacity-50 transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer ${
                    micOn
                      ? "bg-primary-container text-on-primary-container hover:bg-primary"
                      : "bg-primary-tint text-on-primary-tint hover:bg-secondary-container"
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {micOn ? "mic" : "mic_off"}
                  </span>
                  <span className="font-body text-label-lg">{t(micOn ? "listener.micOn" : "listener.micOff")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pauseSpeaking();
                    void request("speaker:done");
                  }}
                  disabled={!live.connected}
                  className="inline-flex items-center rounded-full border border-outline-variant bg-surface-container-lowest px-5 py-2.5 font-body text-label-lg text-on-surface disabled:opacity-50 transition-colors duration-state-change hover:bg-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
                >
                  {t("listener.done")}
                </button>
              </>
            ) : (
            <button
              id="btn-raise-hand"
              type="button"
              aria-pressed={handRaised}
              onClick={() => void request("listener:hand", { raised: !handRaised })}
              disabled={ended || !live.connected}
              className={`inline-flex items-center gap-2 rounded-full border border-outline-variant px-5 py-2.5 disabled:opacity-50 transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer ${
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
                {t(handRaised ? "listener.raised" : "listener.raise")}
              </span>
            </button>
            )}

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
                logout
              </span>
              <span className="font-body text-label-lg">{t("common.leave")}</span>
            </button>
          </div>
          {notice && <Notice>{notice}</Notice>}
          {voiceError && <Notice>{voiceError}</Notice>}
        </section>


        {/* 2. Visually Prominent Waveform && Two Stacked Text Panels:*/}
        <section
          aria-label={t("listener.captions")}
          className="w-full lg:max-w-2xl rounded-xl sm:px-2 lg:px-8 py-4 sm:py-7 flex flex-col items-center gap-3"
        >
          <div className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div className="flex items-center gap-2">
              <span className="font-body text-label-lg text-on-surface">
                {hasMic
                  ? t("session.speakerYou", { name: guest.name })
                  : t("session.speaker", { name: guest?.name ?? session.ownerName })}
              </span>
            </div>
            <span
              role="status"
              className="font-body text-label-sm text-on-surface-variant tabular-nums"
            >
              {statusLabel}
              {session.startedAt !== null && (
                <>
                  {" · "}
                  <Elapsed from={session.startedAt} until={session.endedAt} />
                </>
              )}
            </span>
          </div>

          {/* Phones need the space for captions. */}
          <div className="hidden w-full sm:block">
            <Waveform variant="prominent" active={speaking && live.interim !== ""} />
          </div>

          <div className="flex w-full flex-col gap-4 flex-1">
            {/* Original Speech Transcription (Appears First) */}
              <article className="py-2 sm:py-6 flex flex-col gap-3">
                <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="material-symbols-outlined shrink-0 text-[20px] text-on-surface-variant"
                      aria-hidden="true"
                    >
                      record_voice_over
                    </span>
                    <h2 className="font-headline text-title-lg text-on-surface">
                      {t("listener.original")}
                    </h2>
                  </div>
                  <span className="rounded-full bg-surface-container-low px-3 py-1 font-body text-label-sm text-on-surface-variant">
                    {t("listener.originalBadge", { language: languageName(originalLanguage) })}
                  </span>
                </header>
                {segments.map((segment, index) => (
                  <p
                    key={segment.id}
                    dir="auto"
                    lang={segment.language}
                    className={captionClass(index === segments.length - 1 && !live.interim)}
                  >
                    {segment.speaker !== (segments[index - 1]?.speaker ?? session.ownerName) && (
                      <span className="block font-body text-label-sm text-primary">
                        {segment.speaker}
                      </span>
                    )}
                    {segment.text}
                  </p>
                ))}
                {live.interim && (
                  <p dir="auto" lang={originalLanguage} className={captionClass(true)}>
                    {live.interim}
                  </p>
                )}
                {segments.length === 0 && !live.interim && (
                  <p className="font-body text-body-lg text-on-surface-variant">
                    {t(ended ? "listener.nothingSaid" : "listener.captionsHere")}
                  </p>
                )}
              </article>

            {/* Translation Panel (Appears Directly Below Original) */}
              <article className="py-2 sm:py-6 flex flex-col gap-3">
                <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="material-symbols-outlined shrink-0 text-[20px] text-primary"
                      aria-hidden="true"
                    >
                      translate
                    </span>
                    <h2 className="font-headline text-title-lg text-on-surface">
                      {t("listener.translated")}
                    </h2>
                  </div>
                  <span
                    id="target-lang-badge"
                    className="rounded-full bg-primary-tint px-3 py-1 font-body text-label-sm text-on-primary-tint"
                  >
                    {languageName(language)}
                  </span>
                </header>
                <div id="translated-caption-text" aria-live="polite" className="flex flex-col gap-3">
                  {segments.map((segment, index) => {
                    const text =
                      segment.language === language ? segment.text : segment.translation;
                    // Older captions from before this listener joined may have no translation.
                    if (!text && !segment.translationFailed && (ended || !live.connected)) return null;
                    return text ? (
                      <p
                        key={segment.id}
                        dir="auto"
                        lang={language}
                        className={captionClass(index === segments.length - 1)}
                      >
                        {text}
                      </p>
                    ) : (
                      <p
                        key={segment.id}
                        className="font-body text-body-md text-on-surface-variant italic"
                      >
                        {t(segment.translationFailed ? "session.translationFailed" : "listener.translating")}
                      </p>
                    );
                  })}
                </div>
              </article>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function SessionListenerPage() {
  return (
    <Suspense fallback={<StatusScreen message="" />}>
      <SessionListenerContent />
    </Suspense>
  );
}
