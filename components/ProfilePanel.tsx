"use client";

import { useState, useEffect, useRef } from "react";
import { X, Plus, Trash2, User, Users, Check, Edit2, Upload, FileDown, ChevronDown, ChevronUp, Baby } from "lucide-react";
import {
  SavedProfile, ProfileType,
  listProfiles, upsertProfile, deleteProfile,
  getActiveId, setActiveId, newId,
} from "./profileStorage";

// ── Child info ────────────────────────────────────────────────────────────────

export interface ChildInfo {
  id:          string;
  name:        string;
  birthYear:   number;
  nationality: "us_citizen" | "india_citizen" | "dual";
}

const NAT_OPTS: { v: ChildInfo["nationality"]; label: string; flag: string; note: string }[] = [
  { v: "us_citizen",     label: "US Citizen",    flag: "🇺🇸", note: "Born in US — jus soli. Annual $18k gift exclusion. 529-eligible." },
  { v: "india_citizen",  label: "India Citizen",  flag: "🇮🇳", note: "Indian resident. Gifts via NRO only. LRS cap applies as ROR." },
  { v: "dual",           label: "Dual Citizen",   flag: "🌍", note: "US + Indian citizenship. Gift exclusion applies; NRO route for India use." },
];

function natLabel(n: ChildInfo["nationality"]) {
  return NAT_OPTS.find(o => o.v === n)?.flag ?? "🌍";
}

function ChildrenEditor({ children, onChange, departureYear }: {
  children: ChildInfo[];
  onChange: (list: ChildInfo[]) => void;
  departureYear: number;
}) {
  function add() {
    onChange([...children, { id: Date.now().toString(36), name: "", birthYear: 2018, nationality: "us_citizen" }]);
  }
  function update(id: string, patch: Partial<ChildInfo>) {
    onChange(children.map(c => c.id === id ? { ...c, ...patch } : c));
  }
  function remove(id: string) {
    onChange(children.filter(c => c.id !== id));
  }

  const usCount    = children.filter(c => c.nationality === "us_citizen" || c.nationality === "dual").length;
  const indiaCount = children.filter(c => c.nationality === "india_citizen" || c.nationality === "dual").length;
  const giftPerYr  = usCount * 18_000;

  return (
    <div className="space-y-3">
      {children.map(c => {
        const ageAtDep = departureYear - c.birthYear;
        const natOpt = NAT_OPTS.find(o => o.v === c.nationality)!;
        return (
          <div key={c.id} className="rounded-xl border border-gray-700 bg-gray-900 p-3 space-y-2">
            <div className="flex gap-2 items-center">
              <span className="text-lg">{natOpt.flag}</span>
              <input value={c.name} onChange={e => update(c.id, { name: e.target.value })}
                placeholder="Child's name"
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-purple-500" />
              <button onClick={() => remove(c.id)} className="text-gray-600 hover:text-red-400 transition-colors p-1">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-gray-500 mb-1">Birth Year</label>
                <div className="flex items-center gap-2">
                  <input type="number" value={c.birthYear} min={1990} max={departureYear - 1}
                    onChange={e => update(c.id, { birthYear: +e.target.value })}
                    className="w-24 px-2.5 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-purple-500" />
                  <span className="text-xs text-gray-500">≈ age {ageAtDep} at departure</span>
                </div>
              </div>
              <div>
                <label className="block text-[10px] text-gray-500 mb-1">Citizenship</label>
                <select value={c.nationality} onChange={e => update(c.id, { nationality: e.target.value as ChildInfo["nationality"] })}
                  className="w-full px-2 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-purple-500">
                  {NAT_OPTS.map(o => <option key={o.v} value={o.v}>{o.flag} {o.label}</option>)}
                </select>
              </div>
            </div>
            <p className="text-[10px] text-gray-600 leading-relaxed">{natOpt.note}</p>
          </div>
        );
      })}

      <button onClick={add}
        className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl border border-dashed border-gray-700 hover:border-purple-600 text-gray-500 hover:text-purple-400 transition-colors text-xs">
        <Plus className="h-3.5 w-3.5" /> Add Child
      </button>

      {children.length > 0 && (
        <div className="flex gap-3 text-xs text-gray-500 pt-1">
          {usCount > 0 && (
            <span className="text-emerald-400">🇺🇸 {usCount} US citizen{usCount > 1 ? "s" : ""} · ${giftPerYr.toLocaleString()}/yr gift exclusion</span>
          )}
          {indiaCount > 0 && (
            <span className="text-yellow-400">🇮🇳 {indiaCount} India citizen{indiaCount > 1 ? "s" : ""} · NRO route required</span>
          )}
        </div>
      )}
    </div>
  );
}

