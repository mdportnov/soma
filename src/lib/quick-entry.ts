import { checkBp, checkWeight, splitBpText } from "@/lib/vitals-input";

export const QUICK_KINDS = ["weight", "bp", "symptom", "illness", "medication"] as const;
export type QuickKind = (typeof QUICK_KINDS)[number];

/** Single-key shortcuts that open a quick-entry form from anywhere. */
export const QUICK_HOTKEYS: Record<string, QuickKind> = {
  w: "weight",
  b: "bp",
  s: "symptom",
  i: "illness",
  m: "medication",
};

/** The same keys typed on a Russian (ЙЦУКЕН) layout. */
const RU_LAYOUT: Record<string, string> = { ц: "w", и: "b", ы: "s", ш: "i", ь: "m" };

export function hotkeyKind(key: string): QuickKind | null {
  const k = key.toLowerCase();
  return QUICK_HOTKEYS[RU_LAYOUT[k] ?? k] ?? null;
}

export type ParsedEntry =
  | { kind: "weight"; kg: number; shown: string }
  | { kind: "bp"; systolic: number; diastolic: number; pulse: number | null };

const WEIGHT_WORDS = /^(?:вес|weight|w)\s*[:=]?\s*/i;
const WEIGHT_UNIT = /\s*(?:кг|kg|lb|lbs|фунт\S*)\.?$/i;
const BP_WORDS = /^(?:давление|ад|bp|pressure|д)\s*[:=]?\s*/i;

/**
 * A palette query that is itself a complete reading — "вес 77.4", "77,4 кг",
 * "давление 125/82", "125/82 64" — becomes something saved with one Enter.
 * Anything ambiguous returns null and the palette just searches.
 */
export function parseQuickEntry(query: string, imperial: boolean): ParsedEntry | null {
  const q = query.trim();
  if (!q) return null;

  const bpText = q.replace(BP_WORDS, "");
  const bp = splitBpText(bpText);
  if (bp && (bpText !== q || /[/\\]/.test(q))) {
    const check = checkBp(bp.systolic, bp.diastolic, bp.pulse);
    if (check.ok) {
      const { systolic, diastolic, pulse } = check;
      return { kind: "bp", systolic, diastolic, pulse };
    }
    return null;
  }

  const named = WEIGHT_WORDS.test(q);
  const withUnit = WEIGHT_UNIT.test(q);
  if (!named && !withUnit) return null;
  const raw = q.replace(WEIGHT_WORDS, "").replace(WEIGHT_UNIT, "").trim();
  if (!/^\d{2,3}(?:[.,]\d{1,2})?$/.test(raw)) return null;
  const lb = /lb|фунт/i.test(q);
  const check = checkWeight(raw, lb || (imperial && !/кг|kg/i.test(q)));
  if (!check.ok) return null;
  return { kind: "weight", kg: check.kg, shown: raw.replace(",", ".") };
}
