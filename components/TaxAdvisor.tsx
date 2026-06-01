"use client";

import React, { useState, useRef, useEffect } from "react";
import { Play, Download, Loader2, ChevronDown, ChevronUp, AlertTriangle, Upload, FileDown } from "lucide-react";
import TaxAdvisorGuide from "./TaxAdvisorGuide";
import TaxSimulator    from "./TaxSimulator";
import ProfilePanel    from "./ProfilePanel";
import { listProfiles, upsertProfile, getActiveId, setActiveId, getProfile, newId } from "./profileStorage";
import type { SavedProfile } from "./profileStorage";

const BACKEND = "http://localhost:8080";

const US_STATES = ["AL","AK","AZ","AR","CA","CO","CT","DC","DE","FL","GA","HI","ID","IL","IN",
  "IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY",
  "NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY"];

const INDIA_STATES = ["Andhra Pradesh","Bihar","Delhi","Goa","Gujarat","Haryana","Karnataka",
  "Kerala","Madhya Pradesh","Maharashtra","Punjab","Rajasthan","Tamil Nadu","Telangana",
  "Uttar Pradesh","West Bengal","Other"];

// ── Types ────────────────────────────────────────────────────────────────────

interface FormData {
  age: number; spouse_age: number; dependents: number; filing_status: string;
  h1b_start_year: number; departure_date: string; us_state: string; india_state: string;
  retirement_age: number;
  k401_traditional: number; k401_roth: number; ira_traditional: number; roth_ira: number;
  hsa: number; brokerage_value: number; brokerage_cost_basis: number; brokerage_ltcg_pct: number;
  savings_checking: number;
  us_home_fmv: number; us_home_cost_basis: number; us_home_years_primary: number; us_home_mortgage_balance: number;
  rsu_vested_value: number; espp_value: number; espp_cost_basis: number;
  annual_us_income: number; india_annual_income_inr: number;
  spouse_k401_traditional: number; spouse_k401_roth: number;
  spouse_ira_traditional: number; spouse_roth_ira: number; spouse_hsa: number;
  spouse_brokerage_value: number; spouse_brokerage_cost_basis: number;
  spouse_brokerage_ltcg_pct: number; spouse_annual_us_income: number;
  spouse_rsu_vested_value: number; spouse_espp_value: number; spouse_espp_cost_basis: number;
  plan_529: number; deferred_comp: number; stock_options_value: number; nro_balance: number;
  india_days_last_7_years: number; ss_quarters_earned: number;
  children_us_citizen: number; children_india_citizen: number; roth_contributions_basis: number;
  k401_strategy: string; k401_sepp_split_pct: number;
  usd_inr_rate: number; annual_return_pct: number;
  // Profile metadata
  profile_type: string;        // "individual" | "family"
  primary_name: string;
  spouse_name: string;
  spouse_h1b_start_year: number;
}

const DEFAULT: FormData = {
  age: 38, spouse_age: 35, dependents: 1, filing_status: "mfj",
  h1b_start_year: 2015, departure_date: "2025-06-01", us_state: "CA", india_state: "Karnataka",
  retirement_age: 60,
  k401_traditional: 280000, k401_roth: 0, ira_traditional: 50000, roth_ira: 40000,
  hsa: 15000, brokerage_value: 120000, brokerage_cost_basis: 75000, brokerage_ltcg_pct: 0.80,
  savings_checking: 80000,
  us_home_fmv: 0, us_home_cost_basis: 0, us_home_years_primary: 0, us_home_mortgage_balance: 0,
  rsu_vested_value: 0, espp_value: 0, espp_cost_basis: 0,
  annual_us_income: 180000, india_annual_income_inr: 3000000,
  spouse_k401_traditional: 0, spouse_k401_roth: 0,
  spouse_ira_traditional: 0, spouse_roth_ira: 0, spouse_hsa: 0,
  spouse_brokerage_value: 0, spouse_brokerage_cost_basis: 0,
  spouse_brokerage_ltcg_pct: 0.70, spouse_annual_us_income: 0,
  spouse_rsu_vested_value: 0, spouse_espp_value: 0, spouse_espp_cost_basis: 0,
  plan_529: 0, deferred_comp: 0, stock_options_value: 0, nro_balance: 0,
  india_days_last_7_years: 60, ss_quarters_earned: 0,
  children_us_citizen: 0, children_india_citizen: 0, roth_contributions_basis: 0,
  k401_strategy: "sepp", k401_sepp_split_pct: 0.30,
  usd_inr_rate: 84, annual_return_pct: 7,
  profile_type: "individual", primary_name: "", spouse_name: "", spouse_h1b_start_year: 0,
};

// ── Field metadata for import / export ───────────────────────────────────────

const FIELD_META: Record<keyof FormData, { label: string; type: "int" | "float" | "str" }> = {
  age:                        { label: "Your age",                              type: "int"   },
  spouse_age:                 { label: "Spouse age",                            type: "int"   },
  dependents:                 { label: "Dependents",                            type: "int"   },
  filing_status:              { label: "Filing status (mfj / single)",          type: "str"   },
  h1b_start_year:             { label: "H1B start year",                        type: "int"   },
  departure_date:             { label: "Planned departure (YYYY-MM-DD)",        type: "str"   },
  us_state:                   { label: "US state (2-letter code)",              type: "str"   },
  india_state:                { label: "India state",                           type: "str"   },
  retirement_age:             { label: "Target retirement age",                 type: "int"   },
  k401_traditional:           { label: "401k Traditional ($)",                  type: "float" },
  k401_roth:                  { label: "401k Roth ($)",                         type: "float" },
  ira_traditional:            { label: "IRA Traditional ($)",                   type: "float" },
  roth_ira:                   { label: "Roth IRA ($)",                          type: "float" },
  hsa:                        { label: "HSA ($)",                               type: "float" },
  brokerage_value:            { label: "Brokerage portfolio value ($)",         type: "float" },
  brokerage_cost_basis:       { label: "Brokerage cost basis ($)",              type: "float" },
  brokerage_ltcg_pct:         { label: "Brokerage LTCG % (0–1)",               type: "float" },
  savings_checking:           { label: "Savings + Checking ($)",                type: "float" },
  us_home_fmv:                { label: "Home value / FMV ($)",                  type: "float" },
  us_home_cost_basis:         { label: "Home cost basis ($)",                   type: "float" },
  us_home_years_primary:      { label: "Years as primary residence",            type: "int"   },
  us_home_mortgage_balance:   { label: "Outstanding mortgage balance ($)",      type: "float" },
  rsu_vested_value:           { label: "RSU vested value ($)",                  type: "float" },
  espp_value:                 { label: "ESPP value ($)",                        type: "float" },
  espp_cost_basis:            { label: "ESPP cost basis ($)",                   type: "float" },
  annual_us_income:           { label: "Annual US income - departure year ($)", type: "float" },
  india_annual_income_inr:    { label: "India annual income (₹)",               type: "float" },
  spouse_k401_traditional:    { label: "Spouse 401k Traditional ($)",           type: "float" },
  spouse_k401_roth:           { label: "Spouse 401k Roth ($)",                  type: "float" },
  spouse_ira_traditional:     { label: "Spouse IRA Traditional ($)",            type: "float" },
  spouse_roth_ira:            { label: "Spouse Roth IRA ($)",                   type: "float" },
  spouse_hsa:                 { label: "Spouse HSA ($)",                        type: "float" },
  spouse_brokerage_value:     { label: "Spouse brokerage value ($)",            type: "float" },
  spouse_brokerage_cost_basis:{ label: "Spouse brokerage cost basis ($)",       type: "float" },
  spouse_brokerage_ltcg_pct:  { label: "Spouse brokerage LTCG % (0–1)",        type: "float" },
  spouse_annual_us_income:    { label: "Spouse annual US income ($)",           type: "float" },
  spouse_rsu_vested_value:    { label: "Spouse RSU vested value ($)",           type: "float" },
  spouse_espp_value:          { label: "Spouse ESPP value ($)",                 type: "float" },
  spouse_espp_cost_basis:     { label: "Spouse ESPP cost basis ($)",            type: "float" },
  plan_529:                   { label: "529 plan balance ($)",                  type: "float" },
  deferred_comp:              { label: "Deferred compensation ($)",             type: "float" },
  stock_options_value:        { label: "Stock options value ($)",               type: "float" },
  nro_balance:                { label: "NRO account balance ($)",               type: "float" },
  india_days_last_7_years:    { label: "India days in last 7 years",            type: "int"   },
  ss_quarters_earned:         { label: "Social Security quarters earned",       type: "int"   },
  children_us_citizen:        { label: "US-citizen children (born in US)",      type: "int"   },
  children_india_citizen:     { label: "India-citizen-only children",           type: "int"   },
  roth_contributions_basis:   { label: "Roth IRA total contributions (basis)",  type: "float" },
  k401_strategy:              { label: "401k strategy (sepp/sepp_split/roth_only)", type: "str" },
  k401_sepp_split_pct:        { label: "SEPP IRA split fraction (0.05–0.60)",   type: "float" },
  usd_inr_rate:               { label: "USD/INR exchange rate",                 type: "float" },
  annual_return_pct:          { label: "Annual return % assumed",               type: "float" },
  profile_type:               { label: "Profile type (individual/family)",      type: "str"   },
  primary_name:               { label: "Primary person name",                   type: "str"   },
  spouse_name:                { label: "Spouse name",                           type: "str"   },
  spouse_h1b_start_year:      { label: "Spouse H1B start year",                 type: "int"   },
};

