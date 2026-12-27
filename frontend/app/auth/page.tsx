"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LanguageMenu } from "@/components/LanguageMenu";
import { LogoMark } from "@/components/Logo";
import { StatusScreen } from "@/components/StatusScreen";
import { api, API_BASE_URL } from "@/lib/api";
import { type TextKey, useText } from "@/lib/i18n";

const ERRORS: Record<string, TextKey> = {
  cancelled: "auth.errorCancelled",
  expired: "auth.errorExpired",
  failed: "auth.errorFailed",
  blocked: "auth.errorBlocked",
  not_configured: "auth.errorNotConfigured",
};

/** Only paths on this site; anything else goes to the home page. */
function readNext(value: string | null): string {
  return value && /^\/(?![\/\\])/.test(value) ? value : "/home";
}

function SignIn() {
  const router = useRouter();
  const { t } = useText();
  const searchParams = useSearchParams();
  const next = readNext(searchParams.get("next"));
  const error = searchParams.get("error");
  const joining = next.startsWith("/session/listener");

  // Someone already signed in has nothing to do here.
  useEffect(() => {
    api.get("/me").then(
      () => router.replace(next),
      () => {}
    );
  }, [router, next]);

  const handleGoogleSignIn = () => {
    // The API redirects to Google, which needs a full page load.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`${API_BASE_URL}/auth/google?returnTo=${encodeURIComponent(next)}`);
  };

  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center bg-surface px-4 py-16 sm:px-6">
      <div className="absolute right-4 top-3">
        <LanguageMenu />
      </div>
      {/* Centered Authentication Card */}
      <article className="w-full max-w-md p-2 sm:p-10 flex flex-col items-center text-center gap-6">
        {/* Centered Logo */}
        <div className="flex flex-col items-center gap-3">
          <LogoMark className="h-14 w-auto w-auto" />
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="font-headline text-headline-lg text-on-surface">
            {t(joining ? "auth.titleJoin" : "auth.title")}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            {t(joining ? "auth.textJoin" : "auth.text")}
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="w-full rounded-md bg-error-container px-4 py-3 font-body text-body-md text-on-error-container"
          >
            {t(ERRORS[error] ?? ERRORS.failed)}
          </p>
        )}

        {/* Continue with Google Button */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          className="flex w-full items-center justify-center gap-3 rounded-full border border-outline bg-surface-container-lowest px-6 py-3.5 text-on-surface shadow-sm transition-colors duration-state-change ease-state-change hover:bg-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
        >
          {/* Google "G" SVG Logo */}
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span className="font-body text-label-lg">{t("auth.google")}</span>
        </button>

        <div className="w-full border-t border-outline-variant mt-24 sm:mt-45 pt-2 flex items-center justify-between text-on-surface-variant">
          <span className="font-body text-label-sm">Google OAuth 2.0</span>
          <div className="flex items-center gap-4">
            <a
              href="#privacy"
              className="font-body text-label-sm hover:text-on-surface transition-colors duration-state-change"
            >
              {t("auth.privacy")}
            </a>
            <a
              href="#terms"
              className="font-body text-label-sm hover:text-on-surface transition-colors duration-state-change"
            >
              {t("auth.terms")}
            </a>
          </div>
        </div>
      </article>
    </main>
  );
}

export default function AuthenticationPage() {
  return (
    <Suspense fallback={<StatusScreen message="" />}>
      <SignIn />
    </Suspense>
  );
}
