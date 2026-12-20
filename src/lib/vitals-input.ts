import { kgToLb, lbToKg } from "@/lib/units";

/** Plausible human ranges; the MCP server enforces the same bounds on writes. */
export const VITAL_LIMITS = {
  weightKg: [20, 400],
  systolic: [60, 260],
  diastolic: [30, 200],
  pulse: [25, 250],
} as const;

export type InputIssue = "invalid" | "low" | "high";

/**
 * Reads a typed number the way people type it: "72,4" (decimal comma), spaces,
 * a trailing unit. Empty → null; anything else unreadable → NaN.
 */
export function parseTypedNumber(raw: string): number | null {
  const text = raw
    .trim()
    .replace(/\s+/g, "")
    .replace(/(kg|кг|lbs?|фунт\w*|mmhg|ммрт\.?ст\.?|bpm|уд\/мин)$/i, "")
    .replace(",", ".");
  if (!text) return null;
  if (!/^[+]?\d*\.?\d+$/.test(text)) return Number.NaN;
  return Number(text);
}

function checkRange(
  value: number | null,
  [min, max]: readonly [number, number],
): InputIssue | null {
  if (value == null) return null;
  if (!Number.isFinite(value)) return "invalid";
  if (value < min) return "low";
  if (value > max) return "high";
  return null;
}

export type WeightCheck =
  { ok: true; kg: number } | { ok: false; issue: InputIssue | "empty"; min: number; max: number };

/** Validates a weight typed in the profile's units; bounds come back in the same units. */
export function checkWeight(raw: string, imperial: boolean): WeightCheck {
  const value = parseTypedNumber(raw);
  const [minKg, maxKg] = VITAL_LIMITS.weightKg;
  const min = imperial ? Math.round(kgToLb(minKg)) : minKg;
  const max = imperial ? Math.round(kgToLb(maxKg)) : maxKg;
  if (value == null) return { ok: false, issue: "empty", min, max };
  const kg = imperial ? lbToKg(value) : value;
  const issue = checkRange(Number.isFinite(value) ? kg : Number.NaN, VITAL_LIMITS.weightKg);
  if (issue) return { ok: false, issue, min, max };
  return { ok: true, kg: Math.round(kg * 100) / 100 };
}

export type LastWeight = { kg: number; date: string };

/**
 * Hints for a weight that is probably a typo: entered in the other unit
 * system, or a jump bigger than a body changes in that time. Day-to-day
 * swings of 1–2 kg are normal, so the allowance starts at max(3 kg, 4%) and
 * grows with the gap between readings.
 */
export function weightHint(
  kg: number,
  date: string,
  last: LastWeight | null,
  imperial: boolean,
): { kind: "otherUnit" } | { kind: "jump"; deltaKg: number; days: number } | null {
  if (!last) return null;
  const otherUnitKg = imperial ? kgToLb(kg) : lbToKg(kg);
  const delta = kg - last.kg;
  if (Math.abs(otherUnitKg - last.kg) < Math.max(2, last.kg * 0.03) && Math.abs(delta) > 10) {
    return { kind: "otherUnit" };
  }
  const days = Math.max(1, Math.abs(daysBetween(last.date, date)));
  const allowance = Math.max(3, last.kg * 0.04) + 0.15 * days;
  if (Math.abs(delta) > allowance) {
    return { kind: "jump", deltaKg: Math.round(delta * 10) / 10, days };
  }
  return null;
}

export type BpIssues = {
  systolic?: InputIssue;
  diastolic?: InputIssue;
  pulse?: InputIssue;
  /** Systolic not above diastolic: the two were probably swapped. */
  order?: true;
};

export type BpCheck =
  | { ok: true; systolic: number; diastolic: number; pulse: number | null }
  | { ok: false; complete: boolean; issues: BpIssues };

export function checkBp(sysRaw: string, diaRaw: string, pulseRaw: string): BpCheck {
  const systolic = parseTypedNumber(sysRaw);
  const diastolic = parseTypedNumber(diaRaw);
  const pulse = parseTypedNumber(pulseRaw);
  const issues: BpIssues = {};
  const integer = (v: number | null) => (v != null && !Number.isInteger(v) ? Number.NaN : v);
  const s = checkRange(integer(systolic), VITAL_LIMITS.systolic);
  const d = checkRange(integer(diastolic), VITAL_LIMITS.diastolic);
  const p = checkRange(integer(pulse), VITAL_LIMITS.pulse);
  if (s) issues.systolic = s;
  if (d) issues.diastolic = d;
  if (p) issues.pulse = p;
  const complete = systolic != null && diastolic != null;
  if (complete && !s && !d && systolic! <= diastolic!) issues.order = true;
  if (!complete || Object.keys(issues).length) return { ok: false, complete, issues };
  return { ok: true, systolic: systolic!, diastolic: diastolic!, pulse };
}

/**
 * "120/80", "120 80", "120/80 64" or "120/80/64" typed or pasted into one
 * field → its parts. Null when the text is not a whole reading.
 */
export function splitBpText(
  text: string,
): { systolic: string; diastolic: string; pulse: string } | null {
  const m = text.trim().match(/^(\d{2,3})\s*[/\\\s]\s*(\d{2,3})(?:\s*[/\\\s,;]\s*(\d{2,3}))?$/);
  if (!m) return null;
  return { systolic: m[1], diastolic: m[2], pulse: m[3] ?? "" };
}

/** Below 90/60 is commonly called low blood pressure. */
export function isLowBp(systolic: number, diastolic: number): boolean {
  return systolic < 90 || diastolic < 60;
}

/** Current local time as HH:MM. */
export function nowHHMM(date = new Date()): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.UTC(+fromIso.slice(0, 4), +fromIso.slice(5, 7) - 1, +fromIso.slice(8, 10));
  const b = Date.UTC(+toIso.slice(0, 4), +toIso.slice(5, 7) - 1, +toIso.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/** Most recently logged distinct symptom names (first spelling wins), newest first. */
export function recentSymptomNames(
  rows: { symptomName: string; date: string; time: string | null }[],
  limit = 6,
): string[] {
  const sorted = [...rows].sort(
    (a, b) => b.date.localeCompare(a.date) || (b.time ?? "").localeCompare(a.time ?? ""),
  );
  const seen = new Set<string>();
  const out: string[] = [];
  for (const row of sorted) {
    const key = row.symptomName.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(row.symptomName.trim());
    if (out.length >= limit) break;
  }
  return out;
}

/** An existing spelling of `name` (case-insensitive), so trends don't split on "Headache"/"headache". */
export function canonicalSymptomName(name: string, known: string[]): string {
  const trimmed = name.trim().replace(/\s+/g, " ");
  return known.find((k) => k.toLowerCase() === trimmed.toLowerCase()) ?? trimmed;
}
