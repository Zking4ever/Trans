import Link from "next/link";

interface VoxLogoProps {
  href?: string;
  size?: "sm" | "lg";
}

export function VoxLogo({ href = "/", size = "sm" }: VoxLogoProps) {
  const iconBox =
    size === "lg"
      ? "h-14 w-14 rounded-md shadow-sm"
      : "h-9 w-9 rounded-sm";
  const iconSize = size === "lg" ? "text-[30px]" : "text-[22px]";
  const textClass =
    size === "lg" ? "text-headline-md" : "text-title-lg";

  const content = (
    <>
      <div
        className={`flex ${iconBox} items-center justify-center bg-primary-container text-on-primary-container`}
      >
        <span
          className={`material-symbols-outlined ${iconSize}`}
          aria-hidden="true"
        >
          graphic_eq
        </span>
      </div>
      <span className={`font-headline ${textClass} text-on-surface`}>
        VoxBridge
      </span>
    </>
  );

  if (!href) {
    return <div className="flex items-center gap-2.5 shrink-0">{content}</div>;
  }

  return (
    <Link
      href={href}
      className="flex items-center gap-3 shrink-0 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
    >
      {content}
    </Link>
  );
}
