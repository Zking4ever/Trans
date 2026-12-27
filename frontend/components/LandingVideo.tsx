"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useText } from "@/lib/i18n";

/**
 * Two films side by side: the short promo, then the story of a session (in Amharic on the Amharic site).
 * The one in view plays by itself without sound. When it ends, the other one slides in.
 */
export function LandingVideo() {
  const { t, language } = useText();
  const story = language === "am" ? "story-am" : "story-en";
  const films = [
    { file: "promo", sound: false },
    { file: story, sound: true },
  ];

  const strip = useRef<HTMLDivElement>(null);
  const players = useRef<(HTMLVideoElement | null)[]>([]);
  const [current, setCurrent] = useState(0);
  const [inView, setInView] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  // Null until the visitor presses play or pause: then the device's "reduce motion" setting decides.
  const [stopped, setStopped] = useState<boolean | null>(null);
  // The second film starts loading while the first one is still playing, so that nobody waits for it.
  const [loadNext, setLoadNext] = useState(false);

  useEffect(() => {
    const element = strip.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.4 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const wanted = inView && !(stopped ?? reducedMotion());
    players.current.forEach((video, index) => {
      if (!video) return;
      if (index === current && wanted) {
        // The browser may refuse, for example to save battery. The play button is there for that.
        void video.play().catch(() => {});
        return;
      }
      video.pause();
      if (index !== current) video.currentTime = 0;
    });
  }, [current, inView, stopped, story]);

  const show = useCallback((index: number) => {
    const element = strip.current;
    element?.scrollTo({ left: index * element.clientWidth, behavior: reducedMotion() ? "instant" : "smooth" });
  }, []);

  const toggle = () => {
    const video = players.current[current];
    if (video?.paused) {
      setStopped(false);
      void video.play().catch(() => {});
    } else {
      setStopped(true);
    }
  };

  return (
    <section id="video" aria-labelledby="video-title" className="bg-surface pb-12 pt-10 sm:pb-16 sm:pt-14">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-6">
        <h2
          id="video-title"
          className="mb-6 text-center font-brand text-[24px] font-semibold leading-8 text-on-surface sm:text-[30px] sm:leading-10"
        >
          {t("landing.videoTitle")}
        </h2>

        <div className="relative overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest sm:rounded-xl">
          <div
            ref={strip}
            onScroll={(event) => {
              const { scrollLeft, clientWidth } = event.currentTarget;
              setCurrent(Math.min(films.length - 1, Math.max(0, Math.round(scrollLeft / clientWidth))));
            }}
            className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {films.map(({ file }, index) => (
              <video
                key={file}
                ref={(element) => {
                  players.current[index] = element;
                }}
                poster={`/video/${file}.jpg`}
                preload={index === current || loadNext ? "auto" : "none"}
                muted={muted}
                playsInline
                aria-label={`${t("landing.videoTitle")} (${index + 1}/${films.length})`}
                onClick={toggle}
                onPlay={() => index === current && setPlaying(true)}
                onPause={() => index === current && setPlaying(false)}
                onTimeUpdate={(event) => {
                  const { currentTime, duration } = event.currentTarget;
                  if (!loadNext && currentTime > duration / 2) setLoadNext(true);
                }}
                onEnded={() => show((index + 1) % films.length)}
                className="aspect-video w-full shrink-0 cursor-pointer snap-center snap-always object-cover"
              >
                <source src={`/video/${file}-720.mp4`} type="video/mp4" media="(max-width: 767px)" />
                <source src={`/video/${file}.mp4`} type="video/mp4" />
              </video>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center">
          <div className="col-start-2 flex items-center">
            {films.map(({ file }, index) => (
              <button
                key={file}
                type="button"
                aria-label={t("landing.videoShow", { number: index + 1 })}
                aria-current={index === current}
                onClick={() => show(index)}
                className="group flex h-11 items-center px-1.5 cursor-pointer rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span
                  className={`block h-2.5 rounded-full transition-all duration-state-change ${
                    index === current ? "w-8 bg-primary" : "w-2.5 bg-outline group-hover:bg-on-surface"
                  }`}
                />
              </button>
            ))}
          </div>
          <div className="flex justify-end gap-1">
            {films[current].sound && (
              <RoundButton
                icon={muted ? "volume_off" : "volume_up"}
                label={t(muted ? "landing.videoUnmute" : "landing.videoMute")}
                onClick={() => setMuted(!muted)}
              />
            )}
            <RoundButton
              icon={playing ? "pause" : "play_arrow"}
              label={t(playing ? "landing.videoPause" : "landing.videoPlay")}
              onClick={toggle}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function RoundButton({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex h-11 w-11 items-center justify-center rounded-full text-on-surface cursor-pointer transition-colors duration-state-change hover:bg-surface-container-highest focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">
        {icon}
      </span>
    </button>
  );
}
