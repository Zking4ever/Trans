"use client";

import { type DayCount, formatNumber } from "@/lib/admin";

/** The next round number that leaves whole steps on the axis. */
function axisTop(max: number): number {
  if (max <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 10].map((step) => step * power).find((top) => top >= max)!;
}

const dayLabel = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

function ChartCard({ title, total, children }: { title: string; total?: string; children: React.ReactNode }) {
  return (
    <section
      aria-label={title}
      className="min-w-0 rounded-lg border border-outline-variant bg-surface-container-lowest p-4 sm:p-5"
    >
      <div className="mb-5 flex items-baseline justify-between gap-3">
        <h2 className="font-headline text-title-md text-on-surface">{title}</h2>
        {total && <p className="font-body text-body-md text-on-surface-variant">{total}</p>}
      </div>
      {children}
    </section>
  );
}

function TableView({ head, rows }: { head: [string, string]; rows: [string, number][] }) {
  return (
    <details className="mt-4 font-body text-body-md text-on-surface-variant">
      <summary className="w-fit cursor-pointer rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
        Show as a table
      </summary>
      <div className="mt-2 max-h-56 overflow-y-auto">
        <table className="w-full text-left">
          <thead>
            <tr>
              <th className="py-1 font-medium">{head[0]}</th>
              <th className="py-1 text-right font-medium">{head[1]}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, count]) => (
              <tr key={label} className="border-t border-outline-variant">
                <td className="py-1">{label}</td>
                <td className="py-1 text-right tabular-nums">{formatNumber(count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** One column per day. */
export function DayChart({ title, unit, days }: { title: string; unit: string; days: DayCount[] }) {
  const top = axisTop(Math.max(...days.map(({ count }) => count)));
  const total = days.reduce((sum, { count }) => sum + count, 0);
  const middle = Math.floor((days.length - 1) / 2);
  return (
    <ChartCard title={title} total={`${formatNumber(total)} in ${days.length} days`}>
      <div className="flex gap-2">
        <div className="flex h-40 flex-col justify-between text-right font-body text-label-sm text-on-surface-variant tabular-nums">
          {[top, top / 2, 0].map((tick) => (
            <span key={tick} className="-my-2 leading-4">
              {formatNumber(tick)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-40">
            {["top-0", "top-1/2", "bottom-0"].map((place) => (
              <div key={place} className={`absolute inset-x-0 h-px bg-surface-variant ${place}`} />
            ))}
            <div className="relative flex h-full gap-[2px]">
              {days.map(({ date, count }, index) => (
                <div
                  key={date}
                  className="group relative flex h-full flex-1 items-end justify-center hover:bg-surface-container-low"
                >
                  <div
                    className="w-full max-w-6 rounded-t-[4px] bg-primary"
                    style={{ height: `${(count / top) * 100}%`, minHeight: count ? 2 : 0 }}
                  />
                  <div
                    role="presentation"
                    className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-md bg-inverse-surface px-2.5 py-1.5 font-body text-label-sm text-inverse-on-surface group-hover:block ${
                      index < days.length / 4
                        ? "left-0"
                        : index > (days.length * 3) / 4
                          ? "right-0"
                          : "left-1/2 -translate-x-1/2"
                    }`}
                  >
                    {dayLabel(date)}: {formatNumber(count)} {unit}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 flex justify-between font-body text-label-sm text-on-surface-variant">
            {[0, middle, days.length - 1].map((index) => (
              <span key={index}>{dayLabel(days[index].date)}</span>
            ))}
          </div>
        </div>
      </div>
      <TableView head={["Day", title]} rows={days.map(({ date, count }) => [dayLabel(date), count])} />
    </ChartCard>
  );
}

const MOST_BARS = 6;

/** One bar per language, longest first. The value at the end of each bar replaces an axis. */
export function LanguageChart({
  title,
  empty,
  rows,
}: {
  title: string;
  empty: string;
  rows: { label: string; count: number }[];
}) {
  const shown = rows.slice(0, MOST_BARS);
  const rest = rows.slice(MOST_BARS).reduce((sum, { count }) => sum + count, 0);
  if (rest) shown.push({ label: "Other", count: rest });
  const max = Math.max(1, ...shown.map(({ count }) => count));
  return (
    <ChartCard title={title}>
      {shown.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map(({ label, count }) => (
            <li key={label} className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-3">
              <span className="truncate font-body text-body-md text-on-surface">{label}</span>
              <span className="flex items-center gap-2">
                <span
                  className="h-4 shrink-0 rounded-r-[4px] bg-primary"
                  style={{ width: `calc((100% - 3.5rem) * ${count / max})`, minWidth: 2 }}
                />
                <span className="font-body text-body-md text-on-surface tabular-nums">
                  {formatNumber(count)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}
