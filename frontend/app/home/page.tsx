"use client";

import { Suspense, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LanguageMenu } from "@/components/LanguageMenu";
import { MicTest } from "@/components/MicTest";
import { Notice } from "@/components/Notice";
import { StatusScreen } from "@/components/StatusScreen";
import { UserMenu } from "@/components/UserMenu";
import { Logo } from "@/components/Logo";
import { api, type ApiError, useAppConfig } from "@/lib/api";
import { canSwitchEngine, useEngine } from "@/lib/asr";
import { engineLabel, engineText, languageName, useText } from "@/lib/i18n";
import { useUser } from "@/lib/useUser";
import { isMicTested, parseSessionCode, useMicTested, useVoxSettings } from "@/lib/voxbridge";

function HomeControlCenter() {
  const router = useRouter();
  const { t, language: siteLanguage } = useText();
  const { user, error: userError } = useUser();
  const config = useAppConfig();
  const [settings, updateSettings] = useVoxSettings();
  const [sessionInput, setSessionInput] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [creating, setCreating] = useState(false);
  const [needsTest, setNeedsTest] = useState(false);
  const testSection = useRef<HTMLElement>(null);

  const engine = useEngine(config, settings.asrMethod, settings.spokenLanguage);
  const micTested = useMicTested(engine?.id, settings.spokenLanguage);

  if (userError) return <StatusScreen message={userError} isError />;
  if (!user || !config) return <StatusScreen message={t("common.loading")} />;

  const language =
    config.languages.find((l) => l.code === settings.spokenLanguage) ?? config.languages[0];
  const spoken = languageName(siteLanguage, language);
  const canTranslateTo = config.translationTargets.includes(settings.listenerLanguage);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const code = parseSessionCode(sessionInput);
    if (code) router.push(`/session/listener?code=${code}`);
    else setMessage(t("common.invalidCode"));
  };

  const handleNewSession = async () => {
    if (!engine || !isMicTested(engine.id, language.code)) {
      setNeedsTest(true);
      testSection.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setCreating(true);
    try {
      const { data } = await api.post<{ code: string }>("/sessions", {
        spokenLanguage: language.code,
        asrMethod: settings.asrMethod,
      });
      router.push(`/session/owner?code=${data.code}`);
    } catch (error) {
      setMessage((error as ApiError).message);
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Google Meet-Style Header with Session Controls */}
      <header className="w-full bg-surface-container-lowest">
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6 lg:grid lg:grid-cols-[1fr_auto_1fr]">
          <Logo href="/" compact />

          {/* Center Session Join & Create Bar */}
          <form
            onSubmit={handleJoin}
            className="order-last flex w-full items-center gap-2 lg:order-none lg:w-[480px]"
          >
            <div className="flex h-12 min-w-0 flex-1 items-center gap-1.5 rounded-full bg-surface-container pl-4 pr-1 focus-within:ring-2 focus-within:ring-primary">
              <span
                aria-hidden="true"
                className="material-symbols-outlined hidden! shrink-0 text-[22px] sm:inline-block! text-on-surface-variant"
              >
                keyboard
              </span>
              <input
                id="session-code-input"
                type="text"
                value={sessionInput}
                onChange={(e) => setSessionInput(e.target.value)}
                placeholder={t("home.codePlaceholder")}
                aria-label={t("home.codeLabel")}
                className="h-full min-w-0 flex-1 bg-transparent px-2 font-body text-[16px] text-on-surface placeholder:text-on-surface-variant focus:outline-none"
              />
              <button
                type="submit"
                disabled={!sessionInput.trim()}
                className="h-10 shrink-0 rounded-full bg-primary-container px-4.5 font-body text-label-lg text-on-primary-container transition-colors duration-state-change hover:bg-primary disabled:bg-surface-dim disabled:text-outline disabled:cursor-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
              >
                {t("common.join")}
              </button>
            </div>

            <button
              type="button"
              onClick={handleNewSession}
              disabled={creating}
              aria-label={t("home.newLabel")}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary-tint px-4.5 font-body text-label-lg text-on-primary-tint transition-colors duration-state-change hover:bg-primary hover:text-on-primary disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                video_call
              </span>
              <span className="hidden sm:inline">{t("home.new")}</span>
            </button>
          </form>

          {/* Right Utility Controls */}
          <div className="ml-auto flex items-center gap-1 sm:gap-2 shrink-0 lg:justify-self-end">
            <LanguageMenu />
            <button
              type="button"
              onClick={() => setShowGuide((prev) => !prev)}
              aria-label={t("home.help")}
              aria-expanded={showGuide}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
            >
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                help
              </span>
            </button>
            <UserMenu user={user} />
          </div>
        </div>
      </header>

      {/* Main Control Center */}
      <main className="flex-1 mx-auto w-full max-w-3xl px-4 py-6 sm:px-8 sm:py-10 flex flex-col gap-6">
        {message && <Notice>{message}</Notice>}
        {needsTest && !micTested && (
          <Notice>{t("home.testFirst")}</Notice>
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
                  {t("home.guideTitle")}
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  {t("home.guideHost", { new: t("home.new") })}{" "}
                  {t("home.guideListen", { join: t("common.join") })}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="rounded-full px-3 py-1 font-body text-label-sm text-primary hover:bg-primary-tint cursor-pointer"
            >
              {t("common.dismiss")}
            </button>
          </div>
        )}

        {/* The microphone test comes first: nobody can host without it. */}
          <section
            ref={testSection}
            className="rounded-lg bg-surface-container-lowest p-4 sm:p-7 flex flex-col gap-5"
          >
            <h2 className="font-headline text-headline-md text-on-surface">
              {t("home.testTitle")}
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {t("home.testText")}
            </p>
            {engine ? (
              <MicTest
                key={`${engine.id}:${language.code}`}
                engine={engine}
                language={language}
                canSwitch={canSwitchEngine(config, settings.asrMethod, language.code, engine.id)}
              />
            ) : (
              <Notice>
                {t("home.chooseOther")}
              </Notice>
            )}
          </section>

          <section className="rounded-lg bg-surface-container-lowest p-4 sm:p-7 flex flex-col gap-6">
            <div className="flex items-center gap-3 border-b border-outline-variant pb-4">
              <h2 className="font-headline text-headline-md text-on-surface">
                {t("home.settings")}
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
                  {t("home.spoken")}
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
                  {t("home.spokenHint")}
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
                  {t("home.listener")}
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
                  {t(canTranslateTo ? "home.listenerHint" : "home.listenerMissing")}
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
                  {t("home.method")}
                </span>
                <select
                  id="asr-method-select"
                  value={settings.asrMethod}
                  onChange={(e) => updateSettings({ asrMethod: e.target.value })}
                  className="w-full rounded-sm border border-outline bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-tint"
                >
                  <option value="auto">{t("home.auto")}</option>
                  {config.engines.map((option) => (
                    <option key={option.id} value={option.id} disabled={!option.available}>
                      {option.available
                        ? engineLabel(t, option)
                        : t("engine.unavailable", { name: engineLabel(t, option) })}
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
                    ? `${engineText(t, engine)} ${t("home.testBefore")}`
                    : t("home.noEngine", { language: spoken })}
                </p>
              </div>
            </div>
          </section>
      </main>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<StatusScreen message="" />}>
      <HomeControlCenter />
    </Suspense>
  );
}
