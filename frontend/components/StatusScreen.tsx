"use client";

import Link from "next/link";
import { useText } from "@/lib/i18n";

/** Full-page message for loading and for errors that stop the page from working. */
export function StatusScreen({
  message,
  isError = false,
  homeHref = "/home",
}: {
  message: string;
  isError?: boolean;
  homeHref?: string;
}) {
  const { t } = useText();
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-5 bg-surface px-6 text-center">
      <p
        role={isError ? "alert" : "status"}
        className="max-w-md font-body text-body-lg text-on-surface-variant"
      >
        {message}
      </p>
      {isError && (
        <Link
          href={homeHref}
          className="rounded-full bg-primary-container px-6 py-2.5 font-body text-label-lg text-on-primary-container transition-colors duration-state-change hover:bg-primary"
        >
          {t("common.backHome")}
        </Link>
      )}
    </main>
  );
}