// ── Asset schema ──────────────────────────────────────────────────────────────

interface AssetField { key: string; label: string; type: "dollar" | "pct" | "int" | "inr"; }

const ASSET_GROUPS: { id: string; icon: string; title: string; fields: AssetField[]; spouseOnly?: boolean }[] = [
  {
    id: "retirement", icon: "💰", title: "Retirement Accounts (You)",
    fields: [
      { key: "k401_traditional",       label: "401k Traditional",            type: "dollar" },
      { key: "k401_roth",              label: "401k Roth",                   type: "dollar" },
      { key: "ira_traditional",        label: "IRA Traditional",             type: "dollar" },
      { key: "roth_ira",               label: "Roth IRA (total balance)",    type: "dollar" },
      { key: "roth_contributions_basis", label: "Roth — contributions basis (accessible now)", type: "dollar" },
      { key: "hsa",                    label: "HSA",                         type: "dollar" },
    ],
  },
  {
    id: "brokerage", icon: "📈", title: "Brokerage & Cash",
    fields: [
      { key: "brokerage_value",        label: "Portfolio value today",       type: "dollar" },
      { key: "brokerage_cost_basis",   label: "Cost basis (what you paid)",  type: "dollar" },
      { key: "brokerage_ltcg_pct_ui",  label: "% of gains held > 1 year",   type: "pct"    },
      { key: "savings_checking",       label: "Savings + Checking",          type: "dollar" },
    ],
  },
  {
    id: "realestate", icon: "🏠", title: "Real Estate",
    fields: [
      { key: "us_home_fmv",            label: "Home value / FMV",            type: "dollar" },
      { key: "us_home_cost_basis",     label: "Purchase price + improvements", type: "dollar" },
      { key: "us_home_mortgage_balance", label: "Outstanding mortgage",      type: "dollar" },
      { key: "us_home_years_primary",  label: "Years as primary residence",  type: "int"    },
    ],
  },
  {
    id: "equity", icon: "📦", title: "RSU & ESPP",
    fields: [
      { key: "rsu_vested_value",       label: "RSU vested value",            type: "dollar" },
      { key: "espp_value",             label: "ESPP value",                  type: "dollar" },
      { key: "espp_cost_basis",        label: "ESPP cost basis",             type: "dollar" },
    ],
  },
  {
    id: "spouse_retirement", icon: "💼", title: "Spouse's Retirement Accounts",
    spouseOnly: true,
    fields: [
      { key: "spouse_k401_traditional",   label: "Spouse 401k Traditional",  type: "dollar" },
      { key: "spouse_k401_roth",          label: "Spouse 401k Roth",         type: "dollar" },
      { key: "spouse_ira_traditional",    label: "Spouse IRA Traditional",   type: "dollar" },
      { key: "spouse_roth_ira",           label: "Spouse Roth IRA",          type: "dollar" },
      { key: "spouse_hsa",               label: "Spouse HSA",               type: "dollar" },
    ],
  },
  {
    id: "spouse_brokerage", icon: "📊", title: "Spouse's Brokerage",
    spouseOnly: true,
    fields: [
      { key: "spouse_brokerage_value",     label: "Spouse portfolio value",   type: "dollar" },
      { key: "spouse_brokerage_cost_basis","label": "Spouse cost basis",      type: "dollar" },
      { key: "spouse_brokerage_ltcg_pct_ui","label":"Spouse % gains > 1 year",type: "pct"   },
      { key: "spouse_rsu_vested_value",    label: "Spouse RSU vested value",  type: "dollar" },
      { key: "spouse_espp_value",          label: "Spouse ESPP value",        type: "dollar" },
    ],
  },
  {
    id: "other", icon: "🎓", title: "Other Accounts",
    fields: [
      { key: "plan_529",               label: "529 College Savings",         type: "dollar" },
      { key: "deferred_comp",          label: "Deferred Compensation",       type: "dollar" },
      { key: "stock_options_value",    label: "Stock Options (spread value)", type: "dollar" },
      { key: "nro_balance",            label: "India NRO Account",           type: "dollar" },
    ],
  },
  {
    id: "income", icon: "💵", title: "Income & Assumptions",
    fields: [
      { key: "annual_us_income",        label: "Annual US Income (departure year)", type: "dollar" },
      { key: "india_annual_income_inr", label: "India Annual Income",               type: "inr"    },
      { key: "usd_inr_rate",            label: "USD / INR Rate",                    type: "int"    },
      { key: "annual_return_pct",       label: "Annual Return %",                   type: "int"    },
    ],
  },
];

