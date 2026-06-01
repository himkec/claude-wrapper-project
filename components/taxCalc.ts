// Client-side tax calculation helpers (mirrors Python tax_engine/calculations.py)

export const STATE_RATES: Record<string, number> = {
  CA: 0.133, NY: 0.109, NJ: 0.1075, OR: 0.099, MN: 0.0985, VT: 0.0875,
  MA: 0.09,  IL: 0.0495, DC: 0.1075, VA: 0.0575, GA: 0.0549, NC: 0.0475,
  CO: 0.044, PA: 0.0307, AZ: 0.025,  SC: 0.065,  WI: 0.0765, CT: 0.0699,
  MD: 0.0575, OH: 0.0399, MI: 0.0425, IN: 0.031,  KY: 0.045,
  TX: 0, FL: 0, WA: 0, NV: 0, SD: 0, WY: 0, AK: 0, TN: 0, NH: 0,
};

const MFJ = { std: 29_200, t0: 94_050,  t15: 583_750 };
const SGL = { std: 14_600, t0: 47_025,  t15: 518_900 };

const MFJ_BRACKETS = [[23200,0.10],[94300,0.12],[201050,0.22],[383900,0.24],[487450,0.32],[731200,0.35],[Infinity,0.37]] as const;
const SGL_BRACKETS = [[11600,0.10],[47150,0.12],[100525,0.22],[191950,0.24],[243725,0.32],[365600,0.35],[Infinity,0.37]] as const;

export function usLtcgTax(ltcg: number, ordIncome: number, filing: string): number {
  const { std, t0, t15 } = filing === "mfj" ? MFJ : SGL;
  const agi    = Math.max(0, ordIncome - std);
  const room0  = Math.max(0, t0  - agi);
  const in0    = Math.min(ltcg, room0);
  const room15 = Math.max(0, t15 - Math.max(agi, t0));
  const in15   = Math.min(ltcg - in0, room15);
  const in20   = Math.max(0, ltcg - in0 - in15);
  return +(in15 * 0.15 + in20 * 0.20).toFixed(2);
}

export function usFederalTax(income: number, filing: string): number {
  const brackets = filing === "mfj" ? MFJ_BRACKETS : SGL_BRACKETS;
  const std      = filing === "mfj" ? 29_200 : 14_600;
  const taxable  = Math.max(0, income - std);
  let tax = 0, prev = 0;
  for (const [thr, rate] of brackets) {
    if (taxable <= prev) break;
    tax += (Math.min(taxable, thr) - prev) * rate;
    prev = thr;
  }
  return +tax.toFixed(2);
}

export function stateTax(amount: number, state: string): number {
  return +(amount * (STATE_RATES[state?.toUpperCase()] ?? 0.05)).toFixed(2);
}

export function section121Exclusion(filing: string, yearsPrimary: number): number {
  if (yearsPrimary < 2) return 0;
  return filing === "mfj" ? 500_000 : 250_000;
}

/** Simplified RNOR window: based on H1B duration */
export function computeRnorYears(h1bStart: number, departureYear: number): number {
  const h1bYears = departureYear - h1bStart;
  if (h1bYears >= 9) return 3;
  if (h1bYears >= 4) return 2;
  return 0;
}

/** Format INR */
export function fmtInr(v: number): string {
  if (v >= 1e7) return `₹${(v / 1e7).toFixed(2)} Cr`;
  if (v >= 1e5) return `₹${(v / 1e5).toFixed(2)} L`;
  return `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export function fmtUsd(v: number): string {
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  return `$${v.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}
