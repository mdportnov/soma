import { and, asc, count, desc, eq, inArray, isNull, like, sql } from "drizzle-orm";
import { db } from "./client";
import { assertAllergyDeletable, assertPrescriptionDeletable } from "./guards";
import { executeTransaction } from "./transaction";
import { markSearchIndexStale } from "./search-freshness";
import {
  ATTACHMENT_ENTITY_TYPES,
  allergyDeletePlan,
  findingsInsertPlan,
  imagingRecordDeletePlan,
  medicationDeletePlan,
  panelDeletePlan,
  panelInsertPlan,
  panelRollbackPlan,
  prescriptionDeletePlan,
  unreferencedAttachmentDeleteStatement,
  vaccineDeletePlan,
  visitDeletePlan,
  type AttachmentEntityType,
} from "./tx-plans";
import { deleteAttachmentFile } from "../lib/attachments";
import {
  allergy,
  attachment,
  biomarker,
  biomarkerReferenceRange,
  bpLog,
  diagnosis,
  healthNote,
  imagingRecord,
  labPanel,
  labFinding,
  labResult,
  lifestyleLog,
  medication,
  medicationLog,
  prescription,
  profile,
  retestSchedule,
  symptomLog,
  vaccine,
  visit,
  weightLog,
  type Allergy,
  type Attachment,
  type Biomarker,
  type BpLog,
  type Diagnosis,
  type ImagingRecord,
  type HealthNote,
  type LabPanel,
  type LabFinding,
  type LabResult,
  type LifestyleLog,
  type Medication,
  type MedicationLog,
  type NewAllergy,
  type NewAttachment,
  type NewBiomarker,
  type NewBpLog,
  type NewDiagnosis,
  type NewImagingRecord,
  type NewHealthNote,
  type NewLabPanel,
  type NewLabFinding,
  type NewLabResult,
  type NewLifestyleLog,
  type NewMedication,
  type NewPrescription,
  type NewProfile,
  type NewRetestSchedule,
  type NewSymptomLog,
  type NewVaccine,
  type NewVisit,
  type NewWeightLog,
  type Profile,
  type RetestSchedule,
  type SymptomLog,
  type Vaccine,
  type Visit,
  type WeightLog,
} from "./schema";
import {
  ageYearsFrom,
  computeResultFlag,
  convertToAlternateScale,
  convertToDefaultUnit,
  resolveRange,
  parseResultInput,
  type DemographicRange,
  type ProfileContext,
  type Comparator,
} from "@/lib/units";
import {
  findDuplicatePanels,
  findDuplicateRecords,
  type IncomingPanel,
  type PanelDuplicate,
  type RecordDuplicate,
} from "@/lib/import-duplicates";
import {
  changeBetween,
  pointFromResult,
  type BiomarkerChange,
  type ChangeSeverity,
  type ValuePoint,
} from "@/lib/insights";

// ── profiles ───────────────────────────────────────────────────────────────

const ACTIVE_PROFILE_KEY = "soma.activeProfileId";

export async function ensureActiveProfile(): Promise<number> {
  const stored = localStorage.getItem(ACTIVE_PROFILE_KEY);
  if (stored) {
    const existing = await db
      .select()
      .from(profile)
      .where(eq(profile.id, Number(stored)));
    if (existing.length) return existing[0].id;
  }
  const all = await db.select().from(profile).orderBy(asc(profile.id)).limit(1);
  if (all.length) {
    localStorage.setItem(ACTIVE_PROFILE_KEY, String(all[0].id));
    return all[0].id;
  }
  const [created] = await db
    .insert(profile)
    .values({ name: "My profile" })
    .returning({ id: profile.id });
  localStorage.setItem(ACTIVE_PROFILE_KEY, String(created.id));
  return created.id;
}

export async function getProfile(id: number): Promise<Profile | null> {
  const rows = await db.select().from(profile).where(eq(profile.id, id));
  return rows[0] ?? null;
}

export type ProfileUpdate = Partial<Omit<NewProfile, "id" | "createdAt">>;

export async function updateProfile(id: number, data: ProfileUpdate) {
  // Sex/age drive demographic reference ranges → recompute stored flags so an
  // existing panel reflects the corrected range, not the one used at import.
  // `draftToUpdate` always sends sex+birthDate, so a key-presence check would
  // recompute on every profile save; compare against the stored row instead and
  // recompute only on a real demographic change (the recompute is O(all results)).
  const probeDemographics = "sex" in data || "birthDate" in data;
  const before = probeDemographics ? await getProfile(id) : null;
  await db.update(profile).set(data).where(eq(profile.id, id));
  const demographicsChanged =
    before != null &&
    (("sex" in data && data.sex !== before.sex) ||
      ("birthDate" in data && data.birthDate !== before.birthDate));
  if (demographicsChanged) {
    await recomputeFlagsForProfile(id);
  }
}

/** Fired after a vaccine reminder is hidden or restored, so the bell re-counts. */
export const VACCINE_REMINDERS_EVENT = "soma:vaccine-reminders";

export function hiddenVaccineReminders(p: Pick<Profile, "uiPrefs"> | null | undefined): string[] {
  return p?.uiPrefs?.vaccineRemindersHidden ?? [];
}

/** Hide (or bring back) one vaccine reminder everywhere it would surface. */
export async function setVaccineReminderHidden(
  profileId: number,
  key: string,
  hidden: boolean,
): Promise<void> {
  const current = await getProfile(profileId);
  const keys = new Set(hiddenVaccineReminders(current));
  if (hidden) keys.add(key);
  else keys.delete(key);
  await updateProfile(profileId, {
    uiPrefs: { ...(current?.uiPrefs ?? {}), vaccineRemindersHidden: [...keys] },
  });
  if (typeof window !== "undefined") window.dispatchEvent(new Event(VACCINE_REMINDERS_EVENT));
}

type NormalizedResult = {
  unitNormalized: string | null;
  valueNormalized: number | null;
  outOfRange: boolean;
  flag: "low" | "high" | "critical" | null;
  convertible: boolean;
};

/**
 * Derives the stored normalization + flag columns for one result value.
 * Default-unit conversions are range-checked against the profile's effective
 * (sex/age-specific) range; values on a known alternate scale (e.g. Lp(a) in
 * mg/dL, which has no defined conversion to nmol/L) are kept on that scale and
 * checked against the scale's own reference range — never escalated to
 * "critical", since the critical policy is defined in the default unit.
 */
function normalizeResultValue(
  value: number,
  unit: string,
  bio: Biomarker,
  ranges: DemographicRange[] | undefined,
  ctx: ProfileContext,
  comparator: Comparator | null = null,
): NormalizedResult {
  // Every conversion is a positive scale factor, so a threshold keeps its
  // direction: "<5.6 mmol/L" is still "<" after it becomes mg/dL.
  const conv = convertToDefaultUnit(value, unit, bio);
  if (conv.ok) {
    const effective = resolveRange(bio, ranges, ctx);
    const { outOfRange, flag } = computeResultFlag(conv.value, comparator, effective, bio);
    return {
      unitNormalized: conv.unit,
      valueNormalized: conv.value,
      outOfRange,
      flag,
      convertible: true,
    };
  }
  const alt = convertToAlternateScale(value, unit, bio);
  if (alt) {
    // Policy without the code: the absolute panic cutoffs are stated in the
    // default unit and would be nonsense here, but the generic "twice past the
    // dangerous edge" rule holds on any scale, so a mass-unit Lp(a) escalates
    // like a molar one instead of silently capping at "high".
    const { outOfRange, flag } = computeResultFlag(alt.value, comparator, alt, {
      code: null,
      direction: bio.direction,
    });
    return {
      unitNormalized: alt.unit,
      valueNormalized: alt.value,
      outOfRange,
      flag,
      convertible: true,
    };
  }
  return {
    unitNormalized: null,
    valueNormalized: null,
    outOfRange: false,
    flag: null,
    convertible: false,
  };
}

/**
 * Re-derives normalization + out-of-range flags for every lab result of a
 * profile, using the profile's current sex/age-specific ranges. Called when the
 * demographic context changes (onboarding, profile edit).
 */
export async function recomputeFlagsForProfile(profileId: number): Promise<void> {
  const prof = await getProfile(profileId);
  if (!prof) return;
  const [biomarkers, ranges] = await Promise.all([
    listBiomarkers(),
    getReferenceRangesByBiomarker(),
  ]);
  const bioById = new Map(biomarkers.map((b) => [b.id, b]));
  const rows = await db
    .select({
      id: labResult.id,
      biomarkerId: labResult.biomarkerId,
      value: labResult.value,
      comparator: labResult.comparator,
      unit: labResult.unit,
      date: labPanel.date,
    })
    .from(labResult)
    .innerJoin(labPanel, eq(labResult.panelId, labPanel.id))
    .where(eq(labPanel.profileId, profileId));
  for (const r of rows) {
    const bio = bioById.get(r.biomarkerId);
    let normalized: NormalizedResult = {
      unitNormalized: null,
      valueNormalized: null,
      outOfRange: false,
      flag: null,
      convertible: false,
    };
    if (bio) {
      const ctx: ProfileContext = {
        sex: prof.sex ?? null,
        ageYears: ageYearsFrom(prof.birthDate, new Date(`${r.date.slice(0, 10)}T00:00:00Z`)),
      };
      normalized = normalizeResultValue(
        r.value,
        r.unit,
        bio,
        ranges.get(r.biomarkerId),
        ctx,
        r.comparator,
      );
    }
    const { unitNormalized, valueNormalized, outOfRange, flag } = normalized;
    await db
      .update(labResult)
      .set({ unitNormalized, valueNormalized, outOfRange, flag })
      .where(eq(labResult.id, r.id));
  }
}

/** True when the active profile has finished onboarding. */
export async function isOnboarded(id: number): Promise<boolean> {
  const rows = await db
    .select({ onboardedAt: profile.onboardedAt })
    .from(profile)
    .where(eq(profile.id, id));
  return !!rows[0]?.onboardedAt;
}

/** Persists onboarding answers and stamps completion. */
export async function completeOnboarding(id: number, data: ProfileUpdate) {
  await db
    .update(profile)
    .set({ ...data, onboardedAt: new Date().toISOString() })
    .where(eq(profile.id, id));
  if ("sex" in data || "birthDate" in data) {
    await recomputeFlagsForProfile(id);
  }
}

