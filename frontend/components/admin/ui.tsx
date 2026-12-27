"use client";

import { type ReactNode, useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { ApiError } from "@/lib/api";
import { formatNumber } from "@/lib/admin";

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const TONES = {
  plain: "border border-outline-variant text-on-surface hover:bg-surface-container-low",
  danger: "border border-outline-variant text-error hover:bg-error-container",
  strong: "bg-primary-container text-on-primary-container hover:bg-primary",
};

export function AdminButton({
  tone = "plain",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof TONES }) {
  return (
    <button
      type="button"
      {...props}
      className={`whitespace-nowrap rounded-full px-4 py-2 font-body text-label-lg transition-colors duration-state-change cursor-pointer disabled:cursor-default disabled:opacity-50 ${TONES[tone]} ${FOCUS}`}
    />
  );
}

const BADGES = {
  live: "bg-error-container text-on-error-container",
  good: "bg-success-container text-on-success-container",
  warning: "bg-warning-container text-on-warning-container",
  accent: "bg-primary-tint text-on-primary-tint",
  quiet: "bg-surface-container text-on-surface-variant",
};

export function Badge({ tone, children }: { tone: keyof typeof BADGES; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 font-body text-label-sm ${BADGES[tone]}`}
    >
      {tone === "live" && <span className="h-1.5 w-1.5 rounded-full bg-error" />}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: "waiting" | "live" | "ended" }) {
  if (status === "live") return <Badge tone="live">Live</Badge>;
  return status === "waiting" ? (
    <Badge tone="warning">Not started</Badge>
  ) : (
    <Badge tone="quiet">Ended</Badge>
  );
}

export function Message({ children, isError = false }: { children: ReactNode; isError?: boolean }) {
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`rounded-lg px-4 py-3 font-body text-body-md ${
        isError ? "bg-error-container text-on-error-container" : "text-on-surface-variant"
      }`}
    >
      {children}
    </p>
  );
}

/** Rows of people or sessions. Each row is a line on wide screens and a block on phones. */
export function Rows({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-container-lowest">
      {children}
    </ul>
  );
}

export function Row({
  title,
  badges,
  details,
  actions,
}: {
  title: ReactNode;
  badges?: ReactNode;
  details: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between md:gap-6 sm:px-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 font-body text-title-md text-on-surface">
          <span className="min-w-0 break-words">{title}</span>
          {badges}
        </div>
        <div className="mt-1 break-words font-body text-body-md text-on-surface-variant">{details}</div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </li>
  );
}

/** Passes on what is typed once the typing pauses. */
export function Search({ label, onSearch }: { label: string; onSearch(text: string): void }) {
  const [text, setText] = useState("");
  const [sent, setSent] = useState("");
  useEffect(() => {
    if (text === sent) return;
    const timer = window.setTimeout(() => {
      setSent(text);
      onSearch(text);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [text, sent, onSearch]);
  return (
    <label className="flex h-11 w-full min-w-0 items-center gap-2 rounded-full border border-outline bg-surface-container-lowest px-4 focus-within:ring-2 focus-within:ring-primary sm:w-80">
      <span className="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">
        search
      </span>
      <input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={label}
        aria-label={label}
        className="h-full min-w-0 flex-1 bg-transparent font-body text-[16px] text-on-surface placeholder:text-on-surface-variant focus:outline-none"
      />
    </label>
  );
}

export function Pager({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage(page: number): void;
}) {
  if (total <= pageSize && page === 1) return null;
  const first = Math.min((page - 1) * pageSize + 1, total);
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="font-body text-body-md text-on-surface-variant tabular-nums">
        {formatNumber(first)}–{formatNumber(Math.min(page * pageSize, total))} of {formatNumber(total)}
      </p>
      <div className="flex gap-2">
        <AdminButton disabled={page === 1} onClick={() => onPage(page - 1)}>
          Previous
        </AdminButton>
        <AdminButton disabled={page * pageSize >= total} onClick={() => onPage(page + 1)}>
          Next
        </AdminButton>
      </div>
    </div>
  );
}

export interface Action {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  run(): Promise<unknown>;
}

/** Asks before doing something, does it, and refreshes the list. */
export function useAction(onDone: () => void) {
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (!action) return;
    setBusy(true);
    setError(null);
    try {
      await action.run();
    } catch (reason) {
      setError((reason as ApiError).message);
    }
    setBusy(false);
    setAction(null);
    onDone();
  };

  return {
    ask: setAction,
    error,
    dialog: action && (
      <ConfirmDialog
        {...action}
        busy={busy}
        onConfirm={() => void confirm()}
        onCancel={() => setAction(null)}
      />
    ),
  };
}
