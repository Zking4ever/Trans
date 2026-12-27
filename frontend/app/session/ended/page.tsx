"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LanguageMenu } from "@/components/LanguageMenu";
import { Logo } from "@/components/Logo";
import { StatusScreen } from "@/components/StatusScreen";
import { useText } from "@/lib/i18n";
import { useVisitor } from "@/lib/useUser";

function SessionEndedContent() {
  const { t } = useText();
  const homeHref = useVisitor().user ? "/home" : "/";
  const code = useSearchParams().get("code");
  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center gap-8 bg-surface px-6 text-center text-on-surface">
      <div className="absolute right-4 top-3">
        <LanguageMenu />
      </div>
      <Logo href={homeHref} />
      <div className="flex flex-col gap-2">
        <h1 className="font-headline text-headline-md">{t("ended.title")}</h1>
        <p className="max-w-md font-body text-body-lg text-on-surface-variant">
          {t("ended.thanks")}
        </p>
      </div>
      <div className="flex flex-col items-center gap-4">
        <Link
          href={homeHref}
          className="rounded-full bg-primary-container px-6 py-2.5 font-body text-label-lg text-on-primary-container transition-colors duration-state-change hover:bg-primary"
        >
          {t("common.backHome")}
        </Link>
        {code && (
          <Link
            href={`/session/listener?code=${encodeURIComponent(code)}`}
            className="font-body text-label-lg text-primary hover:underline"
          >
            {t("ended.captions")}
          </Link>
        )}
      </div>
    </main>
  );
}

export default function SessionEndedPage() {
  return (
    <Suspense fallback={<StatusScreen message="" />}>
      <SessionEndedContent />
    </Suspense>
  );
}