// Map UI pct keys (0-100) to storage keys (0-1)
const PCT_MAP: Record<string, string> = {
  "brokerage_ltcg_pct_ui":       "brokerage_ltcg_pct",
  "spouse_brokerage_ltcg_pct_ui":"spouse_brokerage_ltcg_pct",
};

function assetCsvFields(): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = [];
  for (const g of ASSET_GROUPS) {
    for (const f of g.fields) {
      out.push({ key: f.key, label: f.label });
    }
  }
  return out;
}

function formDataToAssetState(fd: Record<string, any>): Record<string, number> {
  const state: Record<string, number> = {};
  for (const g of ASSET_GROUPS) {
    for (const f of g.fields) {
      if (PCT_MAP[f.key]) {
        state[f.key] = Math.round((fd[PCT_MAP[f.key]] ?? 0.8) * 100);
      } else {
        state[f.key] = fd[f.key] ?? 0;
      }
    }
  }
  return state;
}

function assetStateToFormData(state: Record<string, number>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [uiKey, formKey] of Object.entries(PCT_MAP)) {
    out[formKey] = (state[uiKey] ?? 80) / 100;
  }
  for (const g of ASSET_GROUPS) {
    for (const f of g.fields) {
      if (!PCT_MAP[f.key]) {
        out[f.key] = state[f.key] ?? 0;
      }
    }
  }
  return out;
}

// ── Asset Editor ──────────────────────────────────────────────────────────────

