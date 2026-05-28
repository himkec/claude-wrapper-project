"use client";

import { useEffect, useState } from "react";

interface Props {
  agentId: string;
}

export default function StatusBadge({ agentId }: Props) {
  const [running, setRunning] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      try {
        const res = await fetch(`/api/status/${agentId}`, { cache: "no-store" });
        const data = await res.json();
        if (!cancelled) setRunning(data.running);
      } catch {
        if (!cancelled) setRunning(false);
      }
    }

    check();
    const id = setInterval(check, 5000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [agentId]);

  if (running === null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-gray-400">
        <span className="h-2 w-2 rounded-full bg-gray-400 animate-pulse" />
        checking
      </span>
    );
  }

  return running ? (
    <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
      <span className="h-2 w-2 rounded-full bg-emerald-400" />
      running
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-xs text-red-400">
      <span className="h-2 w-2 rounded-full bg-red-400" />
      offline
    </span>
  );
}
