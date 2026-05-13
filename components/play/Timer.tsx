"use client";

import { useEffect, useState } from "react";

const ROUND_MS = 10_000;

export function Timer({
  startedAt,
  onExpire,
}: {
  startedAt: string | null;
  onExpire?: () => void;
}) {
  const [remaining, setRemaining] = useState<number>(ROUND_MS);

  useEffect(() => {
    if (!startedAt) return;
    const start = new Date(startedAt).getTime();
    const tick = () => {
      const r = Math.max(0, ROUND_MS - (Date.now() - start));
      setRemaining(r);
      if (r <= 0) onExpire?.();
    };
    tick();
    const interval = setInterval(tick, 100);
    return () => clearInterval(interval);
  }, [startedAt, onExpire]);

  const seconds = Math.ceil(remaining / 1000);
  const pct = Math.max(0, Math.min(100, (remaining / ROUND_MS) * 100));

  return (
    <div className="flex flex-col gap-1">
      <div className="h-1.5 w-full overflow-hidden rounded bg-(--color-secondary)">
        <div className="h-full bg-(--color-primary) transition-[width] duration-100" style={{ width: `${pct}%` }} />
      </div>
      <div className="text-right font-mono text-sm tabular-nums">{seconds}s</div>
    </div>
  );
}