// ── biomarkers ─────────────────────────────────────────────────────────────

export async function listBiomarkers(): Promise<Biomarker[]> {
  return db.select().from(biomarker).orderBy(asc(biomarker.category), asc(biomarker.canonicalName));
}

export async function getBiomarker(id: number): Promise<Biomarker | null> {
  const rows = await db.select().from(biomarker).where(eq(biomarker.id, id));
  return rows[0] ?? null;
}

export async function createBiomarker(data: NewBiomarker): Promise<number> {
  markSearchIndexStale();
  const [row] = await db.insert(biomarker).values(data).returning({ id: biomarker.id });
  return row.id;
}

export async function updateBiomarker(id: number, data: Partial<NewBiomarker>) {
  markSearchIndexStale();
  await db.update(biomarker).set(data).where(eq(biomarker.id, id));
}

export type BiomarkerDictionaryEdit = {
  refLow: number | null;
  refHigh: number | null;
  optimalLow: number | null;
  optimalHigh: number | null;
  aliases: string[];
};

/**
 * Edits a dictionary entry's ranges and aliases from the in-app editor, stamping
 * `isUserModified` so the startup seed reconciliation (`syncBiomarkers`) stops
 * overriding it — the edit then persists across launches, for seeded entries too.
 */
export async function updateBiomarkerDictionary(id: number, data: BiomarkerDictionaryEdit) {
  markSearchIndexStale();
  await db
    .update(biomarker)
    .set({ ...data, isUserModified: true })
    .where(eq(biomarker.id, id));
}

/** All demographic reference ranges, grouped by biomarker id. */
export async function getReferenceRangesByBiomarker(): Promise<Map<number, DemographicRange[]>> {
  const rows = await db.select().from(biomarkerReferenceRange);
  const map = new Map<number, DemographicRange[]>();
  for (const r of rows) {
    const list = map.get(r.biomarkerId) ?? [];
    list.push({
      sex: r.sex,
      ageMinYears: r.ageMinYears,
      ageMaxYears: r.ageMaxYears,
      condition: r.condition,
      refLow: r.refLow,
      refHigh: r.refHigh,
      optimalLow: r.optimalLow,
      optimalHigh: r.optimalHigh,
    });
    map.set(r.biomarkerId, list);
  }
  return map;
}

// ── lab panels & results ───────────────────────────────────────────────────

export type PanelWithCount = LabPanel & {
  resultCount: number;
  outOfRangeCount: number;
  /** Results still awaiting the user's verification (uncertain AI mappings). */
  needsReviewCount: number;
  unevaluatedCount: number;
};

export async function listPanels(profileId: number): Promise<PanelWithCount[]> {
  const rows = await db
    .select({
      panel: labPanel,
      resultCount: count(labResult.id),
      outOfRangeCount: sql<number>`coalesce(sum(${labResult.outOfRange}), 0)`,
      needsReviewCount: sql<number>`count(case when ${labResult.reviewedAt} is null then ${labResult.id} end)`,
      unevaluatedCount: sql<number>`count(case when ${labResult.valueNormalized} is null or (${labResult.comparator} is not null and ${labResult.outOfRange} = 0) then ${labResult.id} end)`,
    })
    .from(labPanel)
    .leftJoin(labResult, eq(labResult.panelId, labPanel.id))
    .where(eq(labPanel.profileId, profileId))
    .groupBy(labPanel.id)
    .orderBy(desc(labPanel.date), desc(labPanel.id));
  return rows.map((r) => ({
    ...r.panel,
    resultCount: r.resultCount,
    outOfRangeCount: Number(r.outOfRangeCount),
    needsReviewCount: Number(r.needsReviewCount),
    unevaluatedCount: Number(r.unevaluatedCount),
  }));
}

export async function listPanelMarkers(profileId: number) {
  return db
    .select({
      panelId: labResult.panelId,
      id: labResult.id,
      rawLabel: labResult.rawLabel,
      canonicalName: biomarker.canonicalName,
      aliases: biomarker.aliases,
    })
    .from(labResult)
    .innerJoin(labPanel, eq(labPanel.id, labResult.panelId))
    .innerJoin(biomarker, eq(biomarker.id, labResult.biomarkerId))
    .where(eq(labPanel.profileId, profileId))
    .orderBy(asc(biomarker.canonicalName));
}

export type ResultWithBiomarker = LabResult & { biomarker: Biomarker };

export async function getPanel(panelId: number) {
  const rows = await db.select().from(labPanel).where(eq(labPanel.id, panelId));
  return rows[0] ?? null;
}

export async function getPanelResults(panelId: number): Promise<ResultWithBiomarker[]> {
  // NB: don't `select({ result: labResult, bio: biomarker })` across a join —
  // both tables expose an `id` column, and the sqlite-proxy driver maps rows
  // positionally from a name-keyed object, so the duplicate name collapses and
  // shifts every later value (corrupting the JSON `aliases` mapping). Fetch each
  // table separately and stitch them in JS, where names can't collide.
  const results = await db.select().from(labResult).where(eq(labResult.panelId, panelId));
  if (!results.length) return [];

  const bioIds = [...new Set(results.map((r) => r.biomarkerId))];
  const bios = await db.select().from(biomarker).where(inArray(biomarker.id, bioIds));
  const byId = new Map(bios.map((b) => [b.id, b]));

  return results
    .flatMap((r) => {
      const bio = byId.get(r.biomarkerId);
      return bio ? [{ ...r, biomarker: bio }] : [];
    })
    .sort(
      (a, b) =>
        a.biomarker.category.localeCompare(b.biomarker.category) ||
        a.biomarker.canonicalName.localeCompare(b.biomarker.canonicalName),
    );
}

export type ResultConfidence = "exact" | "translated" | "fuzzy" | "ai" | "manual";

export type ResultInput = {
  biomarkerId: number;
  value: number;
  /** Threshold operator when the lab reported "<x"/">x" rather than a value. */
  comparator?: Comparator | null;
  /** The result as printed, operator included. */
  rawValueText?: string | null;
  unit: string;
  /** The lab's own printed reference range. */
  labRefRangeText?: string | null;
  rawLabel?: string | null;
  /** 1-based source-document page, carried for "open original → jump to page". */
  sourcePage?: number | null;
  /** Mapping provenance from the import pipeline; defaults by import method. */
  confidence?: ResultConfidence | null;
  /** Explicit review state. When omitted it is derived: AI imports with an
   *  uncertain (translated/fuzzy/ai) or unconvertible mapping start unreviewed. */
  reviewedAt?: string | null;
};

/**
 * Turns review-screen rows into `lab_result` values: normalization, flags and
 * the review state each row starts in. Split out of `createPanelWithResults`
 * because the whole insert is now one transaction — the rows have to be fully
 * computed before the first statement runs.
 */
async function buildResultRows(
  panelData: NewLabPanel,
  results: ResultInput[],
  biomarkersById: Map<number, Biomarker>,
): Promise<Omit<NewLabResult, "panelId">[]> {
  // Flags are computed against the profile's sex/age-specific range when one
  // exists — a single generic range mis-flags large populations.
  const prof = await getProfile(panelData.profileId);
  const ctx: ProfileContext = {
    sex: prof?.sex ?? null,
    ageYears: ageYearsFrom(prof?.birthDate, new Date(`${panelData.date.slice(0, 10)}T00:00:00Z`)),
  };
  const rangesByBiomarker = await getReferenceRangesByBiomarker();
  // Only AI imports carry uncertainty — manual entries are author-trusted and
  // never enter the "needs review" queue.
  const isAi = panelData.importMethod === "ai";
  const now = new Date().toISOString();
  return results.map((r) => {
    const bio = biomarkersById.get(r.biomarkerId);
    const { unitNormalized, valueNormalized, outOfRange, flag, convertible } = bio
      ? normalizeResultValue(
          r.value,
          r.unit,
          bio,
          rangesByBiomarker.get(r.biomarkerId),
          ctx,
          r.comparator ?? null,
        )
      : {
          unitNormalized: null,
          valueNormalized: null,
          outOfRange: false,
          flag: null,
          convertible: false,
        };
    const confidence: ResultConfidence = r.confidence ?? (isAi ? "ai" : "manual");
    const uncertain = confidence === "translated" || confidence === "fuzzy" || confidence === "ai";
    // A row needs review when its mapping is uncertain or its unit couldn't be
    // normalized (so no flag/trend) — but the caller may override explicitly.
    const needsReview = isAi && (uncertain || (bio != null && !convertible));
    const reviewedAt = r.reviewedAt !== undefined ? r.reviewedAt : needsReview ? null : now;
    return {
      biomarkerId: r.biomarkerId,
      value: r.value,
      comparator: r.comparator ?? null,
      rawValueText: r.rawValueText ?? null,
      unit: r.unit,
      labRefRangeText: r.labRefRangeText ?? null,
      unitNormalized,
      valueNormalized,
      outOfRange,
      flag,
      rawLabel: r.rawLabel ?? null,
      sourcePage: r.sourcePage ?? null,
      confidence,
      reviewedAt,
    };
  });
}

/**
 * Creates a panel with its results (and, optionally, its findings) in ONE
 * transaction; computes normalization + flags per result.
 *
 * The panel, its results and its findings are a single unit of meaning: a panel
 * without its values is not a smaller import, it is a record that lies. The
 * previous version inserted them step by step over the pooled connection and
 * compensated on failure by deleting the panel and trusting the cascade to take
 * the results with it — the very cascade the rest of the code distrusts.
 * Callers that already know their findings should pass them here instead of
 * following up with `createPanelFindings`, so no window exists at all.
 */
export async function createPanelWithResults(
  panelData: NewLabPanel,
  results: ResultInput[],
  biomarkersById: Map<number, Biomarker>,
  findings: Omit<NewLabFinding, "panelId" | "createdAt">[] = [],
): Promise<number> {
  markSearchIndexStale();
  const values = results.length ? await buildResultRows(panelData, results, biomarkersById) : [];
  const [panelInsert] = await executeTransaction(panelInsertPlan(panelData, values, findings));
  return panelInsert.lastInsertId;
}

/** Panel metadata the user may correct after the fact (the results themselves
 *  are edited row by row). */
