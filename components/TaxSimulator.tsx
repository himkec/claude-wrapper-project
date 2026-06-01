"use client";

import { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight, X, Check } from "lucide-react";
import {
  usLtcgTax, usFederalTax, stateTax, section121Exclusion,
  computeRnorYears, fmtInr, fmtUsd, STATE_RATES,
} from "./taxCalc";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Profile {
  departureMonth:      number;   // 1–12
  departureYear:       number;
  h1bStart:            number;
  age:                 number;
  filing:              string;
  state:               string;
  usdInr:              number;
  annualIncome?:       number;
  // Children
  childrenUsCitizen:   number;
  childrenIndiaCitizen: number;
  // Roth contributions basis (always penalty-free to withdraw)
  rothContributions:   number;
  // 401k strategy
  k401Strategy:        string;   // "sepp" | "sepp_split" | "roth_only"
  k401SeppSplitPct:    number;   // fraction in SEPP IRA (sepp_split only)
}

interface Assets {
  home:       { enabled: boolean; fmv: number; basis: number; mortgage: number; yearsPrimary: number };
  brokerage:  { enabled: boolean; value: number; basis: number; ltcgPct: number };
  trad401k:   { enabled: boolean; balance: number };
  rothIra:    { enabled: boolean; balance: number };
  rsu:        { enabled: boolean; value: number };
  savings:    { enabled: boolean; amount: number };
}

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const US_STATES = Object.keys(STATE_RATES).sort();
const NOW = new Date();

const DEFAULT_PROFILE: Profile = {
  departureMonth: NOW.getMonth() + 1,
  departureYear:  NOW.getFullYear() + 2,
  h1bStart: NOW.getFullYear() - 10,
  age: 38, filing: "mfj", state: "CA", usdInr: 84,
  annualIncome: 0,
  childrenUsCitizen: 0, childrenIndiaCitizen: 0,
  rothContributions: 0,
  k401Strategy: "sepp_split", k401SeppSplitPct: 0.30,
};

const DEFAULT_ASSETS: Assets = {
  home:      { enabled: false, fmv: 0, basis: 0, mortgage: 0, yearsPrimary: 0 },
  brokerage: { enabled: false, value: 0, basis: 0, ltcgPct: 80 },
  trad401k:  { enabled: false, balance: 0 },
  rothIra:   { enabled: false, balance: 0 },
  rsu:       { enabled: false, value: 0 },
  savings:   { enabled: false, amount: 0 },
};

// ── Small helpers ─────────────────────────────────────────────────────────────

function Num({ label, value, onChange, prefix = "$", step = 1000, note }: {
  label: string; value: number; onChange: (v: number) => void;
  prefix?: string; step?: number; note?: string;
}) {
  return (
    <div>
      <label className="block text-xs text-gray-500 mb-1">{label}</label>
      <div className="flex items-center gap-1 px-2 py-1.5 rounded bg-gray-800 border border-gray-700 focus-within:border-purple-500">
        <span className="text-gray-500 text-xs">{prefix}</span>
        <input type="number" value={value || ""} step={step}
          onChange={e => onChange(parseFloat(e.target.value) || 0)}
          className="flex-1 bg-transparent text-white text-xs outline-none" />
      </div>
      {note && <p className="text-[10px] text-gray-600 mt-0.5">{note}</p>}
    </div>
  );
}

function CalcRow({ label, value, highlight, sep, note }: {
  label: string; value: string; highlight?: "red"|"green"|"bold"; sep?: boolean; note?: string;
}) {
  const vc = highlight === "red" ? "text-red-400" : highlight === "green" ? "text-emerald-400" : highlight === "bold" ? "text-white font-bold" : "text-gray-300";
  return (
    <div className={`flex justify-between py-0.5 text-xs ${sep ? "border-t border-gray-700 mt-1 pt-1" : ""}`}>
      <span className="text-gray-500">{label}{note && <span className="text-gray-700 ml-1">({note})</span>}</span>
      <span className={`font-mono ${vc}`}>{value}</span>
    </div>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!on)}
      className={`w-10 h-5 rounded-full transition-colors shrink-0 ${on ? "bg-purple-600" : "bg-gray-700"}`}>
      <div className={`w-4 h-4 bg-white rounded-full transition-all mx-0.5 ${on ? "translate-x-5" : "translate-x-0"}`} />
    </button>
  );
}

// ── Step 1: Departure date ────────────────────────────────────────────────────

