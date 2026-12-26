"use client";

import { useRouter } from "next/navigation";
import { VoxLogo } from "@/components/VoxLogo";

export default function AuthenticationPage() {
  const router = useRouter();

  const handleGoogleSignIn = () => {
    router.push("/home");
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-surface px-6 py-12">
      {/* Centered Authentication Card */}
      <article className="w-full max-w-md rounded-xl border border-outline-variant bg-surface-container-lowest p-10 shadow-sm flex flex-col items-center text-center gap-6">
        {/* Centered Logo */}
        <div className="flex flex-col items-center gap-3">
          <VoxLogo href="/" size="lg" />
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="font-headline text-headline-lg text-on-surface">
            Sign in to get started
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            Use your Google account to create new transcription sessions or join
            an existing room.
          </p>
        </div>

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
          <span className="font-body text-label-lg">Continue with Google</span>
        </button>

        <div className="w-full border-t border-outline-variant pt-5 flex items-center justify-between text-on-surface-variant">
          <span className="font-body text-label-sm">Google OAuth 2.0</span>
          <div className="flex items-center gap-4">
            <a
              href="#privacy"
              className="font-body text-label-sm hover:text-on-surface transition-colors duration-state-change"
            >
              Privacy
            </a>
            <a
              href="#terms"
              className="font-body text-label-sm hover:text-on-surface transition-colors duration-state-change"
            >
              Terms
            </a>
          </div>
        </div>
      </article>
    </main>
  );
}