export type PanelMetaPatch = Partial<
  Pick<
    LabPanel,
    | "date"
    | "labName"
    | "city"
    | "country"
    | "sampleTypes"
    | "cost"
    | "collectionTime"
    | "fasting"
    | "menstrualCycleDay"
    | "notes"
  >
>;

/**
 * Edit a panel's metadata. Moving the date changes the age the profile had at
 * the draw, and reference ranges can be age-specific — so out-of-range flags are
 * recomputed for every result of the panel whenever the date moves.
 */
export async function updatePanel(panelId: number, patch: PanelMetaPatch): Promise<void> {
  markSearchIndexStale();
  const current = await getPanel(panelId);
  if (!current) return;
  await db.update(labPanel).set(patch).where(eq(labPanel.id, panelId));
  const nextDate = patch.date ?? current.date;
  if (nextDate === current.date) return;

  const results = await getPanelResults(panelId);
  if (!results.length) return;
  const prof = await getProfile(current.profileId);
  const ctx: ProfileContext = {
    sex: prof?.sex ?? null,
    ageYears: ageYearsFrom(prof?.birthDate, new Date(`${nextDate.slice(0, 10)}T00:00:00Z`)),
  };
  const rangesByBiomarker = await getReferenceRangesByBiomarker();
  for (const r of results) {
    if (r.valueNormalized == null) continue;
    const { outOfRange, flag } = normalizeResultValue(
      r.value,
      r.unit,
      r.biomarker,
      rangesByBiomarker.get(r.biomarkerId),
      ctx,
      r.comparator,
    );
    if (outOfRange === r.outOfRange && flag === r.flag) continue;
    await db.update(labResult).set({ outOfRange, flag }).where(eq(labResult.id, r.id));
  }
}

/**
 * Corrects one result's value/unit after the fact (AI misreads included).
 * Normalization and flags are re-derived; a value whose unit stays unrecognized
 * is saved anyway — raw, unnormalized and unflagged — never blocked. A manual
 * correction is author-trusted, so the row leaves the needs-review queue.
 */
export async function updateResultValue(
  resultId: number,
  patch: {
    value: number;
    unit: string;
    biomarkerId?: number;
    comparator?: Comparator | null;
    labRefRangeText?: string | null;
  },
): Promise<void> {
  markSearchIndexStale();
  const rows = await db
    .select({
      biomarkerId: labResult.biomarkerId,
      panelId: labResult.panelId,
      comparator: labResult.comparator,
      date: labPanel.date,
      profileId: labPanel.profileId,
    })
    .from(labResult)
    .innerJoin(labPanel, eq(labResult.panelId, labPanel.id))
    .where(eq(labResult.id, resultId));
  const row = rows[0];
  if (!row) return;
  const biomarkerId = patch.biomarkerId ?? row.biomarkerId;
  if (biomarkerId !== row.biomarkerId) {
    const taken = await findPanelResultFor(row.panelId, biomarkerId, resultId);
    if (taken) throw new DuplicateResultError(biomarkerId, taken);
  }
  const [bioRows, prof, rangesByBiomarker] = await Promise.all([
    db.select().from(biomarker).where(eq(biomarker.id, biomarkerId)),
    getProfile(row.profileId),
    getReferenceRangesByBiomarker(),
  ]);
  const bio = bioRows[0];
  if (!bio) throw new Error("Biomarker not found");
  const ctx: ProfileContext = {
    sex: prof?.sex ?? null,
    ageYears: ageYearsFrom(prof?.birthDate, new Date(`${row.date.slice(0, 10)}T00:00:00Z`)),
  };
  // Omitting the comparator keeps the stored one; null makes it exact.
  const comparator = patch.comparator !== undefined ? patch.comparator : row.comparator;
  const { unitNormalized, valueNormalized, outOfRange, flag } = normalizeResultValue(
    patch.value,
    patch.unit,
    bio,
    rangesByBiomarker.get(biomarkerId),
    ctx,
    comparator,
  );
  await db
    .update(labResult)
    .set({
      biomarkerId,
      ...(biomarkerId !== row.biomarkerId ? { confidence: "manual" as const } : {}),
      value: patch.value,
      comparator,
      unit: patch.unit,
      labRefRangeText: patch.labRefRangeText,
      unitNormalized,
      valueNormalized,
      outOfRange,
      flag,
      reviewedAt: new Date().toISOString(),
    })
    .where(eq(labResult.id, resultId));
}

/** A panel already holds a result for this biomarker — a second row would
 *  double the point in every trend, so adding or remapping onto it is refused. */
export class DuplicateResultError extends Error {
  constructor(
    readonly biomarkerId: number,
    readonly existingResultId: number,
  ) {
    super(`This panel already has a result for biomarker ${biomarkerId}`);
    this.name = "DuplicateResultError";
  }
}

/** The result of `panelId` already mapped to `biomarkerId`, if any. */
async function findPanelResultFor(
  panelId: number,
  biomarkerId: number,
  exceptResultId?: number,
): Promise<number | null> {
  const rows = await db
    .select({ id: labResult.id })
    .from(labResult)
    .where(and(eq(labResult.panelId, panelId), eq(labResult.biomarkerId, biomarkerId)));
  return rows.find((r) => r.id !== exceptResultId)?.id ?? null;
}

/**
 * Adds one result to an already-stored panel — a row the import missed or the
 * user typed in later. Normalized and flagged exactly like an imported row;
 * entered by hand it is author-trusted, so it starts reviewed unless the
 * caller says otherwise. Refuses a biomarker the panel already has.
 */
export async function addResultToPanel(panelId: number, input: ResultInput): Promise<number> {
  const panel = await getPanel(panelId);
  if (!panel) throw new Error(`Panel ${panelId} not found`);
  const taken = await findPanelResultFor(panelId, input.biomarkerId);
  if (taken) throw new DuplicateResultError(input.biomarkerId, taken);
  const bioRows = await db.select().from(biomarker).where(eq(biomarker.id, input.biomarkerId));
  if (!bioRows[0]) throw new Error("Biomarker not found");
  markSearchIndexStale();
  const [row] = await buildResultRows(
    { ...panel, importMethod: "manual" },
    [{ ...input, confidence: input.confidence ?? "manual" }],
    new Map([[bioRows[0].id, bioRows[0]]]),
  );
  const [inserted] = await db
    .insert(labResult)
    .values({ ...row, panelId })
    .returning({ id: labResult.id });
  return inserted.id;
}

/**
 * Adds one finding to an already-stored panel. Unlike `createPanelFindings`
 * (the second step of an import), a failure here must never take the panel
 * down with it — the panel predates this call and owns other data.
 */
export async function addFindingToPanel(
  panelId: number,
  finding: Omit<NewLabFinding, "panelId" | "createdAt">,
): Promise<number> {
  const panel = await getPanel(panelId);
  if (!panel) throw new Error(`Panel ${panelId} not found`);
  markSearchIndexStale();
  const [inserted] = await db
    .insert(labFinding)
    .values({ ...finding, panelId })
    .returning({ id: labFinding.id });
  return inserted.id;
}

// ── duplicate detection (re-import guard) ──────────────────────────────────

/**
 * Panels of this profile drawn on the same day that the incoming import looks
 * like a re-import of. Returns the evidence (shared biomarkers, matching lab)
 * rather than a yes/no, so the wizard can tell the user WHY a record looks
 * familiar and let them decide — two draws in one day are legitimate, and the
 * data layer must never drop an import on suspicion alone.
 */
export async function findDuplicatePanelsForImport(
  profileId: number,
  incoming: IncomingPanel,
): Promise<PanelDuplicate[]> {
  const day = incoming.date.slice(0, 10);
  const panels = await db
    .select({ id: labPanel.id, date: labPanel.date, labName: labPanel.labName })
    .from(labPanel)
    .where(and(eq(labPanel.profileId, profileId), like(labPanel.date, `${day}%`)));
  if (!panels.length) return [];
  const results = await db
    .select({ panelId: labResult.panelId, biomarkerId: labResult.biomarkerId })
    .from(labResult)
    .where(
      inArray(
        labResult.panelId,
        panels.map((p) => p.id),
      ),
    );
  const byPanel = new Map<number, number[]>();
  for (const r of results) {
    const list = byPanel.get(r.panelId);
    if (list) list.push(r.biomarkerId);
    else byPanel.set(r.panelId, [r.biomarkerId]);
  }
  return findDuplicatePanels(
    incoming,
    panels.map((p) => ({ ...p, biomarkerIds: byPanel.get(p.id) ?? [] })),
  );
}

/** Vaccine doses already recorded for the same antigen on the same day. */
export async function findDuplicateVaccinesForImport(
  profileId: number,
  incoming: { date: string | null; vaccineName: string },
): Promise<RecordDuplicate[]> {
  if (!incoming.date) return [];
  const rows = await db
    .select({ id: vaccine.id, date: vaccine.date, name: vaccine.vaccineName })
    .from(vaccine)
    .where(
      and(eq(vaccine.profileId, profileId), like(vaccine.date, `${incoming.date.slice(0, 10)}%`)),
    );
  return findDuplicateRecords({ date: incoming.date, name: incoming.vaccineName }, rows);
}

/** Imaging studies of the same modality + body area already stored for that day. */
export async function findDuplicateImagingForImport(
  profileId: number,
  incoming: { date: string | null; modality: string; bodyArea: string },
): Promise<RecordDuplicate[]> {
  if (!incoming.date) return [];
  const rows = await db
    .select({
      id: imagingRecord.id,
      date: imagingRecord.date,
      modality: imagingRecord.modalityType,
      bodyArea: imagingRecord.bodyArea,
    })
    .from(imagingRecord)
    .where(
      and(
        eq(imagingRecord.profileId, profileId),
        like(imagingRecord.date, `${incoming.date.slice(0, 10)}%`),
      ),
    );
  return findDuplicateRecords(
    { date: incoming.date, name: `${incoming.modality} ${incoming.bodyArea}` },
    rows.map((r) => ({ id: r.id, date: r.date, name: `${r.modality} ${r.bodyArea}` })),
  );
}

// ── lab_finding ──────────────────────────────────────────────────────────────

