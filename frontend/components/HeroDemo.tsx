"use client";

import { type CSSProperties, useState } from "react";

/** Words between asterisks are highlighted in every language. */
const SCENES = [
  {
    label: "Trainer speaks English",
    en: "Today we learn about the *covenant.* God keeps his promise.",
    am: "ዛሬ ስለ *ቃል* *ኪዳን* እንማራለን። እግዚአብሔር የገባውን ቃል ይጠብቃል።",
    om: "Har’a waa’ee *kakuu* baranna. Waaqayyo waadaa isaa ni eega.",
  },
  {
    label: "Trainer answers in English",
    en: "Yes. It is for every people and every language.",
    am: "አዎ። ለሁሉም ሕዝብ እና ለሁሉም ቋንቋ ነው።",
    om: "Eeyyee. Saba hundaaf, afaan hundaaf.",
  },
];

/** Colour of each ring at rest, and as the wave passes, from the inside out. */
const RINGS = [
  ["#0A0A0A", "#16193F"],
  ["#6B6B6B", "#5D5F88"],
  ["#A7A7A7", "#8088B0"],
  ["#D0D0D0", "#A5A9D4"],
  ["#DCDCDC", "#B4B8DE"],
  ["#E2E2E2", "#BABDE2"],
  ["#E8E8E8", "#C4C6E4"],
];

const BARS = [12, 8, 18, 6, 18, 8, 11, 8, 7, 9, 10, 9, 17, 6, 17, 8];

/** The big "R" whose rings send a wave outwards. Same proportions as the logo. */
function Rings({ onWave }: { onWave: () => void }) {
  return (
    <svg
      viewBox="0 -195 195 390"
      fill="none"
      aria-hidden="true"
      className="absolute left-0 top-[63%] h-[780px] -translate-y-1/2 lg:h-[962px]"
    >
      {RINGS.map(([rest, lit], index) => {
        const r = 27.1 + index * 26.5;
        // The inner ring closes into the R; the others stop along its leg.
        const end = index === 0 ? `0 ${r}` : `${r * 0.723} ${r * 0.691}`;
        return (
          <path
            key={rest}
            d={`M0 ${-r}A${r} ${r} 0 0 1 ${end}`}
            strokeWidth="15"
            className="hero-ring"
            style={{ "--rest": rest, "--lit": lit, "--step": index } as CSSProperties}
            // Keeps the captions in step with the wave.
            onAnimationIteration={index === 0 ? onWave : undefined}
          />
        );
      })}
      <path
        d="M0 19.6V34.5L33.5 68.5H52.6L16.6 30.4Z"
        className="hero-leg"
        style={{ "--rest": RINGS[0][0], "--lit": RINGS[0][1], "--step": 0 } as CSSProperties}
      />
    </svg>
  );
}

function Cross({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 100 100" className={`absolute ${className}`} aria-hidden="true">
      {[0, 90, 180, 270].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 50 50)`}>
          <path
            className="fill-on-surface"
            d="M50 0L56 8L59 13L67 15C58 24 55 34 57 43L50 50L43 43C45 34 42 24 33 15L41 13L44 8Z"
          />
          <ellipse className="fill-surface" cx="50" cy="23" rx="2.8" ry="5" />
        </g>
      ))}
      <circle className="fill-surface" cx="50" cy="50" r="4.5" />
    </svg>
  );
}

/** Shows words one after another, as live captions do. */
function Words({ text, delay, highlight }: { text: string; delay: number; highlight: string }) {
  const words = text.split(" ");
  return words.map((word, index) => (
    <span key={index}>
      <span
        className={`hero-word ${word.startsWith("*") ? highlight : ""}`}
        style={{ animationDelay: `${delay + (index / words.length) * 2.4}s` }}
      >
        {word.replaceAll("*", "")}
      </span>{" "}
    </span>
  ));
}

export function HeroDemo({ playing }: { playing: boolean }) {
  const [sceneIndex, setSceneIndex] = useState(0);
  const scene = SCENES[sceneIndex];
  const card =
    "absolute w-[293px] max-w-[84%] rounded-[20px] bg-surface-container-lowest px-4 py-3.5 text-on-surface shadow-[0_16px_40px_rgba(10,10,10,0.08)]";

  return (
    <div
      role="img"
      aria-label="A trainer speaks English while the same words appear in Amharic and Afaan Oromo."
      className="hero-demo relative h-[560px] lg:h-full"
      data-paused={!playing || undefined}
    >
      <Rings onWave={() => setSceneIndex((index) => (index + 1) % SCENES.length)} />
      <Cross className="right-6 top-[10%] h-11 w-11" />
      <Cross className="right-20 top-[18%] h-6 w-6" />

      <div
        key={sceneIndex}
        className="absolute inset-x-0 top-[29%] h-[370px] font-caption text-[17px] font-semibold leading-[23px]"
      >
        <div className={`${card} right-0 top-0 bg-on-surface! text-surface-container-lowest!`}>
          <div className="mb-2 flex items-center justify-between gap-3 text-[12px] font-normal leading-4">
            {scene.label}
            <span className="flex h-5 items-center gap-[2.5px]">
              {BARS.map((height, index) => (
                <span
                  key={index}
                  className="animate-wave w-[2px] rounded-full bg-[#8C90EE]"
                  style={{ height, animationDelay: `${(index % 6) * 140}ms` }}
                />
              ))}
            </span>
          </div>
          <Words text={scene.en} delay={0} highlight="text-[#A9ADFF]" />
        </div>

        <div lang="am" className={`${card} left-0 top-[134px] sm:left-[30%]`}>
          <div className="mb-1.5 text-[12px] font-normal leading-4 text-on-surface-variant">
            አማርኛ
          </div>
          <Words text={scene.am} delay={0.35} highlight="text-primary" />
        </div>

        <div lang="om" className={`${card} right-0 top-[268px] w-[308px]! lg:-right-3`}>
          <div className="mb-1.5 text-[12px] font-normal leading-4 text-on-surface-variant">
            Afaan Oromoo
          </div>
          <Words text={scene.om} delay={0.5} highlight="text-primary" />
        </div>
      </div>
    </div>
  );
}
