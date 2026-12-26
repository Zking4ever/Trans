"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Elapsed } from "@/components/Elapsed";
import { MicTest } from "@/components/MicTest";
import { Notice } from "@/components/Notice";
import { SharePanel } from "@/components/SharePanel";
import { StatusScreen } from "@/components/StatusScreen";
import { UserMenu } from "@/components/UserMenu";
import { Logo } from "@/components/Logo";
import { Waveform } from "@/components/Waveform";
import { useAppConfig } from "@/lib/api";
import { useEngine } from "@/lib/asr";
import { useRecognizer } from "@/lib/asr/useRecognizer";
import { useEndedRedirect } from "@/lib/useEndedRedirect";
import { useLiveSession } from "@/lib/useLiveSession";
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

  const { user, error: userError } = useUser();
  const config = useAppConfig();
  const [settings, updateSettings] = useVoxSettings();
  const live = useLiveSession(sessionCode, settings.spokenLanguage, user !== null);
  const { session, role, request, startSpeaking, pauseSpeaking, sendInterim, sendFinal } = live;

  const [confirmStop, setConfirmStop] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [showShare, setShowShare] = useState(false);

  const language = config?.languages.find((l) => l.code === session?.spokenLanguage);
  const engine = useEngine(config, session?.asrMethod ?? "auto", language?.code ?? "");
  const tested = useMicTested(engine?.id, language?.code ?? "");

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
  });

  useEndedRedirect(session?.status, sessionCode);

  if (userError || live.error) return <StatusScreen message={userError ?? live.error!} isError />;
  if (!user || !config || !session || !language || role !== "owner") {
    return <StatusScreen message="Loading speaker session…" />;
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

  const languageName = (code: string) =>
    config.languages.find((l) => l.code === code)?.shortLabel ?? code;
  const listenerCount = live.listeners.length;
  const statusLabel = !live.connected
    ? "Reconnecting…"
    : guest
      ? `${guest.name} has the mic`
      : speaking
      ? "Broadcasting Live"
      : isLive
        ? "Paused"
        : session.status === "ended"
          ? "Ended"
          : "Not started";
  const onAir = live.connected && (speaking || guest?.micOn === true);
  const notice =
    micError ??
    (live.replaced ? "Your microphone is now used in another tab. Press Resume to use it here." : null);

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Top Bar */}
      <header className="w-full border-b border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-8">
          <div className="flex items-center gap-4">
            <Logo href="/home" />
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
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowShare((open) => !open)}
              aria-expanded={showShare}
              className="flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-low px-4 py-1.5 text-primary transition-colors duration-state-change hover:bg-primary-tint cursor-pointer"
            >
              <span className="hidden sm:inline font-mono text-mono-md text-on-surface">
                {session.code}
              </span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                share
              </span>
              <span className="font-body text-label-lg">Share</span>
            </button>
            <UserMenu user={user} />
          </div>
        </div>
      </header>

      {/* Main Workspace: Transcription Area + Right-Hand Management Sidebar */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-8 py-6 grid grid-cols-12 gap-6 items-stretch">
        {/* Left Main Stage: Transcription + Separate Stop Button */}
        <div className="col-span-12 lg:col-span-8 flex flex-col justify-between gap-6">
          <section
            aria-label="Live transcription stage"
            className="flex-1 p-7 flex flex-col gap-6"
          >
            {notice && <Notice>{notice}</Notice>}
            {(showShare || session.status === "waiting") && (
              <SharePanel code={session.code} joinUrl={session.joinUrl} />
            )}

            {/* Waveform + Active ASR Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant pb-5">
              <div className="flex items-center gap-4">
                <Waveform variant="header" active={onAir} />
                <div>
                  <h1 className="font-headline text-headline-md text-on-surface">
                    Live Transcription
                  </h1>
                  <p className="font-body text-label-sm text-on-surface-variant">
                    {guest
                      ? `Speaker: ${guest.name} · ${languageName(guest.language)}`
                      : `Speaker: ${session.ownerName} · ${language.shortLabel} · Engine: ${engine?.shortName ?? "none available"}`}
                  </p>
                </div>
              </div>
              <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
                <Elapsed from={session.startedAt} until={session.endedAt} />
              </span>
            </div>

            {/* Large Transcription Stream */}
            {session.status === "waiting" && engine && !tested ? (
              <MicTest key={`${engine.id}:${language.code}`} engine={engine} language={language} />
            ) : (
              <div className="flex-1 flex flex-col gap-5">
                {!engine && (
                  <Notice>
                    No speech recognition is available for {language.shortLabel} with this method.
                    Choose another in Session Settings.
                  </Notice>
                )}
                {live.segments.map((seg) => (
                  <div key={seg.id} className="flex flex-col gap-1.5">
                    <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
                      {new Date(seg.createdAt).toLocaleTimeString()} · {seg.speaker}
                    </span>
                    <p
                      dir="auto"
                      lang={seg.language}
                      className="font-body text-body-lg text-on-surface-variant leading-relaxed"
                    >
                      {seg.text}
                    </p>
                    {seg.language !== session.spokenLanguage &&
                      (seg.translation || seg.translationFailed) && (
                        <p
                          dir="auto"
                          lang={session.spokenLanguage}
                          className="font-body text-body-lg text-on-surface leading-relaxed"
                        >
                          {seg.translation ?? "Translation unavailable"}
                        </p>
                      )}
                  </div>
                ))}
                {(speaking || guest) && (
                  <div
                    ref={(element) => element?.scrollIntoView({ block: "nearest" })}
                    className="rounded-lg bg-surface-container-low p-5 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-md text-primary">
                        {guest ? guest.name : "Live"}
                      </span>
                      <span className="font-body text-label-sm text-success">
                        Streaming to {listenerCount} {listenerCount === 1 ? "listener" : "listeners"}
                      </span>
                    </div>
                    <p
                      dir="auto"
                      lang={guest?.language ?? language.code}
                      className="font-body text-title-lg text-on-surface leading-relaxed"
                    >
                      {live.interim ||
                        (guest && !guest.micOn
                          ? `Waiting for ${guest.name} to turn on the microphone…`
                          : "Listening…")}
                    </p>
                  </div>
                )}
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
                <span className="font-body text-label-lg">Take the mic back</span>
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
                  {speaking ? "Pause" : isLive ? "Resume" : "Start session"}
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
                {session.status === "ended" ? "Leave" : "Stop session"}
              </span>
            </button>
          </div>
        </div>

        {/* Right-Hand Sidebar: Session Settings & Participant Management */}
        <aside
          aria-label="Session settings and participant management"
          className="col-span-12 lg:col-span-4 rounded-xl p-6 flex flex-col gap-6"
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
                Active ASR method
              </span>
              <select
                value={session.asrMethod}
                onChange={(e) => changeSettings({ asrMethod: e.target.value })}
                disabled={session.status === "ended"}
                className="w-full rounded-sm border border-outline bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="auto">Auto</option>
                {config.engines.map((option) => (
                  <option key={option.id} value={option.id} disabled={!option.available}>
                    {option.shortName}
                    {option.available ? "" : " (not available yet)"}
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
                  {listenerCount}
                </span>
              </span>
            </div>

            {listenerCount === 0 && (
              <p className="font-body text-body-md text-on-surface-variant">
                No one has joined yet. Share the link, code or QR code.
              </p>
            )}
            <ul className="flex flex-col gap-3">
              {live.listeners.map((p) =>
                p.handRaised ? (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-outline-variant bg-warning-container/40 p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${avatarColor(p.id)}`}
                      >
                        <span className="font-body text-label-sm">
                          {initialsOf(p.name)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-body text-label-lg text-on-surface truncate">
                          {p.name}
                        </p>
                        <p className="font-body text-label-sm text-on-surface-variant">
                          Wants to speak · {languageName(p.language)}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => ask("host:lower-hand", { userId: p.id })}
                      aria-label={`Lower the hand of ${p.name}`}
                      title="Lower hand"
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
                      title={isLive ? "Give this person the microphone" : "Start the session first"}
                      className="inline-flex items-center gap-1 rounded-full bg-warning-container px-3 py-1.5 text-on-warning-container disabled:opacity-60 cursor-pointer hover:opacity-90"
                    >
                      <span
                        className="material-symbols-outlined text-[14px]"
                        aria-hidden="true"
                      >
                        front_hand
                      </span>
                      <span className="font-body text-label-sm">Let speak</span>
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
                          {initialsOf(p.name)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-body text-label-lg text-on-surface truncate">
                          {p.name}
                        </p>
                        <p className="font-body text-label-sm text-on-surface-variant">
                          {p.id === guest?.id ? "Has the mic" : "Listening"} ·{" "}
                          {languageName(p.language)}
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
          title="Stop this session?"
          message="It ends for everyone, and it can't be started again."
          confirmLabel={stopping ? "Stopping…" : "Stop session"}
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
    <Suspense fallback={<StatusScreen message="Loading speaker session…" />}>
      <SessionOwnerContent />
    </Suspense>
  );
}