/**
 * Insert a panel's additional findings into an already-stored panel, in one
 * transaction. Same compensate-on-failure intent as before, but the
 * compensation no longer leans on the cascade: the panel is torn down
 * child-first (results → findings → panel), so a failed import can never leave
 * results hanging off a panel_id that has been deleted.
 *
 * Prefer passing findings straight to `createPanelWithResults` — that writes
 * everything in a single transaction and needs no compensation at all.
 */
export async function createPanelFindings(
  panelId: number,
  findings: Omit<NewLabFinding, "panelId" | "createdAt">[],
): Promise<void> {
  markSearchIndexStale();
  if (!findings.length) return;
  try {
    await executeTransaction(findingsInsertPlan(panelId, findings));
  } catch (e) {
    await executeTransaction(panelRollbackPlan(panelId));
    throw e;
  }
}

export async function getFindingsByPanel(panelId: number): Promise<LabFinding[]> {
  return db.select().from(labFinding).where(eq(labFinding.panelId, panelId));
}

/** Latest findings across a profile's panels (most recent panels first) — feeds
 *  the AI health context so the assistant sees non-dictionary results too. */
export async function getRecentFindings(
  profileId: number,
  limit = 15,
): Promise<
  {
    rawLabel: string;
    nameEn: string | null;
    valueText: string;
    unit: string | null;
    date: string;
  }[]
> {
  return db
    .select({
      rawLabel: labFinding.rawLabel,
      nameEn: labFinding.nameEn,
      valueText: labFinding.valueText,
      unit: labFinding.unit,
      date: labPanel.date,
    })
    .from(labFinding)
    .innerJoin(labPanel, eq(labFinding.panelId, labPanel.id))
    .where(eq(labPanel.profileId, profileId))
    .orderBy(desc(labPanel.date), desc(labFinding.id))
    .limit(limit);
}

export type FindingWithPanel = LabFinding & { date: string; labName: string | null };

/** Every finding of a profile with its panel date/lab — the aggregated
 *  cross-panel findings view on the labs page. */
export async function getAllFindings(profileId: number): Promise<FindingWithPanel[]> {
  const rows = await db
    .select({ finding: labFinding, date: labPanel.date, labName: labPanel.labName })
    .from(labFinding)
    .innerJoin(labPanel, eq(labFinding.panelId, labPanel.id))
    .where(eq(labPanel.profileId, profileId))
    .orderBy(desc(labPanel.date), desc(labFinding.id));
  return rows.map((r) => ({ ...r.finding, date: r.date, labName: r.labName }));
}

export async function updateFinding(
  id: number,
  patch: Partial<Pick<LabFinding, "rawLabel" | "nameEn" | "valueText" | "unit" | "refRangeText">>,
): Promise<void> {
  markSearchIndexStale();
  await db
    .update(labFinding)
    .set({
      ...patch,
      valueNumeric:
        patch.valueText === undefined
          ? undefined
          : (parseResultInput(patch.valueText)?.value ?? null),
    })
    .where(eq(labFinding.id, id));
}

export async function deleteFinding(id: number): Promise<void> {
  markSearchIndexStale();
  await db.delete(labFinding).where(eq(labFinding.id, id));
}

/**
 * Reads the attachments polymorphically linked to an entity BEFORE it is
 * deleted — once the rows are gone their file paths are unrecoverable, so the
 * list has to be taken first and the files removed afterwards.
 */
export async function collectLinkedAttachments(
  entityType: AttachmentEntityType,
  entityId: number,
): Promise<{ id: number; filePath: string }[]> {
  return db
    .select({ id: attachment.id, filePath: attachment.filePath })
    .from(attachment)
    .where(
      and(eq(attachment.linkedEntityType, entityType), eq(attachment.linkedEntityId, entityId)),
    );
}

/**
 * Deletes the files of attachment rows that the transaction actually removed.
 *
 * Row first, file second — deliberately: a leaked file is wasted disk space,
 * a dangling row is a broken link into a document that no longer exists. The
 * survivors are re-read rather than assumed, because the delete is guarded (a
 * certificate still referenced by another vaccine keeps its row) and erasing a
 * file that is still in use would be exactly the unrecoverable loss all of this
 * is meant to prevent.
 */
export async function removeDeletedAttachmentFiles(
  candidates: { id: number; filePath: string }[],
): Promise<void> {
  if (!candidates.length) return;
  const survivors = await db
    .select({ id: attachment.id })
    .from(attachment)
    .where(
      inArray(
        attachment.id,
        candidates.map((c) => c.id),
      ),
    );
  const stillLinked = new Set(survivors.map((s) => s.id));
  for (const row of candidates) {
    if (!stillLinked.has(row.id) && row.filePath) await deleteAttachmentFile(row.filePath);
  }
}

/**
 * Removes an attachment created by an import that then failed — but only when
 * nothing references it any more, so records already written by that same
 * import keep their source document. Returns true when the row (and its file)
 * were actually removed.
 */
export async function deleteAttachmentIfUnreferenced(attachmentId: number): Promise<boolean> {
  markSearchIndexStale();
  const rows = await db
    .select({ id: attachment.id, filePath: attachment.filePath })
    .from(attachment)
    .where(eq(attachment.id, attachmentId));
  if (!rows.length) return false;
  const [result] = await executeTransaction([unreferencedAttachmentDeleteStatement(attachmentId)]);
  if (result.rowsAffected === 0) return false;
  if (rows[0].filePath) await deleteAttachmentFile(rows[0].filePath);
  return true;
}

/**
 * Deletes a panel with its results, findings and source document in one
 * transaction, child-first — see `panelDeletePlan` for why the cascade is not
 * trusted to do it.
 */
export async function deletePanel(panelId: number) {
  markSearchIndexStale();
  const files = await collectLinkedAttachments(ATTACHMENT_ENTITY_TYPES.labPanel, panelId);
  await executeTransaction(panelDeletePlan(panelId));
  await removeDeletedAttachmentFiles(files);
}

export type SeriesPoint = {
  date: string;
  value: number;
  /** Threshold operator ("<0.5"): `value` is the bound, not a measurement. */
  comparator: Comparator | null;
  unit: string;
  outOfRange: boolean;
  flag: string | null;
  /** False when unit conversion failed: value is in its raw unit, range not evaluated. */
  evaluated: boolean;
  panelId: number;
  labName: string | null;
};

async function readSeries(profileId: number, biomarkerId?: number) {
  const rows = await db
    .select({
      biomarkerId: labResult.biomarkerId,
      date: labPanel.date,
      value: sql<number>`coalesce(${labResult.valueNormalized}, ${labResult.value})`,
      comparator: labResult.comparator,
      unit: sql<string>`coalesce(${labResult.unitNormalized}, ${labResult.unit})`,
      outOfRange: labResult.outOfRange,
      flag: labResult.flag,
      evaluated: sql<number>`(${labResult.valueNormalized} is not null)`,
      panelId: labPanel.id,
      labName: labPanel.labName,
    })
    .from(labResult)
    .innerJoin(labPanel, eq(labResult.panelId, labPanel.id))
    .where(
      and(
        eq(labPanel.profileId, profileId),
        biomarkerId == null ? undefined : eq(labResult.biomarkerId, biomarkerId),
      ),
    )
    .orderBy(asc(labPanel.date), asc(labPanel.id));
  return rows.map((r) => ({
    ...r,
    outOfRange: Boolean(r.outOfRange),
    evaluated: Boolean(r.evaluated),
  }));
}

export async function getBiomarkerSeries(
  profileId: number,
  biomarkerId: number,
): Promise<SeriesPoint[]> {
  const rows = await readSeries(profileId, biomarkerId);
  return rows.map(({ biomarkerId: _id, ...reading }) => reading);
}

export async function getProfileSeries(profileId: number) {
  const series = new Map<number, SeriesPoint[]>();
  for (const { biomarkerId, ...reading } of await readSeries(profileId)) {
    const points = series.get(biomarkerId) ?? [];
    points.push(reading);
    series.set(biomarkerId, points);
  }
  return series;
}

/** Latest normalized value per biomarker — biomarker list page / dashboard. */
export async function getLatestResults(profileId: number) {
  const rows = await db
    .select({
      biomarkerId: labResult.biomarkerId,
      date: labPanel.date,
      value: sql<number>`coalesce(${labResult.valueNormalized}, ${labResult.value})`,
      comparator: labResult.comparator,
      unit: sql<string>`coalesce(${labResult.unitNormalized}, ${labResult.unit})`,
      outOfRange: labResult.outOfRange,
      flag: labResult.flag,
      evaluated: sql<number>`(${labResult.valueNormalized} is not null)`,
    })
    .from(labResult)
    .innerJoin(labPanel, eq(labResult.panelId, labPanel.id))
    .where(eq(labPanel.profileId, profileId))
    .orderBy(asc(labPanel.date), asc(labPanel.id));
  const latest = new Map<number, (typeof rows)[number]>();
  for (const r of rows) latest.set(r.biomarkerId, r); // ordered asc, id tiebreak → last write wins
  return latest;
}

// ── cross-panel correlation (§ "what changed since last time") ──────────────

export type PanelChange = {
  result: ResultWithBiomarker;
  /** The same biomarker's reading just before this panel, if any. */
  previous: (ValuePoint & { panelId: number }) | null;
  /** Classified move from `previous` to this result; null when incomparable. */
  change: BiomarkerChange | null;
};

/**
 * For every result in a panel, finds the same biomarker's previous reading and
 * classifies the change — the data behind the panel's "notable changes" view.
 * "Previous" is the latest reading strictly before this panel in (date, id)
 * order, so re-importing an older panel still compares against the right point.
 */
