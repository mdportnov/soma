import { expect, it } from "vitest";
import { buildDashboardDigest, type DigestLabels } from "./dashboard-digest";

const labels: DigestLabels = {
  biomarkers: String,
  flagged: String,
  diagnoses: String,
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
