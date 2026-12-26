"use client";

import { useEffect, useState } from "react";

function format(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

export function Elapsed({ from, until }: { from: number | null; until: number | null }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (from === null || until !== null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [from, until]);

  return <>{format(from === null ? 0 : (until ?? now ?? from) - from)}</>;
}