export async function getPanelChanges(
  panel: LabPanel,
  results: ResultWithBiomarker[],
): Promise<PanelChange[]> {
  if (!results.length) return [];

  const biomarkerIds = [...new Set(results.map((r) => r.biomarkerId))];
  const history = await db
    .select({
      biomarkerId: labResult.biomarkerId,
      panelId: labPanel.id,
      date: labPanel.date,
      value: labResult.value,
      comparator: labResult.comparator,
      unit: labResult.unit,
      valueNormalized: labResult.valueNormalized,
      unitNormalized: labResult.unitNormalized,
      outOfRange: labResult.outOfRange,
      flag: labResult.flag,
    })
    .from(labResult)
    .innerJoin(labPanel, eq(labResult.panelId, labPanel.id))
    .where(
      and(eq(labPanel.profileId, panel.profileId), inArray(labResult.biomarkerId, biomarkerIds)),
    )
    .orderBy(asc(labPanel.date), asc(labPanel.id));

  const byBiomarker = new Map<number, typeof history>();
  for (const h of history) {
    const list = byBiomarker.get(h.biomarkerId) ?? [];
    list.push(h);
    byBiomarker.set(h.biomarkerId, list);
  }

  return results.map((result) => {
    const series = byBiomarker.get(result.biomarkerId) ?? [];
    let prevRow: (typeof history)[number] | null = null;
    for (const h of series) {
      if (h.date < panel.date || (h.date === panel.date && h.panelId < panel.id)) prevRow = h;
    }
    if (!prevRow) return { result, previous: null, change: null };
    const previous = { ...pointFromResult(prevRow), panelId: prevRow.panelId };
    const current = pointFromResult({ ...result, date: panel.date });
    return { result, previous, change: changeBetween(previous, current, result.biomarker) };
  });
}

export type PanelShift = { severity: ChangeSeverity; count: number };

const SHIFT_RANK: Record<ChangeSeverity, number> = { info: 0, watch: 1, alert: 2 };

/**
 * For every panel, the strongest notable shift it introduced versus the prior
 * reading of each biomarker — used to highlight "something moved here" dots on
 * the timeline. One pass over the whole history: results are streamed in
 * (biomarker, date) order and each transition is attributed to the later panel.
 */
export async function getPanelShiftSeverities(profileId: number): Promise<Map<number, PanelShift>> {
  const rows = await db
    .select({
      panelId: labPanel.id,
      date: labPanel.date,
      biomarkerId: labResult.biomarkerId,
      value: labResult.value,
      comparator: labResult.comparator,
      unit: labResult.unit,
      valueNormalized: labResult.valueNormalized,
      unitNormalized: labResult.unitNormalized,
      outOfRange: labResult.outOfRange,
      flag: labResult.flag,
      refLow: biomarker.refLow,
      refHigh: biomarker.refHigh,
      optimalLow: biomarker.optimalLow,
      optimalHigh: biomarker.optimalHigh,
      direction: biomarker.direction,
    })
    .from(labResult)
    .innerJoin(labPanel, eq(labResult.panelId, labPanel.id))
    .innerJoin(biomarker, eq(labResult.biomarkerId, biomarker.id))
    .where(eq(labPanel.profileId, profileId))
    .orderBy(asc(labResult.biomarkerId), asc(labPanel.date), asc(labPanel.id));

  const byPanel = new Map<number, PanelShift>();
  let prev: (typeof rows)[number] | null = null;
  for (const row of rows) {
    if (prev && prev.biomarkerId === row.biomarkerId && prev.panelId !== row.panelId) {
      const change = changeBetween(pointFromResult(prev), pointFromResult(row), row);
      if (change?.notable) {
        const existing = byPanel.get(row.panelId);
        const severity =
          existing && SHIFT_RANK[existing.severity] >= SHIFT_RANK[change.severity]
            ? existing.severity
            : change.severity;
        byPanel.set(row.panelId, { severity, count: (existing?.count ?? 0) + 1 });
      }
    }
    prev = row;
  }
  return byPanel;
}

// ── medications ────────────────────────────────────────────────────────────

export async function listMedications(profileId: number): Promise<Medication[]> {
  return db
    .select()
    .from(medication)
    .where(eq(medication.profileId, profileId))
    .orderBy(desc(isNull(medication.endDate)), desc(medication.startDate));
}

export async function getMedication(id: number): Promise<Medication | null> {
  const rows = await db.select().from(medication).where(eq(medication.id, id));
  return rows[0] ?? null;
}

export async function createMedication(data: NewMedication): Promise<number> {
  markSearchIndexStale();
  const [row] = await db.insert(medication).values(data).returning({ id: medication.id });
  return row.id;
}

export async function updateMedication(id: number, data: Partial<NewMedication>) {
  markSearchIndexStale();
  await db.update(medication).set(data).where(eq(medication.id, id));
}

/**
 * Deletes a medication with its adherence log and the prescription document
 * imported with it, in one transaction. `medication_log` cascades in the
 * schema, but is spelled out anyway — the plan must be correct on its own, not
 * conditional on FK enforcement being on for whichever connection ran it.
 */
export async function deleteMedication(id: number) {
  markSearchIndexStale();
  const files = await collectLinkedAttachments(ATTACHMENT_ENTITY_TYPES.medication, id);
  await executeTransaction(medicationDeletePlan(id));
  await removeDeletedAttachmentFiles(files);
}

// ── medication adherence log ───────────────────────────────────────────────

export async function listMedicationLog(medicationId: number): Promise<MedicationLog[]> {
  return db
    .select()
    .from(medicationLog)
    .where(eq(medicationLog.medicationId, medicationId))
    .orderBy(desc(medicationLog.takenAt));
}

/**
 * How many adherence rows hang off a medication. The medication_log FK is
 * ON DELETE CASCADE, so this is exactly what a "delete medication" would take
 * with it — read before asking for confirmation so the prompt can say so.
 */
export async function countMedicationLogEntries(medicationId: number): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(medicationLog)
    .where(eq(medicationLog.medicationId, medicationId));
  return row?.n ?? 0;
}

/**
 * Records one intake for today (taken or skipped). At most one entry per calendar
 * day: a same-day log already present is left untouched, so double-tapping
 * "Mark taken" can't inflate adherence. Returns true when a row was inserted.
 */
export async function logMedicationIntake(medicationId: number, taken = true): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  const existing = await db
    .select({ id: medicationLog.id })
    .from(medicationLog)
    .where(
      and(eq(medicationLog.medicationId, medicationId), like(medicationLog.takenAt, `${day}%`)),
    );
  if (existing.length) return false;
  await db.insert(medicationLog).values({ medicationId, takenAt: new Date().toISOString(), taken });
  return true;
}

export async function deleteMedicationLogEntry(id: number): Promise<void> {
  await db.delete(medicationLog).where(eq(medicationLog.id, id));
}

// ── visits / diagnoses / prescriptions ─────────────────────────────────────

export async function listVisits(profileId: number): Promise<Visit[]> {
  return db.select().from(visit).where(eq(visit.profileId, profileId)).orderBy(desc(visit.date));
}

export async function getVisit(id: number): Promise<Visit | null> {
  const rows = await db.select().from(visit).where(eq(visit.id, id));
  return rows[0] ?? null;
}

export async function createVisit(data: NewVisit): Promise<number> {
  markSearchIndexStale();
  const [row] = await db.insert(visit).values(data).returning({ id: visit.id });
  return row.id;
}

export async function updateVisit(id: number, data: Partial<NewVisit>) {
  markSearchIndexStale();
  await db.update(visit).set(data).where(eq(visit.id, id));
}

/**
 * Deletes a visit in one transaction. What came out of the visit survives it —
 * prescriptions, diagnoses, symptoms and imaging are detached, not deleted — so
 * the detach and the delete must commit together: half of it would either strand
 * records on a visit that no longer exists or fail the delete outright.
 */
export async function deleteVisit(id: number) {
  markSearchIndexStale();
  const files = await collectLinkedAttachments(ATTACHMENT_ENTITY_TYPES.visit, id);
  await executeTransaction(visitDeletePlan(id));
  await removeDeletedAttachmentFiles(files);
}

export async function listDiagnoses(profileId: number): Promise<Diagnosis[]> {
  return db
    .select()
    .from(diagnosis)
    .where(eq(diagnosis.profileId, profileId))
    .orderBy(desc(diagnosis.date));
}

export async function getDiagnosis(id: number): Promise<Diagnosis | null> {
  const rows = await db.select().from(diagnosis).where(eq(diagnosis.id, id));
  return rows[0] ?? null;
}

export async function createDiagnosis(data: NewDiagnosis): Promise<number> {
  markSearchIndexStale();
  const [row] = await db.insert(diagnosis).values(data).returning({ id: diagnosis.id });
  return row.id;
}

export async function updateDiagnosis(id: number, data: Partial<NewDiagnosis>) {
  markSearchIndexStale();
  await db.update(diagnosis).set(data).where(eq(diagnosis.id, id));
}

export async function deleteDiagnosis(id: number) {
  markSearchIndexStale();
  await db.delete(diagnosis).where(eq(diagnosis.id, id));
}

export async function listPrescriptionsForVisit(visitId: number) {
  return db.select().from(prescription).where(eq(prescription.visitId, visitId));
}

export async function createPrescription(data: NewPrescription): Promise<number> {
  markSearchIndexStale();
  const [row] = await db.insert(prescription).values(data).returning({ id: prescription.id });
  return row.id;
}

/** A medication still pointing at a prescription the user is about to delete. */
export type LinkedMedication = {
  id: number;
  name: string;
  startDate: string;
  endDate: string | null;
};

/**
 * What deleting a prescription would take with it. `medication.prescription_id`
 * is a `NO ACTION` FK, so the linked medications are neither cascaded nor
 * nulled by the database — the caller has to see them and decide. Read this
 * before asking for confirmation, the way `countMedicationLogEntries` is read
 * before deleting a medication.
 */
export async function getPrescriptionDeleteImpact(id: number): Promise<{
  prescriptionId: number;
  linkedMedications: LinkedMedication[];
}> {
  const linkedMedications = await db
    .select({
      id: medication.id,
      name: medication.name,
      startDate: medication.startDate,
      endDate: medication.endDate,
    })
    .from(medication)
    .where(eq(medication.prescriptionId, id))
    .orderBy(asc(medication.name));
  return { prescriptionId: id, linkedMedications };
}

/**
 * Deletes a prescription. With medications still linked the delete is REFUSED
 * unless the caller explicitly opted to detach them: silently breaking the link
 * between a drug the user takes and the paper that prescribed it is a loss the
 * user never asked for. When detaching is confirmed, the update and the delete
 * commit as one transaction.
 */
export async function deletePrescription(
  id: number,
  options: { detachMedications?: boolean } = {},
) {
  markSearchIndexStale();
  const { linkedMedications } = await getPrescriptionDeleteImpact(id);
  assertPrescriptionDeletable(linkedMedications.length, options.detachMedications ?? false);
  await executeTransaction(prescriptionDeletePlan(id));
}