function rowsToForm(rows: { field: unknown; value: unknown }[]): Partial<FormData> {
  const out: Partial<FormData> = {};
  for (const { field, value } of rows) {
    const key = String(field ?? "").trim() as keyof FormData;
    const val = String(value ?? "").trim();
    if (!(key in FIELD_META) || !key) continue;
    const meta = FIELD_META[key];
    if (meta.type === "int")        (out as any)[key] = parseInt(val) || 0;
    else if (meta.type === "float") (out as any)[key] = parseFloat(val) || 0;
    else                            (out as any)[key] = val;
  }
  return out;
}

function parseCSV(text: string): { field: string; value: string }[] {
  return text
    .split(/\r?\n/)
    .slice(1)               // skip header row (field,value,description)
    .filter(l => l.trim())
    .map(l => {
      // Column layout: field , value , description
      // Only col 0 and col 1 matter; description is ignored.
      const parts = l.split(",");
      const unquote = (s: string) => s.trim().replace(/^"|"$/g, "").replace(/""/g, '"');
      return { field: unquote(parts[0] ?? ""), value: unquote(parts[1] ?? "") };
    });
}

function buildTemplateCSV(form: FormData): string {
  const escape = (s: string) => /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  const header = "field,value,description";
  const rows = (Object.entries(FIELD_META) as [keyof FormData, typeof FIELD_META[keyof FormData]][])
    .map(([key, meta]) => [key, String((form as any)[key]), meta.label].map(escape).join(","));
  return [header, ...rows].join("\n");
}

// ── Formatting helpers ────────────────────────────────────────────────────────

