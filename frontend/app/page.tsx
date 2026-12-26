import Link from "next/link";
import { VoxLogo } from "@/components/VoxLogo";
import { LandingHero } from "@/components/LandingDemoPlayer";

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Top Navigation Header */}
      <header className="w-full border-b border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-8">
          <VoxLogo href="/" />

          <nav className="flex items-center gap-6" aria-label="Primary navigation">
            <a
              href="#about"
              className="hidden sm:inline font-body text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
            >
              About
            </a>
            <a
              href="#features"
              className="hidden sm:inline font-body text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
            >
              Features
            </a>
            <a
              href="#help"
              className="hidden sm:inline font-body text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
            >
              Help
            </a>
            <Link
              href="/auth"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-primary-container px-6 py-2.5 text-on-primary-container shadow-sm transition-colors duration-state-change ease-state-change hover:bg-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="font-body text-label-lg">Get started</span>
            </Link>
          </nav>
        </div>
      </header>

      {/* Two-Column Hero */}
      <main className="flex-1 flex flex-col justify-center">
        <LandingHero />

        {/* Subtle Feature Summary Strip for Navigation Anchors */}
        <section
          id="features"
          aria-label="Key capabilities"
          className="border-t border-outline-variant bg-surface-container-lowest/70 py-10"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-8 md:grid-cols-3">
            <div id="about" className="rounded-lg border border-outline-variant bg-surface-container-lowest p-6">
              <div className="flex items-center gap-2.5 text-primary mb-2">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  graphic_eq
                </span>
                <h2 className="font-headline text-title-md text-on-surface">
                  Browser-Native ASR
                </h2>
              </div>
              <p className="font-body text-body-md text-on-surface-variant">
                Switch between Whisper WebGPU, Web Speech API, and Vosk WASM and benchmark latency before you host.
              </p>
            </div>

            <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-6">
              <div className="flex items-center gap-2.5 text-primary mb-2">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  translate
                </span>
                <h2 className="font-headline text-title-md text-on-surface">
                  Per-Listener Translation
                </h2>
              </div>
              <p className="font-body text-body-md text-on-surface-variant">
                Every participant selects their preferred target language independently while seeing the original transcript.
              </p>
            </div>

            <div id="help" className="rounded-lg border border-outline-variant bg-surface-container-lowest p-6">
              <div className="flex items-center gap-2.5 text-primary mb-2">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  front_hand
                </span>
                <h2 className="font-headline text-title-md text-on-surface">
                  Interactive Room Controls
                </h2>
              </div>
              <p className="font-body text-body-md text-on-surface-variant">
                Share a short room code, raise hands to ask questions, and manage active listeners from one clean workspace.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
