import { CONDITIONS, getCondition, type ConditionEntry } from "../content/conditions";
import { normalizeLabel, similarity } from "./fuzzy";

export type Lang = "en" | "ru";

export type ConditionOption =
  | { kind: "catalog"; entry: ConditionEntry; via: string | null; score: number }
  | { kind: "custom"; name: string; uses: number; score: number };

export type CustomName = { name: string; uses: number };

export function conditionName(entry: ConditionEntry, lang: Lang): string {
  return lang === "ru" ? entry.ru : entry.en;
}

/** What a saved record should be called: the catalog name in the UI language, else what was typed. */
export function diagnosisLabel(d: { name: string; catalogId?: string | null }, lang: Lang): string {
  const entry = getCondition(d.catalogId);
  return entry ? conditionName(entry, lang) : d.name;
}

type Text = { text: string; weight: number; shown: boolean };

function textsOf(entry: ConditionEntry, lang: Lang): Text[] {
  const own = lang === "ru" ? entry.ru : entry.en;
  const other = lang === "ru" ? entry.en : entry.ru;
  return [
    { text: own, weight: 1, shown: false },
    { text: other, weight: 0.93, shown: true },
    ...[...(lang === "ru" ? entry.aliasesRu : entry.aliasesEn)].map((text) => ({
      text,
      weight: 0.95,
      shown: true,
    })),
    ...[...(lang === "ru" ? entry.aliasesEn : entry.aliasesRu)].map((text) => ({
      text,
      weight: 0.9,
      shown: true,
    })),
  ];
}

const NORMALIZED = new Map<string, string>();
function norm(s: string): string {
  let out = NORMALIZED.get(s);
  if (out === undefined) {
    out = normalizeLabel(s);
    NORMALIZED.set(s, out);
  }
  return out;
}

/**
 * How well `q` (normalized) matches `text`: exact 100, prefix 80, a word
 * starting with it 65, contained 50, and for longer queries a typo-tolerant
 * match against the whole text or any of its words (up to 40).
 */
export function matchScore(q: string, text: string): number {
  const t = norm(text);
  if (!q || !t) return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (t.split(" ").some((w) => w.startsWith(q))) return 65;
  if (t.includes(q)) return 50;
  if (q.length < 4) return 0;
  const words = t.split(" ");
  const qWords = q.split(" ").length;
  let best = similarity(q, t);
  for (let i = 0; i + qWords <= words.length; i++) {
    best = Math.max(best, similarity(q, words.slice(i, i + qWords).join(" ")));
  }
  return best >= 0.72 ? Math.round(best * 40) : 0;
}

function scoreEntry(q: string, entry: ConditionEntry, lang: Lang) {
  let score = 0;
  let via: string | null = null;
  for (const { text, weight, shown } of textsOf(entry, lang)) {
    const s = matchScore(q, text) * weight;
    if (s > score) {
      score = s;
      via = shown ? text : null;
    }
  }
  const code = entry.icd?.toLowerCase();
  if (code && q.length >= 2 && code.replace(".", "").startsWith(q.replace(/[.\s]/g, ""))) {
    const s = code === q ? 95 : 70;
    if (s > score) {
      score = s;
      via = entry.icd;
    }
  }
  // An alias the shown name already contains ("ангина" in "Ангина (…)") needs no "via".
  if (via && norm(conditionName(entry, lang)).includes(norm(via))) via = null;
  return { score, via };
}

/**
 * Catalog entries and the user's own names ranked for a query, best first.
 * A typed name that already exists in the catalog (by name or alias) is not
 * offered twice: the catalog entry wins.
 */
export function searchConditions(
  query: string,
  opts: { lang: Lang; custom?: CustomName[]; limit?: number },
): ConditionOption[] {
  const q = normalizeLabel(query);
  const limit = opts.limit ?? 12;
  if (!q) return [];
  const results: ConditionOption[] = [];
  for (const entry of CONDITIONS) {
    const { score, via } = scoreEntry(q, entry, opts.lang);
    if (score > 0) results.push({ kind: "catalog", entry, via, score });
  }
  for (const c of opts.custom ?? []) {
    if (catalogMatch(c.name)) continue;
    const s = matchScore(q, c.name);
    // Names the user already uses rank slightly above an equal catalog match.
    if (s > 0) results.push({ kind: "custom", name: c.name, uses: c.uses, score: s + 2 });
  }
  return results
    .sort((a, b) => b.score - a.score || labelLength(a, opts.lang) - labelLength(b, opts.lang))
    .slice(0, limit);
}

function labelLength(o: ConditionOption, lang: Lang): number {
  return o.kind === "catalog" ? conditionName(o.entry, lang).length : o.name.length;
}

/** The catalog entry a name exactly matches (any language, any alias), if one does. */
export function catalogMatch(name: string): ConditionEntry | null {
  const q = normalizeLabel(name);
  if (!q) return null;
  for (const entry of CONDITIONS) {
    const all = [entry.en, entry.ru, ...entry.aliasesEn, ...entry.aliasesRu];
    if (all.some((text) => norm(text) === q)) return entry;
  }
  return null;
}

/**
 * Before adding a name of one's own: an existing entry it probably means — an
 * exact alias, a near-identical spelling, or a user name differing only by a
 * typo. Null when the name is genuinely new.
 */
export function findExisting(
  name: string,
  opts: { lang: Lang; custom?: CustomName[] },
): ConditionOption | null {
  const q = normalizeLabel(name);
  if (q.length < 3) return null;
  const exact = catalogMatch(name);
  if (exact) return { kind: "catalog", entry: exact, via: null, score: 100 };
  for (const c of opts.custom ?? []) {
    if (normalizeLabel(c.name) === q)
      return { kind: "custom", name: c.name, uses: c.uses, score: 100 };
  }
  const [best] = searchConditions(name, { ...opts, limit: 1 });
  if (!best) return null;
  if (best.kind === "custom") return similarity(q, normalizeLabel(best.name)) >= 0.8 ? best : null;
  const texts = [best.entry.en, best.entry.ru, ...best.entry.aliasesEn, ...best.entry.aliasesRu];
  const close = texts.some((t) => similarity(q, norm(t)) >= 0.8);
  return close ? best : null;
}

/** The user's free-text names with how often each was used, most used first. */
export function customNames(rows: { name: string; catalogId?: string | null }[]): CustomName[] {
  const counts = new Map<string, CustomName>();
  for (const r of rows) {
    if (r.catalogId) continue;
    const name = r.name.trim();
    const key = normalizeLabel(name);
    if (!key) continue;
    const found = counts.get(key);
    if (found) found.uses++;
    else counts.set(key, { name, uses: 1 });
  }
  return [...counts.values()].sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name));
}
