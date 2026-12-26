"use client";

import { useState } from "react";
import { API_BASE_URL } from "@/lib/api";
import { useText } from "@/lib/i18n";

export function SharePanel({ code, joinUrl }: { code: string; joinUrl: string }) {
  const { t } = useText();
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      setCopied(null); // The text stays visible, so it can be selected by hand.
    }
  };

  const row = (label: string, copyLabel: string, value: string) => (
    <div className="flex items-center justify-between gap-3 rounded-md bg-surface-container-low px-4 py-2.5">
      <div className="min-w-0">
        <p className="font-body text-label-sm text-on-surface-variant">{label}</p>
        <p className="font-mono text-mono-md text-on-surface break-all">{value}</p>
      </div>
      <button
        type="button"
        onClick={() => copy(value)}
        aria-label={copyLabel}
        className="shrink-0 text-primary hover:text-on-surface transition-colors duration-state-change cursor-pointer"
      >
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          {copied === value ? "check" : "content_copy"}
        </span>
      </button>
    </div>
  );

  return (
    <section
      aria-label={t("share.title")}
      className="flex flex-col sm:flex-row items-center gap-6 rounded-lg border border-outline-variant bg-surface-container-lowest p-4 sm:p-6"
    >
      {/* An SVG from our own API: next/image has nothing to optimise. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${API_BASE_URL}/sessions/${code}/qr.svg`}
        alt={t("share.qr")}
        className="h-40 w-40 shrink-0"
      />
      <div className="flex w-full min-w-0 flex-col gap-3">
        <h2 className="font-headline text-title-lg text-on-surface">{t("share.title")}</h2>
        {row(t("share.link"), t("share.copyLink"), joinUrl)}
        {row(t("share.code"), t("share.copyCode"), code)}
      </div>
    </section>
  );
}
