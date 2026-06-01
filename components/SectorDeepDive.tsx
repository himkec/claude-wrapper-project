"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Play, X, Loader2, Download, ChevronRight, BarChart2 } from "lucide-react";

const BACKEND = "http://localhost:8080";

const QUICK_PICKS = [
  "AI Infrastructure",
  "Autonomous Vehicles",
  "Quantum Computing",
  "Genomics Platforms",
  "Cybersecurity Stack",
  "Space Infrastructure",
  "Nuclear Energy",
  "EV Supply Chain",
];

interface SectorRow {
  sector: string;
  etf: string;
  "5y": number | null;
  "3y": number | null;
  "1y": number | null;
  ytd: number | null;
}

interface Subsector {
  name: string;
  why: string;
  growth: "Explosive" | "High" | "Moderate" | string;
}

interface Stock {
  ticker: string;
  name: string;
  layer: string;
}

function fmtPct(v: number | null) {
  if (v == null) return <span className="text-gray-600">—</span>;
  const color = v >= 0 ? "text-emerald-400" : "text-red-400";
  return <span className={color}>{v >= 0 ? "+" : ""}{v.toFixed(1)}%</span>;
}

function growthColor(tag: string) {
  if (tag === "Explosive") return "border-red-500/60 text-red-400 bg-red-500/10";
  if (tag === "High") return "border-yellow-500/60 text-yellow-400 bg-yellow-500/10";
  return "border-emerald-500/60 text-emerald-400 bg-emerald-500/10";
}

interface Props {
  onAnalyze?: (tickers: string[]) => void;
}

