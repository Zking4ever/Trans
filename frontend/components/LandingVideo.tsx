"use client";

import { useRef, useState } from "react";
import { useText } from "@/lib/i18n";

/** The film that shows how a session works, in Amharic on the Amharic site. */
export function LandingVideo() {
  const { t, language } = useText();
  const file = language === "am" ? "story-am" : "story-en";
  return (
    <section id="video" aria-labelledby="video-title" className="bg-surface pb-12 pt-10 sm:pb-16 sm:pt-14">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-6">
        <h2
          id="video-title"
          className="mb-6 text-center font-brand text-[24px] font-semibold leading-8 text-on-surface sm:text-[30px] sm:leading-10"
        >
          {t("landing.videoTitle")}
        </h2>
        <Player key={file} src={`/video/${file}.mp4`} poster={`/video/${file}.jpg`} />
      </div>
    </section>
  );
}

function Player({ src, poster }: { src: string; poster: string }) {
  const { t } = useText();
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  return (
    <div className="relative aspect-video overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest sm:rounded-xl">
      {/* Nothing but the picture is downloaded until someone presses play. */}
      <video
        ref={video}
        src={src}
        poster={poster}
        preload="none"
        playsInline
        controls={started}
        onPlay={() => setStarted(true)}
        aria-label={t("landing.videoTitle")}
        className="h-full w-full"
      />
      {!started && (
        <button
          type="button"
          aria-label={t("landing.videoPlay")}
          onClick={() => {
            setStarted(true);
            void video.current?.play().catch(() => setStarted(false));
          }}
          className="group absolute inset-0 flex items-center justify-center cursor-pointer focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-primary"
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-container text-on-primary-container shadow-md transition-colors duration-state-change group-hover:bg-primary sm:h-20 sm:w-20">
            <span
              className="material-symbols-outlined text-[36px]! sm:text-[44px]!"
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              play_arrow
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
