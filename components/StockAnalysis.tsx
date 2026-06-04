"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Play, FileText, X, Loader2, Download, Database,
  ChevronUp, ChevronDown, ChevronsUpDown, Search, AlertTriangle,
  Trash2, ChevronRight, TrendingUp, TrendingDown, Minus, RefreshCw,
  BookOpen, ExternalLink, BarChart2,
} from "lucide-react";

const BACKEND = "http://localhost:8080";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Report   { filename: string; ticker: string; created: number; }
interface Snapshot { filename: string; ticker: string; date: string; size_kb: number; created: number; }
interface Performer {
  ticker: string; name: string;
  return_1y: number | null; return_3y: number | null; return_5y: number | null;
}
interface CoverageRow {
  ticker: string; name: string; verdict: string; conviction: number | null;
  bucket: "BUY" | "HOLD" | "SELL" | "UNKNOWN"; grade: string;
  agents: string[]; analyzed_at: string;
}
interface SupportLevels {
  ticker: string; price: number; sma200: number; low52w: number;
  buy_zone: number; discount_pct: number;
}
interface Props { initialTickers?: string[]; onTickersConsumed?: () => void; }
type SortKey = "return_1y" | "return_3y" | "return_5y";

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtRet(v: number | null) {
  if (v === null || v === undefined) return <span className="text-gray-600">—</span>;
  const cls = v >= 0 ? "text-emerald-400" : "text-red-400";
  return <span className={cls}>{v >= 0 ? "+" : ""}{v.toFixed(1)}%</span>;
}

function SortIcon({ col, active, dir }: { col: string; active: string; dir: "asc" | "desc" }) {
  if (col !== active) return <ChevronsUpDown className="h-3 w-3 text-gray-600 inline ml-0.5" />;
  return dir === "desc"
    ? <ChevronDown className="h-3 w-3 text-white inline ml-0.5" />
    : <ChevronUp   className="h-3 w-3 text-white inline ml-0.5" />;
}

// ── Collapsible Section ────────────────────────────────────────────────────────

function CollapsibleSection({
  title, badge, icon, defaultOpen = false, onFirstOpen, children,
}: {
  title: string;
  badge?: React.ReactNode;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  onFirstOpen?: () => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const everOpened = useRef(defaultOpen);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && !everOpened.current) {
      everOpened.current = true;
      onFirstOpen?.();
    }
  }

  return (
    <div className="rounded-xl border border-gray-800 overflow-hidden">
      <button
        onClick={toggle}
        className="w-full flex items-center gap-2.5 px-4 py-3 bg-gray-900 hover:bg-gray-800/70 transition-colors text-left group"
      >
        <ChevronRight className={`h-3.5 w-3.5 text-gray-500 shrink-0 transition-transform duration-150 ${open ? "rotate-90" : ""}`} />
        {icon && <span className="shrink-0">{icon}</span>}
        <span className="text-sm font-semibold text-white flex-1 truncate">{title}</span>
        {badge && <span className="text-xs text-gray-400 shrink-0">{badge}</span>}
      </button>
      {open && <div className="border-t border-gray-800/60">{children}</div>}
    </div>
  );
}

// ── Download Confirm Modal ────────────────────────────────────────────────────

