"use client";

import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { useText } from "@/lib/i18n";
import { createStore } from "@/lib/store";

const TEXT_SIZES = [14, 16, 18, 22, 28, 36, 44];
const MIN_HEIGHT = 120;
const HEIGHT_STEP = 24;
/** How close to the end, in pixels, still counts as following the newest words. */
const END_MARGIN = 40;

interface CaptionView {
  /** An index into `TEXT_SIZES`. */
  size: number;
  /** In pixels, or null until this person changes it. */
  height: number | null;
}

const DEFAULT_VIEW: CaptionView = { size: 2, height: null };

/** Remembered on this device and shared by every caption box, so side-by-side boxes match. */
const viewStore = createStore<CaptionView>("redeemed_caption_view", DEFAULT_VIEW, (value) => {
  const { size, height } = value as CaptionView;
  return {
    size: size in TEXT_SIZES ? size : DEFAULT_VIEW.size,
    height: Number.isFinite(height) ? height : null,
  };
});

export function TextSizeButtons() {
  const { t } = useText();
  const view = viewStore.use();
  const button = (step: number, label: string, icon: string) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={!(view.size + step in TEXT_SIZES)}
      onClick={() => viewStore.set({ ...view, size: view.size + step })}
      className="inline-flex h-9 w-10 items-center justify-center rounded-full text-on-surface transition-colors duration-state-change hover:bg-surface-container disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
    >
      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
        {icon}
      </span>
    </button>
  );
  return (
    <div className="inline-flex shrink-0 items-center rounded-full border border-outline-variant bg-surface-container-lowest">
      {button(-1, t("caption.smaller"), "text_decrease")}
      {button(1, t("caption.larger"), "text_increase")}
    </div>
  );
}

/** A scrolling box of captions. It follows the newest words unless the reader scrolls back. */
export function CaptionBox({
  label,
  header,
  footer,
  children,
}: {
  label: string;
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useText();
  const view = viewStore.use();
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; height: number } | null>(null);
  const lastTop = useRef(0);
  const [following, setFollowing] = useState(true);

  /** Any scroll back stops following, however small. Reaching the end starts it again. */
  const isFollowing = (box: HTMLDivElement) => {
    const fromEnd = box.scrollHeight - box.scrollTop - box.clientHeight;
    if (fromEnd <= 2) return true; // Also when smaller text moved the box back by itself.
    if (box.scrollTop < lastTop.current) return false;
    return following || fromEnd < END_MARGIN;
  };

  useLayoutEffect(() => {
    const box = scroller.current!;
    // New words can arrive before the browser reports that the reader scrolled back.
    if (!following || !isFollowing(box)) return;
    box.scrollTop = box.scrollHeight;
    lastTop.current = box.scrollTop;
  });

  const resize = (height: number) => {
    const max = Math.max(MIN_HEIGHT, window.innerHeight * 0.85);
    viewStore.set({ ...view, height: Math.round(Math.min(max, Math.max(MIN_HEIGHT, height))) });
  };

  return (
    <div className="flex min-w-0 flex-col rounded-lg border border-outline-variant bg-surface-container-lowest">
      {header && <div className="border-b border-outline-variant px-4 py-3 sm:px-5">{header}</div>}
      <div className="relative">
        <div
          ref={scroller}
          role="region"
          aria-label={label}
          tabIndex={0}
          onScroll={({ currentTarget: box }) => {
            setFollowing(isFollowing(box));
            lastTop.current = box.scrollTop;
          }}
          style={{ height: view.height ?? undefined, fontSize: TEXT_SIZES[view.size] }}
          className="h-56 max-h-[85vh] overflow-y-auto overscroll-contain px-4 py-4 font-body leading-relaxed text-on-surface wrap-break-word sm:h-80 sm:px-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          {children}
        </div>
        {!following && (
          <button
            type="button"
            aria-label={t("caption.latest")}
            title={t("caption.latest")}
            onClick={() => {
              lastTop.current = 0;
              setFollowing(true);
            }}
            className="absolute bottom-3 right-5 inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary-container text-on-primary-container shadow-md hover:bg-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              arrow_downward
            </span>
          </button>
        )}
      </div>
      {footer && (
        <div className="border-t border-outline-variant px-4 py-2.5 sm:px-5">{footer}</div>
      )}
      {/* CSS `resize` does not work by touch, so the handle is our own. */}
      <div
        role="slider"
        aria-orientation="vertical"
        aria-label={t("caption.height")}
        title={t("caption.height")}
        aria-valuemin={MIN_HEIGHT}
        aria-valuenow={view.height ?? 320}
        tabIndex={0}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { y: event.clientY, height: scroller.current!.offsetHeight };
        }}
        onPointerMove={(event) => {
          if (drag.current) resize(drag.current.height + event.clientY - drag.current.y);
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onKeyDown={(event) => {
          const step = { ArrowDown: HEIGHT_STEP, ArrowUp: -HEIGHT_STEP }[event.key];
          if (!step) return;
          event.preventDefault();
          resize(scroller.current!.offsetHeight + step);
        }}
        className="flex h-6 touch-none cursor-ns-resize items-center justify-center rounded-b-lg border-t border-outline-variant hover:bg-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span className="h-1 w-10 rounded-full bg-outline" />
      </div>
    </div>
  );
}
