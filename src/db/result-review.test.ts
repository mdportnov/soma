import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { indexPanelRows, searchPanels, reviewPath } from "@/lib/lab-archive";
import { db } from "./client";
import {
  biomarker,
  biomarkerReferenceRange,
  labFinding,
  labPanel,
  labResult,
  profile,
} from "./schema";
import {
  addFindingToPanel,
  addResultToPanel,
  DuplicateResultError,
  updateResultValue,
  updatePanel,
  updateFinding,
  listPanels,
  getAllFindings,
  listPanelMarkers,
  getProfileSeries,
  getBiomarkerSeries,
  getPanelResults,
  getPanelChanges,
  recomputeFlagsForProfile,
} from "./repos";

const state = vi.hoisted(() => ({ sqlite: null as DatabaseSync | null }));

vi.mock("./client", async () => {
  const { drizzle } = await import("drizzle-orm/sqlite-proxy");
  return {
    db: drizzle(async (sql, params, method) => {
      const statement = state.sqlite!.prepare(sql);
      if (method === "run") {
        statement.run(...params);
        return { rows: [] };
      }
      const rows = statement.all(...params).map((row) => Object.values(row));
      return { rows: method === "get" ? (rows[0] ?? []) : rows };
    }),
  };
});

beforeAll(() => {
  state.sqlite = new DatabaseSync(":memory:");
  const directory = new URL("./migrations/", import.meta.url);
  for (const file of readdirSync(directory)
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    state.sqlite.exec(readFileSync(new URL(file, directory), "utf8"));
  }
});

afterAll(() => state.sqlite?.close());

beforeEach(async () => {
  for (const table of [
    labResult,
    labFinding,
    labPanel,
    biomarkerReferenceRange,
    biomarker,
    profile,
  ]) {
    await db.delete(table);
  }
  await db.insert(profile).values({ id: 1, name: "Review fixture", sex: "male" });
  await db.insert(biomarker).values([
    { id: 1, canonicalName: "Original", category: "Test", defaultUnit: "mg/dL", refHigh: 5 },
    {
      id: 2,
      canonicalName: "Glucose",
      category: "Test",
      code: "1558-6",
      defaultUnit: "mmol/L",
      refHigh: 7,
    },
  ]);
  await db
    .insert(biomarkerReferenceRange)
    .values({ biomarkerId: 2, sex: "male", refLow: 3, refHigh: 4 });
  await db.insert(labPanel).values({ id: 1, profileId: 1, date: "2026-09-29" });
  await db.insert(labResult).values({
    id: 1,
    panelId: 1,
    biomarkerId: 1,
    value: 90,
    unit: "mg/dL",
    confidence: "ai",
    rawLabel: "Source label",
    sourcePage: 2,
  });
});

describe("correcting a result during import review", () => {
  it("recalculates normalization and demographic flags using the corrected biomarker", async () => {
    await updateResultValue(1, { value: 90, unit: "mg/dL", biomarkerId: 2 });
    const [result] = await db.select().from(labResult).where(eq(labResult.id, 1));
    expect(result.biomarkerId).toBe(2);
    expect(result.valueNormalized).toBeCloseTo(5, 1);
    expect(result.unitNormalized).toBe("mmol/L");
    expect(result.flag).toBe("high");
    expect(result.outOfRange).toBe(true);
    expect(result.confidence).toBe("manual");
    expect(result.reviewedAt).toBeTruthy();
    expect(result.rawLabel).toBe("Source label");
    expect(result.sourcePage).toBe(2);
  });

  it("preserves the mapping when correcting only a value or unit", async () => {
    await updateResultValue(1, { value: 4, unit: "mg/dL" });
    const [result] = await db.select().from(labResult);
    expect(result.biomarkerId).toBe(1);
    expect(result.valueNormalized).toBe(4);
    expect(result.outOfRange).toBe(false);
    expect(result.reviewedAt).toBeTruthy();
  });

  it("does not write a correction with a nonexistent biomarker", async () => {
    await expect(
      updateResultValue(1, { value: 4, unit: "mg/dL", biomarkerId: 999 }),
    ).rejects.toThrow("Biomarker not found");
    const [result] = await db.select().from(labResult);
    expect(result.value).toBe(90);
    expect(result.biomarkerId).toBe(1);
    expect(result.reviewedAt).toBeNull();
  });
});

