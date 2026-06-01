"use client";

import { useState } from "react";
import {
  BookOpen, ClipboardList, Brain, BarChart2, Info, CheckCircle2,
  AlertCircle, ChevronDown, ChevronUp, Play, ShieldAlert, Clock,
} from "lucide-react";

// ── Primitives ────────────────────────────────────────────────────────────────

function GuideSection({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border border-gray-800 rounded-xl overflow-hidden">
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-5 py-4 bg-gray-900 hover:bg-gray-800/60 transition-colors text-left">
        <span className="text-purple-400">{icon}</span>
        <span className="flex-1 font-semibold text-white text-sm">{title}</span>
        {open ? <ChevronUp className="h-4 w-4 text-gray-500" /> : <ChevronDown className="h-4 w-4 text-gray-500" />}
      </button>
      {open && <div className="px-5 pb-5 pt-3 bg-gray-950 space-y-3">{children}</div>}
    </div>
  );
}

function GlossaryTerm({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 py-2 border-b border-gray-800/60 last:border-0">
      <span className="text-purple-300 font-mono text-xs font-bold whitespace-nowrap mt-0.5 w-32 shrink-0">{term}</span>
      <span className="text-gray-400 text-xs leading-relaxed">{children}</span>
    </div>
  );
}

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2 p-3 rounded-lg bg-blue-950/40 border border-blue-800/40">
      <Info className="h-3.5 w-3.5 text-blue-400 shrink-0 mt-0.5" />
      <span className="text-xs text-blue-300 leading-relaxed">{children}</span>
    </div>
  );
}

function Warn({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2 p-3 rounded-lg bg-yellow-950/30 border border-yellow-800/40">
      <AlertCircle className="h-3.5 w-3.5 text-yellow-400 shrink-0 mt-0.5" />
      <span className="text-xs text-yellow-300 leading-relaxed">{children}</span>
    </div>
  );
}

function FieldRow({ label, desc }: { label: string; desc: string }) {
  return (
    <div className="flex gap-3 py-1.5 border-b border-gray-800/40 last:border-0">
      <span className="text-gray-300 text-xs font-medium w-52 shrink-0">{label}</span>
      <span className="text-gray-500 text-xs leading-relaxed">{desc}</span>
    </div>
  );
}

