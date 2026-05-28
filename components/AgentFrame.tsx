"use client";

import { useState, useEffect } from "react";
import { ExternalLink, RefreshCw, AlertTriangle } from "lucide-react";

interface Props {
  url: string;
  agentId: string;
  agentName: string;
}

export default function AgentFrame({ url, agentId, agentName }: Props) {
  const [running, setRunning] = useState<boolean | null>(null);
  const [key, setKey] = useState(0);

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

  if (running === false) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-gray-400">
        <AlertTriangle className="h-12 w-12 text-yellow-500" />
        <p className="text-lg font-medium text-white">{agentName} is not running</p>
        <p className="text-sm text-center max-w-sm">
          Start the service, then refresh below.
        </p>
        <button
          onClick={() => { setKey((k) => k + 1); setRunning(null); }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-sm text-white transition-colors"
        >
          <RefreshCw className="h-4 w-4" /> Check again
        </button>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-sm text-blue-400 hover:text-blue-300"
        >
          Open in new tab <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    );
  }

  if (running === null) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="h-8 w-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <div className="absolute top-2 right-3 z-10 flex items-center gap-2">
        <button
          onClick={() => setKey((k) => k + 1)}
          title="Reload"
          className="p-1.5 rounded bg-gray-800/80 hover:bg-gray-700 text-gray-300 hover:text-white transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          title="Open in new tab"
          className="p-1.5 rounded bg-gray-800/80 hover:bg-gray-700 text-gray-300 hover:text-white transition-colors"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
      <iframe
        key={key}
        src={url}
        className="h-full w-full border-0"
        title={agentName}
        allow="clipboard-read; clipboard-write"
      />
    </div>
  );
}
