import { normalizeLabel } from "@/lib/fuzzy";
import { daysBetween } from "@/lib/vitals-input";

type EpisodeLike = {
  id: number;
  name: string;
  catalogId: string | null;
  date: string;
  resolvedDate: string | null;
  status: "active" | "remission" | "resolved";
};

/** ISO date `n` days after `iso` (negative goes back). */
export function addDays(iso: string, n: number): string {
  const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n));
  return d.toISOString().slice(0, 10);
}

/** Days ill, counting both ends: started and recovered the same day = 1. Ongoing runs to `today`. */
export function episodeDays(start: string, end: string | null, today: string): number {
  return Math.max(1, daysBetween(start, end ?? today) + 1);
}

/** The end of a bout lasting `days` from `start`, never past `today`. */
export function endAfter(start: string, days: number, today: string): string {
  const end = addDays(start, days - 1);
  return end > today ? today : end;
}

function sameIllness(
  a: Pick<EpisodeLike, "name" | "catalogId">,
  b: Pick<EpisodeLike, "name" | "catalogId">,
) {
  if (a.catalogId || b.catalogId) return a.catalogId === b.catalogId;
  return normalizeLabel(a.name) === normalizeLabel(b.name);
}

/**
 * Saved bouts of the same illness whose dates overlap the one being entered —
 * most likely the same bout logged twice.
 */
export function overlappingEpisodes<T extends EpisodeLike>(
  rows: T[],
  next: { id?: number; name: string; catalogId: string | null; start: string; end: string | null },
  today: string,
): T[] {
  const nextEnd = next.end ?? today;
  return rows.filter((r) => {
    if (r.id === next.id || !sameIllness(r, next)) return false;
    const rEnd = r.status === "active" ? today : (r.resolvedDate ?? r.date);
    return r.date <= nextEnd && next.start <= rEnd;
  });
}

export type EpisodeYear<T> = { year: string; count: number; days: number; items: T[] };

/** Past bouts by year (newest first), with how many and how many days ill. */
export function episodesByYear<T extends EpisodeLike>(rows: T[], today: string): EpisodeYear<T>[] {
  const years = new Map<string, EpisodeYear<T>>();
  const sorted = [...rows].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  for (const r of sorted) {
    const year = r.date.slice(0, 4);
    const bucket = years.get(year) ?? { year, count: 0, days: 0, items: [] };
    bucket.count++;
    bucket.days += episodeDays(r.date, r.status === "active" ? null : r.resolvedDate, today);
    bucket.items.push(r);
    years.set(year, bucket);
  }
  return [...years.values()];
}