function StepDeparture({ profile, onChange }: { profile: Profile; onChange: (p: Profile) => void }) {
  const set = (k: keyof Profile, v: any) => onChange({ ...profile, [k]: v });
  return (
    <div className="space-y-6 max-w-lg mx-auto">
      <div className="text-center">
        <div className="text-4xl mb-2">✈️</div>
        <h2 className="text-xl font-bold text-white">When are you going back to India?</h2>
        <p className="text-sm text-gray-400 mt-1">We'll calculate your RNOR window and optimal transfer timing.</p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-xs text-gray-400 mb-2 uppercase tracking-wider">Planned Departure</label>
          <div className="flex gap-3">
            <select value={profile.departureMonth} onChange={e => set("departureMonth", +e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500">
              {MONTHS.map((m, i) => <option key={m} value={i+1}>{m}</option>)}
            </select>
            <input type="number" value={profile.departureYear} min={2024} max={2040}
              onChange={e => set("departureYear", +e.target.value)}
              className="w-28 px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-gray-400 mb-2 uppercase tracking-wider">H1B Start Year</label>
            <input type="number" value={profile.h1bStart} min={1990} max={2030}
              onChange={e => set("h1bStart", +e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500" />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-2 uppercase tracking-wider">Your Age</label>
            <input type="number" value={profile.age} min={25} max={70}
              onChange={e => set("age", +e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500" />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-2 uppercase tracking-wider">Filing Status</label>
            <select value={profile.filing} onChange={e => set("filing", e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500">
              <option value="mfj">Married Filing Jointly</option>
              <option value="single">Single</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-2 uppercase tracking-wider">US State</label>
            <select value={profile.state} onChange={e => set("state", e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500">
              {US_STATES.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-gray-400 mb-2 uppercase tracking-wider">Annual US Income (departure year)</label>
            <div className="flex items-center gap-1 px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 focus-within:border-purple-500">
              <span className="text-gray-500 text-sm">$</span>
              <input type="number" value={profile.annualIncome || ""} step={10000}
                onChange={e => set("annualIncome", +e.target.value)}
                className="flex-1 bg-transparent text-white text-sm outline-none" />
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-2 uppercase tracking-wider">USD / INR Rate</label>
            <input type="number" value={profile.usdInr} step={0.5}
              onChange={e => set("usdInr", +e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500" />
          </div>
        </div>

        {/* ── Children ── */}
        <div className="pt-2 border-t border-gray-800">
          <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">Children & Family Planning</p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-2">US-citizen children <span className="text-gray-600">(born in US)</span></label>
              <input type="number" min={0} max={10} value={profile.childrenUsCitizen}
                onChange={e => set("childrenUsCitizen", +e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-2">India-citizen-only children</label>
              <input type="number" min={0} max={10} value={profile.childrenIndiaCitizen}
                onChange={e => set("childrenIndiaCitizen", +e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-purple-500" />
            </div>
          </div>
          {profile.childrenUsCitizen > 0 && (
            <div className="mt-2 p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-800/40 text-xs text-emerald-300">
              ✓ Annual gift exclusion: ${(18_000 * profile.childrenUsCitizen).toLocaleString()}/yr ({profile.childrenUsCitizen} child{profile.childrenUsCitizen > 1 ? "ren" : ""} × $18,000) — tax-free transfer, modelled in RNOR years.
            </div>
          )}
          {profile.childrenIndiaCitizen > 0 && (
            <div className="mt-2 p-2.5 rounded-lg bg-yellow-950/30 border border-yellow-800/40 text-xs text-yellow-300">
              ⚠ Gifts to Indian-resident children must go via NRO account. LRS cap ($250k/yr outward) applies once you are ROR.
            </div>
          )}
        </div>

        {/* ── Roth contributions ── */}
        <div className="pt-2 border-t border-gray-800">
          <label className="block text-xs text-gray-400 uppercase tracking-wider mb-2">
            Roth IRA total contributions (principal only) <span className="text-gray-600 normal-case">— always penalty-free to withdraw</span>
          </label>
          <div className="flex items-center gap-1 px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 focus-within:border-purple-500">
            <span className="text-gray-500 text-sm">$</span>
            <input type="number" value={profile.rothContributions || ""} step={5000}
              onChange={e => set("rothContributions", +e.target.value)}
              className="flex-1 bg-transparent text-white text-sm outline-none" />
          </div>
          {profile.rothContributions > 0 && (
            <p className="text-xs text-blue-400 mt-1.5">
              ℹ ${profile.rothContributions.toLocaleString()} of your Roth IRA is accessible right now — no tax, no penalty, no age requirement. Only Roth <em>earnings</em> are locked until 59½.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Step 2: RNOR Window ───────────────────────────────────────────────────────

function StepRnor({ profile }: { profile: Profile }) {
  const rnor = computeRnorYears(profile.h1bStart, profile.departureYear);
  const depLabel = `${MONTHS[profile.departureMonth-1]} ${profile.departureYear}`;
  const rnorStart = profile.departureYear;
  const rnorEnd   = profile.departureYear + rnor;
  const rorStart  = rnorEnd;

  const segments = [
    { label: "NRI", sub: depLabel,                          desc: "Departure year — sell home, harvest LTCG, wire savings",         color: "bg-blue-900 border-blue-700",    w: "w-[15%]" },
    { label: `RNOR — ${rnor} Year${rnor !== 1 ? "s" : ""}`, sub: `${rnorStart}–${rnorEnd}`, desc: "Foreign income EXEMPT from India tax. Move money, convert Roth.",   color: "bg-emerald-900 border-emerald-700", w: "w-[45%]" },
    { label: "ROR",  sub: `${rorStart} onward`,             desc: "Worldwide income taxable in India. NRE interest becomes taxable.", color: "bg-yellow-900/60 border-yellow-700", w: "w-[40%]" },
  ];

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="text-center">
        <div className="text-4xl mb-2">📅</div>
        <h2 className="text-xl font-bold text-white">Your RNOR Window</h2>
        <p className="text-sm text-gray-400 mt-1">This is the most important tax-planning window in your plan.</p>
      </div>

      {/* Timeline bar */}
      <div className="flex rounded-xl overflow-hidden border border-gray-700 text-sm">
        {segments.map(s => (
          <div key={s.label} className={`${s.w} ${s.color} border-r last:border-r-0 p-4`}>
            <p className="font-bold text-white text-sm">{s.label}</p>
            <p className="text-xs opacity-70 mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Descriptions */}
      <div className="grid grid-cols-3 gap-3">
        {segments.map(s => (
          <div key={s.label} className="p-3 rounded-lg bg-gray-900 border border-gray-800">
            <p className="text-xs font-semibold text-gray-300 mb-1">{s.label}</p>
            <p className="text-xs text-gray-500 leading-relaxed">{s.desc}</p>
          </div>
        ))}
      </div>

      {/* Key facts */}
      <div className="space-y-2">
        {[
          rnor > 0
            ? `✅ You qualify for ${rnor} years of RNOR (${profile.departureYear}–${rnorEnd}) — ${profile.departureYear - profile.h1bStart} years of H1B qualifies you.`
            : `⚠️ You may not qualify for RNOR — only ${profile.departureYear - profile.h1bStart} H1B years. Verify with a CA.`,
          ...(profile.childrenUsCitizen > 0 ? [
            `🎁 Gift ${profile.childrenUsCitizen} US-citizen child${profile.childrenUsCitizen > 1 ? "ren" : ""} $${(18_000 * profile.childrenUsCitizen).toLocaleString()}/yr during RNOR = $${(18_000 * profile.childrenUsCitizen * rnor).toLocaleString()} transferred tax-free over ${rnor} years.`
          ] : []),
          `🏦 Move money to India NRE before ${rnorEnd} to keep NRE interest tax-free.`,
          `🔄 Convert traditional 401k → Roth during RNOR years — pay low US income tax, zero India tax.`,
          `⏰ Sell your US home in departure year (${profile.departureYear}) while still a US resident — maximises §121 exclusion.`,
        ].map((tip, i) => (
          <div key={i} className="flex gap-2 p-3 rounded-lg bg-gray-900 border border-gray-800 text-xs text-gray-300 leading-relaxed">
            {tip}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Step 3: Asset cards ───────────────────────────────────────────────────────

function HomeCard({ assets, profile, onChange }: { assets: Assets; profile: Profile; onChange: (a: Assets) => void }) {
  const h = assets.home;
  const set = (k: string, v: any) => onChange({ ...assets, home: { ...h, [k]: v } });
  const excl = section121Exclusion(profile.filing, h.yearsPrimary);
  const gain = Math.max(0, h.fmv - h.basis);
  const taxable = Math.max(0, gain - excl);
  const annualIncome = (profile as any).annualIncome || 0;
  const fedTax = usLtcgTax(taxable, annualIncome, profile.filing);
  const stTax  = stateTax(taxable, profile.state);
  const tax    = fedTax + stTax;
  const net    = h.fmv - tax - h.mortgage;
  const stRate = (STATE_RATES[profile.state?.toUpperCase()] ?? 0.05) * 100;

  return (
    <AssetCard icon="🏠" title="Home Sale" tag="Departure Year" enabled={h.enabled} onToggle={v => set("enabled", v)}>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <Num label="Home Value (FMV)" value={h.fmv} onChange={v => set("fmv", v)} />
        <Num label="Cost Basis (what you paid)" value={h.basis} onChange={v => set("basis", v)} />
        <Num label="Outstanding Mortgage" value={h.mortgage} onChange={v => set("mortgage", v)} />
        <div>
          <label className="block text-xs text-gray-500 mb-1">Years as Primary Residence</label>
          <input type="number" value={h.yearsPrimary || ""} min={0} max={30}
            onChange={e => set("yearsPrimary", +e.target.value)}
            className="w-full px-2 py-1.5 rounded bg-gray-800 border border-gray-700 text-white text-xs outline-none focus:border-purple-500" />
        </div>
      </div>
      {h.fmv > 0 && (
        <div className="p-2.5 rounded-lg bg-gray-900 border border-gray-700 space-y-0.5">
          <CalcRow label="Sale Price (FMV)"           value={fmtUsd(h.fmv)} />
          <CalcRow label="Cost Basis"                  value={`-${fmtUsd(h.basis)}`} />
          <CalcRow label="Gross Capital Gain"          value={fmtUsd(gain)} sep />
          <CalcRow label={`§121 Exclusion (${profile.filing.toUpperCase()}, ${h.yearsPrimary} yrs)`} value={excl > 0 ? `-${fmtUsd(excl)}` : "$0 — <2 yrs"} highlight={excl > 0 ? "green" : "red"} />
          <CalcRow label="Taxable Gain"                value={fmtUsd(taxable)} sep highlight="bold" />
          <CalcRow label="Federal LTCG"                value={`-${fmtUsd(fedTax)}`} highlight="red" />
          <CalcRow label={`${profile.state} State Tax (${stRate.toFixed(1)}%)`} value={`-${fmtUsd(stTax)}`} highlight="red" />
          <CalcRow label="Total Tax"                   value={`-${fmtUsd(tax)}`} sep highlight="red" />
          <CalcRow label="After-Tax Proceeds"          value={fmtUsd(h.fmv - tax)} />
          {h.mortgage > 0 && <CalcRow label="Mortgage Payoff" value={`-${fmtUsd(h.mortgage)}`} highlight="red" />}
          <CalcRow label="Net to India"                value={fmtUsd(Math.max(0, net))} sep highlight="green" />
          <CalcRow label={`Net in INR (₹${profile.usdInr}/$)`} value={fmtInr(Math.max(0, net) * profile.usdInr)} highlight="green" />
        </div>
      )}
    </AssetCard>
  );
}

function BrokerageCard({ assets, profile, onChange }: { assets: Assets; profile: Profile; onChange: (a: Assets) => void }) {
  const b = assets.brokerage;
  const set = (k: string, v: any) => onChange({ ...assets, brokerage: { ...b, [k]: v } });
  const gains  = Math.max(0, b.value - b.basis);
  const ltcg   = gains * (b.ltcgPct / 100);
  const stcg   = gains - ltcg;
  // Home sale LTCG stacking (if home enabled)
  const homeExcl = section121Exclusion(profile.filing, assets.home.yearsPrimary);
  const homeTaxable = assets.home.enabled ? Math.max(0, (assets.home.fmv - assets.home.basis) - homeExcl) : 0;
  const annualIncome = (profile as any).annualIncome || 0;
  const incomeBase = annualIncome + homeTaxable;
  const fedTax = usLtcgTax(ltcg, incomeBase, profile.filing);
  const stTax  = stateTax(ltcg, profile.state);
  const tax    = fedTax + stTax;
  const net    = b.value - tax;
  const stRate = (STATE_RATES[profile.state?.toUpperCase()] ?? 0.05) * 100;

  return (
    <AssetCard icon="📈" title="Brokerage Account" tag="Departure Year or RNOR Y1" enabled={b.enabled} onToggle={v => set("enabled", v)}>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <Num label="Portfolio Value" value={b.value} onChange={v => set("value", v)} />
        <Num label="Cost Basis (what you paid)" value={b.basis} onChange={v => set("basis", v)} />
        <div className="col-span-2">
          <label className="block text-xs text-gray-500 mb-1">% of gains held &gt; 1 year (LTCG): <span className="text-white">{b.ltcgPct}%</span></label>
          <input type="range" min={0} max={100} value={b.ltcgPct} onChange={e => set("ltcgPct", +e.target.value)}
            className="w-full accent-purple-500" />
        </div>
      </div>
      {b.value > 0 && (
        <div className="p-2.5 rounded-lg bg-gray-900 border border-gray-700 space-y-0.5">
          <CalcRow label="Portfolio Value"              value={fmtUsd(b.value)} />
          <CalcRow label="Cost Basis"                   value={`-${fmtUsd(b.basis)}`} />
          <CalcRow label="Total Gains"                  value={fmtUsd(gains)} sep />
          <CalcRow label={`LTCG (${b.ltcgPct}%)`}      value={fmtUsd(ltcg)} highlight="green" />
          <CalcRow label={`STCG (${100-b.ltcgPct}%)`}  value={fmtUsd(stcg)} note="taxed as ordinary income" />
          {incomeBase > 0 && <CalcRow label="Income base for bracket"  value={fmtUsd(incomeBase)} note="W2 + home LTCG stacked" />}
          <CalcRow label="Federal LTCG Tax"             value={`-${fmtUsd(fedTax)}`} highlight="red" sep />
          <CalcRow label={`${profile.state} State (${stRate.toFixed(1)}%)`} value={`-${fmtUsd(stTax)}`} highlight="red" />
          <CalcRow label="Total Tax"                    value={`-${fmtUsd(tax)}`} sep highlight="red" />
          <CalcRow label="Net to India"                 value={fmtUsd(Math.max(0, net))} sep highlight="green" />
          <CalcRow label={`Net in INR`}                 value={fmtInr(Math.max(0, net) * profile.usdInr)} highlight="green" />
        </div>
      )}
    </AssetCard>
  );
}

function Trad401kCard({ assets, profile, onChange }: { assets: Assets; profile: Profile; onChange: (a: Assets) => void }) {
  const t    = assets.trad401k;
  const setT = (k: string, v: any) => onChange({ ...assets, trad401k: { ...t, [k]: v } });
  const setP = (k: keyof Profile, v: any) => onChange({ ...assets });  // profile changes go up
  const rnor      = computeRnorYears(profile.h1bStart, profile.departureYear);
  const lifeExp   = Math.max(15, 80 - profile.age);
  const convPerYr = 94_300;
  const convTax   = usFederalTax(convPerYr, profile.filing);
  const convNet   = convPerYr - convTax;

  // Split IRA numbers
  const splitPct    = Math.max(0.05, Math.min(0.60, profile.k401SeppSplitPct));
  const seppIra     = t.balance * splitPct;
  const growthIra   = t.balance * (1 - splitPct);
  const seppAmt     = +(seppIra / lifeExp).toFixed(0);
  const seppTotal   = seppAmt * rnor;
  const growthConv  = Math.min(growthIra, convPerYr * rnor);
  const growthTax   = usFederalTax(convPerYr, profile.filing) * Math.min(rnor, Math.ceil(growthIra / convPerYr));
  const growthRoth  = growthConv - growthTax;
  const growthResid = Math.max(0, growthIra - growthConv);    // unconverted growth IRA → treaty at retirement
  const splitBreakageMax = seppTotal * 0.10;

  // Single SEPP numbers
  const singleSepp    = +(t.balance / lifeExp).toFixed(0);
  const singleTotal   = singleSepp * rnor;
  const singleBreakage = singleTotal * 0.10;

  // Roth-only numbers
  const rothOnlyConv  = Math.min(t.balance, convPerYr * rnor);
  const rothOnlyTax   = convTax * Math.min(rnor, Math.ceil(t.balance / convPerYr));
  const rothOnlyNet   = rothOnlyConv - rothOnlyTax;
  const rothOnlyResid = Math.max(0, t.balance - rothOnlyConv);

  const strategyTag = profile.k401Strategy === "sepp_split" ? "RNOR Years (Split IRA — Recommended)"
    : profile.k401Strategy === "roth_only" ? "RNOR Years (Roth Conversions Only)"
    : "RNOR Years (Single SEPP 72(t))";

  return (
    <AssetCard icon="💰" title="Traditional 401k / IRA" tag={strategyTag} enabled={t.enabled} onToggle={v => setT("enabled", v)}>
      <div className="mb-3">
        <Num label="Balance" value={t.balance} onChange={v => setT("balance", v)} step={10000} />
      </div>

      {/* Strategy selector */}
      <div className="mb-3 space-y-1.5">
        <p className="text-xs text-gray-500 mb-1">Early-access strategy:</p>
        {[
          { v: "sepp_split", icon: "⭐", label: "Split IRA (Recommended)", color: "border-purple-600 bg-purple-900/20" },
          { v: "sepp",       icon: "📤", label: "Single SEPP 72(t)",       color: "border-gray-700" },
          { v: "roth_only",  icon: "🔄", label: "Roth Conversions Only",   color: "border-gray-700" },
        ].map(opt => (
          <label key={opt.v} className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors
            ${profile.k401Strategy === opt.v ? opt.color : "border-gray-700 hover:border-gray-600"}`}
            onClick={() => onChange({ ...assets })}>
            <input type="radio" name="sim_k401_strategy" value={opt.v}
              checked={profile.k401Strategy === opt.v}
              onChange={() => {
                // We need to bubble up the profile change — do it via a trick
                // The parent handles this via onApply so we store it in assets metadata
                (profile as any).k401Strategy = opt.v;
                onChange({ ...assets });
              }}
              className="accent-purple-500" />
            <span className="text-xs font-medium text-white">{opt.icon} {opt.label}</span>
          </label>
        ))}
      </div>

      {t.balance > 0 && (
        <>
          {/* ── Split IRA ── */}
          {profile.k401Strategy === "sepp_split" && (
            <div className="space-y-2">
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-gray-400">
                  <span>SEPP IRA: <span className="text-white font-medium">{Math.round(splitPct * 100)}% = {fmtUsd(seppIra)}</span></span>
                  <span>Growth IRA: <span className="text-white font-medium">{Math.round((1-splitPct) * 100)}% = {fmtUsd(growthIra)}</span></span>
                </div>
                <input type="range" min={5} max={60} value={Math.round(splitPct * 100)}
                  onChange={e => { (profile as any).k401SeppSplitPct = +e.target.value / 100; onChange({ ...assets }); }}
                  className="w-full accent-purple-500" />
                <div className="flex justify-between text-[10px] text-gray-600">
                  <span>5% SEPP IRA</span><span>60% SEPP IRA</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-lg bg-gray-900 border border-blue-900/40 space-y-0.5">
                  <p className="text-[10px] font-semibold text-blue-300 mb-1">SEPP IRA ({Math.round(splitPct*100)}%)</p>
                  <CalcRow label="Balance"               value={fmtUsd(seppIra)} />
                  <CalcRow label={`Annual SEPP`}          value={`${fmtUsd(seppAmt)}/yr`} />
                  <CalcRow label="Penalty"               value="$0" highlight="green" note="72(t)" />
                  <CalcRow label="US + India tax"        value="~$0" highlight="green" note="RNOR" />
                  <CalcRow label={`${rnor}-yr total`}    value={fmtUsd(seppTotal)} sep highlight="green" />
                  <CalcRow label="Max breakage risk"     value={fmtUsd(splitBreakageMax)} highlight="red" note="10% × SEPP only" />
                </div>
                <div className="p-2.5 rounded-lg bg-gray-900 border border-emerald-900/40 space-y-0.5">
                  <p className="text-[10px] font-semibold text-emerald-300 mb-1">Growth IRA ({Math.round((1-splitPct)*100)}%)</p>
                  <CalcRow label="Balance"               value={fmtUsd(growthIra)} />
                  <CalcRow label="Roth convert/yr"       value={`${fmtUsd(convPerYr)}/yr`} />
                  <CalcRow label="Tax/yr (12%)"          value={`-${fmtUsd(convTax)}/yr`} highlight="red" />
                  <CalcRow label={`Net to Roth (${rnor} yr)`} value={fmtUsd(growthRoth)} sep highlight="green" />
                  {growthResid > 0 && <CalcRow label="Residual (treaty @59½)" value={fmtUsd(growthResid * 0.75)} note="25% withholding" highlight="green" />}
                  <CalcRow label="No breakage risk"      value="✓" highlight="green" note="not in SEPP" />
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-purple-950/30 border border-purple-800/40 text-xs text-purple-300 space-y-0.5">
                <p className="font-semibold">Why Split IRA?</p>
                <p className="text-[11px] leading-relaxed">
                  SEPP runs only from the <strong>small</strong> IRA — so if you ever need to stop (emergency, life change), the retroactive 10% penalty hits only {fmtUsd(seppIra)}, not your full {fmtUsd(t.balance)} balance. The large Growth IRA is insulated entirely.
                </p>
                <p className="text-[11px] mt-1">
                  vs Single SEPP breakage risk: <span className="text-red-400 font-semibold">{fmtUsd(singleBreakage)}</span> (10% of {fmtUsd(singleTotal)}) — {Math.round((1 - splitBreakageMax / singleBreakage) * 100)}% less risk.
                </p>
              </div>
            </div>
          )}

          {/* ── Single SEPP ── */}
          {profile.k401Strategy === "sepp" && (
            <div className="p-2.5 rounded-lg bg-gray-900 border border-gray-700 space-y-0.5">
              <CalcRow label="Full balance in SEPP"      value={fmtUsd(t.balance)} />
              <CalcRow label={`Annual distribution`}    value={`${fmtUsd(singleSepp)}/yr`} />
              <CalcRow label="Penalty (72(t) exempt)"   value="$0" highlight="green" />
              <CalcRow label="US + India tax (RNOR)"    value="~$0" highlight="green" />
              <CalcRow label={`${rnor}-yr total`}       value={fmtUsd(singleTotal)} sep highlight="green" />
              <CalcRow label="⚠ Max breakage risk"      value={fmtUsd(singleBreakage)} highlight="red" note="10% × all SEPP distributions" />
              <p className="text-[10px] text-yellow-500 mt-1">Tip: Consider Split IRA to reduce breakage risk by {Math.round((1 - splitBreakageMax / singleBreakage) * 100)}%.</p>
            </div>
          )}

          {/* ── Roth Only ── */}
          {profile.k401Strategy === "roth_only" && (
            <div className="p-2.5 rounded-lg bg-gray-900 border border-gray-700 space-y-0.5">
              <CalcRow label="Balance"                    value={fmtUsd(t.balance)} />
              <CalcRow label="Convert/yr (12% bracket)"  value={`${fmtUsd(convPerYr)}/yr`} />
              <CalcRow label="Tax/yr"                    value={`-${fmtUsd(convTax)}/yr`} highlight="red" />
              <CalcRow label={`Converted over ${rnor} yrs`} value={fmtUsd(rothOnlyConv)} sep />
              <CalcRow label="Net to Roth"               value={fmtUsd(rothOnlyNet)} highlight="green" />
              {rothOnlyResid > 0 && (
                <>
                  <CalcRow label="Unconverted balance"   value={fmtUsd(rothOnlyResid)} note="stays invested" sep />
                  <CalcRow label="Accessed at 59½ (treaty 25%)" value={fmtUsd(rothOnlyResid * 0.75)} highlight="green" note="no penalty, 25% withholding" />
                </>
              )}
              <CalcRow label="Early withdrawal penalty"  value="$0" highlight="green" note="no SEPP needed — Roth conversions avoid it" />
            </div>
          )}
        </>
      )}
    </AssetCard>
  );
}

function RothCard({ assets, profile, onChange }: { assets: Assets; profile: Profile; onChange: (a: Assets) => void }) {
  const r = assets.rothIra;
  const set = (k: string, v: any) => onChange({ ...assets, rothIra: { ...r, [k]: v } });
  const indiaTax = r.balance * 0.30;
  const net = r.balance - indiaTax;

  return (
    <AssetCard icon="🔄" title="Roth IRA / 401k Roth" tag="At Retirement (earnings); Contributions accessible now" enabled={r.enabled} onToggle={v => set("enabled", v)}>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <Num label="Total Balance" value={r.balance} onChange={v => set("balance", v)} step={10000} />
        <Num label="Contributions basis (accessible now)" value={profile.rothContributions} onChange={v => {
          (profile as any).rothContributions = v;
          set("enabled", r.enabled);  // trigger re-render
        }} step={5000} />
      </div>
      {profile.rothContributions > 0 && (
        <div className="mb-2 p-2 rounded-lg bg-blue-950/40 border border-blue-800/40 text-xs text-blue-300">
          ℹ {fmtUsd(profile.rothContributions)} of contributions are accessible <strong>right now</strong> — no tax, no penalty, no age limit. Only Roth earnings ({fmtUsd(Math.max(0, r.balance - profile.rothContributions))}) are locked until 59½ or 5-year rule.
        </div>
      )}
      {r.balance > 0 && (
        <div className="p-2.5 rounded-lg bg-gray-900 border border-gray-700 space-y-0.5">
          <CalcRow label="Roth Balance (at retirement)" value={fmtUsd(r.balance)} note="grows tax-free until then" />
          <CalcRow label="US Tax (qualified withdrawal)" value="$0" highlight="green" note="US tax-free after 59½" />
          <CalcRow label="India Tax (~30% slab, ROR)"    value={`-${fmtUsd(indiaTax)}`} highlight="red" note="DTAA 1989 has no Roth exemption" />
          <CalcRow label="Net to India"                  value={fmtUsd(net)} sep highlight="green" />
          <CalcRow label="Net in INR"                    value={fmtInr(net * profile.usdInr)} highlight="green" />
        </div>
      )}
    </AssetCard>
  );
}

function RsuCard({ assets, profile, onChange }: { assets: Assets; profile: Profile; onChange: (a: Assets) => void }) {
  const r = assets.rsu;
  const set = (k: string, v: any) => onChange({ ...assets, rsu: { ...r, [k]: v } });
  const annualIncome = (profile as any).annualIncome || 0;
  const marginalTax = usFederalTax(annualIncome + r.value, profile.filing) - usFederalTax(annualIncome, profile.filing);
  const net = r.value - marginalTax;

  return (
    <AssetCard icon="📦" title="RSU / ESPP" tag="Departure Year" enabled={r.enabled} onToggle={v => set("enabled", v)}>
      <div className="mb-3">
        <Num label="Current Market Value of Vested RSUs" value={r.value} onChange={v => set("value", v)} />
      </div>
      {r.value > 0 && (
        <div className="p-2.5 rounded-lg bg-gray-900 border border-gray-700 space-y-0.5">
          <CalcRow label="RSU Value (taxed as W-2)"    value={fmtUsd(r.value)} />
          <CalcRow label="Federal Marginal Tax"        value={`-${fmtUsd(marginalTax)}`} highlight="red" note={`${((marginalTax/r.value)*100).toFixed(0)}% blended`} />
          <CalcRow label="Early Withdrawal Penalty"   value="N/A" note="RSUs are not retirement accounts" />
          <CalcRow label="Net to India"               value={fmtUsd(net)} sep highlight="green" />
          <CalcRow label="Net in INR"                 value={fmtInr(net * profile.usdInr)} highlight="green" />
        </div>
      )}
    </AssetCard>
  );
}

function SavingsCard({ assets, profile, onChange }: { assets: Assets; profile: Profile; onChange: (a: Assets) => void }) {
  const s = assets.savings;
  const set = (k: string, v: any) => onChange({ ...assets, savings: { ...s, [k]: v } });
  return (
    <AssetCard icon="💵" title="Savings & Checking" tag="Departure Year" enabled={s.enabled} onToggle={v => set("enabled", v)}>
      <div className="mb-3">
        <Num label="Amount to Wire" value={s.amount} onChange={v => set("amount", v)} />
      </div>
      {s.amount > 0 && (
        <div className="p-2.5 rounded-lg bg-gray-900 border border-gray-700 space-y-0.5">
          <CalcRow label="Amount"          value={fmtUsd(s.amount)} />
          <CalcRow label="US Tax"          value="$0" highlight="green" note="already post-tax cash" />
          <CalcRow label="Wire / Admin Fee" value="≈$25–50" note="bank wire fee — not in model" />
          <CalcRow label="Net to NRE"      value={`≈${fmtUsd(s.amount)}`} sep highlight="green" />
          <CalcRow label="Net in INR"      value={fmtInr(s.amount * profile.usdInr)} highlight="green" />
        </div>
      )}
    </AssetCard>
  );
}

function AssetCard({ icon, title, tag, enabled, onToggle, children }: {
  icon: string; title: string; tag: string; enabled: boolean; onToggle: (v: boolean) => void; children: React.ReactNode;
}) {
  return (
    <div className={`rounded-xl border transition-colors ${enabled ? "border-purple-700 bg-gray-900/60" : "border-gray-800 bg-gray-900/20"}`}>
      <div className="flex items-center gap-3 px-4 py-3 cursor-pointer" onClick={() => onToggle(!enabled)}>
        <span className="text-xl">{icon}</span>
        <div className="flex-1">
          <p className="text-sm font-semibold text-white">{title}</p>
          <p className="text-xs text-gray-500">{tag}</p>
        </div>
        <Toggle on={enabled} onChange={onToggle} />
      </div>
      {enabled && <div className="px-4 pb-4 border-t border-gray-800">{children}</div>}
    </div>
  );
}

function StepAssets({ assets, profile, onChange }: { assets: Assets; profile: Profile; onChange: (a: Assets) => void }) {
  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <div className="text-center">
        <div className="text-4xl mb-2">🏦</div>
        <h2 className="text-xl font-bold text-white">Which assets are you moving?</h2>
        <p className="text-sm text-gray-400 mt-1">Toggle each asset on, enter amounts, and see live calculations.</p>
      </div>
      <HomeCard      assets={assets} profile={profile} onChange={onChange} />
      <BrokerageCard assets={assets} profile={profile} onChange={onChange} />
      <Trad401kCard  assets={assets} profile={profile} onChange={onChange} />
      <RothCard      assets={assets} profile={profile} onChange={onChange} />
      <RsuCard       assets={assets} profile={profile} onChange={onChange} />
      <SavingsCard   assets={assets} profile={profile} onChange={onChange} />
    </div>
  );
}

// ── Step 4: Summary ───────────────────────────────────────────────────────────

function StepSummary({ assets, profile, onRunFull }: { assets: Assets; profile: Profile; onRunFull: () => void }) {
  const rnor = computeRnorYears(profile.h1bStart, profile.departureYear);
  const annualIncome = (profile as any).annualIncome || 0;

  // Home
  const homeExcl     = section121Exclusion(profile.filing, assets.home.yearsPrimary);
  const homeGain     = Math.max(0, assets.home.fmv - assets.home.basis);
  const homeTaxable  = Math.max(0, homeGain - homeExcl);
  const homeFed      = assets.home.enabled ? usLtcgTax(homeTaxable, annualIncome, profile.filing) : 0;
  const homeSt       = assets.home.enabled ? stateTax(homeTaxable, profile.state) : 0;
  const homeTax      = homeFed + homeSt;
  const homeNet      = assets.home.enabled ? Math.max(0, assets.home.fmv - homeTax - assets.home.mortgage) : 0;

  // Brokerage
  const brGains   = Math.max(0, assets.brokerage.value - assets.brokerage.basis);
  const brLtcg    = brGains * (assets.brokerage.ltcgPct / 100);
  const brFed     = assets.brokerage.enabled ? usLtcgTax(brLtcg, annualIncome + homeTaxable, profile.filing) : 0;
  const brSt      = assets.brokerage.enabled ? stateTax(brLtcg, profile.state) : 0;
  const brTax     = brFed + brSt;
  const brNet     = assets.brokerage.enabled ? Math.max(0, assets.brokerage.value - brTax) : 0;

  // RSU
  const rsuTax = assets.rsu.enabled ? usFederalTax(annualIncome + assets.rsu.value, profile.filing) - usFederalTax(annualIncome, profile.filing) : 0;
  const rsuNet = assets.rsu.enabled ? assets.rsu.value - rsuTax : 0;

  // Roth (India tax only at retirement)
  const rothIndia = assets.rothIra.enabled ? assets.rothIra.balance * 0.30 : 0;
  const rothNet   = assets.rothIra.enabled ? assets.rothIra.balance - rothIndia : 0;

  // 401k — strategy-aware
  const lifeExp   = Math.max(15, 80 - profile.age);
  const convPerYr = 94_300;
  const convTax   = usFederalTax(convPerYr, profile.filing);
  const splitPct  = Math.max(0.05, Math.min(0.60, profile.k401SeppSplitPct));
  const strategy  = profile.k401Strategy;

  let trad401kRows: any[] = [];
  if (assets.trad401k.enabled && assets.trad401k.balance > 0) {
    const bal = assets.trad401k.balance;
    if (strategy === "sepp_split") {
      const seppIra   = bal * splitPct;
      const growthIra = bal * (1 - splitPct);
      const seppAmt   = +(seppIra / lifeExp).toFixed(0);
      const seppTot   = seppAmt * rnor;
      const growthConv = Math.min(growthIra, convPerYr * rnor);
      const growthTax  = convTax * Math.min(rnor, Math.ceil(growthIra / convPerYr));
      const growthRoth = growthConv - growthTax;
      const growthResid = Math.max(0, growthIra - growthConv);
      trad401kRows = [
        { icon: "📤", label: "SEPP IRA", usTax: 0, net: seppTot, timing: `RNOR Y1–${rnor}`, inr: seppTot * profile.usdInr, note: `${Math.round(splitPct*100)}% of balance, $${Math.round(seppAmt).toLocaleString()}/yr` },
        { icon: "📈", label: "Growth IRA → Roth", usTax: growthTax, net: growthRoth, timing: `RNOR Y1–${rnor}`, inr: growthRoth * profile.usdInr, note: "Roth-converted; insulated from SEPP breakage" },
        ...(growthResid > 0 ? [{ icon: "🏦", label: "Growth IRA residual", usTax: growthResid * 0.25, net: growthResid * 0.75, timing: "At retirement (59½)", inr: growthResid * 0.75 * profile.usdInr, note: "25% treaty rate" }] : []),
      ];
    } else if (strategy === "roth_only") {
      const conv    = Math.min(bal, convPerYr * rnor);
      const cTax    = convTax * Math.min(rnor, Math.ceil(bal / convPerYr));
      const resid   = Math.max(0, bal - conv);
      trad401kRows = [
        { icon: "🔄", label: "Roth Conversion", usTax: cTax, net: conv - cTax, timing: `RNOR Y1–${rnor}`, inr: (conv - cTax) * profile.usdInr, note: "12% bracket" },
        ...(resid > 0 ? [{ icon: "🏦", label: "Remaining 401k", usTax: resid * 0.25, net: resid * 0.75, timing: "At retirement (59½)", inr: resid * 0.75 * profile.usdInr, note: "25% treaty rate" }] : []),
      ];
    } else {
      const sepp    = +(bal / lifeExp).toFixed(0);
      const seppTot = sepp * rnor;
      trad401kRows = [{ icon: "💰", label: "Single SEPP 72(t)", usTax: 0, net: seppTot, timing: `RNOR Y1–${rnor}`, inr: seppTot * profile.usdInr, note: `$${Math.round(sepp).toLocaleString()}/yr` }];
    }
  }

  // Gift to US-citizen children during RNOR
  const giftPerYr  = 18_000 * profile.childrenUsCitizen;
  const giftTotal  = giftPerYr * rnor;

  // Savings
  const savingsNet = assets.savings.enabled ? assets.savings.amount : 0;

  const totalUsTax = homeTax + brTax + rsuTax + trad401kRows.reduce((s: number, r: any) => s + (r.usTax || 0), 0);
  const totalIndia = (homeNet + brNet + rsuNet + savingsNet + trad401kRows.reduce((s: number, r: any) => s + (r.net || 0), 0)) * profile.usdInr;
  const rows = [
    assets.home.enabled      && { icon: "🏠", label: "Home Sale",   usTax: homeTax,  net: homeNet,    timing: "Departure Year", inr: homeNet * profile.usdInr },
    assets.brokerage.enabled && { icon: "📈", label: "Brokerage",   usTax: brTax,    net: brNet,      timing: "Departure Year", inr: brNet * profile.usdInr },
    assets.rsu.enabled       && { icon: "📦", label: "RSU / ESPP",  usTax: rsuTax,   net: rsuNet,     timing: "Departure Year", inr: rsuNet * profile.usdInr },
    assets.savings.enabled   && { icon: "💵", label: "Savings",     usTax: 0,        net: savingsNet, timing: "Departure Year", inr: savingsNet * profile.usdInr },
    ...trad401kRows,
    assets.rothIra.enabled   && { icon: "🔄", label: "Roth IRA",    usTax: 0,        net: rothNet,    timing: "At Retirement",  inr: rothNet * profile.usdInr, note: `India tax: ${fmtUsd(rothIndia)}` },
    profile.childrenUsCitizen > 0 && giftTotal > 0 && { icon: "🎁", label: `Gifts to ${profile.childrenUsCitizen} US-citizen child${profile.childrenUsCitizen > 1 ? "ren" : ""}`, usTax: 0, net: 0, timing: `RNOR Y1–${rnor} (reduces India balance)`, inr: -giftTotal * profile.usdInr, note: `$${(18_000).toLocaleString()}/child/yr, US tax-free` },
    profile.rothContributions > 0 && { icon: "🔓", label: "Roth contributions (accessible now)", usTax: 0, net: profile.rothContributions, timing: "Anytime — no age restriction", inr: profile.rothContributions * profile.usdInr, note: "Principal only, not earnings" },
  ].filter(Boolean) as any[];

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      <div className="text-center">
        <div className="text-4xl mb-2">✅</div>
        <h2 className="text-xl font-bold text-white">Simulation Summary</h2>
        <p className="text-sm text-gray-400 mt-1">Based on your selected assets and {rnor}-year RNOR window.</p>
      </div>

      {/* Headline stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "RNOR Window", value: `${rnor} Years`, sub: `${profile.departureYear}–${profile.departureYear + rnor}`, color: "text-emerald-400" },
          { label: "Total US Tax", value: fmtUsd(totalUsTax), sub: `${((totalUsTax / (rows.reduce((s: number, r: any) => s + r.net + r.usTax, 0) || 1)) * 100).toFixed(1)}% effective`, color: "text-red-400" },
          { label: "Net to India", value: fmtInr(totalIndia), sub: `${fmtUsd(totalIndia / profile.usdInr)} USD`, color: "text-emerald-400" },
        ].map(s => (
          <div key={s.label} className="p-4 rounded-xl bg-gray-900 border border-gray-800 text-center">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">{s.label}</p>
            <p className={`text-xl font-black ${s.color}`}>{s.value}</p>
            <p className="text-xs text-gray-600 mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Per-asset table */}
      {rows.length > 0 && (
        <div className="rounded-xl border border-gray-800 overflow-hidden">
          <div className="bg-gray-900 px-4 py-2 grid grid-cols-5 text-xs text-gray-500 uppercase tracking-wider">
            <div className="col-span-2">Asset</div><div>US Tax</div><div>Net (USD)</div><div>Net (INR)</div>
          </div>
          {rows.map((r: any, i: number) => (
            <div key={i} className="px-4 py-2.5 grid grid-cols-5 text-xs border-t border-gray-800/60 items-center">
              <div className="col-span-2">
                <span className="mr-1">{r.icon}</span>
                <span className="text-white font-medium">{r.label}</span>
                <span className="ml-2 text-gray-600">{r.timing}</span>
                {r.note && <span className="ml-1 text-gray-600">· {r.note}</span>}
              </div>
              <div className="text-red-400">{r.usTax > 0 ? `-${fmtUsd(r.usTax)}` : "—"}</div>
              <div className="text-gray-300">{r.net > 0 ? fmtUsd(r.net) : "—"}</div>
              <div className="text-emerald-400">{r.inr > 0 ? fmtInr(r.inr) : "—"}</div>
            </div>
          ))}
        </div>
      )}

      {rows.length === 0 && (
        <div className="text-center py-8 text-gray-600 text-sm">Enable some assets in the previous step to see the summary.</div>
      )}

      <div className="flex justify-center pt-2">
        <button onClick={onRunFull}
          className="flex items-center gap-2 px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold transition-colors">
          Run Full 20-Year Analysis → <span className="text-xs opacity-70">(populates the main form)</span>
        </button>
      </div>
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

interface TaxSimulatorProps {
  onClose: () => void;
  onApply?: (profile: Profile, assets: Assets) => void;
  initialForm?: Partial<Profile & Assets & any>;
}

const STEPS = ["Departure", "RNOR Window", "Move Assets", "Summary"];

export default function TaxSimulator({ onClose, onApply, initialForm }: TaxSimulatorProps) {
  const [step,    setStep]    = useState(0);
  const [profile, setProfile] = useState<Profile>({ ...DEFAULT_PROFILE, ...(initialForm ?? {}) });
  const [assets,  setAssets]  = useState<Assets>(DEFAULT_ASSETS);

  const canNext = step < STEPS.length - 1;
  const canBack = step > 0;

  function handleRunFull() {
    onApply?.(profile, assets);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border border-gray-700 bg-gray-950 shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
          <div className="flex items-center gap-6">
            {STEPS.map((s, i) => (
              <button key={s} onClick={() => i < step || i === step ? setStep(i) : null}
                className={`flex items-center gap-2 text-sm transition-colors ${i === step ? "text-white font-semibold" : i < step ? "text-purple-400 cursor-pointer hover:text-purple-300" : "text-gray-600 cursor-default"}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs
                  ${i === step ? "bg-purple-600 text-white" : i < step ? "bg-purple-900 text-purple-300" : "bg-gray-800 text-gray-600"}`}>
                  {i < step ? <Check className="h-3 w-3" /> : i + 1}
                </span>
                <span className="hidden sm:block">{s}</span>
              </button>
            ))}
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300 transition-colors"><X className="h-5 w-5" /></button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 0 && <StepDeparture profile={profile} onChange={setProfile} />}
          {step === 1 && <StepRnor      profile={profile} />}
          {step === 2 && <StepAssets    assets={assets}   profile={profile} onChange={setAssets} />}
          {step === 3 && <StepSummary   assets={assets}   profile={profile} onRunFull={handleRunFull} />}
        </div>

        {/* Footer nav */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-800">
          <button onClick={() => setStep(s => s - 1)} disabled={!canBack}
            className="flex items-center gap-1 px-4 py-2 rounded-lg text-sm text-gray-400 hover:text-white disabled:opacity-0 transition-colors">
            <ChevronLeft className="h-4 w-4" /> Back
          </button>
          <span className="text-xs text-gray-600">Step {step + 1} of {STEPS.length}</span>
          {canNext ? (
            <button onClick={() => setStep(s => s + 1)}
              className="flex items-center gap-1 px-4 py-2 rounded-lg text-sm bg-purple-600 hover:bg-purple-500 text-white font-semibold transition-colors">
              Next <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <div className="w-20" />
          )}
        </div>

      </div>
    </div>
  );
}
