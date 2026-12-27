"use client";

import { useState } from "react";
import { formatNumber, type OpenSession, plural, type Stats, useAdminData } from "@/lib/admin";
import { DayChart, LanguageChart } from "./Charts";
import { Message } from "./ui";

const PERIODS = [7, 30, 90];

function Tile({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 sm:p-5">
      <p className="font-body text-body-md text-on-surface-variant">{label}</p>
      <p className="mt-1 font-body text-[28px] font-semibold leading-9 text-on-surface">
        {formatNumber(value)}
      </p>
      {note && <p className="mt-1 font-body text-label-sm text-on-surface-variant">{note}</p>}
    </div>
  );
}

export function Overview({ languageName }: { languageName(code: string): string }) {
  const [days, setDays] = useState(30);
  const [utcOffset] = useState(() => -new Date().getTimezoneOffset());
  const { data: stats, error } = useAdminData<Stats>(
    `/stats?days=${days}&utcOffset=${utcOffset}`,
    60_000
  );
  const { data: open } = useAdminData<{ sessions: OpenSession[] }>("/live", 10_000);

  if (!stats) return <Message isError={Boolean(error)}>{error ?? "Loading…"}</Message>;

  const live = (open?.sessions ?? []).filter(({ status }) => status === "live");
  const listening = live.reduce((sum, { listeners }) => sum + listeners, 0);
  const named = (rows: Stats["spoken"]) =>
    rows.map(({ key, count }) => ({ label: languageName(key), count }));
  const { totals, recent } = stats;

  return (
    <div className="flex flex-col gap-5">
      {error && <Message isError>{error}</Message>}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <Tile label="Live now" value={live.length} note={`${plural(listening, "listener")} connected`} />
        <Tile label="Accounts" value={totals.users} note={`${formatNumber(recent.users)} new in ${stats.days} days`} />
        <Tile label="Sessions" value={totals.sessions} note={`${formatNumber(recent.sessions)} in ${stats.days} days`} />
        <Tile label="Listeners" value={totals.listeners} note="Counted once per session" />
        <Tile label="Captions" value={totals.captions} note={plural(totals.translations, "translation")} />
      </div>

      <div role="group" aria-label="Period" className="flex gap-1 self-start rounded-full bg-surface-container-highest p-1">
        {PERIODS.map((period) => (
          <button
            key={period}
            type="button"
            aria-pressed={days === period}
            onClick={() => setDays(period)}
            className={`rounded-full px-4 py-1.5 font-body text-label-lg cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
              days === period
                ? "bg-surface-container-lowest text-on-surface"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {period} days
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <DayChart title="Sessions created" unit="created" days={stats.sessionsPerDay} />
        <DayChart title="New accounts" unit="new" days={stats.usersPerDay} />
        <LanguageChart
          title="Languages spoken by hosts"
          empty="No sessions in this period."
          rows={named(stats.spoken)}
        />
        <LanguageChart
          title="Languages people listened in"
          empty="No listeners in this period."
          rows={named(stats.listened)}
        />
      </div>
    </div>
  );
}
