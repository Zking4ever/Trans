"use client";

import { API_BASE_URL } from "@/lib/api";
import release from "@/lib/appRelease.json";
import { useText } from "@/lib/i18n";

/** Written by `npm run apk` in the mobile folder, together with the version above. */
const APK = "/download/Redeemed.apk";

/** Where people get the phone app. */
export function LandingApp() {
  const { t } = useText();
  return (
    <section
      id="app"
      aria-labelledby="app-title"
      className="overflow-hidden bg-primary-container text-on-primary-container"
    >
      <div className="mx-auto grid max-w-[1120px] items-center gap-12 px-4 pt-14 sm:px-6 sm:pt-20 md:grid-cols-[minmax(0,1fr)_auto] lg:gap-24">
        <div className="flex flex-col items-start gap-5 md:pb-20">
          <h2
            id="app-title"
            className="text-balance font-brand text-[32px] font-semibold leading-10 sm:text-[44px] sm:leading-[52px]"
          >
            {t("app.title")}
          </h2>
          <p className="max-w-[46ch] font-body text-body-lg text-on-primary-container/80">
            {t("app.text")}
          </p>
          <a
            href={APK}
            download
            className="mt-1 inline-flex min-h-12 items-center gap-2.5 rounded-full bg-surface-container-lowest px-6 py-3 font-brand text-[16px] font-semibold leading-6 text-on-surface transition-colors duration-state-change hover:bg-primary-tint focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-on-primary-container"
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              download
            </span>
            {t("app.download")}
          </a>
          <p className="font-body text-body-md text-on-primary-container/80">
            {t("app.details", { version: release.version, size: release.megabytes })}
          </p>
          <div className="mt-2 flex items-center gap-5">
            <QrCode />
            <div className="flex max-w-[44ch] flex-col gap-2 font-body text-body-md text-on-primary-container/80">
              <p>{t("app.install")}</p>
              <p>{t("app.iphone")}</p>
            </div>
          </div>
        </div>
        <Phone />
      </div>
    </section>
  );
}

/** Only for wide screens: on a phone, the button is right there. */
function QrCode() {
  const { t } = useText();
  return (
    // An SVG from our own API: next/image has nothing to optimise.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`${API_BASE_URL}/app/qr.svg`}
      alt={t("app.qr")}
      loading="lazy"
      onError={(event) => {
        event.currentTarget.hidden = true;
      }}
      className="hidden h-28 w-28 shrink-0 rounded-md bg-surface-container-lowest md:block"
    />
  );
}

/** The listening screen of the app, drawn rather than photographed so it stays sharp. */
function Phone() {
  const { t, language } = useText();
  const caption = (label: string, name: string, text: string) => (
    <div className="rounded-lg bg-surface-container-lowest p-3.5">
      <p className="flex justify-between gap-2 font-body text-label-sm text-on-surface-variant">
        <span>{label}</span>
        <span>{name}</span>
      </p>
      <p className="mt-2 font-caption text-[15px] leading-6 text-on-surface">{text}</p>
    </div>
  );
  const oromo = language === "om";
  return (
    <div
      aria-hidden="true"
      className="mx-auto h-[400px] w-[270px] rounded-t-[36px] border-x-[7px] border-t-[7px] border-secondary bg-surface px-3 pt-5 text-on-surface md:h-[460px] md:w-[290px] md:self-end"
    >
      <div className="flex items-center justify-between px-1 pb-4">
        <span className="font-brand text-[16px] font-semibold">Redeemed</span>
        <span className="flex items-center gap-1.5 rounded-full bg-error-container px-2.5 py-1 font-body text-label-sm text-on-error-container">
          <span className="h-2 w-2 rounded-full bg-error" />
          {t("session.live")}
        </span>
      </div>
      <div className="flex flex-col gap-3">
        {caption(t("listener.original"), "English", "Today we learn about the covenant. God keeps his promise.")}
        {oromo
          ? caption(t("listener.translated"), "Afaan Oromoo", "Har’a waa’ee kakuu baranna. Waaqayyo waadaa isaa ni eega.")
          : caption(t("listener.translated"), "አማርኛ", "ዛሬ ስለ ቃል ኪዳን እንማራለን። እግዚአብሔር የገባውን ቃል ይጠብቃል።")}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {["headphones", "front_hand"].map((icon) => (
          <span
            key={icon}
            className="flex h-14 items-center justify-center rounded-lg bg-surface-container-lowest"
          >
            <span className="material-symbols-outlined text-[24px]">{icon}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
