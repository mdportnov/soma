import { expect, it } from "vitest";
import { buildDashboardDigest, type DigestLabels } from "./dashboard-digest";

const labels: DigestLabels = {
  biomarkers: String,
  flagged: String,
  diagnoses: String,
  illness: (names, day) => `${names}:${day}`,
  medicationsEnding: String,
  vaccines: String,
  review: String,
};

it("links to the latest flagged panel even without previous measurements", () => {
  const digest = buildDashboardDigest(
    {
      today: "2026-01-01",
      latestChanges: { panel: { id: 13, outOfRangeCount: 2 }, changes: [] },
      diagnoses: [],
      medications: [],
      allergies: [],
      reviewCount: 1,
      reviewRoute: "/labs/11/verify",
    },
    labels,
  );
  expect(digest.status).toBe("attention");
  expect(digest.attention).toMatchObject([
    { type: "biomarker", route: "/labs/13", count: 2 },
    { type: "review", route: "/labs/11/verify", count: 1 },
  ]);
});

it("lists ongoing bouts of illness apart from lasting diagnoses", () => {
  const dx = (id: number, kind: "episode" | "condition", date: string, status = "active") =>
    ({ id, name: `D${id}`, kind, date, status }) as never;
  const digest = buildDashboardDigest(
    {
      today: "2026-01-05",
      latestChanges: null,
      diagnoses: [
        dx(1, "episode", "2026-01-03"),
        dx(2, "episode", "2026-01-05"),
        dx(3, "condition", "2020-01-01"),
        dx(4, "episode", "2025-12-01", "resolved"),
      ],
      medications: [],
      allergies: [],
      reviewCount: 0,
      reviewRoute: "/labs",
    },
    labels,
  );
  expect(digest.attention).toMatchObject([
    { type: "diagnosis", label: "D1, D2:3", count: 2 },
    { type: "diagnosis", label: "1", count: 1 },
  ]);
});