export default function SectorDeepDive({ onAnalyze }: Props) {
  const [sectorRows, setSectorRows] = useState<SectorRow[]>([]);
  const [rankingLoading, setRankingLoading] = useState(true);

  const [broadSector, setBroadSector] = useState<string | null>(null);
  const [subsectors, setSubsectors] = useState<Subsector[]>([]);
  const [subsLoading, setSubsLoading] = useState(false);

  const [input,           setInput]           = useState("");
  const [forceFresh,      setForceFresh]      = useState(false);
  const [createDashboard, setCreateDashboard] = useState(false);

  const [streaming, setStreaming] = useState(false);
  const [textLines, setTextLines] = useState<string[]>([]);
  const [htmlContent, setHtmlContent] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [researchNotes, setResearchNotes] = useState("");
  const [currentSector, setCurrentSector] = useState("");
  const [selectedTickers, setSelectedTickers] = useState<Set<string>>(new Set());

  const logRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const pendingInputRef = useRef<string | null>(null);

  // Load sector ranking on mount
  useEffect(() => {
    fetch(`${BACKEND}/sector/ranking`)
      .then((r) => r.json())
      .then(setSectorRows)
      .catch(() => {})
      .finally(() => setRankingLoading(false));
  }, []);

  // Auto-scroll terminal
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [textLines]);

  // Create blob URL for iframe when HTML arrives
  useEffect(() => {
    if (!htmlContent) return;
    const blob = new Blob([htmlContent], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [htmlContent]);

  // Apply pending input (from subsector / quick-pick click)
  useEffect(() => {
    if (pendingInputRef.current !== null) {
      setInput(pendingInputRef.current);
      pendingInputRef.current = null;
    }
  });

  // Fetch subsectors when broad sector is selected
  useEffect(() => {
    if (!broadSector) return;
    setSubsectors([]);
    setSubsLoading(true);
    fetch(`${BACKEND}/sector/subsectors?sector=${encodeURIComponent(broadSector)}`)
      .then((r) => r.json())
      .then(setSubsectors)
      .catch(() => {})
      .finally(() => setSubsLoading(false));
  }, [broadSector]);

  const runResearch = useCallback(async (sector: string) => {
    if (!sector.trim() || streaming) return;

    setStreaming(true);
    setTextLines([]);
    setHtmlContent(null);
    setBlobUrl(null);
    setStocks([]);
    setResearchNotes("");
    setSelectedTickers(new Set());
    setCurrentSector(sector);

    abortRef.current = new AbortController();
    let notes = "";

    try {
      const res = await fetch(`${BACKEND}/sector/research`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sector, create_dashboard: createDashboard }),
        signal: abortRef.current.signal,
      });

      if (!res.body) throw new Error("No response body");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const raw = decoder.decode(value);
        for (const line of raw.split("\n")) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6);
          if (payload === '{"type":"done"}') break;

          try {
            const event = JSON.parse(payload);
            if (event.type === "text") {
              notes += event.content;
              setTextLines((prev) => [...prev, event.content]);
            } else if (event.type === "html") {
              setHtmlContent(event.content);
            } else if (event.type === "stocks") {
              setStocks(event.content);
            }
          } catch {
            // skip malformed line
          }
        }
      }
    } catch (e: unknown) {
      if (e instanceof Error && e.name !== "AbortError") {
        setTextLines((prev) => [...prev, `[error] ${e.message}`]);
      }
    } finally {
      setResearchNotes(notes);
      setStreaming(false);
    }
  }, [streaming]);

  function cancel() {
    abortRef.current?.abort();
  }

  function pickSubsector(name: string) {
    pendingInputRef.current = name;
    setInput(name);
  }

  // Group stocks by layer
  const layerMap = new Map<string, Stock[]>();
  for (const s of stocks) {
    const l = s.layer || "Other";
    if (!layerMap.has(l)) layerMap.set(l, []);
    layerMap.get(l)!.push(s);
  }

  return (
    <div className="flex flex-col h-full overflow-y-auto p-4 gap-6">

      {/* ── Sector Ranking ─────────────────────────────────────────────── */}
      <section>
        <h2 className="text-xs text-gray-400 uppercase tracking-wider mb-3">
          🌐 Sector Performance — 5-Year Return Ranking
        </h2>

        {rankingLoading ? (
          <div className="flex items-center gap-2 text-gray-500 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading sector returns…
          </div>
        ) : (
          <div className="rounded-lg border border-gray-800 overflow-hidden">
            {/* Header */}
            <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_80px] gap-2 px-3 py-2 bg-gray-900 text-xs text-gray-500 uppercase tracking-wider">
              <div>Sector</div>
              <div className="text-right">ETF</div>
              <div className="text-right">5Y</div>
              <div className="text-right">3Y</div>
              <div className="text-right">1Y</div>
              <div className="text-right">YTD</div>
              <div />
            </div>

            {sectorRows.map((row, i) => {
              const medals = ["🥇", "🥈", "🥉"];
              const rank = i < 3 ? medals[i] : `#${i + 1}`;
              const bar = Math.min(Math.max(((row["5y"] ?? 0) / 200) * 100, 0), 100);
              const isActive = broadSector === row.sector;

              return (
                <div
                  key={row.etf}
                  className={`grid grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_80px] gap-2 px-3 py-2.5 border-t border-gray-800/60 text-sm items-center transition-colors ${
                    isActive ? "bg-emerald-500/5" : "hover:bg-gray-800/40"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs w-5">{rank}</span>
                      <span className="font-medium text-white">{row.sector}</span>
                    </div>
                    <div className="mt-1 h-0.5 bg-gray-800 rounded w-4/5">
                      <div
                        className={`h-0.5 rounded ${(row["5y"] ?? 0) >= 0 ? "bg-emerald-500" : "bg-red-500"}`}
                        style={{ width: `${bar}%` }}
                      />
                    </div>
                  </div>
                  <div className="text-right text-gray-500 text-xs">{row.etf}</div>
                  <div className="text-right font-semibold">{fmtPct(row["5y"])}</div>
                  <div className="text-right">{fmtPct(row["3y"])}</div>
                  <div className="text-right">{fmtPct(row["1y"])}</div>
                  <div className="text-right">{fmtPct(row.ytd)}</div>
                  <div className="flex justify-end">
                    <button
                      onClick={() => setBroadSector(row.sector)}
                      className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
                        isActive
                          ? "bg-emerald-600 text-white"
                          : "bg-gray-700 hover:bg-gray-600 text-gray-300"
                      }`}
                    >
                      Explore <ChevronRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Subsectors ─────────────────────────────────────────────────── */}
      {broadSector && (
        <section>
          <h2 className="text-xs text-gray-400 uppercase tracking-wider mb-3">
            🔍 Top Subsectors in {broadSector}
          </h2>
          {subsLoading ? (
            <div className="flex items-center gap-2 text-gray-500 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" /> Fetching subsectors…
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {subsectors.map((sub, i) => (
                <button
                  key={i}
                  onClick={() => pickSubsector(sub.name)}
                  title={sub.why}
                  className={`text-left px-3 py-2 rounded-lg border transition-colors hover:bg-gray-800 ${growthColor(sub.growth)}`}
                >
                  <div className="text-xs font-semibold">{sub.name}</div>
                  <div className="text-xs opacity-60 mt-0.5">{sub.growth}</div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── Research input ──────────────────────────────────────────────── */}
      <section className="shrink-0">
        <h2 className="text-xs text-gray-400 uppercase tracking-wider mb-3">
          🔬 Subsector Deep Dive
        </h2>

        <div className="flex gap-2 mb-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !streaming && runResearch(input)}
            placeholder="e.g. AI Infrastructure, Autonomous Vehicles, Quantum Computing…"
            disabled={streaming}
            className="flex-1 px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-emerald-500"
          />
          {streaming ? (
            <button
              onClick={cancel}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-700 hover:bg-red-600 text-white text-sm font-medium transition-colors"
            >
              <X className="h-4 w-4" /> Cancel
            </button>
          ) : (
            <button
              onClick={() => runResearch(input)}
              disabled={!input.trim()}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-medium transition-colors"
            >
              <Play className="h-4 w-4" /> Research
            </button>
          )}
        </div>

        <div className="flex items-center gap-5 mb-3">
          <label className="flex items-center gap-1.5 text-xs text-gray-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={createDashboard}
              onChange={(e) => setCreateDashboard(e.target.checked)}
              className="accent-emerald-500"
            />
            <span>
              Create interactive dashboard
              <span className="text-gray-600 ml-1">(slower — generates HTML viz)</span>
            </span>
          </label>
          <label className="flex items-center gap-1.5 text-xs text-gray-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={forceFresh}
              onChange={(e) => setForceFresh(e.target.checked)}
              className="accent-emerald-500"
            />
            Force fresh research
          </label>
        </div>

        {/* Quick picks */}
        <div className="flex flex-wrap gap-2">
          {QUICK_PICKS.map((p) => (
            <button
              key={p}
              onClick={() => { pickSubsector(p); }}
              className="px-2.5 py-1 rounded-full border border-gray-700 text-gray-400 hover:border-emerald-500/60 hover:text-emerald-400 text-xs transition-colors"
            >
              {p}
            </button>
          ))}
        </div>
      </section>

      {/* ── Streaming terminal ──────────────────────────────────────────── */}
      {textLines.length > 0 && (
        <section>
          <div
            ref={logRef}
            className="h-48 overflow-y-auto bg-gray-950 rounded-lg p-3 font-mono text-xs text-green-300 leading-relaxed whitespace-pre-wrap border border-gray-800"
          >
            {textLines.join("")}
            {streaming && (
              <span className="inline-flex items-center gap-1 text-gray-500 ml-1">
                <Loader2 className="h-3 w-3 animate-spin" />
              </span>
            )}
          </div>
        </section>
      )}

      {/* ── HTML Dashboard ──────────────────────────────────────────────── */}
      {blobUrl && (
        <section>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs text-gray-400 uppercase tracking-wider">
              Interactive Dashboard — {currentSector}
            </h2>
            <div className="flex gap-2">
              {htmlContent && (
                <a
                  href={`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`}
                  download={`${currentSector.replace(/\s+/g, "_").toLowerCase()}_dashboard.html`}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 text-xs text-white transition-colors"
                >
                  <Download className="h-3.5 w-3.5" /> Dashboard
                </a>
              )}
              {researchNotes && (
                <a
                  href={`data:text/markdown;charset=utf-8,${encodeURIComponent(researchNotes)}`}
                  download={`${currentSector.replace(/\s+/g, "_").toLowerCase()}_notes.md`}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 text-xs text-white transition-colors"
                >
                  <Download className="h-3.5 w-3.5" /> Notes
                </a>
              )}
            </div>
          </div>
          <iframe
            src={blobUrl}
            className="w-full rounded-lg border border-gray-800"
            style={{ height: 900 }}
            title={`${currentSector} Dashboard`}
          />
        </section>
      )}

      {/* ── Stocks ─────────────────────────────────────────────────────── */}
      {stocks.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs text-gray-400 uppercase tracking-wider">
              Stocks across the stack ({stocks.length}) — click to select
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSelectedTickers(new Set(stocks.map((s) => s.ticker)))}
                className="text-xs text-gray-400 hover:text-white border border-gray-700 hover:border-gray-500 px-2.5 py-1 rounded transition-colors"
              >
                Select all
              </button>
              {selectedTickers.size > 0 && (
                <>
                  <button
                    onClick={() => setSelectedTickers(new Set())}
                    className="text-xs text-gray-400 hover:text-white border border-gray-700 hover:border-gray-500 px-2.5 py-1 rounded transition-colors"
                  >
                    Clear
                  </button>
                  <button
                    onClick={() => onAnalyze?.(Array.from(selectedTickers))}
                    className="flex items-center gap-2 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors"
                  >
                    <BarChart2 className="h-4 w-4" />
                    Analyze {selectedTickers.size} selected →
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="space-y-4">
            {Array.from(layerMap.entries()).map(([layer, layerStocks]) => (
              <div key={layer}>
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-2">{layer}</div>
                <div className="flex flex-wrap gap-2">
                  {layerStocks.map((s) => {
                    const selected = selectedTickers.has(s.ticker);
                    return (
                      <button
                        key={s.ticker}
                        onClick={() => {
                          setSelectedTickers((prev) => {
                            const next = new Set(prev);
                            selected ? next.delete(s.ticker) : next.add(s.ticker);
                            return next;
                          });
                        }}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm transition-colors ${
                          selected
                            ? "bg-blue-600/20 border-blue-500 text-white"
                            : "bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-500 hover:text-white"
                        }`}
                      >
                        <span className="font-semibold">{s.ticker}</span>
                        <span className="text-xs opacity-60">{s.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {selectedTickers.size > 0 && (
            <p className="mt-3 text-xs text-gray-500">
              <span className="text-blue-400 font-medium">{selectedTickers.size} selected:</span>{" "}
              {Array.from(selectedTickers).join(", ")}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
