"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CaptionBox, TextSizeButtons } from "@/components/CaptionBox";
import { CaptionText } from "@/components/CaptionText";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Elapsed } from "@/components/Elapsed";
import { LanguageMenu } from "@/components/LanguageMenu";
import { MicTest } from "@/components/MicTest";
import { Notice } from "@/components/Notice";
import { SharePanel } from "@/components/SharePanel";
import { StatusScreen } from "@/components/StatusScreen";
import { UserMenu } from "@/components/UserMenu";
import { Logo } from "@/components/Logo";
import { Waveform } from "@/components/Waveform";
import { useAppConfig } from "@/lib/api";
import { canSwitchEngine, useEngine } from "@/lib/asr";
import { useRecognizer } from "@/lib/asr/useRecognizer";
import { useEndedRedirect } from "@/lib/useEndedRedirect";
import { languageName as nameOf, useText } from "@/lib/i18n";
import { type Listener, useLiveSession } from "@/lib/useLiveSession";
import { useUser } from "@/lib/useUser";
import { initialsOf, useMicTested, useVoxSettings, type VoxSettings } from "@/lib/voxbridge";

const AVATAR_COLORS = [
  "bg-primary-container text-on-primary-container",
  "bg-secondary text-on-secondary",
  "bg-tertiary text-on-tertiary",
  "bg-surface-container-high text-on-surface",
];

const avatarColor = (id: string) =>
  AVATAR_COLORS[Array.from(id).reduce((sum, c) => sum + c.charCodeAt(0), 0) % AVATAR_COLORS.length];

