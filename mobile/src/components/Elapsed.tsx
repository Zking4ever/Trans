import { useEffect, useState } from "react";
import { colors } from "@/lib/theme";
import { Txt } from "./ui";

const format = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
};

/** How long the session has been running. */
export function Elapsed({ from, until }: { from: number | null; until: number | null }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (from === null || until !== null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [from, until]);
  return (
    <Txt kind="small" color={colors.muted} style={{ fontVariant: ["tabular-nums"] }}>
      {format(from === null ? 0 : (until ?? now ?? from) - from)}
    </Txt>
  );
}