function DownloadConfirmModal({ duplicates, newTickers, onDownloadAll, onSkipDuplicates, onCancel }: {
  duplicates: string[]; newTickers: string[];
  onDownloadAll: () => void; onSkipDuplicates: () => void; onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-700 bg-gray-950 shadow-2xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-yellow-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-white">Already Downloaded</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              {duplicates.length === 1 ? `${duplicates[0]} already has a snapshot.`
                : `${duplicates.length} tickers already have snapshots.`}
            </p>
          </div>
          <button onClick={onCancel} className="ml-auto text-gray-600 hover:text-gray-300 transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
          {duplicates.map(t => (
            <span key={t} className="px-2 py-0.5 rounded bg-yellow-900/30 border border-yellow-700/40 text-yellow-300 text-xs font-mono">{t}</span>
          ))}
        </div>
        {newTickers.length > 0 && (
          <p className="text-xs text-gray-500">
            New tickers: <span className="text-emerald-400">{newTickers.join(", ")}</span>
          </p>
        )}
        <div className="flex flex-col gap-2 pt-1">
          <button onClick={onDownloadAll} className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-semibold transition-colors">
            Download all ({duplicates.length + newTickers.length})
          </button>
          {newTickers.length > 0 && (
            <button onClick={onSkipDuplicates} className="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-sm font-semibold transition-colors">
              Skip duplicates — download {newTickers.length} new
            </button>
          )}
          <button onClick={onCancel} className="w-full py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm transition-colors">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Reports Table ─────────────────────────────────────────────────────────────

function ReportsTable({ reports, onDeleted }: { reports: Report[]; onDeleted: () => void }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<Set<string>>(new Set());

  const grouped = useMemo(() => {
    const map = new Map<string, Report[]>();
    for (const r of reports) {
      const arr = map.get(r.ticker) ?? [];
      arr.push(r);
      map.set(r.ticker, arr);
    }
    return Array.from(map.entries()).sort((a, b) =>
      Math.max(...b[1].map(r => r.created)) - Math.max(...a[1].map(r => r.created))
    );
  }, [reports]);

  function toggle(ticker: string) {
    setExpanded(prev => { const s = new Set(prev); s.has(ticker) ? s.delete(ticker) : s.add(ticker); return s; });
  }

  async function deleteFile(filename: string) {
    setDeleting(prev => new Set(prev).add(filename));
    try { await fetch(`${BACKEND}/reports/${filename}`, { method: "DELETE" }); onDeleted(); }
    finally { setDeleting(prev => { const s = new Set(prev); s.delete(filename); return s; }); }
  }

  async function deleteGroup(rows: Report[]) {
    await Promise.all(rows.map(r => fetch(`${BACKEND}/reports/${r.filename}`, { method: "DELETE" })));
    onDeleted();
  }

  return (
    <div className="overflow-y-auto" style={{ maxHeight: "320px" }}>
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-gray-900 z-10">
          <tr className="border-b border-gray-800 text-xs text-gray-400 uppercase tracking-wider">
            <th className="px-3 py-2 text-left">Ticker</th>
            <th className="px-3 py-2 text-left">File</th>
            <th className="px-3 py-2 text-right">Date</th>
            <th className="px-3 py-2 text-right w-16"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-800/60">
          {grouped.map(([ticker, rows]) => {
            const open = expanded.has(ticker);
            const latest = new Date(Math.max(...rows.map(r => r.created)) * 1000).toLocaleDateString();
            return (
              <React.Fragment key={ticker}>
                <tr className="bg-gray-800/30 hover:bg-gray-800/60 cursor-pointer transition-colors" onClick={() => toggle(ticker)}>
                  <td className="px-3 py-2 font-mono font-bold text-white">
                    <span className="flex items-center gap-1">
                      <ChevronRight className={`h-3.5 w-3.5 text-gray-500 transition-transform ${open ? "rotate-90" : ""}`} />
                      {ticker}
                      <span className="ml-1 text-xs font-normal text-gray-500">×{rows.length}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-500 text-xs italic">{rows.length === 1 ? "1 report" : `${rows.length} reports`}</td>
                  <td className="px-3 py-2 text-right text-gray-500 text-xs">{latest}</td>
                  <td className="px-3 py-2 text-right">
                    <button title="Delete all" onClick={e => { e.stopPropagation(); deleteGroup(rows); }}
                      className="p-1 rounded text-gray-600 hover:text-red-400 hover:bg-red-900/20 transition-colors">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
                {open && rows.map(r => (
                  <tr key={r.filename} className="bg-gray-900/60 hover:bg-gray-800/40 transition-colors">
                    <td className="pl-9 pr-3 py-1.5 text-gray-600 text-xs">↳</td>
                    <td className="px-3 py-1.5">
                      <a href={`${BACKEND}/reports/${r.filename}`} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-red-400 hover:text-red-300 transition-colors">
                        <FileText className="h-3.5 w-3.5 shrink-0" />
                        <span className="text-gray-300 text-xs truncate max-w-[220px]">{r.filename}</span>
                      </a>
                    </td>
                    <td className="px-3 py-1.5 text-right text-gray-500 text-xs">{new Date(r.created * 1000).toLocaleDateString()}</td>
                    <td className="px-3 py-1.5 text-right">
                      <button disabled={deleting.has(r.filename)} onClick={() => deleteFile(r.filename)}
                        className="p-1 rounded text-gray-600 hover:text-red-400 hover:bg-red-900/20 transition-colors disabled:opacity-40">
                        {deleting.has(r.filename) ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </button>
                    </td>
                  </tr>
                ))}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── Snapshots Table ───────────────────────────────────────────────────────────

function SnapshotsTable({ snapshots, onDeleted }: { snapshots: Snapshot[]; onDeleted: () => void }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<Set<string>>(new Set());

  const grouped = useMemo(() => {
    const map = new Map<string, Snapshot[]>();
    for (const s of snapshots) {
      const arr = map.get(s.ticker) ?? [];
      arr.push(s);
      map.set(s.ticker, arr);
    }
    return Array.from(map.entries()).sort((a, b) =>
      Math.max(...b[1].map(s => s.created)) - Math.max(...a[1].map(s => s.created))
    );
  }, [snapshots]);

  function toggle(ticker: string) {
    setExpanded(prev => { const s = new Set(prev); s.has(ticker) ? s.delete(ticker) : s.add(ticker); return s; });
  }

  async function deleteFile(filename: string) {
    setDeleting(prev => new Set(prev).add(filename));
    try { await fetch(`${BACKEND}/snapshots/${filename}`, { method: "DELETE" }); onDeleted(); }
    finally { setDeleting(prev => { const s = new Set(prev); s.delete(filename); return s; }); }
  }

  async function deleteGroup(rows: Snapshot[]) {
    await Promise.all(rows.map(s => fetch(`${BACKEND}/snapshots/${s.filename}`, { method: "DELETE" })));
    onDeleted();
  }

  function fmtDate(d: string) {
    return d ? `${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6,8)}` : "—";
  }

  return (
    <div className="overflow-y-auto" style={{ maxHeight: "320px" }}>
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-gray-900 z-10">
          <tr className="border-b border-gray-800 text-xs text-gray-400 uppercase tracking-wider">
            <th className="px-3 py-2 text-left">Ticker</th>
            <th className="px-3 py-2 text-left">Filename</th>
            <th className="px-3 py-2 text-right">Date</th>
            <th className="px-3 py-2 text-right">Size</th>
            <th className="px-3 py-2 text-right w-16"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-800/60">
          {grouped.map(([ticker, rows]) => {
            const open = expanded.has(ticker);
            const latest = rows.reduce((best, s) => s.created > best.created ? s : best, rows[0]);
            return (
              <React.Fragment key={ticker}>
                <tr className="bg-gray-800/30 hover:bg-gray-800/60 cursor-pointer transition-colors" onClick={() => toggle(ticker)}>
                  <td className="px-3 py-2 font-mono font-bold text-white">
                    <span className="flex items-center gap-1">
                      <ChevronRight className={`h-3.5 w-3.5 text-gray-500 transition-transform ${open ? "rotate-90" : ""}`} />
                      {ticker}
                      <span className="ml-1 text-xs font-normal text-gray-500">×{rows.length}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-500 text-xs italic">{rows.length === 1 ? "1 snapshot" : `${rows.length} snapshots`}</td>
                  <td className="px-3 py-2 text-right text-gray-500 text-xs">{fmtDate(latest.date)}</td>
                  <td className="px-3 py-2 text-right text-gray-500 text-xs">{rows.reduce((s, r) => s + r.size_kb, 0).toFixed(0)} KB</td>
                  <td className="px-3 py-2 text-right">
                    <button title="Delete all" onClick={e => { e.stopPropagation(); deleteGroup(rows); }}
                      className="p-1 rounded text-gray-600 hover:text-red-400 hover:bg-red-900/20 transition-colors">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
                {open && rows.map(s => (
                  <tr key={s.filename} className="bg-gray-900/60 hover:bg-gray-800/40 transition-colors">
                    <td className="pl-9 pr-3 py-1.5 text-gray-600 text-xs">↳</td>
                    <td className="px-3 py-1.5">
                      <div className="flex items-center gap-1.5">
                        <Database className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        <span className="text-gray-400 text-xs truncate max-w-[200px]">{s.filename}</span>
                      </div>
                    </td>
                    <td className="px-3 py-1.5 text-right text-gray-500 text-xs">{fmtDate(s.date)}</td>
                    <td className="px-3 py-1.5 text-right text-gray-500 text-xs">{s.size_kb} KB</td>
                    <td className="px-3 py-1.5 text-right">
                      <button disabled={deleting.has(s.filename)} onClick={() => deleteFile(s.filename)}
                        className="p-1 rounded text-gray-600 hover:text-red-400 hover:bg-red-900/20 transition-colors disabled:opacity-40">
                        {deleting.has(s.filename) ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </button>
                    </td>
                  </tr>
                ))}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── Coverage ──────────────────────────────────────────────────────────────────

const BUCKET_STYLES = {
  BUY:     { border: "border-l-emerald-500", bg: "bg-emerald-500/5",  badge: "bg-emerald-900/40 text-emerald-300 border-emerald-700/40" },
  HOLD:    { border: "border-l-amber-500",   bg: "bg-amber-500/5",    badge: "bg-amber-900/40 text-amber-300 border-amber-700/40" },
  SELL:    { border: "border-l-red-500",     bg: "bg-red-500/5",      badge: "bg-red-900/40 text-red-300 border-red-700/40" },
  UNKNOWN: { border: "border-l-gray-600",    bg: "bg-gray-800/30",    badge: "bg-gray-800 text-gray-400 border-gray-700" },
};

function ConvictionStars({ n }: { n: number | null }) {
  if (n === null) return <span className="text-gray-600 text-xs">—</span>;
  return (
    <span className="text-amber-400 tracking-tight text-xs">
      {"★".repeat(n)}<span className="text-gray-700">{"★".repeat(5 - n)}</span>
    </span>
  );
}

function DipBuyPanel({ ticker }: { ticker: string }) {
  const [data, setData] = useState<SupportLevels | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${BACKEND}/stock/support/${ticker}`)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then(setData).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, [ticker]);

  if (loading) return (
    <div className="flex items-center gap-2 py-3 px-4 text-xs text-gray-500">
      <Loader2 className="h-3 w-3 animate-spin" /> Loading support levels…
    </div>
  );
  if (error || !data) return <div className="py-3 px-4 text-xs text-red-400">Could not fetch price data.</div>;

  return (
    <div className="grid grid-cols-4 gap-3 px-4 py-3 bg-gray-950/60">
      {[
        { label: "Current Price", value: `$${data.price.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, accent: false },
        { label: "200-Day SMA",   value: `$${data.sma200.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, sub: "key support", accent: false },
        { label: "52-Week Low",   value: `$${data.low52w.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, sub: "floor", accent: false },
        { label: "Suggested Buy Below", value: `$${data.buy_zone.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
          sub: `${data.discount_pct > 0 ? "+" : ""}${data.discount_pct}% from now`, accent: true },
      ].map(m => (
        <div key={m.label} className="rounded-lg bg-gray-900 border border-gray-800 px-3 py-2">
          <div className="text-xs text-gray-500 mb-0.5">{m.label}</div>
          <div className={`text-sm font-bold ${m.accent ? "text-amber-300" : "text-white"}`}>{m.value}</div>
          {"sub" in m && m.sub && <div className="text-xs text-gray-600 mt-0.5">{m.sub}</div>}
        </div>
      ))}
      <div className="col-span-4 text-xs text-gray-600">
        Buy zone = lower of (200d SMA, 10% pullback), floored at 52-week low +5%
      </div>
    </div>
  );
}

function CoverageContent() {
  const [rows,     setRows]     = useState<CoverageRow[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState<string | null>(null);
  const [search,   setSearch]   = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  function load() {
    setLoading(true); setError(null);
    fetch(`${BACKEND}/stock/coverage`)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then(setRows).catch(e => setError(e.message)).finally(() => setLoading(false));
  }
  useEffect(() => { load(); }, []);

  function toggle(ticker: string) {
    setExpanded(prev => { const s = new Set(prev); s.has(ticker) ? s.delete(ticker) : s.add(ticker); return s; });
  }

  const filtered = useMemo(() => {
    const q = search.trim().toUpperCase();
    return q ? rows.filter(r => r.ticker.includes(q) || r.name.toUpperCase().includes(q)) : rows;
  }, [rows, search]);

  const buckets: Record<string, CoverageRow[]> = { BUY: [], HOLD: [], SELL: [], UNKNOWN: [] };
  filtered.filter(r => r.bucket !== "UNKNOWN").forEach(r => buckets[r.bucket].push(r));

  if (loading) return <div className="flex items-center gap-2 p-4 text-xs text-gray-500"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading…</div>;
  if (error)   return <div className="p-4 text-xs text-red-400">{error}</div>;
  if (!rows.length) return <div className="p-4 text-xs text-gray-500">No analyzed stocks yet. Run agents and save to History.</div>;

  return (
    <div>
      {/* filter + refresh bar */}
      <div className="flex items-center gap-2 px-4 py-2 border-b border-gray-800/60 bg-gray-950/40">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-gray-500 pointer-events-none" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Filter ticker or company…"
            className="pl-7 pr-2 py-1 w-full rounded bg-gray-800 border border-gray-700 text-white text-xs focus:outline-none focus:border-blue-500" />
        </div>
        <button onClick={load} title="Refresh" className="p-1.5 rounded text-gray-500 hover:text-white hover:bg-gray-700 transition-colors">
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* rows grouped by bucket */}
      <div className="divide-y divide-gray-800/40">
        {(["BUY", "HOLD", "SELL"] as const).map(bucket => {
          const brows = buckets[bucket];
          if (!brows.length) return null;
          const st = BUCKET_STYLES[bucket];
          const Icon = bucket === "BUY" ? TrendingUp : bucket === "SELL" ? TrendingDown : Minus;
          const label = bucket === "SELL" ? "SELL / AVOID" : bucket;
          const colour = bucket === "BUY" ? "text-emerald-400" : bucket === "SELL" ? "text-red-400" : "text-amber-400";
          return (
            <div key={bucket}>
              <div className={`px-4 py-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500 bg-gray-900/40`}>
                <Icon className={`h-3.5 w-3.5 ${colour} shrink-0`} />
                <span className={colour}>{label}</span>
                <span className="font-normal text-gray-600">({brows.length})</span>
              </div>
              {brows.map(r => (
                <div key={r.ticker}>
                  <div
                    className={`flex items-center gap-3 px-4 py-2.5 border-l-2 ${st.border} ${st.bg} ${r.bucket === "HOLD" ? "cursor-pointer hover:bg-gray-800/40" : ""} transition-colors`}
                    onClick={() => r.bucket === "HOLD" && toggle(r.ticker)}
                  >
                    <span className="font-mono font-bold text-white text-sm w-16 shrink-0">{r.ticker}</span>
                    <span className="text-gray-400 text-xs truncate flex-1 min-w-0">{r.name}</span>
                    <ConvictionStars n={r.conviction} />
                    <span className={`px-2 py-0.5 rounded-full border text-xs font-semibold ${st.badge}`}>{r.verdict}</span>
                    <span className="text-xs font-bold text-gray-300 w-6 text-center shrink-0">{r.grade !== "—" ? r.grade : ""}</span>
                    <span className="text-xs text-gray-600 whitespace-nowrap shrink-0 hidden sm:block">{r.analyzed_at}</span>
                    {r.bucket === "HOLD" && <ChevronRight className={`h-3.5 w-3.5 text-gray-500 shrink-0 transition-transform ${expanded.has(r.ticker) ? "rotate-90" : ""}`} />}
                  </div>
                  {r.bucket === "HOLD" && expanded.has(r.ticker) && <DipBuyPanel ticker={r.ticker} />}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Top Performers Content ────────────────────────────────────────────────────

function TopPerformersContent({
  perfs, loading, error, selected, onToggle, onToggleAll, filter, onFilter, sortKey, sortDir, onSort,
}: {
  perfs: Performer[]; loading: boolean; error: string | null;
  selected: Set<string>; onToggle: (t: string) => void; onToggleAll: () => void;
  filter: string; onFilter: (v: string) => void;
  sortKey: SortKey; sortDir: "asc" | "desc"; onSort: (k: SortKey) => void;
}) {
  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase();
    let rows = perfs.filter(p => !q || p.ticker.toLowerCase().includes(q) || p.name.toLowerCase().includes(q));
    return [...rows].sort((a, b) => {
      const av = a[sortKey] ?? -Infinity, bv = b[sortKey] ?? -Infinity;
      return sortDir === "desc" ? bv - av : av - bv;
    }).slice(0, 100);
  }, [perfs, sortKey, sortDir, filter]);

  const allSel = visible.length > 0 && visible.every(p => selected.has(p.ticker));

  return (
    <div>
      {/* table toolbar */}
      <div className="flex items-center gap-2 px-4 py-2 border-b border-gray-800/60 bg-gray-950/40 text-xs text-gray-500">
        <span className="flex-1">Data from Yahoo Finance · click column to sort · check rows to run or download</span>
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-gray-500 pointer-events-none" />
          <input value={filter} onChange={e => onFilter(e.target.value)} placeholder="Filter…"
            className="pl-7 pr-2 py-1 rounded bg-gray-800 border border-gray-700 text-white text-xs w-28 focus:outline-none focus:border-blue-500" />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-gray-500 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Fetching S&P 500 price history… (~20 s first load)
        </div>
      ) : error ? (
        <div className="flex flex-col items-center py-12 gap-2 text-sm">
          <span className="text-red-400">No data available</span>
          <span className="text-gray-600 text-xs max-w-md text-center">{error}</span>
        </div>
      ) : (
        <div className="overflow-y-auto" style={{ maxHeight: "420px" }}>
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-gray-900 border-b border-gray-800">
              <tr className="text-gray-500 uppercase tracking-wider">
                <th className="px-3 py-2 text-left w-8">
                  <input type="checkbox" checked={allSel} onChange={onToggleAll} className="accent-blue-500 cursor-pointer" />
                </th>
                <th className="px-2 py-2 text-left w-6 text-gray-600">#</th>
                <th className="px-2 py-2 text-left w-20">Ticker</th>
                <th className="px-2 py-2 text-left">Company</th>
                {(["return_1y", "return_3y", "return_5y"] as SortKey[]).map(k => (
                  <th key={k} className="px-3 py-2 text-right cursor-pointer hover:text-white select-none"
                    onClick={() => onSort(k)}>
                    {k === "return_1y" ? "1Y" : k === "return_3y" ? "3Y" : "5Y"}
                    <SortIcon col={k} active={sortKey} dir={sortDir} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((p, i) => {
                const sel = selected.has(p.ticker);
                return (
                  <tr key={p.ticker}
                    className={`border-t border-gray-800/50 transition-colors cursor-pointer
                      ${sel ? "bg-blue-900/20" : i % 2 === 0 ? "" : "bg-gray-900/30"} hover:bg-gray-800/60`}
                    onClick={() => onToggle(p.ticker)}>
                    <td className="px-3 py-1.5" onClick={e => e.stopPropagation()}>
                      <input type="checkbox" checked={sel} onChange={() => onToggle(p.ticker)} className="accent-blue-500 cursor-pointer" />
                    </td>
                    <td className="px-2 py-1.5 text-gray-600">{i + 1}</td>
                    <td className="px-2 py-1.5 font-semibold text-white">{p.ticker}</td>
                    <td className="px-2 py-1.5 text-gray-400 max-w-[200px] truncate">{p.name}</td>
                    <td className="px-3 py-1.5 text-right font-mono">{fmtRet(p.return_1y)}</td>
                    <td className="px-3 py-1.5 text-right font-mono">{fmtRet(p.return_3y)}</td>
                    <td className="px-3 py-1.5 text-right font-mono">{fmtRet(p.return_5y)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Analyst Forecast ─────────────────────────────────────────────────────────

interface PriceTarget { mean: number | null; median: number | null; high: number | null; low: number | null; }
interface Ratings { strong_buy: number; buy: number; hold: number; sell: number; strong_sell: number; total: number; sentiment: string; }
interface EstRow { period: string; rev_avg_b: number; rev_low_b: number; rev_high_b: number; eps_avg: number; eps_low: number; eps_high: number; n_rev: number; n_eps: number; }
interface Action { date: string; firm: string; action: string; from_grade: string; to_grade: string; }
interface AnalystForecast { ticker: string; price_target: PriceTarget; ratings: Ratings; estimates: EstRow[]; revisions: { upgrades_90d: number; downgrades_90d: number; recent_actions: Action[] }; }

function AnalystForecastContent({ ticker }: { ticker: string }) {
  const [lookup, setLookup] = useState(ticker.toUpperCase());
  const [data,   setData]   = useState<AnalystForecast | null>(null);
  const [loading, setLoading] = useState(false);
  const [error,  setError]  = useState<string | null>(null);

  function fetch_forecast(t: string) {
    if (!t.trim()) return;
    setLoading(true); setError(null); setData(null);
    fetch(`${BACKEND}/stock/analyst-forecast/${t.trim().toUpperCase()}`)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then(setData)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }

  const pt = data?.price_target;
  const rt = data?.ratings;
  const sentimentColor = rt?.sentiment === "Bullish" ? "text-emerald-400" : rt?.sentiment === "Bearish" ? "text-red-400" : "text-amber-400";
  const actionColor = (a: string) => a === "Upgrade" ? "text-emerald-400" : a === "Downgrade" ? "text-red-400" : "text-gray-500";

  return (
    <div className="p-4 space-y-5 text-xs text-gray-300">
      {/* Ticker lookup */}
      <div className="flex gap-2">
        <input
          value={lookup}
          onChange={e => setLookup(e.target.value.toUpperCase())}
          onKeyDown={e => e.key === "Enter" && fetch_forecast(lookup)}
          placeholder="Ticker e.g. TSM"
          className="flex-1 px-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-blue-500"
        />
        <button
          onClick={() => fetch_forecast(lookup)}
          disabled={loading || !lookup.trim()}
          className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-sm font-medium transition-colors"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Look up"}
        </button>
      </div>

      {error && <div className="text-red-400 text-xs">{error}</div>}

      {data && (
        <>
          {/* Price Target */}
          <div>
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Price Target</div>
            {pt?.mean ? (
              <div className="space-y-2">
                {/* Range bar */}
                {pt.low != null && pt.high != null && pt.mean != null && (
                  <div className="relative h-2 rounded-full bg-gray-700 my-3">
                    {(() => {
                      const lo = pt.low!, hi = pt.high!, span = hi - lo || 1;
                      const pct = (v: number) => `${((v - lo) / span * 100).toFixed(1)}%`;
                      return (
                        <>
                          <div className="absolute top-0 bottom-0 bg-blue-600/40 rounded-full" style={{ left: "0%", right: "0%" }} />
                          {pt.median != null && <div className="absolute w-2 h-2 rounded-full bg-gray-400 -translate-y-0 top-0 -translate-x-1/2" style={{ left: pct(pt.median) }} title={`Median $${pt.median}`} />}
                          <div className="absolute w-3 h-3 rounded-full bg-blue-400 -top-0.5 -translate-x-1/2" style={{ left: pct(pt.mean) }} title={`Mean $${pt.mean}`} />
                        </>
                      );
                    })()}
                  </div>
                )}
                <div className="grid grid-cols-4 gap-2">
                  {([["Low", pt.low], ["Median", pt.median], ["Mean", pt.mean], ["High", pt.high]] as [string, number | null][]).map(([lbl, v]) => (
                    <div key={lbl} className="rounded-lg bg-gray-800/60 px-3 py-2 text-center">
                      <div className="text-gray-500 text-xs mb-0.5">{lbl}</div>
                      <div className="text-white font-semibold">{v != null ? `$${v.toLocaleString()}` : "—"}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <span className="text-gray-600">No price target data</span>
            )}
          </div>

          {/* Analyst Ratings */}
          <div>
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
              Analyst Ratings {rt && rt.total > 0 && <span className="font-normal text-gray-600 normal-case">— {rt.total} analysts · <span className={sentimentColor}>{rt.sentiment}</span></span>}
            </div>
            {rt && rt.total > 0 ? (
              <div className="space-y-2">
                {/* Stacked bar */}
                <div className="flex h-4 rounded-full overflow-hidden gap-px">
                  {[
                    { n: rt.strong_buy,  color: "bg-emerald-500", label: "Strong Buy" },
                    { n: rt.buy,         color: "bg-emerald-700", label: "Buy" },
                    { n: rt.hold,        color: "bg-amber-500",   label: "Hold" },
                    { n: rt.sell,        color: "bg-red-600",     label: "Sell" },
                    { n: rt.strong_sell, color: "bg-red-800",     label: "Strong Sell" },
                  ].filter(s => s.n > 0).map(s => (
                    <div key={s.label} title={`${s.label}: ${s.n} (${(s.n/rt.total*100).toFixed(0)}%)`}
                      className={`${s.color} transition-all`} style={{ width: `${s.n/rt.total*100}%` }} />
                  ))}
                </div>
                {/* Counts row */}
                <div className="flex gap-3 flex-wrap">
                  {[
                    { label: "Strong Buy", n: rt.strong_buy,  color: "text-emerald-400" },
                    { label: "Buy",        n: rt.buy,         color: "text-emerald-600" },
                    { label: "Hold",       n: rt.hold,        color: "text-amber-400"   },
                    { label: "Sell",       n: rt.sell,        color: "text-red-400"     },
                    { label: "Strong Sell",n: rt.strong_sell, color: "text-red-600"     },
                  ].filter(s => s.n > 0).map(s => (
                    <span key={s.label} className="text-xs">
                      <span className={`font-semibold ${s.color}`}>{s.n}</span>
                      <span className="text-gray-600 ml-1">{s.label}</span>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <span className="text-gray-600">No ratings data</span>
            )}
          </div>

          {/* Forward Estimates */}
          {data.estimates.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Forward Estimates</div>
              <div className="overflow-x-auto rounded-lg border border-gray-800">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-gray-800 text-gray-500 uppercase tracking-wider">
                      <th className="px-3 py-2 text-left">Period</th>
                      <th className="px-3 py-2 text-right">Revenue est.</th>
                      <th className="px-3 py-2 text-right">EPS est.</th>
                      <th className="px-3 py-2 text-right hidden sm:table-cell">Analysts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800/60">
                    {data.estimates.map((e, i) => (
                      <tr key={i} className="hover:bg-gray-800/30 transition-colors">
                        <td className="px-3 py-2 font-mono text-white">{e.period}</td>
                        <td className="px-3 py-2 text-right text-white">
                          ${e.rev_avg_b.toFixed(2)}B
                          {e.rev_low_b > 0 && <span className="text-gray-600 ml-1">(${e.rev_low_b.toFixed(1)}–${e.rev_high_b.toFixed(1)}B)</span>}
                        </td>
                        <td className="px-3 py-2 text-right text-white">
                          ${e.eps_avg.toFixed(2)}
                          {e.eps_low !== 0 && <span className="text-gray-600 ml-1">(${e.eps_low.toFixed(2)}–${e.eps_high.toFixed(2)})</span>}
                        </td>
                        <td className="px-3 py-2 text-right text-gray-500 hidden sm:table-cell">{e.n_eps || e.n_rev || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Estimate Revisions */}
          <div>
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
              Estimate Revisions (90d)
              {data.revisions.upgrades_90d + data.revisions.downgrades_90d > 0 && (
                <span className="font-normal normal-case ml-2">
                  <span className="text-emerald-400">↑ {data.revisions.upgrades_90d} upgrades</span>
                  <span className="text-gray-600 mx-1">·</span>
                  <span className="text-red-400">↓ {data.revisions.downgrades_90d} downgrades</span>
                </span>
              )}
            </div>
            {data.revisions.recent_actions.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border border-gray-800">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-gray-800 text-gray-500 uppercase tracking-wider">
                      <th className="px-3 py-2 text-left">Date</th>
                      <th className="px-3 py-2 text-left">Firm</th>
                      <th className="px-3 py-2 text-left">Action</th>
                      <th className="px-3 py-2 text-left hidden sm:table-cell">From → To</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800/60">
                    {data.revisions.recent_actions.map((a, i) => (
                      <tr key={i} className="hover:bg-gray-800/30 transition-colors">
                        <td className="px-3 py-2 font-mono text-gray-400">{a.date}</td>
                        <td className="px-3 py-2 text-white truncate max-w-[140px]">{a.firm || "—"}</td>
                        <td className={`px-3 py-2 font-semibold ${actionColor(a.action)}`}>{a.action}</td>
                        <td className="px-3 py-2 text-gray-500 hidden sm:table-cell">
                          {a.from_grade && a.to_grade ? `${a.from_grade} → ${a.to_grade}` : a.to_grade || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <span className="text-gray-600">No analyst actions in last 90 days</span>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function StockAnalysis({ initialTickers = [], onTickersConsumed }: Props) {
  // run state
  const [tickers,     setTickers]     = useState(initialTickers.join(" "));
  const [running,     setRunning]     = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [lines,       setLines]       = useState<string[]>([]);
  const [reports,     setReports]     = useState<Report[]>([]);
  const [snapshots,   setSnapshots]   = useState<Snapshot[]>([]);
  const [backendUp,   setBackendUp]   = useState<boolean | null>(null);
  const [dlConfirm,   setDlConfirm]   = useState<{ duplicates: string[]; newTickers: string[] } | null>(null);

  // top performers state — loaded lazily on first open
  const [perfs,        setPerfs]        = useState<Performer[]>([]);
  const [perfsLoading, setPerfsLoading] = useState(false);
  const [perfsError,   setPerfsError]   = useState<string | null>(null);
  const [selected,     setSelected]     = useState<Set<string>>(new Set());
  const [sortKey,      setSortKey]      = useState<SortKey>("return_1y");
  const [sortDir,      setSortDir]      = useState<"desc" | "asc">("desc");
  const [perfFilter,   setPerfFilter]   = useState("");

  const logRef   = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // initial tickers from parent
  useEffect(() => {
    if (initialTickers.length) { setTickers(initialTickers.join(" ")); onTickersConsumed?.(); }
  }, [initialTickers.join(",")]); // eslint-disable-line

  // backend health check
  useEffect(() => {
    fetch("/api/status/stock", { cache: "no-store" })
      .then(r => r.json()).then(d => setBackendUp(d.running)).catch(() => setBackendUp(false));
  }, []);

  // auto-scroll terminal
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, [lines]);

  // data loaders
  async function fetchReports() {
    try { const r = await fetch(`${BACKEND}/reports`); if (r.ok) setReports(await r.json()); } catch {}
  }
  async function fetchSnapshots() {
    try { const r = await fetch(`${BACKEND}/snapshots`); if (r.ok) setSnapshots(await r.json()); } catch {}
  }
  useEffect(() => { fetchReports(); fetchSnapshots(); }, []);

  function loadTopPerformers() {
    if (perfs.length || perfsLoading) return; // already loaded or loading
    setPerfsLoading(true); setPerfsError(null);
    fetch(`${BACKEND}/stock/top-performers`)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((data: Performer[]) => {
        if (!data.length) setPerfsError("No data returned. Yahoo Finance may be unreachable.");
        else setPerfs(data);
      })
      .catch(e => setPerfsError(e.message || "Failed to fetch."))
      .finally(() => setPerfsLoading(false));
  }

  // streaming helper
  async function streamTo(endpoint: string, tickerList: string[], setActive: (v: boolean) => void, onDone: () => void) {
    if (!tickerList.length) return;
    setActive(true); setLines([]);
    abortRef.current = new AbortController();
    try {
      const res = await fetch(`${BACKEND}/${endpoint}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tickers: tickerList }), signal: abortRef.current.signal,
      });
      if (!res.body) throw new Error("No response body");
      const reader = res.body.getReader(); const dec = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        for (const line of dec.decode(value).split("\n")) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();
          if (!payload || payload === "[done]") continue;
          try { const ev = JSON.parse(payload); const text = ev.line ?? ev.text ?? ev.content ?? null; if (text) setLines(p => [...p, text]); }
          catch { setLines(p => [...p, payload]); }
        }
      }
    } catch (e: any) {
      if (e.name !== "AbortError") setLines(p => [...p, `[error] ${e.message}`]);
    } finally { setActive(false); onDone(); }
  }

  function activeTickerList() {
    const fromSelected = Array.from(selected);
    return fromSelected.length ? fromSelected : tickers.toUpperCase().split(/[\s,]+/).filter(Boolean);
  }

  function runAnalysis()  { streamTo("analyze",  activeTickerList(), setRunning,     fetchReports);   }
  function downloadData() {
    const requested = activeTickerList(); if (!requested.length) return;
    const downloaded = new Set(snapshots.map(s => s.ticker.toUpperCase()));
    const duplicates = requested.filter(t => downloaded.has(t.toUpperCase()));
    const newTickers = requested.filter(t => !downloaded.has(t.toUpperCase()));
    if (duplicates.length) setDlConfirm({ duplicates, newTickers });
    else streamTo("download", requested, setDownloading, fetchSnapshots);
  }
  function cancel() { abortRef.current?.abort(); }

  function toggleRow(ticker: string) {
    setSelected(prev => { const s = new Set(prev); s.has(ticker) ? s.delete(ticker) : s.add(ticker); return s; });
  }
  function toggleSort(key: SortKey) {
    if (key === sortKey) setSortDir(d => d === "desc" ? "asc" : "desc");
    else { setSortKey(key); setSortDir("desc"); }
  }

  // ── coverage summary badge (lazy — computed once coverage rows load)
  // pass it as prop to CollapsibleSection for the header pill

  // ── backend down guard
  if (backendUp === false) {
    return (
      <div className="p-6 text-sm text-gray-400 space-y-2">
        <p className="text-red-400 font-medium">⚠ Stock backend is not running.</p>
        <pre className="bg-gray-900 rounded p-3 text-xs text-gray-300">
          cd ~/work/claude-wrapper-project/stock-backend{"\n"}
          uvicorn main:app --port 8080 --reload
        </pre>
      </div>
    );
  }

  const busy = running || downloading;

  return (
    <>
      <div className="flex flex-col h-full min-h-0">

        {/* ── Top bar ────────────────────────────────────────────────────────── */}
        <div className="shrink-0 flex items-center gap-3 px-4 py-2 border-b border-gray-800 bg-gray-950/60">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Stock Analysis</span>
          <div className="flex-1" />
          <a href={`${BACKEND}/how-it-works`} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-blue-400 transition-colors">
            <BookOpen className="h-3.5 w-3.5" />
            How It Works
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        {/* ── Action bar ─────────────────────────────────────────────────────── */}
        <div className="shrink-0 flex gap-2 items-center px-4 py-3 border-b border-gray-800 bg-gray-950/40">
          <div className="flex-1 relative">
            <input
              type="text" value={tickers}
              onChange={e => setTickers(e.target.value)}
              onKeyDown={e => e.key === "Enter" && !busy && runAnalysis()}
              placeholder={selected.size ? `${selected.size} tickers selected from table ↓` : "Enter tickers — e.g. AAPL NVDA MSFT"}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-blue-500 transition-colors"
              disabled={busy}
            />
            {selected.size > 0 && (
              <button onClick={() => setSelected(new Set())}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-blue-400 hover:text-white flex items-center gap-1">
                <X className="h-3 w-3" />{selected.size}
              </button>
            )}
          </div>

          {busy ? (
            <button onClick={cancel}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-700 hover:bg-red-600 text-white text-sm font-medium transition-colors shrink-0">
              <X className="h-4 w-4" /> Cancel
            </button>
          ) : (
            <>
              <button onClick={runAnalysis}
                disabled={!tickers.trim() && selected.size === 0}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-sm font-medium transition-colors shrink-0">
                <Play className="h-4 w-4" /> Run
              </button>
              <button onClick={downloadData}
                disabled={!tickers.trim() && selected.size === 0}
                title="Download FMP data snapshot"
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white text-sm font-medium transition-colors shrink-0">
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">{selected.size > 0 ? `Download ${selected.size}` : "Data"}</span>
              </button>
            </>
          )}
        </div>

        {/* ── Scrollable content ──────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <div className="flex flex-col gap-3 p-4">

            {/* Terminal output */}
            {lines.length > 0 && (
              <div className="rounded-xl border border-gray-800 overflow-hidden">
                <div className="flex items-center gap-2 px-3 py-2 bg-gray-900 border-b border-gray-800">
                  <span className="text-xs font-semibold text-gray-400 flex-1">
                    {busy ? <span className="flex items-center gap-1.5"><Loader2 className="h-3 w-3 animate-spin" />{downloading ? "Downloading…" : "Running analysis…"}</span> : "Output"}
                  </span>
                  <button onClick={() => setLines([])} className="p-1 rounded text-gray-600 hover:text-white transition-colors">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div ref={logRef} className="max-h-48 overflow-y-auto bg-gray-950 px-3 py-2 font-mono text-xs text-green-300 leading-relaxed">
                  {lines.map((line, i) => <div key={i}>{line || " "}</div>)}
                </div>
              </div>
            )}

            {/* Analyst Forecast */}
            <CollapsibleSection
              title="Analyst Forecast"
              icon={<BarChart2 className="h-4 w-4 text-blue-400" />}
            >
              <AnalystForecastContent ticker={tickers.trim().split(/[\s,]+/)[0] || ""} />
            </CollapsibleSection>

            {/* Coverage Summary */}
            <CollapsibleSection title="Coverage Summary" icon={<span className="text-sm">🗂️</span>}>
              <CoverageContent />
            </CollapsibleSection>

            {/* Top Performers */}
            <CollapsibleSection
              title="Top Performers — S&P 500"
              icon={<span className="text-sm">🏆</span>}
              badge={perfs.length ? `${perfs.length} stocks` : undefined}
              onFirstOpen={loadTopPerformers}
            >
              <TopPerformersContent
                perfs={perfs} loading={perfsLoading} error={perfsError}
                selected={selected} onToggle={toggleRow}
                onToggleAll={() => {
                  const visible = perfs.slice(0, 100);
                  const allSel = visible.every(p => selected.has(p.ticker));
                  if (allSel) setSelected(prev => { const s = new Set(prev); visible.forEach(p => s.delete(p.ticker)); return s; });
                  else setSelected(prev => { const s = new Set(prev); visible.forEach(p => s.add(p.ticker)); return s; });
                }}
                filter={perfFilter} onFilter={setPerfFilter}
                sortKey={sortKey} sortDir={sortDir} onSort={toggleSort}
              />
            </CollapsibleSection>

            {/* Reports */}
            {reports.length > 0 && (
              <CollapsibleSection
                title="Generated Reports"
                icon={<FileText className="h-4 w-4 text-red-400" />}
                badge={`${reports.length}`}
              >
                <ReportsTable reports={reports} onDeleted={fetchReports} />
              </CollapsibleSection>
            )}

            {/* Snapshots */}
            {snapshots.length > 0 && (
              <CollapsibleSection
                title="Downloaded Snapshots"
                icon={<Database className="h-4 w-4 text-emerald-400" />}
                badge={`${snapshots.length}`}
              >
                <SnapshotsTable snapshots={snapshots} onDeleted={fetchSnapshots} />
              </CollapsibleSection>
            )}

          </div>
        </div>
      </div>

      {/* Download confirm modal */}
      {dlConfirm && (
        <DownloadConfirmModal
          duplicates={dlConfirm.duplicates} newTickers={dlConfirm.newTickers}
          onDownloadAll={() => { setDlConfirm(null); streamTo("download", [...dlConfirm.duplicates, ...dlConfirm.newTickers], setDownloading, fetchSnapshots); }}
          onSkipDuplicates={() => { setDlConfirm(null); if (dlConfirm.newTickers.length) streamTo("download", dlConfirm.newTickers, setDownloading, fetchSnapshots); }}
          onCancel={() => setDlConfirm(null)}
        />
      )}
    </>
  );
}
