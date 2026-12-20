import { describe, expect, it } from "vitest";
import { addDays, endAfter, episodeDays, episodesByYear, overlappingEpisodes } from "./illness";

const ep = (
  id: number,
  date: string,
  resolvedDate: string | null,
  over: Partial<{ name: string; catalogId: string | null; status: "active" | "resolved" }> = {},
) => ({
  id,
  name: "ОРВИ",
  catalogId: "arvi" as string | null,
  date,
  resolvedDate,
  status: (resolvedDate ? "resolved" : "active") as "active" | "resolved",
  ...over,
});

describe("illness episodes", () => {
  it("counts days and builds ends", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(episodeDays("2026-12-01", "2026-12-01", "2026-12-20")).toBe(1);
    expect(episodeDays("2026-12-01", "2026-12-07", "2026-12-20")).toBe(7);
    expect(episodeDays("2026-12-18", null, "2026-12-20")).toBe(3);
    expect(endAfter("2026-12-10", 7, "2026-12-20")).toBe("2026-12-16");
    expect(endAfter("2026-12-18", 7, "2026-12-20")).toBe("2026-12-20");
  });

  it("finds the same illness logged twice over overlapping dates", () => {
    const rows = [
      ep(1, "2026-12-01", "2026-12-07"),
      ep(2, "2026-11-01", "2026-11-05"),
      ep(3, "2026-12-03", null, { catalogId: "influenza", name: "Грипп" }),
      ep(4, "2026-12-15", null),
      ep(5, "2026-12-02", "2026-12-04", { catalogId: null, name: "Колит" }),
    ];
    const hit = (next: Parameters<typeof overlappingEpisodes>[1]) =>
      overlappingEpisodes(rows, next, "2026-12-20").map((r) => r.id);
    expect(
      hit({ name: "ОРВИ", catalogId: "arvi", start: "2026-12-06", end: "2026-12-09" }),
    ).toEqual([1]);
    expect(hit({ name: "ОРВИ", catalogId: "arvi", start: "2026-12-19", end: null })).toEqual([4]);
    expect(
      hit({ id: 1, name: "ОРВИ", catalogId: "arvi", start: "2026-12-01", end: "2026-12-07" }),
    ).toEqual([]);
    expect(hit({ name: "колит", catalogId: null, start: "2026-12-04", end: "2026-12-04" })).toEqual(
      [5],
    );
    expect(
      hit({ name: "ОРВИ", catalogId: "arvi", start: "2026-11-10", end: "2026-11-12" }),
    ).toEqual([]);
  });

  it("groups past bouts by year with totals", () => {
    const years = episodesByYear(
      [
        ep(1, "2026-12-01", "2026-12-07"),
        ep(2, "2025-03-01", "2025-03-03"),
        ep(3, "2026-12-18", null),
      ],
      "2026-12-20",
    );
    expect(years.map((y) => [y.year, y.count, y.days, y.items.map((i) => i.id)])).toEqual([
      ["2026", 2, 10, [3, 1]],
      ["2025", 1, 3, [2]],
    ]);
  });
});