function fmtInr(v: number) {
  if (v >= 1e7) return `₹${(v / 1e7).toFixed(2)} Cr`;
  if (v >= 1e5) return `₹${(v / 1e5).toFixed(2)} L`;
  return `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}
function fmtUsd(v: number) {
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  return `$${v.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function Section({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-gray-800 rounded-lg overflow-hidden mb-4">
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 bg-gray-900 text-left text-sm font-semibold text-white hover:bg-gray-800 transition-colors">
        {title}
        {open ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
      </button>
      {open && <div className="p-4 grid grid-cols-2 gap-3">{children}</div>}
    </div>
  );
}

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <label className="block text-xs text-gray-400 mb-1">{label}</label>
      {children}
    </div>
  );
}

function Num({ field, form, setForm, prefix = "$" }: { field: keyof FormData; form: FormData; setForm: (f: FormData) => void; prefix?: string }) {
  return (
    <div className="relative">
      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 text-xs">{prefix}</span>
      <input type="number" value={form[field] as number}
        onChange={e => setForm({ ...form, [field]: parseFloat(e.target.value) || 0 })}
        className="w-full pl-6 pr-2 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500" />
    </div>
  );
}

function Int({ field, form, setForm }: { field: keyof FormData; form: FormData; setForm: (f: FormData) => void }) {
  return (
    <input type="number" value={form[field] as number}
      onChange={e => setForm({ ...form, [field]: parseInt(e.target.value) || 0 })}
      className="w-full px-2.5 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500" />
  );
}

// ── Risk / complexity badge ────────────────────────────────────────────────────

function Badge({ label }: { label: string }) {
  const color = label === "Low" ? "bg-emerald-900/60 text-emerald-300 border-emerald-700"
    : label === "Medium" ? "bg-yellow-900/60 text-yellow-300 border-yellow-700"
    : "bg-red-900/60 text-red-300 border-red-700";
  return <span className={`text-xs px-2 py-0.5 rounded border ${color}`}>{label}</span>;
}

// ── Priority badge ─────────────────────────────────────────────────────────────

function PriorityBadge({ p }: { p: string }) {
  const color = p === "Critical" ? "text-red-400" : p === "Important" ? "text-yellow-400" : "text-emerald-400";
  return <span className={`text-xs font-bold ${color}`}>{p}</span>;
}


// ── Timeline row with expandable breakdown ────────────────────────────────────

function BreakdownPanel({ blocks }: { blocks: any[] }) {
  const colorClass = (c?: string) =>
    c === "green"  ? "text-emerald-400" :
    c === "red"    ? "text-red-400"     :
    c === "orange" ? "text-orange-400"  : "text-gray-300";

  return (
    <div className="flex flex-wrap gap-4 p-4 bg-gray-950 border-t border-gray-800">
      {blocks.map((block: any, bi: number) => (
        <div key={bi} className="flex-1 min-w-[260px] max-w-xs">
          <p className="text-xs font-semibold text-white mb-2 pb-1 border-b border-gray-700">{block.label}</p>
          <table className="w-full text-xs">
            <tbody>
              {block.lines.map((ln: any, li: number) => (
                <tr key={li} className={ln.sep ? "border-t border-gray-700" : ""}>
                  <td className={`py-0.5 pr-2 ${ln.bold ? "font-semibold text-gray-200" : "text-gray-500"}`}>
                    {ln.l}
                    {ln.note && <span className="text-gray-600 ml-1 text-[10px]">({ln.note})</span>}
                  </td>
                  <td className={`py-0.5 text-right whitespace-nowrap font-mono ${ln.bold ? "font-bold " : ""}${colorClass(ln.color)}`}>
                    {ln.v}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {block.note && <p className="text-[10px] text-gray-600 mt-1 italic">{block.note}</p>}
        </div>
      ))}
    </div>
  );
}

function TimelineRows({ rows, usdInr }: { rows: any[]; usdInr: number }) {
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const toggle = (yr: number) =>
    setExpanded(prev => { const s = new Set(prev); s.has(yr) ? s.delete(yr) : s.add(yr); return s; });

  return (
    <>
      {rows.map((y: any, i: number) => {
        const isNri  = y.status.includes("NRI");
        const isRnor = y.status.includes("RNOR");
        const isRet  = y.status.includes("Retirement");
        const rowBg  = isNri  ? "bg-blue-900/10"
                     : isRnor ? "bg-emerald-900/10"
                     : isRet  ? "bg-purple-900/15"
                     : i % 2 === 0 ? "" : "bg-gray-900/30";
        const statusColor = isNri  ? "text-blue-400"
                          : isRnor ? "text-emerald-400"
                          : isRet  ? "text-purple-400"
                          : "text-yellow-400";
        const hasBreakdown = y.breakdown?.length > 0;
        const open = expanded.has(y.year);

        return (
          <React.Fragment key={y.year}>
            <tr className={`border-t border-gray-800/60 ${rowBg}`}>
              <td className="px-3 py-2 font-bold text-white">{y.year}</td>
              <td className={`px-3 py-2 font-semibold text-xs ${statusColor}`}>{y.status}</td>
              <td className="px-3 py-2 text-gray-300 max-w-[220px]">
                {y.actions.slice(0, 2).map((a: string, j: number) => (
                  <div key={j} className="leading-tight mb-0.5 text-gray-400">{a}</div>
                ))}
                {hasBreakdown && (
                  <button onClick={() => toggle(y.year)}
                    className="mt-1 flex items-center gap-1 text-purple-400 hover:text-purple-300 text-[10px] font-medium transition-colors">
                    {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    {open ? "Hide" : "Details"}
                  </button>
                )}
              </td>
              <td className="px-3 py-2 text-right text-gray-300">
                {y.us_withdrawals_usd > 0 ? `$${(y.us_withdrawals_usd/1000).toFixed(0)}k` : "—"}
              </td>
              <td className="px-3 py-2 text-right text-red-400">
                {y.us_tax_usd > 0 ? `$${(y.us_tax_usd/1000).toFixed(0)}k` : "—"}
              </td>
              <td className="px-3 py-2 text-right text-red-400">
                {y.india_tax_inr > 0 ? `₹${(y.india_tax_inr/100000).toFixed(1)}L` : "—"}
              </td>
              <td className="px-3 py-2 text-right font-semibold text-emerald-400">
                {y.net_to_india_inr > 0 ? fmtInr(y.net_to_india_inr) : "—"}
              </td>
              <td className="px-3 py-2 text-right font-bold text-white">
                {fmtInr(y.cumulative_india_inr)}
              </td>
              <td className="px-3 py-2 text-right text-gray-400">
                {y.us_retirement_balance_usd > 0 ? `$${(y.us_retirement_balance_usd/1000).toFixed(0)}k` : "—"}
              </td>
            </tr>
            {open && hasBreakdown && (
              <tr className={rowBg}>
                <td colSpan={9} className="p-0">
                  <BreakdownPanel blocks={y.breakdown} />
                </td>
              </tr>
            )}
          </React.Fragment>
        );
      })}
    </>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function TaxAdvisor() {
  const [form, setForm] = useState<FormData>(DEFAULT);
  const [analyzing, setAnalyzing] = useState(false);
  const [results, setResults] = useState<any>(null);
  const [advisorText, setAdvisorText] = useState("");
  const [advising, setAdvising] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [simOpen,      setSimOpen]      = useState(false);
  const [profileOpen,  setProfileOpen]  = useState(false);
  const [activeProfile, setActiveProfile] = useState<SavedProfile | null>(null);
  const [saveFlash,    setSaveFlash]    = useState(false);
  const [clFilter,     setClFilter]     = useState("All");

  // Load active profile on mount
  React.useEffect(() => {
    const id = getActiveId();
    if (id) {
      const p = getProfile(id);
      if (p) { setActiveProfile(p); setForm(prev => ({ ...prev, ...p.formData })); }
    }
  }, []);
  // Chat state
  const [chatOpen,     setChatOpen]     = useState(false);
  const [chatMessages, setChatMessages] = useState<{role: string; content: string}[]>([]);
  const [chatInput,    setChatInput]    = useState("");
  const [chatting,     setChatting]     = useState(false);

  const advisorRef  = useRef<HTMLDivElement>(null);
  const abortRef    = useRef<AbortController | null>(null);
  const importRef   = useRef<HTMLInputElement>(null);
  const chatEndRef  = useRef<HTMLDivElement>(null);
  const chatAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (advisorRef.current) advisorRef.current.scrollTop = advisorRef.current.scrollHeight;
  }, [advisorText]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, chatting]);

  function downloadTemplate() {
    const csv = buildTemplateCSV(form);
    const blob = new Blob([csv], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = Object.assign(document.createElement("a"), { href: url, download: "tax_profile.csv" });
    a.click();
    URL.revokeObjectURL(url);
  }

  function importFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const rows   = parseCSV(ev.target!.result as string);
        const parsed = rowsToForm(rows);
        if (Object.keys(parsed).length === 0) {
          setImportError("No recognisable fields found. Ensure column A = field name, column B = value.");
          return;
        }
        setForm(prev => ({ ...prev, ...parsed }));
      } catch (err: any) {
        setImportError(`Parse error: ${err.message}`);
      } finally {
        if (importRef.current) importRef.current.value = "";
      }
    };
    reader.readAsText(file);
  }

  async function sendChat() {
    const text = chatInput.trim();
    if (!text || chatting || !results) return;
    const userMsg = { role: "user", content: text };
    const history = [...chatMessages, userMsg];
    setChatMessages(history);
    setChatInput("");
    setChatting(true);
    chatAbortRef.current = new AbortController();
    let reply = "";
    setChatMessages(prev => [...prev, { role: "assistant", content: "" }]);
    try {
      const res = await fetch(`${BACKEND}/tax/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: form, results, messages: history }),
        signal: chatAbortRef.current.signal,
      });
      if (!res.body) throw new Error("No stream");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        for (const line of decoder.decode(value).split("\n")) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6);
          if (payload === '{"type":"done"}') break;
          try { const ev = JSON.parse(payload); if (ev.text) { reply += ev.text; setChatMessages(prev => [...prev.slice(0, -1), { role: "assistant", content: reply }]); } } catch {}
        }
      }
    } catch (e: any) {
      if (e.name !== "AbortError") setChatMessages(prev => [...prev.slice(0, -1), { role: "assistant", content: `Error: ${e.message}` }]);
    } finally {
      setChatting(false);
    }
  }

  async function analyze() {
    setAnalyzing(true);
    setError(null);
    setResults(null);
    setAdvisorText("");
    try {
      const res = await fetch(`${BACKEND}/tax/analyze`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error(await res.text());
      setResults(await res.json());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setAnalyzing(false);
    }
  }

  async function getAdvice() {
    setAdvising(true);
    setAdvisorText("");
    abortRef.current = new AbortController();
    try {
      const res = await fetch(`${BACKEND}/tax/advise`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form), signal: abortRef.current.signal,
      });
      if (!res.body) throw new Error("No stream");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        for (const line of decoder.decode(value).split("\n")) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6);
          if (payload === '{"type":"done"}') break;
          try { const ev = JSON.parse(payload); if (ev.text) setAdvisorText(p => p + ev.text); } catch {}
        }
      }
    } catch (e: any) {
      if (e.name !== "AbortError") setAdvisorText(p => p + `\n[Error: ${e.message}]`);
    } finally {
      setAdvising(false);
    }
  }

  async function exportPdf() {
    setGeneratingPdf(true);
    try {
      const res = await fetch(`${BACKEND}/tax/pdf`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: form, advisor_text: advisorText }),
      });
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href     = url;
      a.download = `tax_plan_${form.departure_date.slice(0,7)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setGeneratingPdf(false);
    }
  }

  return (
    <>
    <div className="flex h-full min-h-0 overflow-hidden" onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && chatOpen) { e.preventDefault(); sendChat(); } }}>

      {/* ── LEFT: Form ─────────────────────────────────────────────────────── */}
      <div className="w-[380px] shrink-0 overflow-y-auto border-r border-gray-800 p-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-2xl">🧾</span>
          <div className="flex-1">
            <h2 className="text-sm font-bold text-white">US → India Tax Advisor</h2>
            <p className="text-xs text-gray-500">H1B relocation planning</p>
          </div>
          <button onClick={() => setProfileOpen(true)}
            className={`flex items-center gap-1 px-2 py-1 rounded text-xs border transition-colors
              ${activeProfile ? "bg-emerald-900/30 text-emerald-300 border-emerald-700" : "bg-gray-800 hover:bg-gray-700 text-gray-300 border-gray-700"}`}>
            {activeProfile
              ? <><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-0.5 inline-block" />{activeProfile.name.slice(0, 18)}{activeProfile.name.length > 18 ? "…" : ""}</>
              : "👤 Profiles"}
          </button>
          {saveFlash && <span className="text-[10px] text-emerald-400 animate-pulse">Saved</span>}
          <button onClick={() => importRef.current?.click()} title="Import CSV"
            className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 transition-colors">
            <Upload className="h-3 w-3" /> Import
          </button>
          <button onClick={downloadTemplate} title="Download CSV template with current values"
            className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 transition-colors">
            <FileDown className="h-3 w-3" /> Template
          </button>
          <button onClick={() => setSimOpen(true)} title="Run interactive simulation"
            className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-purple-900 hover:bg-purple-800 text-purple-300 border border-purple-700 transition-colors">
            🎮 Simulate
          </button>
          <a href="/tax-guide" target="_blank" rel="noopener noreferrer"
            title="Open guide in new tab"
            className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 transition-colors">
            ? Guide
          </a>
          <input ref={importRef} type="file" accept=".csv" className="hidden" onChange={importFile} />
        </div>
        {importError && (
          <div className="mb-2 flex items-start gap-2 p-2 rounded bg-red-900/30 border border-red-700 text-red-300 text-xs">
            <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5" /> {importError}
          </div>
        )}

        <Section title="👤 Personal & Immigration">
          {/* Profile identity badges */}
          {(form.primary_name || form.profile_type === "family") && (
            <div className="col-span-2 flex items-center gap-2 -mt-1 mb-1">
              {form.primary_name && <span className="text-xs px-2 py-0.5 rounded-full bg-blue-900/40 text-blue-300 border border-blue-800">{form.primary_name}</span>}
              {form.profile_type === "family" && form.spouse_name && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-purple-900/40 text-purple-300 border border-purple-800">{form.spouse_name}</span>
              )}
              {form.profile_type === "family" && <span className="text-[10px] text-purple-400">Dual H1B</span>}
            </div>
          )}
          <Field label={form.profile_type === "family" ? `${form.primary_name || "Your"} Age` : "Your Age"}>
            <Int field="age" form={form} setForm={setForm} /></Field>
          <Field label="Spouse Age"><Int field="spouse_age" form={form} setForm={setForm} /></Field>
          <Field label="Dependents"><Int field="dependents" form={form} setForm={setForm} /></Field>
          <Field label="Filing Status">
            <select value={form.filing_status} onChange={e => setForm({ ...form, filing_status: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500">
              <option value="mfj">Married Filing Jointly</option>
              <option value="single">Single</option>
            </select>
          </Field>
          <Field label={form.profile_type === "family" ? `${form.primary_name || "Your"} H1B Start Year` : "H1B Start Year"}>
            <Int field="h1b_start_year" form={form} setForm={setForm} />
          </Field>
          {form.profile_type === "family" && (
            <Field label={`${form.spouse_name || "Spouse"} H1B Start Year`}>
              <Int field="spouse_h1b_start_year" form={form} setForm={setForm} />
            </Field>
          )}
          <Field label="Planned Departure">
            <input type="date" value={form.departure_date} onChange={e => setForm({ ...form, departure_date: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500" />
          </Field>
          <Field label="US State">
            <select value={form.us_state} onChange={e => setForm({ ...form, us_state: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500">
              {US_STATES.map(s => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="India State">
            <select value={form.india_state} onChange={e => setForm({ ...form, india_state: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500">
              {INDIA_STATES.map(s => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Target Retirement Age"><Int field="retirement_age" form={form} setForm={setForm} /></Field>
        </Section>

        <Section title="💰 Retirement Accounts">
          <Field label="401(k) Traditional"><Num field="k401_traditional" form={form} setForm={setForm} /></Field>
          <Field label="401(k) Roth"><Num field="k401_roth" form={form} setForm={setForm} /></Field>
          <Field label="IRA Traditional"><Num field="ira_traditional" form={form} setForm={setForm} /></Field>
          <Field label="Roth IRA"><Num field="roth_ira" form={form} setForm={setForm} /></Field>
          <Field label="HSA"><Num field="hsa" form={form} setForm={setForm} /></Field>
        </Section>

        <Section title="💼 Spouse's Retirement (Dual H1B)" defaultOpen={false}>
          <div className="col-span-2 text-xs text-gray-500 -mt-1 mb-1">Spouse's individual accounts — each 401k runs its own SEPP independently</div>
          <Field label="Spouse 401(k) Traditional"><Num field="spouse_k401_traditional" form={form} setForm={setForm} /></Field>
          <Field label="Spouse 401(k) Roth"><Num field="spouse_k401_roth" form={form} setForm={setForm} /></Field>
          <Field label="Spouse IRA Traditional"><Num field="spouse_ira_traditional" form={form} setForm={setForm} /></Field>
          <Field label="Spouse Roth IRA"><Num field="spouse_roth_ira" form={form} setForm={setForm} /></Field>
          <Field label="Spouse HSA"><Num field="spouse_hsa" form={form} setForm={setForm} /></Field>
          <Field label="Spouse Annual US Income"><Num field="spouse_annual_us_income" form={form} setForm={setForm} /></Field>
        </Section>

        <Section title="📈 Brokerage & Cash">
          <Field label="Total Portfolio Value today"><Num field="brokerage_value" form={form} setForm={setForm} /></Field>
          <Field label="Total Value − Total Profit (what you paid)"><Num field="brokerage_cost_basis" form={form} setForm={setForm} /></Field>
          <Field label="% of profit held > 1 year (long-term)">
            <input type="number" min={0} max={100} value={Math.round(form.brokerage_ltcg_pct * 100)}
              onChange={e => setForm({ ...form, brokerage_ltcg_pct: (parseFloat(e.target.value) || 0) / 100 })}
              className="w-full px-2.5 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500" />
          </Field>
          <Field label="Savings + Checking"><Num field="savings_checking" form={form} setForm={setForm} /></Field>
        </Section>

        <Section title="📈 Spouse's Brokerage" defaultOpen={false}>
          <Field label="Spouse: Total Portfolio Value today"><Num field="spouse_brokerage_value" form={form} setForm={setForm} /></Field>
          <Field label="Spouse: Total Value − Total Profit"><Num field="spouse_brokerage_cost_basis" form={form} setForm={setForm} /></Field>
          <Field label="Spouse: % of profit held > 1 year">
            <input type="number" min={0} max={100} value={Math.round(form.spouse_brokerage_ltcg_pct * 100)}
              onChange={e => setForm({ ...form, spouse_brokerage_ltcg_pct: (parseFloat(e.target.value)||0)/100 })}
              className="w-full px-2.5 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500" />
          </Field>
        </Section>

        <Section title="🎓 Other Accounts" defaultOpen={false}>
          <Field label="529 College Savings"><Num field="plan_529" form={form} setForm={setForm} /></Field>
          <Field label="Deferred Compensation"><Num field="deferred_comp" form={form} setForm={setForm} /></Field>
          <Field label="Stock Options (spread value)"><Num field="stock_options_value" form={form} setForm={setForm} /></Field>
          <Field label="India NRO Balance"><Num field="nro_balance" form={form} setForm={setForm} /></Field>
          <Field label="India visits (days, last 7 yrs)" wide={false}>
            <Int field="india_days_last_7_years" form={form} setForm={setForm} />
          </Field>
          <Field label="SS Quarters Earned">
            <Int field="ss_quarters_earned" form={form} setForm={setForm} />
          </Field>
        </Section>

        <Section title="🏠 Real Estate" defaultOpen={false}>
          <Field label="Home value today (FMV)"><Num field="us_home_fmv" form={form} setForm={setForm} /></Field>
          <Field label="Purchase price + major improvements (Cost Basis)"><Num field="us_home_cost_basis" form={form} setForm={setForm} /></Field>
          <Field label="Outstanding mortgage balance (if any)"><Num field="us_home_mortgage_balance" form={form} setForm={setForm} /></Field>
          <Field label="Years lived as primary residence"><Int field="us_home_years_primary" form={form} setForm={setForm} /></Field>
        </Section>

        <Section title="📦 RSU & ESPP — Your Equity Comp" defaultOpen={false}>
          <div className="col-span-2 text-xs text-gray-500 -mt-1 mb-1">Vested RSUs and ESPP shares you currently hold</div>
          <Field label="Your RSU Vested Value"><Num field="rsu_vested_value" form={form} setForm={setForm} /></Field>
          <Field label="Your ESPP Value"><Num field="espp_value" form={form} setForm={setForm} /></Field>
          <Field label="Your ESPP Cost Basis (what you paid)"><Num field="espp_cost_basis" form={form} setForm={setForm} /></Field>
        </Section>

        <Section title="📦 RSU & ESPP — Spouse's Equity Comp" defaultOpen={false}>
          <div className="col-span-2 text-xs text-gray-500 -mt-1 mb-1">Spouse's vested RSUs and ESPP shares</div>
          <Field label="Spouse RSU Vested Value"><Num field="spouse_rsu_vested_value" form={form} setForm={setForm} /></Field>
          <Field label="Spouse ESPP Value"><Num field="spouse_espp_value" form={form} setForm={setForm} /></Field>
          <Field label="Spouse ESPP Cost Basis (what spouse paid)"><Num field="spouse_espp_cost_basis" form={form} setForm={setForm} /></Field>
        </Section>

        <Section title="👨‍👩‍👧 Children & Family Planning" defaultOpen={false}>
          <div className="col-span-2 text-xs text-gray-500 -mt-1 mb-1">Nationality affects gift planning, 529 eligibility, and inheritance routing.</div>
          <Field label="US-citizen children (born in US)">
            <Int field="children_us_citizen" form={form} setForm={setForm} />
          </Field>
          <Field label="India-citizen-only children">
            <Int field="children_india_citizen" form={form} setForm={setForm} />
          </Field>
          {form.children_us_citizen > 0 && (
            <div className="col-span-2 p-2 rounded bg-emerald-950/40 border border-emerald-800/40 text-xs text-emerald-300">
              ✓ Annual gift exclusion: ${`${(18_000 * form.children_us_citizen).toLocaleString()}`}/yr (${`${(18_000).toLocaleString()}`} × {form.children_us_citizen} US-citizen child{form.children_us_citizen > 1 ? "ren" : ""}) — modelled in the RNOR cashflow.
            </div>
          )}
          {form.children_india_citizen > 0 && (
            <div className="col-span-2 p-2 rounded bg-yellow-950/30 border border-yellow-800/40 text-xs text-yellow-300">
              ⚠ Gifts to Indian-resident children require FEMA compliance (NRO account route). Annual $250k LRS limit applies once you are ROR.
            </div>
          )}
          <Field label="Roth IRA total contributions (principal only)" wide={true}>
            <Num field="roth_contributions_basis" form={form} setForm={setForm} />
          </Field>
          {form.roth_contributions_basis > 0 && (
            <div className="col-span-2 p-2 rounded bg-blue-950/40 border border-blue-800/40 text-xs text-blue-300">
              ℹ Roth contributions (not earnings) are always withdrawable penalty-free and tax-free — this ${form.roth_contributions_basis.toLocaleString()} is accessible before age 59½ at any time.
            </div>
          )}
        </Section>

        <Section title="🔑 401k / IRA Early-Access Strategy" defaultOpen={false}>
          <div className="col-span-2 text-xs text-gray-500 -mt-1 mb-2">Controls how the timeline accesses your traditional 401k/IRA before age 59½.</div>
          <div className="col-span-2">
            {[
              { v: "sepp",       label: "Single SEPP 72(t)",         desc: "One SEPP stream from the full balance. Fixed annual distributions. Breakage risk applies to entire balance." },
              { v: "sepp_split", label: "Split IRA (Recommended)",   desc: "Roll into two IRAs before departure: small SEPP IRA (SEPP from this only) + large Growth IRA (Roth-converted during RNOR). Limits breakage exposure to just the SEPP IRA." },
              { v: "roth_only",  label: "Roth Conversions Only",     desc: "No SEPP. Convert traditional → Roth every RNOR year at the 12% bracket rate. Full traditional balance locked until 59½ (then 25% treaty rate)." },
            ].map(opt => (
              <label key={opt.v} className={`flex gap-3 p-2.5 rounded-lg border cursor-pointer mb-1.5 transition-colors
                ${form.k401_strategy === opt.v ? "border-purple-600 bg-purple-900/20" : "border-gray-700 hover:border-gray-600"}`}>
                <input type="radio" name="k401_strategy" value={opt.v}
                  checked={form.k401_strategy === opt.v}
                  onChange={() => setForm({ ...form, k401_strategy: opt.v })}
                  className="mt-0.5 accent-purple-500" />
                <div>
                  <p className="text-xs font-semibold text-white">{opt.label}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{opt.desc}</p>
                </div>
              </label>
            ))}
          </div>
          {form.k401_strategy === "sepp_split" && (
            <div className="col-span-2 mt-1">
              <label className="block text-xs text-gray-400 mb-1">
                SEPP IRA fraction: <span className="text-white font-medium">{Math.round(form.k401_sepp_split_pct * 100)}%</span>
                <span className="text-gray-600 ml-2">(rest {Math.round((1 - form.k401_sepp_split_pct) * 100)}% → Growth IRA, Roth-converted during RNOR)</span>
              </label>
              <input type="range" min={5} max={60} value={Math.round(form.k401_sepp_split_pct * 100)}
                onChange={e => setForm({ ...form, k401_sepp_split_pct: parseInt(e.target.value) / 100 })}
                className="w-full accent-purple-500" />
              <div className="flex justify-between text-[10px] text-gray-600 mt-0.5">
                <span>5% in SEPP IRA</span><span>60% in SEPP IRA</span>
              </div>
            </div>
          )}
        </Section>

        <Section title="📊 Income & Assumptions">
          <Field label="Annual US Income (departure year)"><Num field="annual_us_income" form={form} setForm={setForm} /></Field>
          <Field label="India Annual Income (₹)"><Num field="india_annual_income_inr" form={form} setForm={setForm} prefix="₹" /></Field>
          <Field label="USD/INR Rate">
            <input type="number" value={form.usd_inr_rate} onChange={e => setForm({ ...form, usd_inr_rate: parseFloat(e.target.value) || 84 })}
              className="w-full px-2.5 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500" />
          </Field>
          <Field label="Annual Return % (assumed)">
            <input type="number" value={form.annual_return_pct} onChange={e => setForm({ ...form, annual_return_pct: parseFloat(e.target.value) || 7 })}
              className="w-full px-2.5 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500" />
          </Field>
        </Section>

        <button onClick={analyze} disabled={analyzing}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-semibold text-sm transition-colors mt-2">
          {analyzing ? <><Loader2 className="h-4 w-4 animate-spin" /> Analyzing…</> : <><Play className="h-4 w-4" /> Run Tax Analysis</>}
        </button>

        {error && (
          <div className="mt-3 flex items-start gap-2 p-3 rounded-lg bg-red-900/30 border border-red-700 text-red-300 text-xs">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" /> {error}
          </div>
        )}
      </div>

      {/* ── RIGHT: Results ─────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto p-5">
        {!results && !analyzing && <TaxAdvisorGuide />}

        {analyzing && (
          <div className="flex items-center justify-center h-full gap-3 text-gray-400">
            <Loader2 className="h-6 w-6 animate-spin text-purple-400" />
            <span>Running analysis across 10 scenarios…</span>
          </div>
        )}

        {results && (
          <div className="space-y-6 max-w-4xl">

            {/* ── Summary banner ── */}
            {(() => {
              const tl = results.cashflow_timeline ?? [];
              const totalUsTax     = tl.reduce((s: number, y: any) => s + (y.us_tax_usd    || 0), 0);
              const totalIndiaTax  = tl.reduce((s: number, y: any) => s + (y.india_tax_inr || 0), 0);
              const finalIndiaBal  = tl.length > 0 ? tl[tl.length - 1].cumulative_india_inr : 0;
              return (
            <div className="rounded-xl overflow-hidden border border-purple-800">
              <div className="bg-gradient-to-r from-purple-900 to-indigo-900 px-5 py-4 grid grid-cols-6 gap-4">
                {/* Left 3 — profile */}
                <div>
                  <div className="text-xs text-purple-300 uppercase tracking-wider mb-1">Total US Assets</div>
                  <div className="text-xl font-black text-white">{fmtUsd(results.total_us_assets_usd)}</div>
                  <div className="text-xs text-purple-300">{fmtInr(results.total_us_assets_inr)} at ₹{form.usd_inr_rate}/$</div>
                </div>
                <div>
                  <div className="text-xs text-purple-300 uppercase tracking-wider mb-1">RNOR Window</div>
                  {results.profile_summary?.is_dual_h1b ? (
                    <>
                      <div className="text-xl font-black text-white">{results.profile_summary.joint_rnor_years} Yrs <span className="text-sm font-normal text-purple-300">joint</span></div>
                      <div className="text-[11px] text-purple-300 leading-tight">
                        {form.primary_name || "You"}: {results.rnor_years} yr · {form.spouse_name || "Spouse"}: {results.profile_summary.spouse_rnor_years} yr
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-xl font-black text-white">{results.rnor_years} Years</div>
                      <div className="text-xs text-emerald-400">{results.rnor_eligible ? "✓ Tax-free window" : "Not eligible"}</div>
                    </>
                  )}
                </div>
                <div>
                  <div className="text-xs text-purple-300 uppercase tracking-wider mb-1">H1B Duration</div>
                  <div className="text-xl font-black text-white">{results.profile_summary.h1b_years} Yrs</div>
                  <div className="text-xs text-purple-300">Since {form.h1b_start_year}</div>
                </div>
                {/* Right 3 — tax summary */}
                <div>
                  <div className="text-xs text-red-300 uppercase tracking-wider mb-1">US Tax Paid</div>
                  <div className="text-xl font-black text-red-400">{fmtUsd(totalUsTax)}</div>
                  <div className="text-xs text-red-300/70">{((totalUsTax / (results.total_us_assets_usd || 1)) * 100).toFixed(1)}% of US assets</div>
                </div>
                <div>
                  <div className="text-xs text-emerald-300 uppercase tracking-wider mb-1">Assets in India</div>
                  <div className="text-xl font-black text-emerald-400">{fmtInr(finalIndiaBal)}</div>
                  <div className="text-xs text-emerald-300/70">{fmtUsd(finalIndiaBal / (form.usd_inr_rate || 84))} equiv.</div>
                </div>
                <div>
                  <div className="text-xs text-orange-300 uppercase tracking-wider mb-1">India Tax Paid</div>
                  <div className="text-xl font-black text-orange-400">{fmtInr(totalIndiaTax)}</div>
                  <div className="text-xs text-orange-300/70">{fmtUsd(totalIndiaTax / (form.usd_inr_rate || 84))} equiv.</div>
                </div>
              </div>

              {/* Top 3 moves */}
              <div className="bg-gray-900/80 px-5 py-3 space-y-2">
                {results.top_3_moves.map((move: string, i: number) => (
                  <div key={i} className="flex items-start gap-2 text-sm text-gray-200">
                    <span className="text-purple-400 mt-0.5 shrink-0">→</span>{move}
                  </div>
                ))}
              </div>
            </div>
              );
            })()}

            {/* ── Cashflow Timeline ── */}
            {results.cashflow_timeline?.length > 0 && (
              <div>
                <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-3">
                  📅 Year-by-Year Cashflow Plan
                </h3>
                <div className="rounded-lg border border-gray-800 overflow-x-auto">
                  <table className="w-full text-xs min-w-[860px]">
                    <thead>
                      <tr className="bg-gray-900 text-gray-500 uppercase tracking-wider">
                        <th className="px-3 py-2 text-left">Year</th>
                        <th className="px-3 py-2 text-left">Status</th>
                        <th className="px-3 py-2 text-left">Action</th>
                        <th className="px-3 py-2 text-right">Withdrawn ($)</th>
                        <th className="px-3 py-2 text-right">US Tax ($)</th>
                        <th className="px-3 py-2 text-right">India Tax (₹)</th>
                        <th className="px-3 py-2 text-right">Net → India</th>
                        <th className="px-3 py-2 text-right">India Balance</th>
                        <th className="px-3 py-2 text-right">US Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      <TimelineRows rows={results.cashflow_timeline} usdInr={form.usd_inr_rate} />
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-gray-600 mt-2">
                  Blue = NRI year · Green = RNOR (foreign income tax-free) · Yellow = ROR (worldwide taxable) · Purple = Retirement
                </p>
              </div>
            )}

            {/* ── Account strategy table ── */}
            <div>
              <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-3">Account-by-Account Strategy</h3>
              <div className="rounded-lg border border-gray-800 overflow-hidden">
                <div className="grid grid-cols-[1.4fr_2fr_1fr_0.8fr_0.8fr_1fr] text-xs text-gray-500 uppercase tracking-wider px-3 py-2 bg-gray-900 gap-2">
                  <div>Account</div><div>Strategy</div><div>Timing</div>
                  <div className="text-right">US Tax</div><div className="text-right">Penalty</div><div className="text-right">Net to India</div>
                </div>
                {results.account_recommendations.map((r: any, i: number) => (
                  <div key={i} className={`grid grid-cols-[1.4fr_2fr_1fr_0.8fr_0.8fr_1fr] px-3 py-2.5 gap-2 text-sm border-t border-gray-800/60 items-start ${i%2===1?"bg-gray-900/40":""}`}>
                    <div>
                      <div className="font-semibold text-white text-xs">{r.account}</div>
                      <div className="text-gray-500 text-xs">{fmtUsd(r.balance_usd)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-200">{r.strategy}</div>
                      <div className="text-xs text-gray-500 mt-0.5 leading-tight">{r.reason}</div>
                    </div>
                    <div className="text-xs text-gray-400">{r.timing}</div>
                    <div className="text-right text-xs text-red-400">{r.estimated_tax_usd > 0 ? fmtUsd(r.estimated_tax_usd) : "—"}</div>
                    <div className="text-right text-xs text-red-400">{r.estimated_penalty_usd > 0 ? fmtUsd(r.estimated_penalty_usd) : "—"}</div>
                    <div className="text-right text-xs font-semibold text-emerald-400">{fmtInr(r.net_inr)}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── RNOR timeline ── */}
            <div>
              <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-3">RNOR Window — Year-by-Year Plan</h3>
              <div className="flex gap-0 rounded-lg border border-gray-800 overflow-hidden">
                {results.rnor_window.slice(0, 5).map((yr: any, i: number) => {
                  const isNri  = yr.status.includes("NRI");
                  const isRnor = yr.status.includes("RNOR");
                  const bg     = isNri ? "bg-blue-900/30" : isRnor ? "bg-emerald-900/30" : "bg-yellow-900/20";
                  const badge  = yr.india_foreign_income_taxable
                    ? "bg-red-900/60 text-red-300 border-red-700"
                    : "bg-emerald-900/60 text-emerald-300 border-emerald-700";
                  return (
                    <div key={i} className={`flex-1 p-3 border-r border-gray-800 last:border-r-0 ${bg}`}>
                      <div className="text-base font-black text-white">{yr.year}</div>
                      <div className="text-xs font-bold text-gray-300 mb-2">{yr.status}</div>
                      {yr.recommended_actions.slice(0, 3).map((a: string, j: number) => (
                        <div key={j} className="text-xs text-gray-400 mb-1 leading-tight">→ {a}</div>
                      ))}
                      <div className={`mt-2 text-xs px-1.5 py-0.5 rounded border inline-block ${badge}`}>
                        {yr.india_foreign_income_taxable ? "Taxable" : "Tax-Free"}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ── Scenarios ── */}
            <div>
              <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-3">Scenario Comparison ({results.scenarios.length} scenarios)</h3>
              <div className="grid grid-cols-2 gap-3">
                {results.scenarios.filter((s: any) => s.net_inr_at_retirement > 0 || s.net_inr_immediate > 0).map((s: any) => (
                  <div key={s.id} className="rounded-lg border border-gray-800 overflow-hidden">
                    <div className="bg-gray-900 px-3 py-2.5">
                      <div className="text-sm font-bold text-white">{s.name}</div>
                      <div className="text-xs text-gray-400 mt-0.5 leading-tight">{s.description.slice(0, 110)}{s.description.length > 110 ? "…" : ""}</div>
                    </div>
                    <div className="p-3 bg-gray-950/50">
                      <div className="grid grid-cols-2 gap-2 mb-2">
                        <div className="text-center bg-gray-900 rounded p-2">
                          <div className="text-sm font-black text-emerald-400">{fmtInr(s.net_inr_at_retirement)}</div>
                          <div className="text-xs text-gray-500">Net at Retirement</div>
                        </div>
                        <div className="text-center bg-gray-900 rounded p-2">
                          <div className="text-sm font-black text-red-400">{fmtUsd(s.total_us_tax_usd + s.total_us_penalty_usd)}</div>
                          <div className="text-xs text-gray-500">US Tax + Penalty</div>
                        </div>
                      </div>
                      <div className="flex gap-1.5 mb-2">
                        <Badge label={s.risk_level} /><Badge label={s.complexity} />
                      </div>
                      <ul className="space-y-1">
                        {s.actions.slice(0, 3).map((a: string, i: number) => (
                          <li key={i} className="text-xs text-gray-400 flex gap-1.5"><span className="text-purple-400 shrink-0">·</span>{a}</li>
                        ))}
                      </ul>
                      {s.warnings?.length > 0 && (
                        <div className="mt-2 text-xs text-yellow-400 bg-yellow-900/20 border border-yellow-800/60 rounded px-2 py-1">
                          ⚠ {s.warnings[0]}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Compliance checklist ── */}
            {(() => {
              const cl: any[] = results.compliance_checklist ?? [];
              const cats = ["All", "Pre-Departure", "Brokerage", "Model Limits",
                            "US Filing", "India Filing", "Banking", "FEMA/LRS",
                            "Gifting", "HSA", "Roth IRA", "State Tax", "Investment", "Social Security"];
              const presentCats = cats.filter(c => c === "All" || cl.some((i: any) => i.category === c));
              const shown = clFilter === "All" ? cl : cl.filter((i: any) => i.category === clFilter);
              const catColor = (cat: string) =>
                cat === "Pre-Departure" ? "bg-blue-900/30 text-blue-300 border-blue-700" :
                cat === "Brokerage"     ? "bg-purple-900/30 text-purple-300 border-purple-700" :
                cat === "Model Limits"  ? "bg-orange-900/30 text-orange-300 border-orange-700" :
                cat === "Gifting"       ? "bg-pink-900/30 text-pink-300 border-pink-700" :
                                          "bg-gray-800 text-gray-400 border-gray-700";
              return (
              <div>
                <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-3">Compliance Checklist & Prerequisites</h3>

                {/* Category filter */}
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {presentCats.map(c => (
                    <button key={c} onClick={() => setClFilter(c)}
                      className={`px-2.5 py-1 rounded-full text-xs border transition-colors
                        ${clFilter === c ? "bg-purple-700 text-white border-purple-600" : "bg-gray-900 text-gray-500 border-gray-800 hover:border-gray-600"}`}>
                      {c}
                      {c !== "All" && <span className="ml-1 opacity-60">({cl.filter((i:any)=>i.category===c).length})</span>}
                    </button>
                  ))}
                </div>

                <div className="rounded-lg border border-gray-800 overflow-hidden">
                  {/* Group by category when showing All */}
                  {clFilter === "All" ? (
                    presentCats.filter(c => c !== "All").map(cat => {
                      const items = cl.filter((i: any) => i.category === cat);
                      if (!items.length) return null;
                      return (
                        <div key={cat}>
                          <div className={`px-3 py-1.5 text-xs font-bold border-t border-gray-800 ${catColor(cat)}`}>
                            {cat === "Pre-Departure" ? "🚀 Pre-Departure Actions" :
                             cat === "Brokerage"     ? "🏦 Brokerage & Custodian" :
                             cat === "Model Limits"  ? "⚠ Model Assumptions & Limitations" :
                             cat === "Gifting"       ? "🎁 Gifting & Children" :
                             cat === "US Filing"     ? "🇺🇸 US Tax Filings" :
                             cat === "India Filing"  ? "🇮🇳 India Tax Filings" :
                             cat}
                          </div>
                          {items.map((item: any, i: number) => (
                            <div key={i} className={`grid grid-cols-[1fr_150px_72px] gap-3 px-3 py-2 border-t border-gray-800/40 text-xs items-start ${i%2===1?"bg-gray-900/20":""}`}>
                              <div className="text-gray-200 leading-relaxed">{item.action}</div>
                              <div className="text-gray-500 text-[11px] leading-relaxed">{item.deadline}</div>
                              <div><PriorityBadge p={item.priority} /></div>
                            </div>
                          ))}
                        </div>
                      );
                    })
                  ) : (
                    shown.map((item: any, i: number) => (
                      <div key={i} className={`grid grid-cols-[1fr_150px_72px] gap-3 px-3 py-2 border-t border-gray-800/60 text-xs items-start ${i%2===1?"bg-gray-900/30":""}`}>
                        <div className="text-gray-200 leading-relaxed">{item.action}</div>
                        <div className="text-gray-500 text-[11px]">{item.deadline}</div>
                        <div><PriorityBadge p={item.priority} /></div>
                      </div>
                    ))
                  )}
                </div>
                <p className="text-xs text-gray-600 mt-2">
                  <span className="text-red-400 font-bold">Critical</span> = act immediately ·{" "}
                  <span className="text-yellow-400 font-bold">Important</span> = affects tax efficiency ·{" "}
                  <span className="text-emerald-400 font-bold">Advisory</span> = optimisation
                </p>
              </div>
              );
            })()}

            {/* ── AI Advisor ── */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs text-gray-400 uppercase tracking-wider">🤖 AI Tax Advisor Analysis</h3>
                {!advising && !advisorText && (
                  <button onClick={getAdvice}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-600 text-white text-xs font-medium transition-colors">
                    <Play className="h-3 w-3" /> Get AI Analysis
                  </button>
                )}
                {advising && (
                  <div className="flex items-center gap-1.5 text-xs text-purple-400">
                    <Loader2 className="h-3 w-3 animate-spin" /> Analyzing your situation…
                  </div>
                )}
              </div>
              {advisorText && (
                <div ref={advisorRef}
                  className="bg-gray-900 border border-gray-800 rounded-lg p-4 text-xs text-gray-200 leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto font-mono">
                  {advisorText}
                  {advising && <span className="inline-block w-1.5 h-3 bg-purple-400 animate-pulse ml-0.5" />}
                </div>
              )}
            </div>

            {/* ── Export PDF ── */}
            <div className="flex gap-3 pb-6">
              <button onClick={exportPdf} disabled={generatingPdf}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-700 hover:bg-indigo-600 disabled:opacity-50 text-white text-sm font-semibold transition-colors">
                {generatingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                Export PDF Report
              </button>
              <p className="text-xs text-gray-500 self-center">Includes all scenarios, RNOR plan, compliance checklist{advisorText ? " and AI analysis" : ""}</p>
            </div>

          </div>
        )}

        {/* Chat toggle FAB — only visible when results exist and chat is closed */}
        {results && !chatOpen && (
          <button
            onClick={() => setChatOpen(true)}
            title="Ask about this report"
            className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-full shadow-lg text-sm font-semibold bg-purple-600 text-white hover:bg-purple-500 transition-all">
            💬 Ask AI
          </button>
        )}
      </div>

      {/* ── CHAT panel ─────────────────────────────────────────────────────── */}
      {chatOpen && results && (
        <div className="w-[380px] shrink-0 flex flex-col border-l border-gray-800 bg-gray-950">

          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800 bg-gray-900">
            <div>
              <p className="text-sm font-semibold text-white">💬 Report Q&A</p>
              <p className="text-xs text-gray-500">Answers based only on your report</p>
            </div>
            <div className="flex items-center gap-3">
              {chatMessages.length > 0 && (
                <button onClick={() => setChatMessages([])} className="text-xs text-gray-600 hover:text-gray-400">Clear</button>
              )}
              <button onClick={() => setChatOpen(false)} className="text-gray-600 hover:text-gray-300 transition-colors" title="Close chat">✕</button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
            {chatMessages.length === 0 && (
              <div className="text-xs text-gray-600 text-center mt-8 px-4 leading-relaxed space-y-3">
                <p>Ask anything about the numbers in your report.</p>
                <div className="space-y-1.5 text-left">
                  {[
                    "Why is my US tax $96k?",
                    "How much can I save by using SEPP vs lump sum?",
                    "What happens in RNOR Year 2?",
                    "What is the SEPP breakage risk in 2028?",
                    "How is the §121 exclusion calculated?",
                  ].map(q => (
                    <button key={q} onClick={() => { setChatInput(q); }}
                      className="block w-full text-left px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 text-gray-400 hover:text-gray-200 transition-colors text-xs">
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {chatMessages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[90%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap
                  ${m.role === "user"
                    ? "bg-purple-700 text-white rounded-br-sm"
                    : "bg-gray-800 text-gray-200 rounded-bl-sm"}`}>
                  {m.content || (chatting && i === chatMessages.length - 1 ?
                    <span className="animate-pulse text-gray-500">Thinking…</span> : "")}
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-gray-800">
            <div className="flex gap-2">
              <textarea
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); } }}
                placeholder="Ask about your report…"
                rows={2}
                disabled={chatting}
                className="flex-1 resize-none px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-xs placeholder-gray-600 focus:outline-none focus:border-purple-500 disabled:opacity-50"
              />
              <button onClick={sendChat} disabled={chatting || !chatInput.trim()}
                className="px-3 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white text-xs font-semibold transition-colors">
                {chatting ? <Loader2 className="h-4 w-4 animate-spin" /> : "→"}
              </button>
            </div>
            <p className="text-[10px] text-gray-700 mt-1.5">Enter to send · Shift+Enter for new line</p>
          </div>

        </div>
      )}
    </div>

    {/* ── Profile panel ────────────────────────────────────────────────── */}
    {profileOpen && (
      <ProfilePanel
        currentFormData={form as any}
        onClose={() => setProfileOpen(false)}
        onLoad={(p, closePanel = true) => {
          setActiveProfile(p);
          setActiveId(p.id);
          setForm(prev => ({ ...prev, ...p.formData }));
          setResults(null);
          if (closePanel) setProfileOpen(false);
        }}
        onSaveSnapshot={() => {
          if (!activeProfile) return;
          upsertProfile({ ...activeProfile, formData: form as any });
          setSaveFlash(true);
          setTimeout(() => setSaveFlash(false), 2000);
        }}
      />
    )}

    {/* ── Simulator modal ───────────────────────────────────────────────── */}
    {simOpen && (
      <TaxSimulator
        onClose={() => setSimOpen(false)}
        initialForm={{
          departureYear:        parseInt(form.departure_date?.slice(0,4) || String(new Date().getFullYear() + 2)),
          departureMonth:       parseInt(form.departure_date?.slice(5,7) || "6"),
          h1bStart:             form.h1b_start_year,
          age:                  form.age,
          filing:               form.filing_status,
          state:                form.us_state,
          usdInr:               form.usd_inr_rate,
          annualIncome:         form.annual_us_income,
          childrenUsCitizen:    form.children_us_citizen,
          childrenIndiaCitizen: form.children_india_citizen,
          rothContributions:    form.roth_contributions_basis,
          k401Strategy:         form.k401_strategy,
          k401SeppSplitPct:     form.k401_sepp_split_pct,
        }}
        onApply={(profile, assets) => {
          setForm(prev => ({
            ...prev,
            departure_date:             `${profile.departureYear}-${String(profile.departureMonth).padStart(2,"0")}-01`,
            h1b_start_year:             profile.h1bStart,
            age:                        profile.age,
            filing_status:              profile.filing,
            us_state:                   profile.state,
            usd_inr_rate:               profile.usdInr,
            annual_us_income:           profile.annualIncome ?? prev.annual_us_income,
            children_us_citizen:        profile.childrenUsCitizen,
            children_india_citizen:     profile.childrenIndiaCitizen,
            roth_contributions_basis:   profile.rothContributions,
            k401_strategy:              profile.k401Strategy,
            k401_sepp_split_pct:        profile.k401SeppSplitPct,
            us_home_fmv:                assets.home.enabled ? assets.home.fmv              : prev.us_home_fmv,
            us_home_cost_basis:         assets.home.enabled ? assets.home.basis             : prev.us_home_cost_basis,
            us_home_mortgage_balance:   assets.home.enabled ? assets.home.mortgage          : prev.us_home_mortgage_balance,
            us_home_years_primary:      assets.home.enabled ? assets.home.yearsPrimary       : prev.us_home_years_primary,
            brokerage_value:            assets.brokerage.enabled ? assets.brokerage.value   : prev.brokerage_value,
            brokerage_cost_basis:       assets.brokerage.enabled ? assets.brokerage.basis   : prev.brokerage_cost_basis,
            brokerage_ltcg_pct:         assets.brokerage.enabled ? assets.brokerage.ltcgPct / 100 : prev.brokerage_ltcg_pct,
            k401_traditional:           assets.trad401k.enabled  ? assets.trad401k.balance  : prev.k401_traditional,
            roth_ira:                   assets.rothIra.enabled   ? assets.rothIra.balance    : prev.roth_ira,
            rsu_vested_value:           assets.rsu.enabled       ? assets.rsu.value          : prev.rsu_vested_value,
            savings_checking:           assets.savings.enabled   ? assets.savings.amount     : prev.savings_checking,
          }));
        }}
      />
    )}
    </>
  );
}