function ColRow({ col, desc }: { col: string; desc: string }) {
  return (
    <div className="flex gap-3 py-1.5 border-b border-gray-800/40 last:border-0">
      <span className="text-emerald-400 font-mono text-xs w-36 shrink-0">{col}</span>
      <span className="text-gray-400 text-xs leading-relaxed">{desc}</span>
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

export default function TaxAdvisorGuide() {
  return (
    <div className="max-w-3xl mx-auto py-6 space-y-4">

      {/* Header */}
      <div className="text-center mb-6">
        <div className="text-4xl mb-3">🧾</div>
        <h1 className="text-xl font-bold text-white mb-1">US → India Tax Advisor</h1>
        <p className="text-sm text-gray-400">H1B relocation tax planning — fill in your profile on the left, then run the analysis.</p>
      </div>

      {/* ── Section 1: Entering data ── */}
      <GuideSection icon={<ClipboardList className="h-5 w-5" />} title="1 — How to Enter Your Data">
        <p className="text-xs text-gray-400 leading-relaxed">Fill every section on the left panel. Sections are collapsed by default — click the header to expand. You can also <strong className="text-gray-200">Import</strong> a previously saved CSV or click <strong className="text-gray-200">Template</strong> to download a prefilled CSV you can edit and re-upload.</p>

        <div className="mt-3 space-y-4">

          <div>
            <p className="text-xs font-semibold text-gray-300 mb-2">👤 Personal & Immigration</p>
            <div className="space-y-0">
              <FieldRow label="Your Age / Spouse Age" desc="Current ages — used to calculate RNOR window duration and SEPP life-expectancy factor." />
              <FieldRow label="Filing Status" desc="Married Filing Jointly (mfj) doubles the §121 home exclusion to $500k and raises LTCG brackets." />
              <FieldRow label="H1B Start Year" desc="Year your first H1B started (not OPT). Determines how many years count toward India's residency test and your RNOR eligibility." />
              <FieldRow label="Planned Departure" desc="Date you physically leave the US for good. The analysis year-by-year projection starts from this year." />
              <FieldRow label="US / India State" desc="US state drives state income tax rate (CA = 13.3%). India state is for future reference." />
              <FieldRow label="Target Retirement Age" desc="Age at which you plan to stop working. Determines how many RNOR/ROR years appear in the cashflow timeline." />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-300 mb-2">💰 Retirement Accounts</p>
            <div className="space-y-0">
              <FieldRow label="401k Traditional / IRA Traditional" desc="Pre-tax balances — contributions were tax-deferred. Withdrawals are fully taxable as ordinary income. Subject to 10% early withdrawal penalty before age 59½ (avoided via SEPP 72(t))." />
              <FieldRow label="401k Roth / Roth IRA" desc="After-tax balances — qualified withdrawals are US tax-free. India may tax under DTAA (no explicit Roth exemption in the 1989 treaty)." />
              <FieldRow label="HSA" desc="Health Savings Account — US tax-free for medical expenses. Taxed as ordinary income in India once you become ROR." />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-300 mb-2">📈 Brokerage & Cash</p>
            <div className="space-y-0">
              <FieldRow label="Total Portfolio Value" desc="Current market value of your taxable brokerage account (e.g. Schwab, Fidelity, Vanguard)." />
              <FieldRow label="Total Value − Total Profit" desc="Your cost basis — what you originally paid. Gain = Portfolio Value − Cost Basis." />
              <FieldRow label="% of profit held > 1 year" desc="Portion of your gains that qualify for Long-Term Capital Gains (LTCG) rates (0% / 15% / 20%). The rest is Short-Term and taxed as ordinary income." />
              <FieldRow label="Savings + Checking" desc="Cash in US bank accounts to be wired to your India NRE account at departure." />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-300 mb-2">🏠 Real Estate</p>
            <div className="space-y-0">
              <FieldRow label="Home value (FMV)" desc="Current fair market value — what the home would sell for today." />
              <FieldRow label="Cost Basis" desc="Original purchase price plus any major improvements (new roof, kitchen remodel, additions). Do NOT include maintenance." />
              <FieldRow label="Outstanding mortgage" desc="Loan balance that gets paid off at closing. Reduces your net proceeds but does NOT affect the taxable gain." />
              <FieldRow label="Years as primary residence" desc="Must be ≥ 2 of the last 5 years to claim the §121 exclusion ($500k MFJ / $250k single) on capital gains." />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-300 mb-2">📦 RSU & ESPP</p>
            <div className="space-y-0">
              <FieldRow label="RSU Vested Value" desc="Current market value of vested RSU shares you still hold. These are taxed as ordinary income when sold." />
              <FieldRow label="ESPP Value / Cost Basis" desc="Current value and your purchase price. The 15% discount is taxed as ordinary income; any additional gain may be LTCG." />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-300 mb-2">📊 Income & Assumptions</p>
            <div className="space-y-0">
              <FieldRow label="Annual US Income (departure year)" desc="Your W-2 salary for the departure year only. Used to determine your LTCG tax bracket (higher income = less 0% LTCG room)." />
              <FieldRow label="India Annual Income (₹)" desc="Expected India salary or consulting income. Used to calculate India slab tax during ROR years." />
              <FieldRow label="USD/INR Rate" desc="Exchange rate used to convert net USD proceeds to ₹ for the India Balance column. Use a projected rate for future years." />
              <FieldRow label="Annual Return %" desc="Assumed growth rate on retirement accounts still invested in the US between departure and retirement." />
            </div>
          </div>

          <Tip>You can leave sections at zero if they don't apply — the analysis will skip them automatically.</Tip>
        </div>
      </GuideSection>

      {/* ── Section 2: Running the analysis ── */}
      <GuideSection icon={<Play className="h-5 w-5" />} title="2 — Running the Tax Analysis">
        <div className="space-y-3">
          <p className="text-xs text-gray-400 leading-relaxed">Once your profile is filled, click <strong className="text-white">Run Tax Analysis</strong> at the bottom of the left panel. The engine runs in ~3–5 seconds and produces four outputs:</p>

          <div className="grid grid-cols-2 gap-3">
            {[
              ["📋 10 Scenario Cards", "Side-by-side comparison of every major strategy: SEPP 72(t), Roth ladder, LTCG harvest, home sale timing, and more. Each card shows net ₹, risk level, and key actions."],
              ["📅 Cashflow Timeline", "Year-by-year projection from departure to retirement + 2 years. Shows exactly what moves in each year and what it costs."],
              ["🏦 Asset Overview", "Each account with its recommended strategy, timing, and estimated tax."],
              ["✅ Compliance Checklist", "Critical US and India filing deadlines — FBAR, Form 8938, ITR, FEMA — with priority flags."],
            ].map(([title, desc]) => (
              <div key={title} className="p-3 rounded-lg bg-gray-900 border border-gray-800">
                <p className="text-xs font-semibold text-gray-200 mb-1">{title}</p>
                <p className="text-xs text-gray-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>

          <Warn>The analysis is based solely on the numbers you enter. It does not fetch live account data. Re-run whenever you update your profile.</Warn>
        </div>
      </GuideSection>

      {/* ── Section 3: AI advisor ── */}
      <GuideSection icon={<Brain className="h-5 w-5" />} title="3 — AI Tax Advisor Narrative">
        <div className="space-y-3">
          <p className="text-xs text-gray-400 leading-relaxed">After running the analysis, a <strong className="text-white">Get AI Advice</strong> button appears. The AI reads your full profile and all 10 scenario results, then streams a personalised narrative covering:</p>

          <ul className="space-y-1.5">
            {[
              "Which strategy maximises your net ₹ and why",
              "Timing decisions — what to do before vs. after departure",
              "Risks specific to your profile (SEPP breakage window, Roth 5-year clock, PFIC exposure from Indian mutual funds)",
              "India-side actions: NRE/NRO setup, RNOR declaration, LRS cap planning",
              "Treaty positions and grey areas you should discuss with a CA/CPA",
            ].map(pt => (
              <li key={pt} className="flex gap-2 text-xs text-gray-400">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                {pt}
              </li>
            ))}
          </ul>

          <div className="flex gap-3 mt-2">
            <div className="flex-1 p-3 rounded-lg bg-gray-900 border border-gray-800">
              <p className="text-xs font-semibold text-gray-300 mb-1">📄 Export to PDF</p>
              <p className="text-xs text-gray-500">Once the AI narrative is complete, click <strong className="text-gray-300">Export PDF</strong> to download a formatted report combining the scenario tables, timeline, compliance checklist, and the full AI narrative.</p>
            </div>
            <div className="flex-1 p-3 rounded-lg bg-gray-900 border border-gray-800">
              <p className="text-xs font-semibold text-gray-300 mb-1">⏹ Stop Streaming</p>
              <p className="text-xs text-gray-500">You can stop the AI mid-stream at any time and still export whatever has been generated so far.</p>
            </div>
          </div>

          <Tip>The AI advisor is powered by Claude. It reasons over your actual numbers — not generic advice. The more accurately you fill in the form, the more specific and actionable the output.</Tip>
        </div>
      </GuideSection>

      {/* ── Section 4: Reading the report ── */}
      <GuideSection icon={<BarChart2 className="h-5 w-5" />} title="4 — Reading & Interpreting the Report">
        <div className="space-y-5">

          <div>
            <p className="text-xs font-semibold text-gray-300 mb-2">Summary bar (top of results)</p>
            <p className="text-xs text-gray-400 leading-relaxed mb-2">Shows your total US assets, RNOR window duration (how many years you have to transfer wealth tax-efficiently), and years to retirement. The RNOR window is the most time-sensitive number in the whole plan.</p>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-300 mb-2">Scenario cards</p>
            <p className="text-xs text-gray-400 leading-relaxed mb-2">Each card represents a strategy. Compare <strong className="text-gray-200">Net immediately (₹)</strong> across cards to find the highest-value approach. Check <strong className="text-gray-200">Risk level</strong> and <strong className="text-gray-200">Complexity</strong> to match your comfort level.</p>
            <div className="flex gap-2 flex-wrap">
              {[["🟢 Low risk", "text-emerald-400"], ["🟡 Medium risk", "text-yellow-400"], ["🔴 High risk", "text-red-400"]].map(([label, cls]) => (
                <span key={label} className={`text-xs px-2 py-0.5 rounded border border-gray-700 ${cls}`}>{label}</span>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-300 mb-2">Cashflow Timeline — column guide</p>
            <div className="space-y-0">
              <ColRow col="Withdrawn ($)" desc="Gross asset value liquidated this year — before taxes or mortgage payoff. Home FMV + brokerage value + RSU + savings." />
              <ColRow col="US Tax ($)" desc="Federal LTCG tax + state tax paid in the US this year. Does NOT include the early withdrawal penalty (avoided by SEPP/Roth strategies)." />
              <ColRow col="India Tax (₹)" desc="India income tax on amounts taxable in India. Zero during NRI and RNOR years for foreign-sourced income. Kicks in once you become ROR." />
              <ColRow col="Net → India" desc="Net USD actually wired to your India NRE account this year: Withdrawn − US Tax − mortgage payoff. Converted to ₹ using your USD/INR rate." />
              <ColRow col="India Balance" desc="Cumulative ₹ balance in India, compounding at 7.5% NRE FD rate each year. This is your growing wealth base in India." />
              <ColRow col="US Balance" desc="Remaining US retirement accounts (traditional 401k + Roth) still invested. Drawn down gradually via SEPP and Roth conversions over the RNOR/ROR years." />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-300 mb-2">SEPP warning rows</p>
            <p className="text-xs text-gray-400 leading-relaxed">Every year where a SEPP distribution occurs shows a breakage warning:</p>
            <div className="mt-2 space-y-2">
              <div className="p-2.5 rounded bg-yellow-950/30 border border-yellow-800/40 text-xs text-yellow-300">
                ⚠ Breakage risk: modifying SEPP now triggers $X,XXX retroactive penalty (N yrs left in required period)
              </div>
              <div className="p-2.5 rounded bg-emerald-950/30 border border-emerald-800/40 text-xs text-emerald-300">
                ✓ SEPP safe-harbour complete — stream can now be modified without penalty
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-2">The penalty is 10% × all cumulative SEPP distributions to date, charged retroactively + interest. It grows each year as more distributions accumulate.</p>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-300 mb-2">Compliance checklist</p>
            <p className="text-xs text-gray-400 leading-relaxed">Colour-coded by urgency. Act on <strong className="text-red-400">Critical</strong> items first — missing FBAR or Form 8938 carries penalties of $10k–$100k per violation. <strong className="text-yellow-400">Important</strong> items affect tax efficiency. <strong className="text-emerald-400">Advisory</strong> items are optimisations.</p>
          </div>

        </div>
      </GuideSection>

      {/* ── Prerequisites ── */}
      <GuideSection icon={<Clock className="h-5 w-5" />} title="5 — Prerequisites Before You Leave">
        <div className="space-y-5">

          <Warn>Most of these must be done while you are still a US resident. Doing them after departure is either impossible, significantly more expensive, or legally risky.</Warn>

          {/* Timeline */}
          {[
            {
              when: "12 months before",
              color: "border-blue-700 bg-blue-950/20",
              headerColor: "text-blue-300",
              items: [
                { label: "Verify brokerage NRI policy", desc: "Call or check your brokerage's policy for non-US residents. Vanguard typically closes non-resident accounts; Interactive Brokers is most NRI-friendly. Allow 3–4 months to transfer if you need to switch." },
                { label: "Check 401k plan rules", desc: "Most employer 401k plans do not allow 72(t) SEPP distributions while you're still an active participant. You must roll the 401k to an IRA first — this requires separation from the employer." },
                { label: "Open NRE account", desc: "Apply to a major Indian bank (HDFC, ICICI, Axis, SBI, Kotak). Processing takes 2–4 weeks. The NRE account is required to receive USD wires from the US tax-free." },
              ],
            },
            {
              when: "6 months before",
              color: "border-purple-700 bg-purple-950/20",
              headerColor: "text-purple-300",
              items: [
                { label: "Roll 401k to two IRAs (Split IRA)", desc: "Initiate a direct trustee-to-trustee rollover to two separate IRA accounts at a NRI-friendly custodian. Direct rollover avoids the mandatory 20% withholding that applies to indirect rollovers. Do NOT mix both IRAs into one if using the Split IRA strategy." },
                { label: "Set up SEPP 72(t) — while still a US resident", desc: "Once you become a non-resident alien, custodians may refuse to honour a new SEPP election or may default to 30% NRA withholding. Set up SEPP before departure and file IRS Form 5329 to document the 72(t) exception." },
                { label: "List home for sale", desc: "The home sale must close while you are still a US resident to claim the §121 exclusion without FIRPTA complications. Allow 45–60 days for closing after signing. If the sale cannot close before departure, file Form 8288-B to request IRS reduction of FIRPTA withholding." },
                { label: "Formally sever state domicile", desc: "Change voter registration, surrender driver's licence, close state bank accounts, notify employer payroll. California and New York aggressively audit domicile — they can assert residency and tax worldwide income for years after you leave if the cut is not clean." },
              ],
            },
            {
              when: "3 months before",
              color: "border-emerald-700 bg-emerald-950/20",
              headerColor: "text-emerald-300",
              items: [
                { label: "Harvest brokerage LTCG", desc: "US resident LTCG rates (0%/15%/20%) are far lower than non-resident rates (typically 30% flat). Sell appreciated positions before departure. If income is low enough in the departure year, 0% federal rate may apply." },
                { label: "Liquidate RSUs / ESPP", desc: "RSU income is W-2 ordinary income taxed at your marginal rate. As a non-resident, the taxation and withholding become complex. Sell before departure." },
                { label: "Max out HSA contributions (pro-rated)", desc: "HSA contributions are tax-deductible. You can contribute up to the annual limit pro-rated for months enrolled in an HDHP. Gather ALL past medical expense receipts — there is no time limit on HSA reimbursements." },
                { label: "File W-8BEN with every US financial institution", desc: "Submit to your 401k custodian, IRA custodian, brokerage, and any dividend-paying entities. Without W-8BEN, payers default to 30% NRA withholding instead of the 25% treaty rate." },
              ],
            },
            {
              when: "At departure",
              color: "border-yellow-700 bg-yellow-950/20",
              headerColor: "text-yellow-300",
              items: [
                { label: "File change of address with IRS (Form 8822)", desc: "Required so IRS correspondence reaches you. Use a US forwarding address (family member or mail service) in addition to Indian address." },
                { label: "Notify SSA of departure", desc: "Notify Social Security Administration of your overseas address to ensure future correspondence is delivered correctly." },
                { label: "Convert India savings account to NRO", desc: "An Indian resident account cannot be kept as a non-resident — your bank must convert it to an NRO (Non-Resident Ordinary) account within a reasonable time." },
              ],
            },
            {
              when: "First year in India",
              color: "border-red-800 bg-red-950/20",
              headerColor: "text-red-300",
              items: [
                { label: "File dual-status US return (hire a cross-border CPA)", desc: "The departure year return is Form 1040 for the resident period + Form 1040-NR for the non-resident period. Cannot take the standard deduction on a dual-status return — must itemize. This is complex; a CPA familiar with both sides is strongly recommended." },
                { label: "File FBAR (FinCEN 114)", desc: "Required if any foreign bank account exceeded $10,000 at any point. Filed separately from your tax return at bsaefiling.fincen.treas.gov. Deadline: April 15, auto-extended to October 15." },
                { label: "File India ITR with Schedule FA + Form 67", desc: "Declare all US accounts (401k, IRA, brokerage, bank) in Schedule FA. Claim DTAA credit for US taxes paid via Form 67 — must be submitted online before the ITR deadline or the credit is permanently lost." },
                { label: "Declare RNOR status to Indian IT department", desc: "File your Indian ITR claiming RNOR status. Foreign-sourced income is exempt from Indian tax during RNOR. Keep documentation of US tax returns, W-2, and departure date." },
              ],
            },
          ].map(phase => (
            <div key={phase.when} className={`rounded-xl border ${phase.color} overflow-hidden`}>
              <div className={`px-4 py-2 font-semibold text-xs uppercase tracking-wider ${phase.headerColor}`}>{phase.when}</div>
              <div className="divide-y divide-gray-800/40">
                {phase.items.map(item => (
                  <div key={item.label} className="px-4 py-2.5 flex gap-3">
                    <CheckCircle2 className="h-3.5 w-3.5 text-gray-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-gray-200">{item.label}</p>
                      <p className="text-xs text-gray-500 leading-relaxed mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

        </div>
      </GuideSection>

      {/* ── Model Assumptions ── */}
      <GuideSection icon={<ShieldAlert className="h-5 w-5" />} title="6 — What the Calculator Assumes (& Doesn't Cover)">
        <div className="space-y-3">

          <Warn>The calculator is a planning tool, not tax advice. These assumptions may not hold for your situation — verify each one with a cross-border CPA before executing.</Warn>

          <div className="space-y-0">
            {[
              { label: "Home sale closes as US resident",       risk: "If title transfers after departure, FIRPTA applies (15% withholding on gross sale price). File Form 8288-B to request reduction." },
              { label: "Departure year uses full-year standard deduction", risk: "Actual departure year is a dual-status return — standard deduction is not available. Actual tax may be higher than shown." },
              { label: "SEPP initiated while still US resident", risk: "Custodians may refuse or impose 30% NRA withholding on SEPP started as a non-resident alien." },
              { label: "California state tax uses flat 13.3% rate", risk: "CA has progressive brackets; in low-income RNOR years the effective rate is lower. Also: CA does not recognise federal treaties — CA-sourced income is taxable regardless." },
              { label: "Roth 5-year conversion rule is not enforced", risk: "Each conversion has its own 5-year holding period. Withdrawing within 5 years triggers 10% penalty on that conversion amount." },
              { label: "AMT is not calculated",                 risk: "Large Roth conversions may trigger AMT, reducing the benefit of the 12% bracket conversion strategy." },
              { label: "India's treatment of Roth IRA uses 30% flat rate", risk: "The 1989 DTAA predates Roth IRAs. India's actual treatment is unresolved — some CAs argue for partial exemption. 30% is conservative." },
              { label: "RNOR years computed from H1B duration alone", risk: "Actual RNOR computation requires counting India visits over the last 7 years. Frequent India visitors may qualify for fewer RNOR years." },
              { label: "Social Security: no US-India Totalization Agreement", risk: "SS taxes paid on H1B are not recoverable unless you earn 40+ quarters. No agreement allows combining Indian provident fund credits with US quarters." },
              { label: "Gift tax: annual exclusion only, no lifetime tracking", risk: "The model does not track cumulative lifetime gifts against the federal lifetime exemption ($13.61M in 2024, scheduled to drop to ~$7M after 2025)." },
            ].map(a => (
              <FieldRow key={a.label} label={a.label} desc={a.risk} />
            ))}
          </div>

        </div>
      </GuideSection>

      {/* ── Glossary ── */}
      <GuideSection icon={<BookOpen className="h-5 w-5" />} title="Glossary of Key Terms">
        <div className="space-y-0">
          <GlossaryTerm term="RNOR">Resident but Not Ordinarily Resident — India tax status for 2–3 years after return. Foreign-sourced income (US investments, NRE interest) is exempt from Indian tax. The most valuable window in the plan.</GlossaryTerm>
          <GlossaryTerm term="NRE Account">Non-Resident External rupee account in an Indian bank. Funded by foreign remittances. Interest is 100% tax-free. Repatriation to the US is unrestricted.</GlossaryTerm>
          <GlossaryTerm term="NRO Account">Non-Resident Ordinary account for India-sourced income (rent, dividends). Interest is taxable in India. Repatriation is capped at $1M/year.</GlossaryTerm>
          <GlossaryTerm term="SEPP / 72(t)">Substantially Equal Periodic Payments — IRS rule that lets you withdraw from your 401k/IRA before age 59½ without the 10% early withdrawal penalty, provided you take fixed annual amounts for at least 5 years or until age 59½ (whichever is later).</GlossaryTerm>
          <GlossaryTerm term="§121 Exclusion">IRC Section 121 — lets you exclude up to $500k (MFJ) or $250k (single) of home sale gain from US federal tax, provided you lived in it as primary residence for 2 of the last 5 years.</GlossaryTerm>
          <GlossaryTerm term="LTCG">Long-Term Capital Gains — profit on assets held more than one year. Taxed at 0%, 15%, or 20% federal (vs. up to 37% for short-term / ordinary income). California does not distinguish — all gains taxed as ordinary income at up to 13.3%.</GlossaryTerm>
          <GlossaryTerm term="Roth Ladder">Strategy of converting traditional 401k/IRA to Roth during RNOR years when US ordinary income is low (no salary). Pay income tax now at a low rate; future Roth growth and qualified withdrawals are US tax-free.</GlossaryTerm>
          <GlossaryTerm term="DTAA">Double Taxation Avoidance Agreement (US–India, 1989). Prevents the same income from being taxed in both countries. Article 20 covers pension/retirement income. Note: the treaty pre-dates Roth IRAs and has no specific Roth exemption — India may tax Roth withdrawals as ROR.</GlossaryTerm>
          <GlossaryTerm term="FBAR">FinCEN Report 114 — required annually if the total of all foreign financial accounts exceeded $10,000 at any point during the year. Penalty for wilful non-filing: up to $100,000 or 50% of account value per violation.</GlossaryTerm>
          <GlossaryTerm term="Form 8938">FATCA filing — required if foreign financial assets exceed $200k (MFJ, abroad) or $50k (single, US-based). Filed with your US tax return. Overlaps with but is separate from FBAR.</GlossaryTerm>
          <GlossaryTerm term="LRS">Liberalised Remittance Scheme — RBI rule allowing Indian residents to remit up to $250k per year abroad. Applies to you once you become ROR. Plan all large outward transfers (back to US) before becoming ROR.</GlossaryTerm>
          <GlossaryTerm term="PFIC">Passive Foreign Investment Company — most Indian mutual funds qualify. Holding them as a US person triggers punitive US tax treatment (Form 8621 annually). Prefer direct Indian stocks over MFs while still a US person/green card holder.</GlossaryTerm>
        </div>
      </GuideSection>

    </div>
  );
}