function SessionOwnerContent() {
  const router = useRouter();
  const sessionCode = useSearchParams().get("code") ?? "";

  const { t, language: siteLanguage } = useText();
  const { user, error: userError } = useUser();
  const config = useAppConfig();
  const [settings, updateSettings] = useVoxSettings();
  const live = useLiveSession(sessionCode, settings.spokenLanguage, user ? "user" : null);
  const { session, role, request, startSpeaking, pauseSpeaking, sendInterim, sendFinal } = live;

  const [confirmStop, setConfirmStop] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [showShare, setShowShare] = useState(false);

  const language = config?.languages.find((l) => l.code === session?.spokenLanguage);
  const engine = useEngine(config, session?.asrMethod ?? "auto", language?.code ?? "");
  const tested = useMicTested(engine?.id, language?.code ?? "");

  const canSwitch = canSwitchEngine(
    config,
    session?.asrMethod ?? "auto",
    language?.code ?? "",
    engine?.id
  );

  const isLive = session?.status === "live";
  const speaking = live.micOn;

  useEffect(() => {
    if (role === "listener") router.replace(`/session/listener?code=${sessionCode}`);
  }, [role, router, sessionCode]);

  const handleMicError = useCallback(
    (message: string) => {
      setMicError(message);
      pauseSpeaking();
    },
    [pauseSpeaking]
  );
  useRecognizer(speaking, engine?.id, language, {
    sendInterim,
    sendFinal,
    onError: handleMicError,
    canSwitch,
  });

  useEndedRedirect(session?.status, sessionCode);

  if (userError || live.error) return <StatusScreen message={userError ?? live.error!} isError />;
  if (!user || !config || !session || !language || role !== "owner") {
    return <StatusScreen message={t("owner.loading")} />;
  }

  const { guest } = session;

  const handleStart = async () => setMicError(await startSpeaking(session.spokenLanguage));

  /** Everyone, this page included, moves to the "session ended" page when it is done. */
  const handleStop = async () => {
    setStopping(true);
    pauseSpeaking();
    const reply = await request("host:end");
    setStopping(false);
    setConfirmStop(false);
    if (!reply.ok) setMicError(reply.message);
  };

  const ask = async (event: string, payload?: object) => {
    const reply = await request(event, payload);
    setMicError(reply.ok ? null : reply.message);
  };

  const changeSettings = (patch: Partial<Pick<VoxSettings, "spokenLanguage" | "asrMethod">>) => {
    updateSettings(patch);
    const { spokenLanguage, asrMethod } = session;
    void request("host:settings", { spokenLanguage, asrMethod, ...patch });
  };

  const languageName = (code: string) => {
    const found = config.languages.find((l) => l.code === code);
    return found ? nameOf(siteLanguage, found) : code;
  };
  const personName = (p: Listener) => (p.isGuest ? t("owner.guest") : p.name);
  const listenerCount = live.listeners.length;
  const statusLabel = !live.connected
    ? t("session.reconnecting")
    : guest
      ? t("owner.hasMic", { name: guest.name })
      : t(
          speaking
            ? "owner.broadcasting"
            : isLive
              ? "owner.paused"
              : session.status === "ended"
                ? "owner.ended"
                : "owner.notStarted"
        );
  const onAir = live.connected && (speaking || guest?.micOn === true);
  const notice =
    micError ??
    (live.replaced ? t("owner.otherTab", { resume: t("owner.resume") }) : null);

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Top Bar */}
      <header className="w-full border-b border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-8">
            <Logo href="/home" compact />
            <div className="order-last flex w-full flex-wrap items-center gap-2 sm:order-none sm:mr-auto sm:w-auto">
            <span
              role="status"
              className={`rounded-full px-3 py-1 font-body text-label-sm inline-flex items-center gap-1.5 ${
                onAir
                  ? "bg-error-container text-on-error-container"
                  : "bg-surface-container-low text-on-surface-variant"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  onAir ? "bg-error animate-pulse" : "bg-outline"
                }`}
              />
              {statusLabel}
            </span>
            {session.status !== "ended" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-tint px-3 py-1 font-body text-label-sm text-on-primary-tint tabular-nums">
                <span className="material-symbols-outlined text-[16px]!" aria-hidden="true">
                  headphones
                </span>
                {t("owner.streaming", { count: listenerCount })}
              </span>
            )}
            </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              aria-label={t("owner.share")}
              onClick={() => setShowShare((open) => !open)}
              aria-expanded={showShare}
              className="flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-low px-3 sm:px-4 py-1.5 text-primary transition-colors duration-state-change hover:bg-primary-tint cursor-pointer"
            >
              <span className="hidden sm:inline font-mono text-mono-md text-on-surface">
                {session.code}
              </span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                share
              </span>
              <span className="hidden min-[440px]:inline font-body text-label-lg">{t("owner.share")}</span>
            </button>
            <LanguageMenu />
            <UserMenu user={user} />
          </div>
        </div>
      </header>

      {/* Main Workspace: Transcription Area + Right-Hand Management Sidebar */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-4 sm:px-8 sm:py-6 grid grid-cols-12 gap-y-6 lg:gap-6 items-stretch">
        {/* Left Main Stage: Transcription + Separate Stop Button */}
        <div className="col-span-12 min-w-0 lg:col-span-8 flex flex-col justify-between gap-6">
          <section
            aria-label={t("owner.title")}
            className="flex-1 sm:p-7 flex flex-col gap-6"
          >
            {notice && <Notice>{notice}</Notice>}
            {showShare && (
              <SharePanel code={session.code} joinUrl={session.joinUrl} />
            )}

            {/* Waveform + Active ASR Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant pb-5">
              <div className="flex items-center gap-4">
                <Waveform variant="header" active={onAir} />
                <div>
                  <h1 className="font-headline text-headline-md text-on-surface">
                    {t("owner.title")}
                  </h1>
                  <p className="font-body text-label-sm text-on-surface-variant">
                    {guest
                      ? `${t("session.speaker", { name: guest.name })} · ${languageName(guest.language)}`
                      : `${t("session.speaker", { name: session.ownerName })} · ${languageName(language.code)}${engine ? ` · ${engine.shortName}` : ""}`}
                  </p>
                </div>
              </div>
              <div className="ml-auto flex items-center gap-3">
                <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
                  <Elapsed from={session.startedAt} until={session.endedAt} />
                </span>
                <TextSizeButtons />
              </div>
            </div>

            {/* Large Transcription Stream */}
            {session.status === "waiting" && engine && !tested ? (
              <MicTest key={`${engine.id}:${language.code}`} engine={engine} language={language} canSwitch={canSwitch} />
            ) : (
              <div className="flex-1 flex flex-col gap-5">
                {!engine && (
                  <Notice>
                    {t("owner.noEngine", { language: languageName(language.code) })}
                  </Notice>
                )}
                <CaptionBox
                  label={t("owner.title")}
                  footer={
                    (speaking || guest) && (
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-body text-label-sm">
                        <span className="text-on-surface-variant">
                          {guest && !guest.micOn
                            ? t("owner.waitingMic", { name: guest.name })
                            : t("session.listening")}
                        </span>
                        <span className="text-success">
                          {t("owner.streaming", { count: listenerCount })}
                        </span>
                      </div>
                    )
                  }
                >
                  {live.segments.length === 0 && !live.interim ? (
                    <p className="text-on-surface-variant">{t("listener.captionsHere")}</p>
                  ) : (
                    <CaptionText
                      segments={live.segments}
                      hostName={session.ownerName}
                      interim={{
                        speaker: guest?.name ?? session.ownerName,
                        language: guest?.language ?? session.spokenLanguage,
                        interim: live.interim,
                      }}
                      show="both"
                      language={session.spokenLanguage}
                      live={isLive && live.connected}
                    />
                  )}
                </CaptionBox>
              </div>
            )}
          </section>

          {/* Session Controls Separate from Management Sidebar */}
          <div className="flex flex-wrap items-center justify-center gap-4">
            {guest && (
              <button
                type="button"
                onClick={() => ask("host:take-mic")}
                disabled={!live.connected}
                className="inline-flex items-center justify-center gap-2.5 rounded-full bg-primary-container px-8 py-3.5 text-on-primary-container shadow-md transition-colors duration-state-change hover:bg-primary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
              >
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  undo
                </span>
                <span className="font-body text-label-lg">{t("owner.takeBack")}</span>
              </button>
            )}
            {session.status !== "ended" && !guest && (
              <button
                type="button"
                onClick={speaking ? pauseSpeaking : handleStart}
                disabled={!engine || !live.connected || (session.status === "waiting" && !tested)}
                className="inline-flex items-center justify-center gap-2.5 rounded-full bg-primary-container px-8 py-3.5 text-on-primary-container shadow-md transition-colors duration-state-change hover:bg-primary disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
              >
                <span
                  className="material-symbols-outlined text-[22px]"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  {speaking ? "pause" : "mic"}
                </span>
                <span className="font-body text-label-lg">
                  {t(speaking ? "owner.pause" : isLive ? "owner.resume" : "owner.start")}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                session.status === "ended" ? router.push("/home") : setConfirmStop(true)
              }
              className="inline-flex items-center justify-center gap-2.5 rounded-full bg-error px-8 py-3.5 text-on-error shadow-md transition-opacity duration-state-change hover:opacity-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-[22px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                stop_circle
              </span>
              <span className="font-body text-label-lg">
                {t(session.status === "ended" ? "common.leave" : "owner.stop")}
              </span>
            </button>
          </div>
        </div>

        {/* Right-Hand Sidebar: Session Settings & Participant Management */}
        <aside
          aria-label={t("owner.settings")}
          className="col-span-12 min-w-0 lg:col-span-4 rounded-xl sm:p-6 flex flex-col gap-6"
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
                {t("owner.settings")}
              </h2>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-sm text-on-surface-variant">
                {t("home.spoken")}
              </span>
              <select
                value={session.spokenLanguage}
                onChange={(e) => changeSettings({ spokenLanguage: e.target.value })}
                disabled={session.status === "ended"}
                className="w-full rounded-sm border border-outline bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {config.languages.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-sm text-on-surface-variant">
                {t("home.method")}
              </span>
              <select
                value={session.asrMethod}
                onChange={(e) => changeSettings({ asrMethod: e.target.value })}
                disabled={session.status === "ended"}
                className="w-full rounded-sm border border-outline bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="auto">{t("owner.autoShort")}</option>
                {config.engines.map((option) => (
                  <option key={option.id} value={option.id} disabled={!option.available}>
                    {option.available
                      ? option.shortName
                      : t("engine.unavailable", { name: option.shortName })}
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
                  {t("owner.participants")}
                </h2>
              </div>
              <span
                role="status"
                className="inline-flex h-6 min-w-[28px] items-center justify-center rounded-full bg-primary-tint px-2.5 text-on-primary-tint"
              >
                <span className="font-body text-label-sm tabular-nums">
                  {listenerCount}
                </span>
              </span>
            </div>

            {listenerCount === 0 && (
              <p className="font-body text-body-md text-on-surface-variant">
                {t("owner.noOne")}
              </p>
            )}
            <ul className="flex flex-col gap-3">
              {live.listeners.map((p) =>
                p.handRaised ? (
                  <li
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border border-outline-variant bg-warning-container/40 p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${avatarColor(p.id)}`}
                      >
                        <span className="font-body text-label-sm">
                          {initialsOf(personName(p))}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-body text-label-lg text-on-surface truncate">
                          {personName(p)}
                        </p>
                        <p className="font-body text-label-sm text-on-surface-variant">
                          {t("owner.wantsToSpeak", { language: languageName(p.language) })}
                        </p>
                      </div>
                    </div>
                    <div className="ml-auto flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => ask("host:lower-hand", { userId: p.id })}
                      aria-label={t("owner.lowerHand", { name: p.name })}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant cursor-pointer hover:bg-surface-container-low"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        close
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => ask("host:give-mic", { userId: p.id })}
                      disabled={!isLive}
                      title={t(isLive ? "owner.letSpeakHint" : "owner.startFirst")}
                      className="inline-flex items-center gap-1 rounded-full bg-warning-container px-3 py-1.5 text-on-warning-container disabled:opacity-60 cursor-pointer hover:opacity-90"
                    >
                      <span
                        className="material-symbols-outlined text-[14px]"
                        aria-hidden="true"
                      >
                        front_hand
                      </span>
                      <span className="font-body text-label-sm">{t("owner.letSpeak")}</span>
                    </button>
                    </div>
                  </li>
                ) : (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-lg p-2.5 hover:bg-surface-container-low transition-colors duration-state-change"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${avatarColor(p.id)}`}
                      >
                        <span className="font-body text-label-sm">
                          {initialsOf(personName(p))}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-body text-label-lg text-on-surface truncate">
                          {personName(p)}
                        </p>
                        <p className="font-body text-label-sm text-on-surface-variant">
                          {t(p.id === guest?.id ? "owner.hasMicShort" : "owner.isListening", {
                            language: languageName(p.language),
                          })}
                        </p>
                      </div>
                    </div>
                    <span
                      className="material-symbols-outlined text-[18px] text-success"
                      aria-hidden="true"
                    >
                      {p.id === guest?.id ? (guest.micOn ? "mic" : "mic_off") : "headphones"}
                    </span>
                  </li>
                )
              )}
            </ul>
          </section>
        </aside>
      </main>
      {confirmStop && (
        <ConfirmDialog
          title={t("owner.stopTitle")}
          message={t("owner.stopText")}
          danger
          confirmLabel={t(stopping ? "owner.stopping" : "owner.stop")}
          busy={stopping}
          onConfirm={handleStop}
          onCancel={() => setConfirmStop(false)}
        />
      )}
    </div>
  );
}

export default function SessionOwnerPage() {
  return (
    <Suspense fallback={<StatusScreen message="" />}>
      <SessionOwnerContent />
    </Suspense>
  );
}
