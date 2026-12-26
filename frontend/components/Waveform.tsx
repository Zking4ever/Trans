"use client";

interface WaveformProps {
  variant?: "compact" | "header" | "prominent";
  active?: boolean;
}

const COMPACT_HEIGHTS = [16, 32, 44, 24, 36, 48, 28, 40, 20, 32, 16];
const HEADER_HEIGHTS = [16, 32, 24, 40, 28, 20, 36, 16];
const PROMINENT_HEIGHTS = [
  24, 40, 64, 36, 80, 56, 96, 48, 72, 80, 40, 64, 88, 48, 56, 32, 64, 40, 24,
];

export function Waveform({ variant = "compact", active = true }: WaveformProps) {
  const heights =
    variant === "prominent"
      ? PROMINENT_HEIGHTS
      : variant === "header"
        ? HEADER_HEIGHTS
        : COMPACT_HEIGHTS;

  const barWidth = variant === "prominent" ? "w-2" : "w-1.5";
  const containerClass =
    variant === "prominent"
      ? "flex h-24 w-full items-center justify-center gap-2 py-2"
      : variant === "header"
        ? "flex h-12 items-center gap-1.5 px-3 py-2 rounded-lg bg-primary-tint/60"
        : "flex h-12 items-center justify-center gap-1.5";

  return (
    <div className={containerClass} aria-hidden="true">
      {heights.map((h, idx) => {
        const isPeak = h >= 72 || (variant === "header" && h >= 32);
        const isEdge = variant === "prominent" && (idx === 0 || idx === heights.length - 1);
        const colorClass = isEdge
          ? "bg-primary-tint"
          : isPeak
            ? "bg-primary"
            : "bg-primary-container";

        return (
          <span
            key={idx}
            style={{
              height: `${h}px`,
              animationDelay: `${(idx % 6) * 140}ms`,
            }}
            className={`${barWidth} rounded-full ${colorClass} transition-transform duration-state-change ${
              active ? "animate-wave" : "opacity-60"
            }`}
          />
        );
      })}
    </div>
  );
}
