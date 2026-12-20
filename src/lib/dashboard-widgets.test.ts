import { describe, expect, it } from "vitest";
import {
  illnessByMonth,
  summarizeBp,
  summarizeIllness,
  summarizeLifestyle,
  summarizeWeight,
  upcomingRetests,
} from "./dashboard-widgets";
import {
  fullRowBlocks,
  moveBlock,
  moveBlockTo,
  normalizeOrder,
  DASHBOARD_BLOCKS,
} from "./dashboard-prefs";

const w = (id: number, date: string, weightKg: number) => ({
  id,
  profileId: 1,
  date,
  weightKg,
  notes: null,
});
const bp = (
  id: number,
  date: string,
  systolic: number,
  diastolic: number,
  time: string | null = null,
) => ({ id, profileId: 1, date, time, systolic, diastolic }) as never;

describe("dashboard summaries", () => {
  it("weight: latest, 30-day change and 90-day points", () => {
    expect(summarizeWeight([])).toBeNull();
    const s = summarizeWeight([
      w(1, "2026-08-01", 80),
      w(2, "2026-11-19", 78.4),
      w(3, "2026-12-19", 77.1),
    ])!;
    expect(s.latest.id).toBe(3);
    expect(s.delta30).toBe(-1.3);
    expect(s.points.map((p) => p.date)).toEqual(["2026-11-19", "2026-12-19"]);
    expect(summarizeWeight([w(1, "2026-09-01", 80), w(2, "2026-12-19", 77)])!.delta30).toBeNull();
  });

  it("blood pressure: latest by date and time, weekly mean from two readings", () => {
    expect(summarizeBp([])).toBeNull();
    const s = summarizeBp([
      bp(1, "2026-12-18", 120, 80, "08:00"),
      bp(2, "2026-12-19", 130, 84, "07:30"),
      bp(3, "2026-12-19", 126, 82, "21:00"),
      bp(4, "2026-12-01", 150, 95),
    ])!;
    expect(s.latest.id).toBe(3);
    expect(s.week).toEqual({ systolic: 125, diastolic: 82, count: 3 });
    expect(summarizeBp([bp(1, "2026-12-19", 120, 80)])!.week).toBeNull();
  });

  it("illness: this year against last, ongoing listed", () => {
    const d = (id: number, date: string, resolvedDate: string | null, kind = "episode") =>
      ({ id, date, resolvedDate, kind, status: resolvedDate ? "resolved" : "active" }) as never;
    expect(summarizeIllness([d(1, "2020-01-01", null, "condition")], "2026-12-20")).toBeNull();
    const s = summarizeIllness(
      [
        d(1, "2026-02-01", "2026-02-07"),
        d(2, "2026-12-18", null),
        d(3, "2025-03-01", "2025-03-03"),
      ],
      "2026-12-20",
    )!;
    expect([s.count, s.days, s.previous, s.ongoing.map((o) => o.id)]).toEqual([
      2,
      10,
      { count: 1, days: 3 },
      [2],
    ]);
  });

  it("illness by month: days split across months and years", () => {
    const d = (date: string, resolvedDate: string | null, kind = "episode") =>
      ({ date, resolvedDate, kind, status: resolvedDate ? "resolved" : "active" }) as never;
    const months = illnessByMonth(
      [
        d("2025-12-30", "2026-01-02"),
        d("2026-03-30", "2026-04-02"),
        d("2026-12-19", null),
        d("2026-05-01", null, "condition"),
      ],
      "2026",
      "2026-12-20",
    );
    expect(months).toEqual([2, 0, 2, 2, 0, 0, 0, 0, 0, 0, 0, 2]);
  });

  it("lifestyle: last 7 days averaged per field", () => {
    const l = (date: string, over: object) =>
      ({
        date,
        sleepHours: null,
        energyLevel: null,
        stressLevel: null,
        trainingMinutes: null,
        steps: null,
        ...over,
      }) as never;
    expect(summarizeLifestyle([l("2026-12-01", { sleepHours: 7 })], "2026-12-20")).toBeNull();
    expect(
      summarizeLifestyle(
        [
          l("2026-12-19", { sleepHours: 7, trainingMinutes: 30 }),
          l("2026-12-20", { sleepHours: 8.5, energyLevel: 4, steps: 9001 }),
        ],
        "2026-12-20",
      ),
    ).toEqual({
      days: 2,
      sleepHours: 7.8,
      energy: 4,
      stress: null,
      trainingMinutes: 30,
      steps: 9001,
    });
  });

  it("retests: due soon or overdue, soonest first", () => {
    const r = (id: number, lastTestedDate: string | null, intervalMonths: number, active = true) =>
      ({ id, lastTestedDate, intervalMonths, active }) as never;
    const due = upcomingRetests(
      [
        r(1, "2026-06-20", 6),
        r(2, "2026-01-10", 6),
        r(3, "2026-12-01", 12),
        r(4, null, 3),
        r(5, "2026-01-01", 3, false),
      ],
      "2026-12-20",
    );
    expect(due.map((d) => [d.schedule.id, d.due, d.overdue])).toEqual([
      [2, "2026-07-10", true],
      [1, "2026-12-20", false],
    ]);
  });
});

describe("dashboard order", () => {
  it("normalizes stored orders and inserts new blocks where they belong", () => {
    expect(normalizeOrder(null)).toEqual([...DASHBOARD_BLOCKS]);
    const order = normalizeOrder(["activity", "bogus", "attention", "activity"]);
    expect(order.slice(0, 4)).toEqual(["safetyBanner", "quick", "activity", "attention"]);
    expect(new Set(order).size).toBe(DASHBOARD_BLOCKS.length);
    expect(order.indexOf("now")).toBe(order.indexOf("attention") + 1);
  });

  it("moves a block one step and stops at the ends", () => {
    const order = [...DASHBOARD_BLOCKS];
    expect(moveBlock(order, "attention", -1).slice(0, 3)).toEqual([
      "safetyBanner",
      "attention",
      "quick",
    ]);
    expect(moveBlock(order, "safetyBanner", -1)).toEqual(order);
    expect(moveBlock(order, "activity", 1)).toEqual(order);
    const visible = order.filter((b) => b !== "now");
    const moved = moveBlock(order, "vitals", -1, visible);
    expect(moved.indexOf("vitals")).toBeLessThan(moved.indexOf("attention"));
  });

  it("drops a dragged block onto another block's place", () => {
    const order = ["attention", "now", "vitals", "stats"] as never[];
    expect(moveBlockTo(order, "attention" as never, "vitals" as never)).toEqual([
      "now",
      "vitals",
      "attention",
      "stats",
    ]);
    expect(moveBlockTo(order, "stats" as never, "now" as never)).toEqual([
      "attention",
      "stats",
      "now",
      "vitals",
    ]);
    expect(moveBlockTo(order, "now" as never, "now" as never)).toEqual(order);
  });

  it("pairs half-width blocks and widens a lone one", () => {
    const half = new Set(["now", "vitals", "retests"]);
    const full = fullRowBlocks(["now", "vitals", "stats", "retests"] as never[], (b) =>
      half.has(b),
    );
    expect([...full]).toEqual(["stats", "retests"]);
  });
});
