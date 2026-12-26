import Link from "next/link";

interface LogoProps {
  href?: string;
  size?: "sm" | "lg";
  /** Shows only the mark on very small screens. */
  compact?: boolean;
}

/** The Redeemed "R". app/icon.svg is the same drawing. */
export function LogoMark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 88 149" className={className} fill="none" aria-hidden="true">
      <g strokeWidth="15">
        <path stroke="#858585" d="M0 7.5A80 80 0 0 1 57.8 142.8" />
        <path stroke="#4F4F4F" d="M0 34A53.5 53.5 0 0 1 38.7 124.5" />
        <path stroke="#0B0B0B" d="M0 60.4A27.1 27.1 0 0 1 0 114.6" />
      </g>
      <path fill="#0B0B0B" d="M0 107.1V122l27 27h19.2L16.6 117.9Z" />
    </svg>
  );
}

export function Logo({ href = "/", size = "sm", compact = false }: LogoProps) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 shrink-0 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
    >
      <LogoMark className={size === "lg" ? "h-14 w-auto" : "h-8 w-auto"} />
      <span
        className={`font-brand font-semibold text-on-surface ${compact ? "max-[439px]:sr-only" : ""} ${
          size === "lg" ? "text-[30px] leading-9" : "text-[20px] leading-6"
        }`}
      >
        Redeemed
      </span>
    </Link>
  );
}