function AssetEditor({ profile, onSave, onBack }: {
  profile: SavedProfile;
  onSave: (updated: SavedProfile) => void;
  onBack: () => void;
}) {
  const [assets,   setAssets]   = useState<Record<string, number>>(() => formDataToAssetState(profile.formData));
  const [children, setChildren] = useState<ChildInfo[]>(() => {
    try { return JSON.parse(profile.formData.children_list || "[]"); } catch { return []; }
  });
  const [open, setOpen] = useState<Record<string, boolean>>({
    children: true,
    retirement: true, brokerage: true, realestate: true,
    equity: false, spouse_retirement: false, spouse_brokerage: false,
    other: false, income: true,
  });
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const isDual = profile.profileType === "family";

  function setField(key: string, val: number) {
    setAssets(prev => ({ ...prev, [key]: val }));
  }

  function toggleGroup(id: string) {
    setOpen(prev => ({ ...prev, [id]: !prev[id] }));
  }

  function handleSave() {
    const usCt    = children.filter(c => c.nationality === "us_citizen" || c.nationality === "dual").length;
    const indiaCt = children.filter(c => c.nationality === "india_citizen" || c.nationality === "dual").length;
    const merged = {
      ...profile.formData,
      ...assetStateToFormData(assets),
      children_list:         JSON.stringify(children),
      children_us_citizen:   usCt,
      children_india_citizen: indiaCt,
    };
    onSave(upsertProfile({ ...profile, formData: merged }));
  }

  function downloadTemplate() {
    const fields = assetCsvFields();
    const rows = [
      "field,value,description",
      ...fields.map(f => {
        const key = PCT_MAP[f.key] ?? f.key;
        const val = key === (PCT_MAP[f.key] ?? f.key)
          ? (f.key.includes("_pct_ui") ? Math.round((profile.formData[PCT_MAP[f.key]] ?? 0.8) * 100) : (profile.formData[key] ?? 0))
          : (profile.formData[key] ?? 0);
        return `${f.key},${val},"${f.label}"`;
      }),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([rows], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${profile.name.replace(/[^a-z0-9]/gi, "_")}_assets.csv` });
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportMsg(null);
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const lines = (ev.target!.result as string).split(/\r?\n/).slice(1).filter(l => l.trim());
        let count = 0;
        const updates: Record<string, number> = {};
        for (const line of lines) {
          const parts = line.split(",");
          const key   = parts[0]?.trim();
          const val   = parseFloat(parts[1]?.trim() ?? "");
          if (!key || isNaN(val)) continue;
          // Find this key in our asset groups
          const found = ASSET_GROUPS.some(g => g.fields.some(f => f.key === key));
          if (found) { updates[key] = val; count++; }
        }
        if (count === 0) { setImportMsg("No recognisable asset fields found."); return; }
        setAssets(prev => ({ ...prev, ...updates }));
        setImportMsg(`✓ Imported ${count} asset fields`);
      } catch (err: any) {
        setImportMsg(`Error: ${err.message}`);
      } finally {
        if (fileRef.current) fileRef.current.value = "";
      }
    };
    reader.readAsText(file);
  }

  const totalUsd = (assets.k401_traditional || 0) + (assets.k401_roth || 0)
    + (assets.ira_traditional || 0) + (assets.roth_ira || 0) + (assets.hsa || 0)
    + (assets.brokerage_value || 0) + (assets.us_home_fmv || 0)
    + (assets.rsu_vested_value || 0) + (assets.savings_checking || 0)
    + (assets.spouse_k401_traditional || 0) + (assets.spouse_k401_roth || 0)
    + (assets.spouse_ira_traditional || 0) + (assets.spouse_roth_ira || 0)
    + (assets.spouse_brokerage_value || 0);

  return (
    <div className="space-y-4">
      {/* Breadcrumb + total */}
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 transition-colors">
          ← Back to profiles
        </button>
        <div className="text-right">
          <p className="text-xs text-gray-500">Total tracked</p>
          <p className="text-sm font-bold text-white">{totalUsd >= 1e6 ? `$${(totalUsd/1e6).toFixed(2)}M` : `$${(totalUsd/1000).toFixed(0)}k`}</p>
        </div>
      </div>

      {/* Profile badge */}
      <div className="flex items-center gap-2 p-3 rounded-xl bg-gray-900 border border-gray-800">
        {profile.profileType === "family" ? <Users className="h-4 w-4 text-purple-400" /> : <User className="h-4 w-4 text-blue-400" />}
        <div>
          <p className="text-sm font-semibold text-white">{profile.name}</p>
          <p className="text-xs text-gray-500">{profile.profileType === "family" ? `${profile.primaryName} & ${profile.spouseName}` : profile.primaryName}</p>
        </div>
      </div>

      {/* Children (family profiles only) */}
      {profile.profileType === "family" && (
        <div className="rounded-xl border border-gray-800 overflow-hidden">
          <button onClick={() => setOpen(prev => ({ ...prev, children: !prev["children"] }))}
            className="w-full flex items-center gap-2 px-4 py-3 bg-gray-900 hover:bg-gray-800/60 transition-colors text-left">
            <Baby className="h-4 w-4 text-pink-400" />
            <span className="flex-1 text-sm font-semibold text-white">👨‍👩‍👧 Children</span>
            <span className="text-[10px] text-gray-500 mr-1">{children.length} {children.length === 1 ? "child" : "children"}</span>
            {open["children"] ? <ChevronUp className="h-4 w-4 text-gray-500" /> : <ChevronDown className="h-4 w-4 text-gray-500" />}
          </button>
          {open["children"] !== false && (
            <div className="px-4 pb-4 pt-3 bg-gray-950">
              <ChildrenEditor
                children={children}
                onChange={setChildren}
                departureYear={parseInt(profile.formData.departure_date?.slice(0, 4) || "") || new Date().getFullYear() + 2} />
            </div>
          )}
        </div>
      )}

      {/* Import / Template */}
      <div className="flex gap-2">
        <button onClick={() => fileRef.current?.click()}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs border border-gray-700 transition-colors">
          <Upload className="h-3.5 w-3.5" /> Import CSV
        </button>
        <button onClick={downloadTemplate}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs border border-gray-700 transition-colors">
          <FileDown className="h-3.5 w-3.5" /> Download Template
        </button>
        <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleImport} />
        {importMsg && (
          <span className={`text-xs self-center ${importMsg.startsWith("✓") ? "text-emerald-400" : "text-red-400"}`}>{importMsg}</span>
        )}
      </div>

      {/* Asset groups */}
      {ASSET_GROUPS.filter(g => !g.spouseOnly || isDual).map(g => (
        <div key={g.id} className="rounded-xl border border-gray-800 overflow-hidden">
          <button onClick={() => toggleGroup(g.id)}
            className="w-full flex items-center gap-2 px-4 py-3 bg-gray-900 hover:bg-gray-800/60 transition-colors text-left">
            <span>{g.icon}</span>
            <span className="flex-1 text-sm font-semibold text-white">{g.title}</span>
            {g.spouseOnly && <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-900/40 text-purple-300 border border-purple-800">Dual H1B</span>}
            {open[g.id] ? <ChevronUp className="h-4 w-4 text-gray-500" /> : <ChevronDown className="h-4 w-4 text-gray-500" />}
          </button>
          {open[g.id] && (
            <div className="px-4 pb-4 pt-3 bg-gray-950 grid grid-cols-2 gap-3">
              {g.fields.map(f => (
                <div key={f.key}>
                  <label className="block text-xs text-gray-500 mb-1">{f.label}</label>
                  <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-800 border border-gray-700 focus-within:border-purple-500">
                    <span className="text-gray-600 text-xs shrink-0">
                      {f.type === "dollar" ? "$" : f.type === "inr" ? "₹" : f.type === "pct" ? "%" : "#"}
                    </span>
                    <input type="number"
                      value={assets[f.key] || ""}
                      step={f.type === "dollar" ? 1000 : f.type === "pct" ? 5 : 1}
                      min={0}
                      max={f.type === "pct" ? 100 : undefined}
                      onChange={e => setField(f.key, parseFloat(e.target.value) || 0)}
                      className="flex-1 bg-transparent text-white text-xs outline-none" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}

      <button onClick={handleSave}
        className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold transition-colors">
        Save Assets to Profile
      </button>
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function totalAssets(fd: Record<string, any>): number {
  return (fd.k401_traditional || 0) + (fd.k401_roth || 0)
    + (fd.ira_traditional || 0) + (fd.roth_ira || 0)
    + (fd.hsa || 0) + (fd.brokerage_value || 0)
    + (fd.us_home_fmv || 0) + (fd.rsu_vested_value || 0)
    + (fd.savings_checking || 0)
    + (fd.spouse_k401_traditional || 0) + (fd.spouse_k401_roth || 0)
    + (fd.spouse_ira_traditional || 0) + (fd.spouse_roth_ira || 0)
    + (fd.spouse_brokerage_value || 0);
}

function fmtUsd(v: number) {
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}k`;
  return `$${v}`;
}

// ── Profile card ──────────────────────────────────────────────────────────────

function ProfileCard({ p, active, onLoad, onDelete, onEditAssets }: {
  p: SavedProfile; active: boolean;
  onLoad: () => void; onDelete: () => void; onEditAssets: () => void;
}) {
  const assets  = totalAssets(p.formData);
  const depDate = p.formData.departure_date?.slice(0, 7) || "—";

  return (
    <div className={`group rounded-xl border p-4 transition-all
      ${active ? "border-purple-600 bg-purple-900/20" : "border-gray-700 bg-gray-900 hover:border-gray-600"}`}>
      {/* Top row — click to load */}
      <div className="flex items-start gap-2 cursor-pointer" onClick={onLoad}>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {p.profileType === "family"
              ? <Users className="h-3.5 w-3.5 text-purple-400 shrink-0" />
              : <User  className="h-3.5 w-3.5 text-blue-400   shrink-0" />}
            <span className={`text-xs font-semibold truncate ${active ? "text-white" : "text-gray-200"}`}>{p.name}</span>
            {active && <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-700 text-white font-bold shrink-0">Active</span>}
          </div>
          <p className="text-[11px] text-gray-500">
            {p.profileType === "family" ? `${p.primaryName} & ${p.spouseName}` : p.primaryName}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={e => { e.stopPropagation(); onDelete(); }}
            className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 transition-all p-1">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-gray-500 items-center">
        <span>🗓 {depDate}</span>
        <span>💰 {assets > 0 ? fmtUsd(assets) : "—"}</span>
        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium
          ${p.profileType === "family" ? "bg-purple-900/40 text-purple-300" : "bg-blue-900/40 text-blue-300"}`}>
          {p.profileType === "family" ? "Dual H1B" : "Individual"}
        </span>
        {(() => {
          try {
            const kids: ChildInfo[] = JSON.parse(p.formData.children_list || "[]");
            if (!kids.length) return null;
            return (
              <span className="text-pink-400 text-[10px]">
                {kids.map(c => natLabel(c.nationality)).join("")} {kids.length} kid{kids.length > 1 ? "s" : ""}
                {kids.some(c => c.name) ? ` · ${kids.filter(c => c.name).map(c => c.name).join(", ")}` : ""}
              </span>
            );
          } catch { return null; }
        })()}
        <span className="text-[10px] text-gray-600 ml-auto">Updated {fmtDate(p.updatedAt)}</span>
      </div>

      {/* Actions */}
      <div className="mt-3 flex gap-2">
        <button onClick={onLoad}
          className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors
            ${active ? "bg-purple-700 hover:bg-purple-600 text-white" : "bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700"}`}>
          {active ? "✓ Loaded" : "Load Profile"}
        </button>
        <button onClick={onEditAssets}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 transition-colors">
          Edit Assets
        </button>
      </div>
    </div>
  );
}

// ── Create / Edit form ────────────────────────────────────────────────────────

interface CreateFormState {
  name: string; profileType: ProfileType;
  primaryName: string; primaryAge: number; h1bStart: number;
  spouseName:  string; spouseAge:  number; spouseH1bStart: number;
  departureYear: number; departureMonth: number;
  state: string; usdInr: number;
  children: ChildInfo[];
}

const BLANK: CreateFormState = {
  name: "", profileType: "individual",
  primaryName: "", primaryAge: 38, h1bStart: 2015,
  spouseName:  "", spouseAge:  35, spouseH1bStart: 2015,
  departureYear: new Date().getFullYear() + 2, departureMonth: 6,
  state: "CA", usdInr: 84,
  children: [],
};

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const STATES = ["AL","AK","AZ","AR","CA","CO","CT","DC","DE","FL","GA","HI","ID","IL","IN",
  "IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY",
  "NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY"];

function inp(cls = "") { return `w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500 ${cls}`; }

function CreatePanel({ onSave, onCancel }: {
  onSave: (p: SavedProfile) => void; onCancel: () => void;
}) {
  const [f, setF] = useState<CreateFormState>(BLANK);
  const set = (k: keyof CreateFormState, v: any) => setF(prev => ({ ...prev, [k]: v }));

  function handleSave() {
    if (!f.name.trim()) return;
    const depDate = `${f.departureYear}-${String(f.departureMonth).padStart(2, "0")}-01`;
    const kids    = f.profileType === "family" ? f.children : [];
    const usCt    = kids.filter(c => c.nationality === "us_citizen"    || c.nationality === "dual").length;
    const indiaCt = kids.filter(c => c.nationality === "india_citizen" || c.nationality === "dual").length;
    const profile: SavedProfile = {
      id: newId(),
      name: f.name.trim(),
      profileType: f.profileType,
      primaryName: f.primaryName || "Primary",
      spouseName:  f.profileType === "family" ? (f.spouseName || "Spouse") : "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      formData: {
        age: f.primaryAge,          h1b_start_year: f.h1bStart,
        spouse_age: f.spouseAge,    spouse_h1b_start_year: f.profileType === "family" ? f.spouseH1bStart : 0,
        departure_date: depDate,    us_state: f.state,
        usd_inr_rate: f.usdInr,    profile_type: f.profileType,
        primary_name: f.primaryName, spouse_name: f.profileType === "family" ? f.spouseName : "",
        filing_status: f.profileType === "family" ? "mfj" : "single",
        annual_return_pct: 7,
        children_list:          JSON.stringify(kids),
        children_us_citizen:    usCt,
        children_india_citizen: indiaCt,
      },
    };
    onSave(profile);
  }

  const rnor = (h1bStart: number) => {
    const yrs = f.departureYear - h1bStart;
    return yrs >= 9 ? 3 : yrs >= 4 ? 2 : 0;
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">Profile Type</p>
        <div className="grid grid-cols-2 gap-3">
          {[
            { v: "individual", icon: <User className="h-5 w-5" />, label: "Individual", sub: "Single H1B holder" },
            { v: "family",     icon: <Users className="h-5 w-5" />, label: "Family",     sub: "Dual H1B couple" },
          ].map(opt => (
            <button key={opt.v} onClick={() => set("profileType", opt.v as ProfileType)}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-all
                ${f.profileType === opt.v ? "border-purple-600 bg-purple-900/20 text-white" : "border-gray-700 text-gray-400 hover:border-gray-600"}`}>
              <span className={f.profileType === opt.v ? "text-purple-400" : ""}>{opt.icon}</span>
              <div className="text-center">
                <p className="text-sm font-semibold">{opt.label}</p>
                <p className="text-xs opacity-60 mt-0.5">{opt.sub}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1.5">Profile Name *</label>
        <input value={f.name} onChange={e => set("name", e.target.value)}
          placeholder={f.profileType === "family" ? "e.g. Himanshu & Priya — 2028 Plan" : "e.g. My 2028 Relocation Plan"}
          className={inp()} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">{f.profileType === "family" ? "Your Name" : "Name"}</label>
          <input value={f.primaryName} onChange={e => set("primaryName", e.target.value)} placeholder="Your name" className={inp()} />
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">Age</label>
          <input type="number" value={f.primaryAge} onChange={e => set("primaryAge", +e.target.value)} className={inp()} />
        </div>
        <div className="col-span-2">
          <label className="block text-xs text-gray-400 mb-1.5">H1B Start Year <span className="text-gray-600">→ RNOR ≈{rnor(f.h1bStart)} yrs</span></label>
          <input type="number" value={f.h1bStart} min={1990} max={2030} onChange={e => set("h1bStart", +e.target.value)} className={inp()} />
        </div>
      </div>

      {f.profileType === "family" && (
        <div className="space-y-3 p-4 rounded-xl border border-purple-800/40 bg-purple-950/20">
          <p className="text-xs font-semibold text-purple-300 mb-2">Spouse / Partner</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">Spouse Name</label>
              <input value={f.spouseName} onChange={e => set("spouseName", e.target.value)} placeholder="Spouse name" className={inp()} />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">Age</label>
              <input type="number" value={f.spouseAge} onChange={e => set("spouseAge", +e.target.value)} className={inp()} />
            </div>
            <div className="col-span-2">
              <label className="block text-xs text-gray-400 mb-1.5">
                Spouse H1B Start Year <span className="text-gray-600">→ RNOR ≈{rnor(f.spouseH1bStart)} yrs</span>
              </label>
              <input type="number" value={f.spouseH1bStart} min={1990} max={2030}
                onChange={e => set("spouseH1bStart", +e.target.value)} className={inp()} />
              {f.spouseH1bStart > 0 && (
                <p className="text-[11px] text-purple-300 mt-1">
                  Joint safe window: ≈{Math.min(rnor(f.h1bStart), rnor(f.spouseH1bStart))} yrs (both simultaneously RNOR)
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Children — only for family profiles */}
      {f.profileType === "family" && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-gray-300 flex items-center gap-1.5">
            <Baby className="h-3.5 w-3.5 text-pink-400" /> Children <span className="text-gray-600 font-normal">(optional — drives gift planning)</span>
          </p>
          <ChildrenEditor
            children={f.children}
            onChange={kids => setF(prev => ({ ...prev, children: kids }))}
            departureYear={f.departureYear} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">Planned Departure</label>
          <div className="flex gap-2">
            <select value={f.departureMonth} onChange={e => set("departureMonth", +e.target.value)}
              className="flex-1 px-2 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500">
              {MONTHS.map((m, i) => <option key={m} value={i+1}>{m}</option>)}
            </select>
            <input type="number" value={f.departureYear} min={2024} max={2040}
              onChange={e => set("departureYear", +e.target.value)}
              className="w-20 px-2 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500" />
          </div>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">US State</label>
          <select value={f.state} onChange={e => set("state", e.target.value)}
            className="w-full px-2 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500">
            {STATES.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">USD / INR Rate</label>
          <input type="number" value={f.usdInr} step={0.5} onChange={e => set("usdInr", +e.target.value)} className={inp()} />
        </div>
      </div>

      <div className="p-3 rounded-xl bg-blue-950/30 border border-blue-800/40 text-xs text-blue-300">
        ℹ Assets are added in the next step. Create the profile first, then click "Edit Assets" to enter balances.
      </div>

      <div className="flex gap-3 pt-2">
        <button onClick={handleSave} disabled={!f.name.trim()}
          className="flex-1 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white text-sm font-semibold transition-colors">
          Create Profile
        </button>
        <button onClick={onCancel}
          className="px-5 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm transition-colors">
          Cancel
        </button>
      </div>
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

interface ProfilePanelProps {
  currentFormData: Record<string, any>;
  onLoad:  (p: SavedProfile, closePanel?: boolean) => void;
  onClose: () => void;
  onSaveSnapshot: () => void;
}

export default function ProfilePanel({ currentFormData, onLoad, onClose, onSaveSnapshot }: ProfilePanelProps) {
  const [profiles,         setProfiles]         = useState<SavedProfile[]>([]);
  const [activeId,         setActiveIdState]    = useState<string | null>(null);
  const [creating,         setCreating]         = useState(false);
  const [editingAssetsId,  setEditingAssetsId]  = useState<string | null>(null);
  const [renameId,         setRenameId]         = useState<string | null>(null);
  const [renameVal,        setRenameVal]        = useState("");
  const [saveFlash,        setSaveFlash]        = useState(false);

  useEffect(() => { setProfiles(listProfiles()); setActiveIdState(getActiveId()); }, []);

  function handleLoad(p: SavedProfile) {
    setActiveId(p.id); setActiveIdState(p.id); onLoad(p, true);  // close panel
  }

  function handleDelete(id: string) {
    deleteProfile(id); setProfiles(listProfiles());
    if (activeId === id) setActiveIdState(null);
  }

  function handleCreate(p: SavedProfile) {
    const saved = upsertProfile(p);
    setActiveId(saved.id); setActiveIdState(saved.id);
    setProfiles(listProfiles());
    setCreating(false);
    setEditingAssetsId(saved.id);  // open asset editor (profile loaded when they save assets)
  }

  function handleAssetSave(updated: SavedProfile) {
    setProfiles(listProfiles());
    // Always load into form when saving assets (profile becomes active)
    onLoad(updated, false);  // stay in panel — user can review or ✕ to close
    setActiveId(updated.id); setActiveIdState(updated.id);
    setSaveFlash(true); setTimeout(() => setSaveFlash(false), 2000);
    setEditingAssetsId(null);
  }

  function handleSaveSnapshot() {
    if (!activeId) return;
    const existing = profiles.find(p => p.id === activeId);
    if (!existing) return;
    upsertProfile({ ...existing, formData: currentFormData });
    setProfiles(listProfiles()); onSaveSnapshot();
  }

  function handleRename(id: string) {
    const p = profiles.find(x => x.id === id);
    if (!p || !renameVal.trim()) return;
    upsertProfile({ ...p, name: renameVal.trim() });
    setProfiles(listProfiles()); setRenameId(null);
  }

  const editingProfile = editingAssetsId ? profiles.find(p => p.id === editingAssetsId) ?? null : null;
  const view = creating ? "create" : editingProfile ? "assets" : "list";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-gray-700 bg-gray-950 shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 shrink-0">
          <div>
            <h2 className="text-sm font-bold text-white">
              {view === "create" ? "New Profile" : view === "assets" ? `Assets — ${editingProfile?.name}` : "Tax Planning Profiles"}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {view === "list" ? "Save and switch between planning scenarios" :
               view === "create" ? "Step 1: Who are you?" :
               "Step 2: Enter your financial assets"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {view === "list" && activeId && (
              <button onClick={handleSaveSnapshot}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-medium transition-colors">
                <Check className="h-3 w-3" /> {saveFlash ? "Saved!" : "Sync from Form"}
              </button>
            )}
            <button onClick={onClose} className="text-gray-500 hover:text-gray-300 transition-colors">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {view === "create" && (
            <CreatePanel onSave={handleCreate} onCancel={() => setCreating(false)} />
          )}

          {view === "assets" && editingProfile && (
            <AssetEditor
              profile={editingProfile}
              onSave={handleAssetSave}
              onBack={() => setEditingAssetsId(null)} />
          )}

          {view === "list" && (
            <div className="space-y-4">
              <button onClick={() => setCreating(true)}
                className="w-full flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-gray-700 hover:border-purple-600 text-gray-500 hover:text-purple-400 transition-all text-sm">
                <Plus className="h-4 w-4" /> Create New Profile
              </button>

              {profiles.length === 0 ? (
                <div className="text-center py-12 text-gray-600">
                  <Users className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No profiles yet — create one to save your data.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {profiles.map(p => (
                    <div key={p.id}>
                      {renameId === p.id ? (
                        <div className="flex gap-2 items-center p-3 rounded-xl border border-purple-600 bg-purple-900/20">
                          <input value={renameVal} onChange={e => setRenameVal(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") handleRename(p.id); if (e.key === "Escape") setRenameId(null); }}
                            autoFocus
                            className="flex-1 px-2 py-1 rounded bg-gray-800 border border-gray-700 text-white text-sm outline-none" />
                          <button onClick={() => handleRename(p.id)} className="px-3 py-1 rounded bg-purple-600 text-white text-xs">Save</button>
                          <button onClick={() => setRenameId(null)} className="px-3 py-1 rounded bg-gray-700 text-gray-300 text-xs">Cancel</button>
                        </div>
                      ) : (
                        <div className="relative group">
                          <ProfileCard
                            p={p}
                            active={p.id === activeId}
                            onLoad={() => handleLoad(p)}
                            onDelete={() => handleDelete(p.id)}
                            onEditAssets={() => setEditingAssetsId(p.id)} />
                          <button onClick={() => { setRenameId(p.id); setRenameVal(p.name); }}
                            className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 text-gray-600 hover:text-gray-300 transition-all p-1">
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {view === "list" && (
          <div className="px-6 py-3 border-t border-gray-800 text-xs text-gray-600 shrink-0">
            Saved locally in your browser · Export via Template → CSV for backup
          </div>
        )}
      </div>
    </div>
  );
}