it("backfills supported unit spellings without changing source data or review state", async () => {
  await db
    .update(biomarker)
    .set({ defaultUnit: "µmol/L", refHigh: 420 })
    .where(eq(biomarker.id, 1));
  await db.update(labResult).set({ value: 0.47, unit: "mmol/L" }).where(eq(labResult.id, 1));
  await recomputeFlagsForProfile(1);
  const [result] = await db.select().from(labResult);
  expect(result.valueNormalized).toBe(470);
  expect(result.unitNormalized).toBe("µmol/L");
  expect(result.outOfRange).toBe(true);
  expect(result.value).toBe(0.47);
  expect(result.unit).toBe("mmol/L");
  expect(result.rawLabel).toBe("Source label");
  expect(result.confidence).toBe("ai");
  expect(result.reviewedAt).toBeNull();
});

describe("correcting and extending a saved panel", () => {
  it("refuses to remap a result onto a biomarker the panel already has", async () => {
    await db
      .insert(labResult)
      .values({ id: 2, panelId: 1, biomarkerId: 2, value: 5, unit: "mmol/L" });
    await expect(
      updateResultValue(1, { value: 90, unit: "mg/dL", biomarkerId: 2 }),
    ).rejects.toBeInstanceOf(DuplicateResultError);
    const [result] = await db.select().from(labResult).where(eq(labResult.id, 1));
    expect(result.biomarkerId).toBe(1);
  });

  it("appends a missed result, normalized, flagged and already reviewed", async () => {
    const id = await addResultToPanel(1, {
      biomarkerId: 2,
      value: 90,
      unit: "mg/dL",
      labRefRangeText: "70-99",
    });
    const [result] = await db.select().from(labResult).where(eq(labResult.id, id));
    expect(result.panelId).toBe(1);
    expect(result.valueNormalized).toBeCloseTo(5, 1);
    expect(result.flag).toBe("high");
    expect(result.confidence).toBe("manual");
    expect(result.reviewedAt).toBeTruthy();
    expect(result.labRefRangeText).toBe("70-99");
  });

  it("keeps a threshold operator on an appended result", async () => {
    const id = await addResultToPanel(1, {
      biomarkerId: 2,
      value: 9,
      comparator: "<",
      unit: "mmol/L",
    });
    const [result] = await db.select().from(labResult).where(eq(labResult.id, id));
    expect(result.comparator).toBe("<");
    expect(result.outOfRange).toBe(false);
  });

  it("refuses a second result for a biomarker the panel already has", async () => {
    await expect(
      addResultToPanel(1, { biomarkerId: 1, value: 3, unit: "mg/dL" }),
    ).rejects.toBeInstanceOf(DuplicateResultError);
    expect(await db.select().from(labResult)).toHaveLength(1);
  });

  it("appends a finding without touching the panel's other rows", async () => {
    const id = await addFindingToPanel(1, { rawLabel: "HBsAg", valueText: "negative" });
    const [finding] = await db.select().from(labFinding).where(eq(labFinding.id, id));
    expect(finding.panelId).toBe(1);
    expect(finding.valueText).toBe("negative");
    expect(await db.select().from(labResult)).toHaveLength(1);
  });
});

