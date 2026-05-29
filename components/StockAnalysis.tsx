"use client";

import { useState, useRef, useEffect } from "react";
import { Play, FileText, X, AlertTriangle, Loader2, Download, Database } from "lucide-react";

interface Report {
  filename: string;
  ticker: string;
  created: number;
}

interface Snapshot {
  filename: string;
  ticker: string;
  date: string;
  size_kb: number;
  created: number;
}

interface Props {
  initialTickers?: string[];
  onTickersConsumed?: () => void;
}

export default function StockAnalysis({ initialTickers = [], onTickersConsumed }: Props) {
  const [tickers, setTickers] = useState(initialTickers.join(" "));

  // Apply incoming tickers whenever the parent pushes new ones
  useEffect(() => {
    if (initialTickers.length > 0) {
      setTickers(initialTickers.join(" "));
      onTickersConsumed?.();
    }
  }, [initialTickers.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const [running, setRunning] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [lines, setLines] = useState<string[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [backendUp, setBackendUp] = useState<boolean | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fetch("/api/status/stock", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setBackendUp(d.running))
      .catch(() => setBackendUp(false));
  }, []);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [lines]);

  async function fetchReports() {
    try {
      const res = await fetch("http://localhost:8080/reports");
      if (res.ok) setReports(await res.json());
    } catch {
      // backend not up
    }
  }

  async function fetchSnapshots() {
    try {
      const res = await fetch("http://localhost:8080/snapshots");
      if (res.ok) setSnapshots(await res.json());
    } catch {
      // backend not up
    }
  }

  useEffect(() => {
    if (backendUp) {
      fetchReports();
      fetchSnapshots();
    }
  }, [backendUp]);

  async function streamFromEndpoint(endpoint: string, setActive: (v: boolean) => void, onDone: () => void) {
    const tickerList = tickers.toUpperCase().split(/[\s,]+/).filter(Boolean);
    if (!tickerList.length) return;

    setActive(true);
    setLines([]);
    abortRef.current = new AbortController();

    try {
      const res = await fetch(`http://localhost:8080/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tickers: tickerList }),
        signal: abortRef.current.signal,
      });

      if (!res.body) throw new Error("No response body");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        const newLines = chunk.split("\n").filter((l) => l.startsWith("data: "));
        for (const line of newLines) {
          setLines((prev) => [...prev, line.slice(6)]);
        }
      }
    } catch (e: unknown) {
      if (e instanceof Error && e.name !== "AbortError") {
        setLines((prev) => [...prev, `[error] ${e.message}`]);
      }
    } finally {
      setActive(false);
      onDone();
    }
  }

  function runAnalysis() {
    streamFromEndpoint("analyze", setRunning, fetchReports);
  }

  function downloadData() {
    streamFromEndpoint("download", setDownloading, fetchSnapshots);
  }

  function cancel() {
    abortRef.current?.abort();
  }

  if (backendUp === null) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
      </div>
    );
  }

  if (!backendUp) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-gray-400">
        <AlertTriangle className="h-12 w-12 text-yellow-500" />
        <p className="text-lg font-medium text-white">Stock backend is not running</p>
        <p className="text-sm text-center max-w-md">
          Start it with:
        </p>
        <code className="px-4 py-2 bg-gray-900 rounded text-sm text-green-400 font-mono">
          cd ~/work/claude-wrapper-project/stock-backend && uvicorn main:app --port 8080 --reload
        </code>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full gap-4 p-4">
      {/* Input row */}
      <div className="flex gap-2">
        <input
          type="text"
          value={tickers}
          onChange={(e) => setTickers(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !running && !downloading && runAnalysis()}
          placeholder="AAPL NVDA MSFT  (space or comma separated)"
          className="flex-1 px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-blue-500"
          disabled={running || downloading}
        />
        {running || downloading ? (
          <button
            onClick={cancel}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-700 hover:bg-red-600 text-white text-sm font-medium transition-colors"
          >
            <X className="h-4 w-4" /> Cancel
          </button>
        ) : (
          <>
            <button
              onClick={runAnalysis}
              disabled={!tickers.trim()}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-sm font-medium transition-colors"
            >
              <Play className="h-4 w-4" /> Run
            </button>
            <button
              onClick={downloadData}
              disabled={!tickers.trim()}
              title="Download FMP data snapshot to disk"
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white text-sm font-medium transition-colors"
            >
              <Download className="h-4 w-4" /> Download Data
            </button>
          </>
        )}
      </div>

      {/* Terminal output */}
      {lines.length > 0 && (
        <div
          ref={logRef}
          className="flex-1 min-h-0 overflow-y-auto bg-gray-950 rounded-lg p-3 font-mono text-xs text-green-300 leading-relaxed"
        >
          {lines.map((line, i) => (
            <div key={i}>{line || " "}</div>
          ))}
          {(running || downloading) && (
            <div className="flex items-center gap-2 text-gray-400 mt-1">
              <Loader2 className="h-3 w-3 animate-spin" />
              {downloading ? "downloading data…" : "running…"}
            </div>
          )}
        </div>
      )}

      {/* Reports list */}
      {reports.length > 0 && (
        <div className="shrink-0">
          <p className="text-xs text-gray-400 mb-2 uppercase tracking-wider">Generated Reports</p>
          <div className="flex flex-wrap gap-2">
            {reports.map((r) => (
              <a
                key={r.filename}
                href={`http://localhost:8080/reports/${r.filename}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-sm text-white transition-colors"
              >
                <FileText className="h-3.5 w-3.5 text-red-400" />
                {r.ticker}
                <span className="text-gray-500 text-xs">
                  {new Date(r.created * 1000).toLocaleDateString()}
                </span>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Snapshots list */}
      {snapshots.length > 0 && (
        <div className="shrink-0">
          <p className="text-xs text-gray-400 mb-2 uppercase tracking-wider">Downloaded Snapshots</p>
          <div className="flex flex-wrap gap-2">
            {snapshots.map((s) => (
              <div
                key={s.filename}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-800 text-sm text-white"
              >
                <Database className="h-3.5 w-3.5 text-emerald-400" />
                {s.ticker}
                <span className="text-gray-500 text-xs">
                  {s.date ? `${s.date.slice(0, 4)}-${s.date.slice(4, 6)}-${s.date.slice(6, 8)}` : ""}
                </span>
                <span className="text-gray-600 text-xs">{s.size_kb} KB</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