export async function listDiagnosesForVisit(visitId: number) {
  return db.select().from(diagnosis).where(eq(diagnosis.visitId, visitId));
}

/**
 * Medications whose prescription belongs to this visit — the visit → prescription
 * → medication edge surfaced as a single read. Empty when the visit produced no
 * prescriptions or none were promoted to a tracked medication.
 */
export async function listMedicationsForVisit(visitId: number): Promise<Medication[]> {
  const rxIds = await db
    .select({ id: prescription.id })
    .from(prescription)
    .where(eq(prescription.visitId, visitId));
  if (!rxIds.length) return [];
  return db
    .select()
    .from(medication)
    .where(
      inArray(
        medication.prescriptionId,
        rxIds.map((r) => r.id),
      ),
    );
}

export type DiagnosisRelations = {
  /** The visit that produced the diagnosis, if it is linked to one. */
  visit: Visit | null;
  /** Medications treating it: prescribed at that visit, or whose purpose names it. */
  medications: Medication[];
};

/**
 * Resolves the graph around a diagnosis: the visit it came from and the
 * medications treating it. There is no direct medication↔diagnosis foreign key,
 * so the link is inferred two ways — medications prescribed at the diagnosis's
 * visit, and medications whose free-text `purpose` mentions the diagnosis name.
 */
export async function getDiagnosisRelations(d: Diagnosis): Promise<DiagnosisRelations> {
  const [visit, viaVisit, byPurpose] = await Promise.all([
    d.visitId ? getVisit(d.visitId) : Promise.resolve(null),
    d.visitId ? listMedicationsForVisit(d.visitId) : Promise.resolve<Medication[]>([]),
    db
      .select()
      .from(medication)
      .where(
        and(
          eq(medication.profileId, d.profileId),
          sql`${medication.purpose} is not null and instr(lower(${medication.purpose}), lower(${d.name})) > 0`,
        ),
      ),
  ]);
  const byId = new Map<number, Medication>();
  for (const m of [...viaVisit, ...byPurpose]) byId.set(m.id, m);
  return { visit, medications: [...byId.values()] };
}

export type MedicationRelations = {
  /** The visit that prescribed it (via prescription → visit), if any. */
  visit: Visit | null;
  /** Diagnoses it likely treats: diagnoses of its visit, plus name-in-purpose matches. */
  diagnoses: Diagnosis[];
};

/**
 * Resolves the graph around a medication: the prescribing visit and the
 * diagnoses it treats. The visit is reached through its prescription; diagnoses
 * are inferred from that visit's diagnoses and from any diagnosis whose name
 * appears in the medication's `purpose` text.
 */
export async function getMedicationRelations(m: Medication): Promise<MedicationRelations> {
  let visit: Visit | null = null;
  if (m.prescriptionId != null) {
    const rx = await db
      .select({ visitId: prescription.visitId })
      .from(prescription)
      .where(eq(prescription.id, m.prescriptionId))
      .limit(1);
    const visitId = rx[0]?.visitId ?? null;
    if (visitId != null) visit = await getVisit(visitId);
  }
  const [viaVisit, byPurpose] = await Promise.all([
    visit ? listDiagnosesForVisit(visit.id) : Promise.resolve<Diagnosis[]>([]),
    m.purpose
      ? db
          .select()
          .from(diagnosis)
          .where(
            and(
              eq(diagnosis.profileId, m.profileId),
              sql`instr(lower(${m.purpose}), lower(${diagnosis.name})) > 0`,
            ),
          )
      : Promise.resolve<Diagnosis[]>([]),
  ]);
  const byId = new Map<number, Diagnosis>();
  for (const d of [...viaVisit, ...byPurpose]) byId.set(d.id, d);
  return { visit, diagnoses: [...byId.values()] };
}

// ── allergies ──────────────────────────────────────────────────────────────

export async function listAllergies(profileId: number): Promise<Allergy[]> {
  return db
    .select()
    .from(allergy)
    .where(eq(allergy.profileId, profileId))
    .orderBy(asc(allergy.status), asc(allergy.allergen));
}

export async function createAllergy(data: NewAllergy): Promise<number> {
  markSearchIndexStale();
  const [row] = await db.insert(allergy).values(data).returning({ id: allergy.id });
  return row.id;
}

export async function updateAllergy(id: number, data: Partial<NewAllergy>) {
  markSearchIndexStale();
  await db.update(allergy).set(data).where(eq(allergy.id, id));
}

/**
 * Deleting anaphylactic allergies is blocked at the repo layer (not just UI):
 * critical safety data must be resolved, never silently removed.
 */
export async function deleteAllergy(id: number) {
  markSearchIndexStale();
  const rows = await db
    .select({ severity: allergy.severity })
    .from(allergy)
    .where(eq(allergy.id, id));
  assertAllergyDeletable(rows[0]?.severity);
  const files = await collectLinkedAttachments(ATTACHMENT_ENTITY_TYPES.allergy, id);
  await executeTransaction(allergyDeletePlan(id));
  await removeDeletedAttachmentFiles(files);
}

// ── vaccines ───────────────────────────────────────────────────────────────
// Append-only: no delete function on purpose; edits allowed for typo fixes.

export async function listVaccines(profileId: number): Promise<Vaccine[]> {
  return db
    .select()
    .from(vaccine)
    .where(eq(vaccine.profileId, profileId))
    .orderBy(asc(vaccine.vaccineName), asc(vaccine.date));
}

export async function createVaccine(data: NewVaccine): Promise<number> {
  markSearchIndexStale();
  const [row] = await db.insert(vaccine).values(data).returning({ id: vaccine.id });
  return row.id;
}

export async function updateVaccine(id: number, data: Partial<NewVaccine>) {
  markSearchIndexStale();
  await db.update(vaccine).set(data).where(eq(vaccine.id, id));
}

/**
 * Deletes a vaccine row together with the certificate imported for it. The
 * certificate is only removed when no other vaccine row still references it —
 * one scanned card commonly carries a whole series of doses.
 */
export async function deleteVaccine(id: number) {
  markSearchIndexStale();
  const files = await collectLinkedAttachments(ATTACHMENT_ENTITY_TYPES.vaccine, id);
  await executeTransaction(vaccineDeletePlan(id));
  await removeDeletedAttachmentFiles(files);
}

// ── symptom log ────────────────────────────────────────────────────────────

export async function listSymptomLog(profileId: number): Promise<SymptomLog[]> {
  return db
    .select()
    .from(symptomLog)
    .where(eq(symptomLog.profileId, profileId))
    .orderBy(desc(symptomLog.date), desc(symptomLog.time));
}

export type SymptomPoint = {
  date: string;
  time: string | null;
  severity: number;
  notes: string | null;
};

/** Time series of one symptom (chart overlay), case-insensitive name match. */
export async function getSymptomSeries(
  profileId: number,
  symptomName: string,
): Promise<SymptomPoint[]> {
  const rows = await db
    .select({
      date: symptomLog.date,
      time: symptomLog.time,
      severity: symptomLog.severity,
      notes: symptomLog.notes,
    })
    .from(symptomLog)
    .where(
      and(
        eq(symptomLog.profileId, profileId),
        sql`lower(${symptomLog.symptomName}) = lower(${symptomName})`,
      ),
    )
    .orderBy(asc(symptomLog.date));
  return rows;
}

/** Distinct previously-used names for the autocomplete (preserves first-seen spelling). */
export async function listSymptomNames(profileId: number): Promise<string[]> {
  const rows = await db
    .select({ name: symptomLog.symptomName })
    .from(symptomLog)
    .where(eq(symptomLog.profileId, profileId))
    .orderBy(asc(symptomLog.symptomName));
  const seen = new Map<string, string>();
  for (const r of rows) {
    const key = r.name.toLowerCase();
    if (!seen.has(key)) seen.set(key, r.name);
  }
  return [...seen.values()];
}

export async function createSymptomEntry(data: NewSymptomLog): Promise<number> {
  markSearchIndexStale();
  const [row] = await db.insert(symptomLog).values(data).returning({ id: symptomLog.id });
  return row.id;
}

export async function updateSymptomEntry(id: number, data: Partial<NewSymptomLog>) {
  markSearchIndexStale();
  await db.update(symptomLog).set(data).where(eq(symptomLog.id, id));
}

export async function deleteSymptomEntry(id: number) {
  markSearchIndexStale();
  await db.delete(symptomLog).where(eq(symptomLog.id, id));
}

// ── imaging records ────────────────────────────────────────────────────────

export async function listImagingRecords(profileId: number): Promise<ImagingRecord[]> {
  return db
    .select()
    .from(imagingRecord)
    .where(eq(imagingRecord.profileId, profileId))
    .orderBy(desc(imagingRecord.date));
}

export async function getImagingRecord(id: number): Promise<ImagingRecord | null> {
  const rows = await db.select().from(imagingRecord).where(eq(imagingRecord.id, id));
  return rows[0] ?? null;
}

export async function createImagingRecord(data: NewImagingRecord): Promise<number> {
  markSearchIndexStale();
  const [row] = await db.insert(imagingRecord).values(data).returning({ id: imagingRecord.id });
  return row.id;
}

export async function updateImagingRecord(id: number, data: Partial<NewImagingRecord>) {
  markSearchIndexStale();
  await db.update(imagingRecord).set(data).where(eq(imagingRecord.id, id));
}

/**
 * Deletes an imaging record with the report imported for it; as with vaccines,
 * a report shared by several records is kept until the last of them is gone.
 */
export async function deleteImagingRecord(id: number) {
  markSearchIndexStale();
  const files = await collectLinkedAttachments(ATTACHMENT_ENTITY_TYPES.imagingRecord, id);
  await executeTransaction(imagingRecordDeletePlan(id));
  await removeDeletedAttachmentFiles(files);
}

// ── weight / blood-pressure logs ───────────────────────────────────────────

export async function listWeightLog(profileId: number): Promise<WeightLog[]> {
  return db
    .select()
    .from(weightLog)
    .where(eq(weightLog.profileId, profileId))
    .orderBy(desc(weightLog.date));
}

export async function createWeightEntry(data: NewWeightLog): Promise<number> {
  markSearchIndexStale();
  const [row] = await db.insert(weightLog).values(data).returning({ id: weightLog.id });
  return row.id;
}

