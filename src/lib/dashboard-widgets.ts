import type { BpLog, Diagnosis, LifestyleLog, RetestSchedule, WeightLog } from "@/db/schema";
import { addDays, episodeDays } from "@/lib/illness";
import { retestDueDate } from "@/lib/notifications";

const byDate = <T extends { date: string }>(a: T, b: T) => a.date.localeCompare(b.date);

export type WeightSummary = {
  latest: WeightLog;
  /** Change against the reading closest to 30 days before the latest, if any. */
  delta30: number | null;
  points: { date: string; value: number }[];
};

/** Latest weight, its 30-day change and the last 90 days for a sparkline. */
export function summarizeWeight(rows: WeightLog[]): WeightSummary | null {
  if (!rows.length) return null;
  const sorted = [...rows].sort((a, b) => byDate(a, b) || a.id - b.id);
  const latest = sorted[sorted.length - 1];
  const from = addDays(latest.date, -90);
  const points = sorted
    .filter((r) => r.date >= from)
    .map((r) => ({ date: r.date, value: r.weightKg }));
  const target = addDays(latest.date, -30);
  const earlier = sorted.filter((r) => r.date <= target);
  const base = earlier[earlier.length - 1];
  const tooOld = base && base.date < addDays(latest.date, -45);
  return {
    latest,
    delta30: base && !tooOld ? Math.round((latest.weightKg - base.weightKg) * 10) / 10 : null,
    points,
  };
}

export type BpSummary = {
  latest: BpLog;
  /** Mean of the readings in the 7 days up to the latest one, when there are 2+. */
  week: { systolic: number; diastolic: number; count: number } | null;
};

export function summarizeBp(rows: BpLog[]): BpSummary | null {
  if (!rows.length) return null;
  const key = (r: BpLog) => `${r.date} ${r.time ?? ""}`;
  const sorted = [...rows].sort((a, b) => key(a).localeCompare(key(b)) || a.id - b.id);
  const latest = sorted[sorted.length - 1];
  const from = addDays(latest.date, -6);
  const recent = sorted.filter((r) => r.date >= from);
  const mean = (f: (r: BpLog) => number) =>
    Math.round(recent.reduce((s, r) => s + f(r), 0) / recent.length);
  return {
    latest,
    week:
      recent.length >= 2
        ? {
            systolic: mean((r) => r.systolic),
            diastolic: mean((r) => r.diastolic),
            count: recent.length,
          }
        : null,
  };
}

export type IllnessYear = {
  year: string;
  count: number;
  days: number;
  /** The same figures for the previous year, for comparison. */
  previous: { count: number; days: number };
  ongoing: Diagnosis[];
};

/** Bouts of illness that began this year and last year, with days ill. */
export function summarizeIllness(rows: Diagnosis[], today: string): IllnessYear | null {
  const episodes = rows.filter((d) => d.kind === "episode");
  if (!episodes.length) return null;
  const year = today.slice(0, 4);
  const prev = String(Number(year) - 1);
  const tally = (y: string) => {
    const list = episodes.filter((d) => d.date.startsWith(y));
    return {
      count: list.length,
      days: list.reduce(
        (s, d) => s + episodeDays(d.date, d.status === "active" ? null : d.resolvedDate, today),
        0,
      ),
    };
  };
  return {
    year,
    ...tally(year),
    previous: tally(prev),
    ongoing: episodes.filter((d) => d.status === "active").sort(byDate),
  };
}

export type LifestyleWeek = {
  days: number;
  sleepHours: number | null;
  energy: number | null;
  stress: number | null;
  trainingMinutes: number;
  steps: number | null;
};

/** The last 7 days of lifestyle logs, averaged over the days that have each value. */
export function summarizeLifestyle(rows: LifestyleLog[], today: string): LifestyleWeek | null {
  const from = addDays(today, -6);
  const week = rows.filter((r) => r.date >= from && r.date <= today);
  if (!week.length) return null;
  const avg = (f: (r: LifestyleLog) => number | null, digits = 1) => {
    const values = week.map(f).filter((v): v is number => v != null);
    if (!values.length) return null;
    const p = 10 ** digits;
    return Math.round((values.reduce((s, v) => s + v, 0) / values.length) * p) / p;
  };
  return {
    days: week.length,
    sleepHours: avg((r) => r.sleepHours),
    energy: avg((r) => r.energyLevel),
    stress: avg((r) => r.stressLevel),
    trainingMinutes: week.reduce((s, r) => s + (r.trainingMinutes ?? 0), 0),
    steps: avg((r) => r.steps, 0),
  };
}

export type RetestDue = { schedule: RetestSchedule; due: string; overdue: boolean };

/** Active re-tests due within `horizonDays` (or overdue), soonest first. */
export function upcomingRetests(
  rows: RetestSchedule[],
  today: string,
  horizonDays = 60,
): RetestDue[] {
  const until = addDays(today, horizonDays);
  return rows
    .filter((r) => r.active && r.lastTestedDate)
    .map((r) => {
      const due = retestDueDate(r.lastTestedDate!, r.intervalMonths);
      return { schedule: r, due, overdue: due < today };
    })
    .filter((r) => r.due <= until)
    .sort((a, b) => a.due.localeCompare(b.due));
}

/** Days ill in each month of `year` (12 numbers), ongoing bouts counted up to `today`. */
export function illnessByMonth(rows: Diagnosis[], year: string, today: string): number[] {
  const months = Array.from({ length: 12 }, () => 0);
  for (const d of rows) {
    if (d.kind !== "episode") continue;
    const end = d.status === "active" ? today : (d.resolvedDate ?? d.date);
    let day = d.date < `${year}-01-01` ? `${year}-01-01` : d.date;
    const last = end > `${year}-12-31` ? `${year}-12-31` : end;
    while (day <= last) {
      months[Number(day.slice(5, 7)) - 1]++;
      day = addDays(day, 1);
    }
  }
  return months;
}
