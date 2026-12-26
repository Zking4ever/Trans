import { LandingHero } from "@/components/LandingHero";

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <LandingHero />

      {/* Feature summary */}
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
              Speak straight into your browser, and test your microphone and recognition before you host.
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
              Every listener picks their own language, including Amharic, Afaan Oromo and Sidama, next to the original transcript.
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
              Share a link, a short code or a QR code, and see who is listening and who has raised a hand.
            </p>
          </div>
        </div>
      </section>
  </div>
);
}
