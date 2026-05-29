"use client";

import { useState, useRef, useEffect } from "react";
import { Play, Download, Loader2, ChevronDown, ChevronUp, AlertTriangle } from "lucide-react";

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
  us_home_fmv: number; us_home_cost_basis: number; us_home_years_primary: number;
  rsu_vested_value: number; espp_value: number; espp_cost_basis: number;
  annual_us_income: number; india_annual_income_inr: number;
  spouse_k401_traditional: number; spouse_k401_roth: number;
  spouse_ira_traditional: number; spouse_roth_ira: number; spouse_hsa: number;
  spouse_brokerage_value: number; spouse_brokerage_cost_basis: number;
  spouse_brokerage_ltcg_pct: number; spouse_annual_us_income: number;
  spouse_rsu_vested_value: number; spouse_espp_value: number; spouse_espp_cost_basis: number;
  plan_529: number; deferred_comp: number; stock_options_value: number; nro_balance: number;
  india_days_last_7_years: number; ss_quarters_earned: number;
  usd_inr_rate: number; annual_return_pct: number;
}

const DEFAULT: FormData = {
  age: 38, spouse_age: 35, dependents: 1, filing_status: "mfj",
  h1b_start_year: 2015, departure_date: "2025-06-01", us_state: "CA", india_state: "Karnataka",
  retirement_age: 60,
  k401_traditional: 280000, k401_roth: 0, ira_traditional: 50000, roth_ira: 40000,
  hsa: 15000, brokerage_value: 120000, brokerage_cost_basis: 75000, brokerage_ltcg_pct: 0.80,
  savings_checking: 80000,
  us_home_fmv: 0, us_home_cost_basis: 0, us_home_years_primary: 0,
  rsu_vested_value: 0, espp_value: 0, espp_cost_basis: 0,
  annual_us_income: 180000, india_annual_income_inr: 3000000,
  spouse_k401_traditional: 0, spouse_k401_roth: 0,
  spouse_ira_traditional: 0, spouse_roth_ira: 0, spouse_hsa: 0,
  spouse_brokerage_value: 0, spouse_brokerage_cost_basis: 0,
  spouse_brokerage_ltcg_pct: 0.70, spouse_annual_us_income: 0,
  spouse_rsu_vested_value: 0, spouse_espp_value: 0, spouse_espp_cost_basis: 0,
  plan_529: 0, deferred_comp: 0, stock_options_value: 0, nro_balance: 0,
  india_days_last_7_years: 60, ss_quarters_earned: 0,
  usd_inr_rate: 84, annual_return_pct: 7,
};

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

// ── Main component ─────────────────────────────────────────────────────────────

export default function TaxAdvisor() {
  const [form, setForm] = useState<FormData>(DEFAULT);
  const [analyzing, setAnalyzing] = useState(false);
  const [results, setResults] = useState<any>(null);
  const [advisorText, setAdvisorText] = useState("");
  const [advising, setAdvising] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const advisorRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (advisorRef.current) advisorRef.current.scrollTop = advisorRef.current.scrollHeight;
  }, [advisorText]);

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
    <div className="flex h-full min-h-0 overflow-hidden">

      {/* ── LEFT: Form ─────────────────────────────────────────────────────── */}
      <div className="w-[380px] shrink-0 overflow-y-auto border-r border-gray-800 p-4">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-2xl">🧾</span>
          <div>
            <h2 className="text-sm font-bold text-white">US → India Tax Advisor</h2>
            <p className="text-xs text-gray-500">H1B relocation planning</p>
          </div>
        </div>

        <Section title="👤 Personal & Immigration">
          <Field label="Your Age"><Int field="age" form={form} setForm={setForm} /></Field>
          <Field label="Spouse Age"><Int field="spouse_age" form={form} setForm={setForm} /></Field>
          <Field label="Dependents"><Int field="dependents" form={form} setForm={setForm} /></Field>
          <Field label="Filing Status">
            <select value={form.filing_status} onChange={e => setForm({ ...form, filing_status: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500">
              <option value="mfj">Married Filing Jointly</option>
              <option value="single">Single</option>
            </select>
          </Field>
          <Field label="H1B Start Year"><Int field="h1b_start_year" form={form} setForm={setForm} /></Field>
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
        {!results && !analyzing && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-gray-500">
            <span className="text-5xl">🧾</span>
            <p className="text-sm">Fill in your profile and click <strong className="text-white">Run Tax Analysis</strong></p>
            <p className="text-xs text-gray-600 max-w-xs text-center">Covers 401k, Roth, RNOR window, LTCG harvest, SEPP 72(t), home sale, and 10 planning scenarios</p>
          </div>
        )}

        {analyzing && (
          <div className="flex items-center justify-center h-full gap-3 text-gray-400">
            <Loader2 className="h-6 w-6 animate-spin text-purple-400" />
            <span>Running analysis across 10 scenarios…</span>
          </div>
        )}

        {results && (
          <div className="space-y-6 max-w-4xl">

            {/* ── Summary banner ── */}
            <div className="rounded-xl overflow-hidden border border-purple-800">
              <div className="bg-gradient-to-r from-purple-900 to-indigo-900 px-5 py-4 flex flex-wrap gap-8 items-start">
                <div>
                  <div className="text-xs text-purple-300 uppercase tracking-wider mb-1">Total US Assets</div>
                  <div className="text-2xl font-black text-white">{fmtUsd(results.total_us_assets_usd)}</div>
                  <div className="text-sm text-purple-300">{fmtInr(results.total_us_assets_inr)} at ₹{form.usd_inr_rate}/$</div>
                </div>
                <div>
                  <div className="text-xs text-purple-300 uppercase tracking-wider mb-1">RNOR Window</div>
                  <div className="text-2xl font-black text-white">{results.rnor_years} Years</div>
                  <div className="text-sm text-emerald-400">{results.rnor_eligible ? "✓ Foreign income tax-free" : "Not eligible"}</div>
                </div>
                <div>
                  <div className="text-xs text-purple-300 uppercase tracking-wider mb-1">H1B Duration</div>
                  <div className="text-2xl font-black text-white">{results.profile_summary.h1b_years} Yrs</div>
                  <div className="text-sm text-purple-300">Since {form.h1b_start_year}</div>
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
                      {results.cashflow_timeline.map((y: any, i: number) => {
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
                        return (
                          <tr key={y.year} className={`border-t border-gray-800/60 ${rowBg}`}>
                            <td className="px-3 py-2 font-bold text-white">{y.year}</td>
                            <td className={`px-3 py-2 font-semibold text-xs ${statusColor}`}>{y.status}</td>
                            <td className="px-3 py-2 text-gray-300 max-w-[220px]">
                              {y.actions.slice(0, 2).map((a: string, j: number) => (
                                <div key={j} className="leading-tight mb-0.5 text-gray-400">{a}</div>
                              ))}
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
                        );
                      })}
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
            <div>
              <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-3">Compliance Checklist</h3>
              <div className="rounded-lg border border-gray-800 overflow-hidden">
                {results.compliance_checklist.map((item: any, i: number) => (
                  <div key={i} className={`grid grid-cols-[80px_1fr_160px_80px] gap-3 px-3 py-2 border-t border-gray-800/60 text-xs items-start ${i%2===1?"bg-gray-900/30":""}`}>
                    <div className="text-gray-500 font-semibold">{item.category}</div>
                    <div className="text-gray-200">{item.action}</div>
                    <div className="text-gray-400">{item.deadline}</div>
                    <div><PriorityBadge p={item.priority} /></div>
                  </div>
                ))}
              </div>
            </div>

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
      </div>
    </div>
  );
}