export async function updateWeightEntry(id: number, data: Partial<NewWeightLog>) {
  markSearchIndexStale();
  await db.update(weightLog).set(data).where(eq(weightLog.id, id));
}

export async function deleteWeightEntry(id: number) {
  markSearchIndexStale();
  await db.delete(weightLog).where(eq(weightLog.id, id));
}

export async function listBpLog(profileId: number): Promise<BpLog[]> {
  return db
    .select()
    .from(bpLog)
    .where(eq(bpLog.profileId, profileId))
    .orderBy(desc(bpLog.date), desc(bpLog.time));
}

export async function createBpEntry(data: NewBpLog): Promise<number> {
  markSearchIndexStale();
  const [row] = await db.insert(bpLog).values(data).returning({ id: bpLog.id });
  return row.id;
}

export async function updateBpEntry(id: number, data: Partial<NewBpLog>) {
  markSearchIndexStale();
  await db.update(bpLog).set(data).where(eq(bpLog.id, id));
}

export async function deleteBpEntry(id: number) {
  markSearchIndexStale();
  await db.delete(bpLog).where(eq(bpLog.id, id));
}

// ── lifestyle log (daily sleep / training / stress context) ─────────────────

/** All lifestyle entries for a profile, newest day first. */
export async function listLifestyleLog(profileId: number): Promise<LifestyleLog[]> {
  return db
    .select()
    .from(lifestyleLog)
    .where(eq(lifestyleLog.profileId, profileId))
    .orderBy(desc(lifestyleLog.date));
}

/** The single lifestyle entry for one calendar day, if present. */
export async function getLifestyleByDate(
  profileId: number,
  date: string,
): Promise<LifestyleLog | null> {
  const rows = await db
    .select()
    .from(lifestyleLog)
    .where(and(eq(lifestyleLog.profileId, profileId), eq(lifestyleLog.date, date)))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * Upserts the lifestyle entry for a (profile, date): there is at most one row
 * per day (enforced by a unique index), so a same-day save updates in place
 * rather than stacking duplicate rows. Returns the row id.
 */
export async function upsertLifestyleLog(data: NewLifestyleLog): Promise<number> {
  markSearchIndexStale();
  const existing = await getLifestyleByDate(data.profileId, data.date);
  if (existing) {
    const { id: _id, profileId: _p, date: _d, createdAt: _c, ...patch } = data;
    await db.update(lifestyleLog).set(patch).where(eq(lifestyleLog.id, existing.id));
    return existing.id;
  }
  const [row] = await db.insert(lifestyleLog).values(data).returning({ id: lifestyleLog.id });
  return row.id;
}

export async function deleteLifestyleLog(id: number): Promise<void> {
  markSearchIndexStale();
  await db.delete(lifestyleLog).where(eq(lifestyleLog.id, id));
}

export async function listHealthNotes(profileId: number): Promise<HealthNote[]> {
  return db
    .select()
    .from(healthNote)
    .where(eq(healthNote.profileId, profileId))
    .orderBy(desc(healthNote.date), desc(healthNote.id));
}

export async function getHealthNote(id: number): Promise<HealthNote | null> {
  const rows = await db.select().from(healthNote).where(eq(healthNote.id, id));
  return rows[0] ?? null;
}

export async function createHealthNote(data: NewHealthNote): Promise<number> {
  markSearchIndexStale();
  const [row] = await db.insert(healthNote).values(data).returning({ id: healthNote.id });
  return row.id;
}

export async function updateHealthNote(id: number, data: Partial<NewHealthNote>): Promise<void> {
  markSearchIndexStale();
  await db.update(healthNote).set(data).where(eq(healthNote.id, id));
}

export async function deleteHealthNote(id: number): Promise<void> {
  markSearchIndexStale();
  await db.delete(healthNote).where(eq(healthNote.id, id));
}

/** Recent lifestyle entries (oldest-first) within the last `days` — AI context + trends. */
export async function getRecentLifestyle(profileId: number, days = 30): Promise<LifestyleLog[]> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const rows = await db
    .select()
    .from(lifestyleLog)
    .where(and(eq(lifestyleLog.profileId, profileId), sql`${lifestyleLog.date} >= ${since}`))
    .orderBy(asc(lifestyleLog.date));
  return rows;
}

// ── retest schedules (scheduled re-testing → notifications feed) ─────────────

export async function listRetestSchedules(profileId: number): Promise<RetestSchedule[]> {
  return db
    .select()
    .from(retestSchedule)
    .where(eq(retestSchedule.profileId, profileId))
    .orderBy(asc(retestSchedule.label));
}

export async function createRetestSchedule(data: NewRetestSchedule): Promise<number> {
  markSearchIndexStale();
  const [row] = await db.insert(retestSchedule).values(data).returning({ id: retestSchedule.id });
  return row.id;
}

export async function updateRetestSchedule(id: number, data: Partial<NewRetestSchedule>) {
  markSearchIndexStale();
  await db.update(retestSchedule).set(data).where(eq(retestSchedule.id, id));
}

export async function deleteRetestSchedule(id: number) {
  markSearchIndexStale();
  await db.delete(retestSchedule).where(eq(retestSchedule.id, id));
}

// ── notification feed (derived, read-only) ──────────────────────────────────
// The feed is computed, never stored: medication-intake nudges + due/overdue
// re-tests. It is purely informational — no OS notifications are ever raised.
// `buildNotificationFeed` (src/lib/notifications.ts) folds this into feed items.

export type NotificationFeedData = {
  today: string;
  /** Standing (non-PRN) medications that are active today. */
  medications: Medication[];
  /** Ids of medications already logged (taken or skipped) today. */
  loggedTodayMedIds: number[];
  /** Active re-test schedules. */
  retestSchedules: RetestSchedule[];
  /** Profile birth date — grades the vaccine calendar. */
  birthDate: string | null;
  vaccines: Vaccine[];
  /** Vaccine reminder keys the user hid. */
  vaccineHidden: string[];
};

export async function getNotificationFeedData(profileId: number): Promise<NotificationFeedData> {
  const today = new Date().toISOString().slice(0, 10);
  const [meds, schedules, todayLogs, prof, vaccines] = await Promise.all([
    listMedications(profileId),
    db
      .select()
      .from(retestSchedule)
      .where(and(eq(retestSchedule.profileId, profileId), eq(retestSchedule.active, true)))
      .orderBy(asc(retestSchedule.label)),
    db
      .select({ medicationId: medicationLog.medicationId })
      .from(medicationLog)
      .innerJoin(medication, eq(medicationLog.medicationId, medication.id))
      .where(and(eq(medication.profileId, profileId), like(medicationLog.takenAt, `${today}%`))),
    getProfile(profileId),
    listVaccines(profileId),
  ]);
  const standing = meds.filter(
    (m) => !m.asNeeded && (m.endDate == null || m.endDate >= today) && m.startDate <= today,
  );
  return {
    today,
    medications: standing,
    loggedTodayMedIds: [...new Set(todayLogs.map((r) => r.medicationId))],
    retestSchedules: schedules,
    birthDate: prof?.birthDate ?? null,
    vaccines,
    vaccineHidden: hiddenVaccineReminders(prof),
  };
}

// ── emergency card (computed aggregate, read-only) ─────────────────────────

export type EmergencyCardData = {
  profile: Profile;
  activeAllergies: Allergy[];
  resolvedAllergies: Allergy[];
  /** Standing (daily/scheduled) medications currently taken. */
  activeMedications: Medication[];
  /** Currently-held PRN ("as needed") medications, listed separately. */
  asNeededMedications: Medication[];
  activeDiagnoses: Diagnosis[];
  recentVaccines: Vaccine[];
};

const SEVERITY_ORDER = { anaphylactic: 0, severe: 1, moderate: 2, mild: 3 } as const;

export async function getEmergencyCard(profileId: number): Promise<EmergencyCardData | null> {
  const p = await getProfile(profileId);
  if (!p) return null;
  const [allergies, meds, diagnoses, vaccines] = await Promise.all([
    listAllergies(profileId),
    listMedications(profileId),
    listDiagnoses(profileId),
    listVaccines(profileId),
  ]);
  const bySeverity = (a: Allergy, b: Allergy) =>
    SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
  return {
    profile: p,
    activeAllergies: allergies.filter((a) => a.status === "active").sort(bySeverity),
    resolvedAllergies: allergies.filter((a) => a.status === "resolved").sort(bySeverity),
    activeMedications: meds.filter((m) => m.endDate == null && !m.asNeeded),
    asNeededMedications: meds.filter((m) => m.endDate == null && m.asNeeded),
    // Lasting conditions only: a cold someone forgot to close is not emergency information.
    activeDiagnoses: diagnoses.filter((d) => d.status === "active" && d.kind !== "episode"),
    recentVaccines: [...vaccines].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
  };
}

// ── doctor report (computed aggregate, read-only) ──────────────────────────
// A printable clinical summary for a doctor's visit: current problems, meds,
// allergies, and the lab/visit/imaging history within a chosen window. Composed
// from the existing repos so the PDF generator (src/lib/doctor-report-pdf.ts)
// stays a pure renderer over this shape.

export type DoctorReportOptions = {
  /** Inclusive ISO `YYYY-MM-DD` lower bound for time-bounded sections; null = all. */
  fromDate?: string | null;
  /** Inclusive ISO `YYYY-MM-DD` upper bound; null = up to today. */
  toDate?: string | null;
  /** Cap on lab panels rendered in full (newest first); the rest are omitted. */
  maxPanels?: number;
  /** Section toggles — let the user tailor what the doctor sees. */
  sections?: Partial<Record<DoctorReportSection, boolean>>;
};

export type DoctorReportSection =
  | "diagnoses"
  | "medications"
  | "allergies"
  | "labs"
  | "visits"
  | "imaging"
  | "vaccines"
  | "lifestyle";

export type DoctorReportPanel = { panel: LabPanel; results: ResultWithBiomarker[] };

export type DoctorReportAbnormal = {
  biomarker: Biomarker;
  value: number;
  comparator: Comparator | null;
  unit: string;
  flag: string | null;
  date: string;
};

