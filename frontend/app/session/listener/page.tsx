"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CaptionBox, TextSizeButtons } from "@/components/CaptionBox";
import { CaptionText } from "@/components/CaptionText";
import { ConfirmDialog } from "@/components/ConfirmDialog";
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
import { signInHref, useVisitor } from "@/lib/useUser";
import { useVoxSettings } from "@/lib/voxbridge";

/** Buttons with the icon above the text. */
const DOCK_BUTTON =
  "flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2.5 disabled:opacity-50";
const DOCK_LABEL = "max-w-full text-center font-body text-label-sm wrap-break-word";

function SessionListenerContent() {
  const router = useRouter();
  const sessionCode = useSearchParams().get("code") ?? "";

  const { t } = useText();
  const { user, error: userError } = useVisitor();
  const config = useAppConfig();
  const [settings, updateSettings] = useVoxSettings();
  const language = settings.listenerLanguage;
  // Listening needs no account. Speaking does.
  const visitor = user ? "user" : user === null ? "guest" : null;
  const homeHref = user ? "/home" : "/";
  const signIn = signInHref(`/session/listener?code=${sessionCode}`);
  const [askSignIn, setAskSignIn] = useState(false);
  const live = useLiveSession(sessionCode, language, visitor);
  const { session, role, request, handRaised, micOn, startSpeaking, pauseSpeaking } = live;
  const { sendInterim, sendFinal } = live;

  const [readAloud, setReadAloud] = useState(false);
  // Next.js keeps this page's state after leaving it, so both are switched off here.
  useEffect(
    () => () => {
      setReadAloud(false);
      setAskSignIn(false);
    },
    []
  );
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

  if (userError || live.error) {
    return <StatusScreen message={userError ?? live.error!} isError homeHref={homeHref} />;
  }
  if (!visitor || !config || !session || role !== "listener") {
    return <StatusScreen message={t("session.joining")} />;
  }

  const languageName = (code: string) =>
    config.languages.find((l) => l.code === code)?.label ?? code;
  const ended = session.status === "ended";
  const { guest } = session;
  const hasMic = guest !== null && guest.id === user?.id;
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
  const captions = {
    segments: live.segments,
    hostName: session.ownerName,
    language,
    live: !ended && live.connected,
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Top Bar: Logo + Language Selector at the Top */}
      <header className="w-full border-b border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-8">
          <div className="flex items-center gap-4">
            <Logo href={homeHref} compact />
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-2 rounded-full bg-surface-container-low px-3.5 py-1.5 font-mono text-mono-md text-on-surface-variant">
              <span
                className={`h-2 w-2 rounded-full ${speaking ? "bg-success" : "bg-outline"}`}
              />
              {session.code}
            </span>
            <LanguageMenu />
            {user ? (
              <UserMenu user={user} />
            ) : (
              <Link
                href={signIn}
                className="whitespace-nowrap rounded-full bg-primary-container px-4 py-2 font-body text-label-lg text-on-primary-container transition-colors duration-state-change hover:bg-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t("landing.signIn")}
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Listener Stage */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-4 sm:px-8 sm:py-6 flex flex-col gap-6 lg:flex-row">
        {/* 1. Bottom Control Group: Listen, Raise Hand, Stop (Google Meet-style Dock) */}
        <section className="flex flex-col gap-4 lg:w-64 lg:shrink-0">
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
          <div
            className={`grid gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest p-3 shadow-md ${
              hasMic ? "grid-cols-4 lg:grid-cols-2" : "grid-cols-3"
            }`}
          >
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
              className={`${DOCK_BUTTON} disabled:cursor-not-allowed transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer ${
                isListening
                  ? "bg-primary-container text-on-primary-container hover:bg-primary"
                  : "border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low"
              }`}
            >
              <span
                className="material-symbols-outlined text-[24px]"
                aria-hidden="true"
              >
                {isListening ? "headphones" : "headset_off"}
              </span>
              <span className={DOCK_LABEL}>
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
                  className={`${DOCK_BUTTON} transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer ${
                    micOn
                      ? "bg-primary-container text-on-primary-container hover:bg-primary"
                      : "bg-primary-tint text-on-primary-tint hover:bg-secondary-container"
                  }`}
                >
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    {micOn ? "mic" : "mic_off"}
                  </span>
                  <span className={DOCK_LABEL}>{t(micOn ? "listener.micOn" : "listener.micOff")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pauseSpeaking();
                    void request("speaker:done");
                  }}
                  disabled={!live.connected}
                  className={`${DOCK_BUTTON} border border-outline-variant bg-surface-container-lowest text-on-surface transition-colors duration-state-change hover:bg-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer`}
                >
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    check
                  </span>
                  <span className={DOCK_LABEL}>{t("listener.done")}</span>
                </button>
              </>
            ) : (
            <button
              id="btn-raise-hand"
              type="button"
              aria-pressed={handRaised}
              onClick={() =>
                user ? void request("listener:hand", { raised: !handRaised }) : setAskSignIn(true)
              }
              disabled={ended || !live.connected}
              className={`${DOCK_BUTTON} border border-outline-variant transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer ${
                handRaised
                  ? "bg-warning-container text-on-warning-container"
                  : "bg-surface-container-lowest text-on-surface hover:bg-surface-container-low"
              }`}
            >
              <span
                className="material-symbols-outlined text-[24px]"
                aria-hidden="true"
              >
                front_hand
              </span>
              <span className={DOCK_LABEL}>
                {t(handRaised ? "listener.raised" : "listener.raise")}
              </span>
            </button>
            )}

            <button
              id="btn-stop"
              type="button"
              onClick={() => router.push(homeHref)}
              className={`${DOCK_BUTTON} bg-error text-on-error transition-opacity duration-state-change hover:opacity-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-error cursor-pointer`}
            >
              <span
                className="material-symbols-outlined text-[24px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                logout
              </span>
              <span className={DOCK_LABEL}>{t("common.leave")}</span>
            </button>
          </div>
          {notice && <Notice>{notice}</Notice>}
          {voiceError && <Notice>{voiceError}</Notice>}
        </section>


        {/* 2. Visually Prominent Waveform && Original and Translation, side by side on large screens */}
        <section
          aria-label={t("listener.captions")}
          className="w-full min-w-0 flex-1 flex flex-col items-center gap-4"
        >
          <div className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div className="flex items-center gap-2">
              <span className="font-body text-label-lg text-on-surface">
                {hasMic
                  ? t("session.speakerYou", { name: guest.name })
                  : t("session.speaker", { name: guest?.name ?? session.ownerName })}
              </span>
            </div>
            <div className="ml-auto flex items-center gap-3">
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
            <TextSizeButtons />
            </div>
          </div>

          {/* Phones need the space for captions. */}
          <div className="hidden w-full sm:block">
            <Waveform variant="prominent" active={speaking && live.interim !== ""} />
          </div>

          <div className={`grid w-full grid-cols-1 gap-4 ${hasMic ? "" : "lg:grid-cols-2"}`}>
            <CaptionBox
              label={t("listener.original")}
              header={
                <div className="flex items-center justify-between gap-3">
                  <div className="flex shrink-0 items-center gap-2">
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
                  <span className="min-w-0 truncate rounded-full bg-surface-container-low px-3 py-1 font-body text-label-sm text-on-surface-variant">
                    {languageName(originalLanguage)}
                  </span>
                </div>
              }
            >
              {live.segments.length === 0 && !live.interim ? (
                <p className="text-on-surface-variant">
                  {t(ended ? "listener.nothingSaid" : "listener.captionsHere")}
                </p>
              ) : (
                <CaptionText
                  {...captions}
                  show="original"
                  interim={{
                    speaker: guest?.name ?? session.ownerName,
                    language: originalLanguage,
                    interim: live.interim,
                  }}
                />
              )}
            </CaptionBox>

            {/* Whoever has the microphone only needs their own words. */}
            {!hasMic && (
              <CaptionBox
                label={t("listener.translated")}
                header={
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex shrink-0 items-center gap-2">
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
                      className="min-w-0 truncate rounded-full bg-primary-tint px-3 py-1 font-body text-label-sm text-on-primary-tint"
                    >
                      {languageName(language)}
                    </span>
                  </div>
                }
              >
                <div id="translated-caption-text" aria-live="polite">
                  <CaptionText {...captions} show="translation" />
                </div>
              </CaptionBox>
            )}
          </div>
        </section>
      </main>
      {askSignIn && (
        <ConfirmDialog
          title={t("auth.titleJoin")}
          message={t("listener.signInText")}
          confirmLabel={t("landing.signIn")}
          onConfirm={() => router.push(signIn)}
          onCancel={() => setAskSignIn(false)}
        />
      )}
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