describe("lab archive", () => {
  it("excludes findings-only panels from review and counts unknown units and thresholds separately from flags", async () => {
    await db.insert(labPanel).values({ id: 2, profileId: 1, date: "2026-09-30" });
    await addFindingToPanel(2, { rawLabel: "Strip", valueText: "negative" });
    await addResultToPanel(1, { biomarkerId: 2, value: 5, comparator: "<", unit: "mmol/L" });
    const panels = await listPanels(1);
    expect(panels[0]).toMatchObject({ resultCount: 0, unevaluatedCount: 0, needsReviewCount: 0 });
    expect(panels[1]).toMatchObject({
      resultCount: 2,
      unevaluatedCount: 2,
      needsReviewCount: 1,
      outOfRangeCount: 0,
    });
    expect(reviewPath(panels)).toBe("/labs/1/verify");
    await db.insert(labResult).values({ panelId: 2, biomarkerId: 2, value: 3, unit: "mmol/L" });
    expect(reviewPath(await listPanels(1))).toBe("/labs?filter=review");
    await updateResultValue(1, { value: 7, unit: "mg/dL", comparator: ">" });
    expect((await listPanels(1))[1]).toMatchObject({
      unevaluatedCount: 1,
      needsReviewCount: 0,
      outOfRangeCount: 1,
    });
  });

  it("searches names, aliases and source labels within the profile and links to the right row", async () => {
    await db.update(labPanel).set({ labName: "West Lab", city: "Montréal" });
    await db
      .update(biomarker)
      .set({ aliases: ["Тест А"] })
      .where(eq(biomarker.id, 1));
    await db.insert(profile).values({ id: 2, name: "Separate" });
    await db.insert(labPanel).values({ id: 2, profileId: 2, date: "2026-09-30" });
    await db.insert(labResult).values({ panelId: 2, biomarkerId: 2, value: 1, unit: "mmol/L" });
    const id = await addFindingToPanel(1, {
      rawLabel: "Цвет",
      valueText: "yellow",
      nameEn: "Colour",
    });
    const markers = await listPanelMarkers(1);
    expect(markers).toHaveLength(1);
    const index = indexPanelRows(markers, await getAllFindings(1));
    const panels = await listPanels(1);
    for (const q of ["west Original", "тест montreal", "SOURCE 2026-09", "label"]) {
      const { rows, counts } = searchPanels(panels, index, q, "review", (s) => s);
      expect(rows[0].matches[0].route).toBe("/labs/1?highlight=1");
      expect(counts).toEqual({ all: 1, review: 1, flagged: 0, unevaluated: 1 });
    }
    expect(searchPanels(panels, index, "цвет", "all", (s) => s).rows[0].matches[0].route).toBe(
      `/labs/1?highlight=${id}&section=findings`,
    );
    expect(searchPanels(panels, index, "colour", "flagged", (s) => s).rows).toEqual([]);
    expect(searchPanels(panels, index, "unrelated", "all", (s) => s).rows).toEqual([]);
  });

  it("preserves the lab range when omitted and clears it explicitly", async () => {
    const patch = { value: 4, unit: "mg/dL" };
    await updateResultValue(1, { ...patch, labRefRangeText: "1–4" });
    await updateResultValue(1, patch);
    expect((await getPanelResults(1))[0].labRefRangeText).toBe("1–4");
    await updateResultValue(1, { ...patch, labRefRangeText: null });
    expect((await getPanelResults(1))[0].labRefRangeText).toBeNull();
  });

  it("synchronizes a finding's numeric value on edits", async () => {
    const id = await addFindingToPanel(1, { rawLabel: "Test", valueText: "positive" });
    await updateFinding(id, { valueText: "<1,5" });
    await updateFinding(id, { unit: "u" });
    expect((await getAllFindings(1))[0].valueNumeric).toBe(1.5);
    await updateFinding(id, { valueText: "negative" });
    expect((await getAllFindings(1))[0].valueNumeric).toBeNull();
  });

  it("keeps the alternate scale when moving a panel to another date", async () => {
    await db
      .update(biomarker)
      .set({ code: "10835-7", defaultUnit: "nmol/L", refHigh: 75 })
      .where(eq(biomarker.id, 1));
    await updateResultValue(1, { value: 40, unit: "mg/dL" });
    await updatePanel(1, { date: "2026-09-28" });
    expect((await getPanelResults(1))[0]).toMatchObject({
      unitNormalized: "mg/dL",
      flag: "high",
      outOfRange: true,
    });
  });

  it("does not infer a trajectory for two raw values in the same unknown unit", async () => {
    await db.insert(labPanel).values({ id: 2, profileId: 1, date: "2026-09-30" });
    await updateResultValue(1, { value: 4, unit: "unknown" });
    await addResultToPanel(2, { biomarkerId: 1, value: 15, unit: "unknown" });
    const [panel] = await listPanels(1);
    const changes = await getPanelChanges(panel, await getPanelResults(2));
    expect(changes[0].previous?.panelId).toBe(1);
    expect(changes[0].change).toBeNull();
  });
});

it("batches the same per-marker series, with profile isolation and stable same-day ordering", async () => {
  await db.insert(profile).values({ id: 2, name: "Separate" });
  await db.insert(labPanel).values([
    { id: 3, profileId: 1, date: "2026-09-29" },
    { id: 2, profileId: 2, date: "2026-09-29" },
  ]);
  await addResultToPanel(3, { biomarkerId: 1, value: 2, unit: "mg/dL", comparator: "<" });
  await addResultToPanel(2, { biomarkerId: 2, value: 2, unit: "mmol/L" });
  const series = await getProfileSeries(1);
  expect([...series.keys()]).toEqual([1]);
  expect(series.get(1)).toEqual(await getBiomarkerSeries(1, 1));
  expect(series.get(1)?.at(-1)).toMatchObject({ panelId: 3, comparator: "<", value: 2 });
});
