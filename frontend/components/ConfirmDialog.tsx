"use client";

import { useEffect, useRef } from "react";
import { useText } from "@/lib/i18n";

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  /** For actions that cannot be undone. */
  danger?: boolean;
  busy?: boolean;
  onConfirm(): void;
  onCancel(): void;
}

/** Render it to open it. Escape and Cancel both close it. */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const { title, message, confirmLabel, danger = false, busy = false, onConfirm, onCancel } = props;
  const { t } = useText();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl bg-surface-container-lowest p-6 text-on-surface shadow-md backdrop:bg-black/40"
    >
      <h2 id="confirm-title" className="font-headline text-headline-md">
        {title}
      </h2>
      <p id="confirm-message" className="mt-2 font-body text-body-md text-on-surface-variant">
        {message}
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="rounded-full border border-outline-variant px-5 py-2.5 font-body text-label-lg transition-colors duration-state-change hover:bg-surface-container-low cursor-pointer"
        >
          {t("common.cancel")}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={`rounded-full px-5 py-2.5 font-body text-label-lg transition-opacity duration-state-change hover:opacity-95 disabled:opacity-60 cursor-pointer ${
            danger ? "bg-error text-on-error" : "bg-primary-container text-on-primary-container"
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