export type DoctorReportData = {
  profile: Profile;
  generatedAt: string;
  range: { from: string | null; to: string | null };
  sections: Record<DoctorReportSection, boolean>;
  activeDiagnoses: Diagnosis[];
  inactiveDiagnoses: Diagnosis[];
  activeMedications: Medication[];
  asNeededMedications: Medication[];
  pastMedications: Medication[];
  activeAllergies: Allergy[];
  resolvedAllergies: Allergy[];
  /** Latest out-of-range markers across all history — the "abnormal now" snapshot. */
  abnormalLatest: DoctorReportAbnormal[];
  /** Lab panels within range, newest first, full results, capped at `maxPanels`. */
  panels: DoctorReportPanel[];
  visits: Visit[];
  imaging: ImagingRecord[];
  vaccines: Vaccine[];
  /** Recent lifestyle entries within range (oldest-first) for the context summary. */
  lifestyle: LifestyleLog[];
};

const ALL_REPORT_SECTIONS: DoctorReportSection[] = [
  "diagnoses",
  "medications",
  "allergies",
  "labs",
  "visits",
  "imaging",
  "vaccines",
  "lifestyle",
];

/** True when `date` (YYYY-MM-DD) falls within the optional [from, to] bounds. */
function withinRange(date: string, from: string | null, to: string | null): boolean {
  const d = date.slice(0, 10);
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
}

export async function getDoctorReportData(
  profileId: number,
  opts: DoctorReportOptions = {},
): Promise<DoctorReportData | null> {
  const p = await getProfile(profileId);
  if (!p) return null;

  const from = opts.fromDate ?? null;
  const to = opts.toDate ?? null;
  const maxPanels = opts.maxPanels ?? 8;
  const sections = Object.fromEntries(
    ALL_REPORT_SECTIONS.map((s) => [s, opts.sections?.[s] ?? true]),
  ) as Record<DoctorReportSection, boolean>;

  const [allergies, meds, diagnoses, vaccines, visits, imaging, panels, latest, biomarkers, life] =
    await Promise.all([
      listAllergies(profileId),
      listMedications(profileId),
      listDiagnoses(profileId),
      listVaccines(profileId),
      listVisits(profileId),
      listImagingRecords(profileId),
      listPanels(profileId),
      getLatestResults(profileId),
      listBiomarkers(),
      listLifestyleLog(profileId),
    ]);

  const bySeverity = (a: Allergy, b: Allergy) =>
    SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];

  // Latest out-of-range snapshot (independent of the date window — "abnormal now").
  const bioById = new Map(biomarkers.map((b) => [b.id, b]));
  const abnormalLatest: DoctorReportAbnormal[] = [];
  for (const [biomarkerId, r] of latest) {
    if (!r.outOfRange) continue;
    const bio = bioById.get(biomarkerId);
    if (!bio) continue;
    abnormalLatest.push({
      biomarker: bio,
      value: r.value,
      comparator: r.comparator,
      unit: r.unit,
      flag: r.flag,
      date: r.date,
    });
  }
  abnormalLatest.sort((a, b) => a.biomarker.canonicalName.localeCompare(b.biomarker.canonicalName));

  // Lab panels in range, newest first, with full results (capped).
  const panelsInRange = panels.filter((pn) => withinRange(pn.date, from, to)).slice(0, maxPanels);
  const reportPanels: DoctorReportPanel[] = await Promise.all(
    panelsInRange.map(async (pn) => ({ panel: pn, results: await getPanelResults(pn.id) })),
  );

  return {
    profile: p,
    generatedAt: new Date().toISOString(),
    range: { from, to },
    sections,
    activeDiagnoses: diagnoses.filter((d) => d.status === "active"),
    inactiveDiagnoses: diagnoses.filter((d) => d.status !== "active"),
    activeMedications: meds.filter((m) => m.endDate == null && !m.asNeeded),
    asNeededMedications: meds.filter((m) => m.endDate == null && m.asNeeded),
    pastMedications: meds.filter((m) => m.endDate != null),
    activeAllergies: allergies.filter((a) => a.status === "active").sort(bySeverity),
    resolvedAllergies: allergies.filter((a) => a.status === "resolved").sort(bySeverity),
    abnormalLatest,
    panels: reportPanels,
    visits: visits.filter((v) => withinRange(v.date, from, to)),
    imaging: imaging.filter((i) => withinRange(i.date, from, to)),
    vaccines: [...vaccines].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12),
    lifestyle: [...life]
      .filter((l) => withinRange(l.date, from, to))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}

// ── attachments ────────────────────────────────────────────────────────────

export async function createAttachment(data: NewAttachment): Promise<number> {
  markSearchIndexStale();
  const [row] = await db.insert(attachment).values(data).returning({ id: attachment.id });
  return row.id;
}

export async function updateAttachment(id: number, data: Partial<NewAttachment>) {
  markSearchIndexStale();
  await db.update(attachment).set(data).where(eq(attachment.id, id));
}

export async function getAttachment(id: number): Promise<Attachment | null> {
  const rows = await db.select().from(attachment).where(eq(attachment.id, id));
  return rows[0] ?? null;
}

/** The source document a lab panel was imported from, or null if entered by hand. */
export async function getPanelSource(panelId: number): Promise<Attachment | null> {
  const panel = await getPanel(panelId);
  if (!panel?.sourceFileId) return null;
  return getAttachment(panel.sourceFileId);
}

/** Attachment linked to a polymorphic entity (visit, vaccine, …), if any. */
export async function getLinkedAttachment(
  entityType: string,
  entityId: number,
): Promise<Attachment | null> {
  const rows = await db
    .select()
    .from(attachment)
    .where(
      and(eq(attachment.linkedEntityType, entityType), eq(attachment.linkedEntityId, entityId)),
    )
    .limit(1);
  return rows[0] ?? null;
}

// ── needs-review queue ─────────────────────────────────────────────────────

/** Marks one result as verified by the user (clears it from the review queue). */
export async function markResultReviewed(resultId: number): Promise<void> {
  await db
    .update(labResult)
    .set({ reviewedAt: new Date().toISOString() })
    .where(eq(labResult.id, resultId));
}

/** Clears every outstanding review flag on a panel in one pass. */
export async function markPanelReviewed(panelId: number): Promise<void> {
  await db
    .update(labResult)
    .set({ reviewedAt: new Date().toISOString() })
    .where(and(eq(labResult.panelId, panelId), isNull(labResult.reviewedAt)));
}

// ── unified timeline (§3: query union, no dedicated table) ────────────────

export type TimelineEvent =
  | {
      kind: "lab_panel";
      id: number;
      date: string;
      title: string;
      subtitle: string | null;
      outOfRangeCount: number;
      resultCount: number;
    }
  | { kind: "visit"; id: number; date: string; title: string; subtitle: string | null }
  | {
      kind: "diagnosis";
      id: number;
      date: string;
      title: string;
      subtitle: string | null;
      status: string;
    }
  | {
      kind: "medication";
      id: number;
      date: string;
      endDate: string | null;
      title: string;
      subtitle: string | null;
      type: "drug" | "supplement";
    }
  | {
      kind: "allergy";
      id: number;
      date: string;
      title: string;
      subtitle: string | null;
      severity: "mild" | "moderate" | "severe" | "anaphylactic";
    }
  | { kind: "vaccine"; id: number; date: string; title: string; subtitle: string | null }
  | {
      kind: "symptom";
      id: number;
      date: string;
      title: string;
      subtitle: string | null;
      severity: number;
    }
  | { kind: "imaging"; id: number; date: string; title: string; subtitle: string | null };

export async function getTimelineRecords(profileId: number) {
  const [panels, visits, diagnoses, meds, allergies, vaccines, symptoms, imaging] =
    await Promise.all([
      listPanels(profileId),
      listVisits(profileId),
      listDiagnoses(profileId),
      listMedications(profileId),
      listAllergies(profileId),
      listVaccines(profileId),
      listSymptomLog(profileId),
      listImagingRecords(profileId),
    ]);

  const events: TimelineEvent[] = [
    ...panels.map((p): TimelineEvent => ({
      kind: "lab_panel",
      id: p.id,
      date: p.date,
      title: p.labName ?? "",
      subtitle: [p.city, p.country].filter(Boolean).join(", ") || null,
      outOfRangeCount: p.outOfRangeCount,
      resultCount: p.resultCount,
    })),
    ...visits.map((v): TimelineEvent => ({
      kind: "visit",
      id: v.id,
      date: v.date,
      title: v.doctorName || v.specialty || "",
      subtitle: [v.clinic, v.city].filter(Boolean).join(", ") || v.specialty,
    })),
    ...diagnoses.map((d): TimelineEvent => ({
      kind: "diagnosis",
      id: d.id,
      date: d.date,
      title: d.name,
      subtitle: d.icdCode,
      status: d.status,
    })),
    ...meds.map((m): TimelineEvent => ({
      kind: "medication",
      id: m.id,
      date: m.startDate,
      endDate: m.endDate,
      title: m.name,
      subtitle: m.doseAmount ? `${m.doseAmount} ${m.doseUnit ?? ""}`.trim() : null,
      type: m.type,
    })),
    // Allergies anchor on onset date; entries without one have no place on a timeline.
    ...allergies
      .filter((a) => a.onsetDate != null)
      .map((a): TimelineEvent => ({
        kind: "allergy",
        id: a.id,
        date: a.onsetDate!,
        title: a.allergen,
        subtitle: a.reaction,
        severity: a.severity,
      })),
    ...vaccines.map((v): TimelineEvent => ({
      kind: "vaccine",
      id: v.id,
      date: v.date,
      title: v.vaccineName,
      subtitle: v.dose != null ? `Dose ${v.dose}` : null,
    })),
    // Severity filtering (≥ 6 by default) happens in the UI, not here.
    ...symptoms.map((s): TimelineEvent => ({
      kind: "symptom",
      id: s.id,
      date: s.date,
      title: s.symptomName,
      subtitle: s.notes,
      severity: s.severity,
    })),
    ...imaging.map((i): TimelineEvent => ({
      kind: "imaging",
      id: i.id,
      date: i.date,
      title: `${i.modalityType.toUpperCase()} — ${i.bodyArea}`,
      subtitle: i.clinic,
    })),
  ];

  const timeline = events.sort((a, b) => b.date.localeCompare(a.date));
  return { timeline, panels, meds, diagnoses, allergies, vaccines };
}

export async function getTimeline(profileId: number): Promise<TimelineEvent[]> {
  return (await getTimelineRecords(profileId)).timeline;
}
