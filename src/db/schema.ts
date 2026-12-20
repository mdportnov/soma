import { sql } from "drizzle-orm";
import { sqliteTable, integer, text, real, index, uniqueIndex } from "drizzle-orm/sqlite-core";

/**
 * Drizzle schema — single source of truth for the local SQLite database.
 *
 * Conventions:
 * - Dates ("date", "birth_date", "start_date", …) are ISO-8601 `YYYY-MM-DD` strings —
 *   sortable, timezone-free (a lab draw belongs to a calendar day, not an instant).
 * - Timestamps ("created_at", "taken_at") are ISO-8601 datetime strings (UTC).
 * - JSON columns use `text` with `{ mode: "json" }` and a typed shape.
 */

/**
 * Identity-level UI personalization persisted on the profile so it travels with
 * a backup. Stores the HIDDEN complements (so a card/section added in a future
 * version is visible by default) plus explicit notification mutes. See
 * `src/lib/personalization.ts` for how it mirrors localStorage.
 */
export type UiPrefs = {
  sectionsHidden?: string[];
  dashboardHidden?: string[];
  /** Dashboard block order, when the user rearranged it. */
  dashboardOrder?: string[];
  /** Interface choices from `lib/ui-prefs.ts`: start page, week start, dashboard tiles and widths. */
  interface?: {
    startPage?: string;
    weekStart?: string;
    quickHidden?: string[];
    widths?: Record<string, string>;
  };
  notifications?: {
    medication?: boolean;
    retest?: boolean;
    retestUpcoming?: boolean;
    vaccines?: boolean;
  };
  /**
   * Vaccine reminders the user hid (`VaccineReminder.key`). Unlike the other
   * prefs this is health-record state, not device chrome: it lives only here so
   * the assistant and the MCP server see the same choice as every screen.
   */
  vaccineRemindersHidden?: string[];
};

// ── profile ────────────────────────────────────────────────────────────────
// Single-user in MVP; multi-profile ready (family / sharing).
export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  birthDate: text("birth_date"),
  /** Biological sex — drives sex-specific biomarker reference ranges. */
  sex: text("sex", { enum: ["male", "female", "other"] }),
  /** Canonical metric storage; UI converts per `unitSystem`. */
  heightCm: real("height_cm"),
  weightKg: real("weight_kg"),
  targetWeightKg: real("target_weight_kg"),
  /** Weight goal: deadline plus the plan's fixed start anchor (date + weight),
   *  so the journal can draw a glide-path projection and show progress against
   *  it. All null unless the user sets a dated goal. */
  targetWeightDate: text("target_weight_date"),
  targetWeightStartDate: text("target_weight_start_date"),
  targetWeightStartKg: real("target_weight_start_kg"),
  /** ABO blood group + Rh, kept as separate optional fields. */
  bloodType: text("blood_type", { enum: ["A", "B", "AB", "O"] }),
  rhFactor: text("rh_factor", { enum: ["positive", "negative"] }),
  /** Free-text ethnicity — affects some reference ranges (e.g. eGFR, CBC). */
  ethnicity: text("ethnicity"),
  activityLevel: text("activity_level", {
    enum: ["sedentary", "light", "moderate", "active", "very_active"],
  }),
  smoking: text("smoking", { enum: ["never", "former", "current"] }),
  alcohol: text("alcohol", { enum: ["none", "occasional", "moderate", "heavy"] }),
  /** Free-text chronic conditions / notes. */
  conditions: text("conditions"),
  /** Preferred display unit system. */
  unitSystem: text("unit_system", { enum: ["metric", "imperial"] })
    .notNull()
    .default("metric"),
  /** Emergency contact — surfaced on the emergency card export. */
  emergencyContactName: text("emergency_contact_name"),
  emergencyContactPhone: text("emergency_contact_phone"),
  emergencyContactRelation: text("emergency_contact_relation"),
  /** Secondary emergency-card identity: citizenship + languages the user speaks. */
  citizenship: text("citizenship"),
  languages: text("languages"),
  /** Travel/health insurance — insurer, policy number, 24/7 assistance phone. */
  insurer: text("insurer"),
  insurancePolicyNumber: text("insurance_policy_number"),
  insurancePhone: text("insurance_phone"),
  /** Free-form critical notes: pacemaker, implants, transfusion refusal, … */
  emergencyNotes: text("emergency_notes"),
  /** Pregnancy status — safety-critical for ER drug/imaging decisions. */
  pregnancyStatus: text("pregnancy_status", {
    enum: ["not_pregnant", "pregnant", "postpartum", "unknown"],
  }),
  /** Resuscitation preference surfaced on the emergency card. */
  codeStatus: text("code_status", { enum: ["full_code", "dnr", "dni"] }),
  /** Organ donor registration. */
  organDonor: integer("organ_donor", { mode: "boolean" }),
  /** Set when onboarding is completed; null = onboarding not done. */
  onboardedAt: text("onboarded_at"),
  /**
   * Durable copy of identity-level personalization (hidden sidebar sections,
   * hidden dashboard cards, notification mutes). The live source of truth is
   * still localStorage for synchronous reads, but mirroring it here lets the
   * choices travel in a backup and survive a reinstall / new device. Hydrated
   * once per device on boot; per-device chrome (theme, dismissed hints) stays
   * out of here on purpose. Null until the user customizes anything.
   */
  uiPrefs: text("ui_prefs", { mode: "json" }).$type<UiPrefs>(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
});

export const chatThread = sqliteTable(
  "chat_thread",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    title: text("title"),
    /**
     * Who chose the title. "auto" = derived from the first user message (and
     * re-derivable); "user" = typed in a rename and never overwritten by the
     * auto-titler. A null title with "auto" means "not titled yet".
     */
    titleSource: text("title_source", { enum: ["auto", "user"] })
      .notNull()
      .default("auto"),
    status: text("status", { enum: ["active", "archived"] })
      .notNull()
      .default("active"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
    /** When the thread was archived; null while active. Kept apart from
     *  `updatedAt` so archiving does not reorder the "recent" list. */
    archivedAt: text("archived_at"),
  },
  (t) => [index("chat_thread_profile_updated_idx").on(t.profileId, t.updatedAt)],
);

// ── chat_thread_record (what a thread touched) ──────────────────────────────
// One row per (thread, record, relation): the health records an answer cited
// as evidence ("cited") and the records a confirmed change set created or
// modified ("changed"). It is the thread's footprint — shown in the thread's
// metadata and used to find "the chat where we discussed my ferritin". Rows
// are derived from tool evidence and commits, never from model text alone.
export const chatThreadRecord = sqliteTable(
  "chat_thread_record",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    threadId: integer("thread_id")
      .notNull()
      .references(() => chatThread.id, { onDelete: "cascade" }),
    entityType: text("entity_type").notNull(),
    entityId: integer("entity_id").notNull(),
    relation: text("relation", { enum: ["cited", "changed"] }).notNull(),
    /** How many turns touched the record this way. */
    hits: integer("hits").notNull().default(1),
    firstSeenAt: text("first_seen_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
    lastSeenAt: text("last_seen_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [
    uniqueIndex("chat_thread_record_uq").on(t.threadId, t.entityType, t.entityId, t.relation),
    index("chat_thread_record_entity_idx").on(t.entityType, t.entityId),
  ],
);

export const chatMessage = sqliteTable(
  "chat_message",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    threadId: integer("thread_id")
      .notNull()
      .references(() => chatThread.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["user", "assistant"] }).notNull(),
    content: text("content").notNull(),
    turnStatus: text("turn_status", {
      enum: ["completed", "running", "failed", "cancelled"],
    })
      .notNull()
      .default("completed"),
    providerId: text("provider_id"),
    modelId: text("model_id"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [index("chat_message_thread_created_idx").on(t.threadId, t.createdAt)],
);

export const chatToolEvent = sqliteTable(
  "chat_tool_event",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    messageId: integer("message_id")
      .notNull()
      .references(() => chatMessage.id, { onDelete: "cascade" }),
    toolName: text("tool_name").notNull(),
    argumentsJson: text("arguments_json", { mode: "json" })
      .$type<Record<string, unknown>>()
      .notNull(),
    resultSummaryJson: text("result_summary_json", { mode: "json" }).$type<unknown>(),
    status: text("status", { enum: ["completed", "failed"] }).notNull(),
    durationMs: integer("duration_ms"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [index("chat_tool_event_message_idx").on(t.messageId)],
);

export const chatChangeSet = sqliteTable(
  "chat_change_set",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    threadId: integer("thread_id")
      .notNull()
      .references(() => chatThread.id, { onDelete: "cascade" }),
    sourceMessageId: integer("source_message_id")
      .notNull()
      .references(() => chatMessage.id),
    summary: text("summary").notNull(),
    revision: integer("revision").notNull().default(1),
    status: text("status", {
      enum: ["draft", "ready", "committed", "failed", "discarded", "superseded", "reverted"],
    })
      .notNull()
      .default("draft"),
    riskLevel: text("risk_level", { enum: ["standard", "elevated", "destructive"] })
      .notNull()
      .default("standard"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
    committedAt: text("committed_at"),
  },
  (t) => [
    index("chat_change_set_thread_idx").on(t.threadId),
    index("chat_change_set_source_idx").on(t.sourceMessageId),
  ],
);

export const chatChangeItem = sqliteTable(
  "chat_change_item",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    changeSetId: integer("change_set_id")
      .notNull()
      .references(() => chatChangeSet.id, { onDelete: "cascade" }),
    operation: text("operation", {
      enum: ["create", "update", "end", "merge", "delete"],
    }).notNull(),
    entityType: text("entity_type").notNull(),
    entityId: integer("entity_id"),
    payloadJson: text("payload_json", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    beforeJson: text("before_json", { mode: "json" }).$type<Record<string, unknown>>(),
    status: text("status", { enum: ["ready", "blocked", "committed", "excluded", "failed"] })
      .notNull()
      .default("ready"),
    warningsJson: text("warnings_json", { mode: "json" }).$type<string[]>().notNull().default([]),
    errorsJson: text("errors_json", { mode: "json" }).$type<string[]>().notNull().default([]),
    candidateMatchesJson: text("candidate_matches_json", { mode: "json" })
      .$type<{ entityType: string; entityId: number; label: string }[]>()
      .notNull()
      .default([]),
    confidence: real("confidence"),
    selected: integer("selected", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [index("chat_change_item_set_idx").on(t.changeSetId)],
);

export const healthNote = sqliteTable(
  "health_note",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    category: text("category", {
      enum: ["general", "concern", "symptom_pattern", "treatment", "history", "other"],
    })
      .notNull()
      .default("general"),
    title: text("title"),
    summary: text("summary"),
    originalText: text("original_text").notNull(),
    date: text("date"),
    datePrecision: text("date_precision", {
      enum: ["day", "month", "year", "approximate", "range", "unknown"],
    })
      .notNull()
      .default("unknown"),
    dateRaw: text("date_raw"),
    tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default([]),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [index("health_note_profile_date_idx").on(t.profileId, t.date)],
);

export const recordProvenance = sqliteTable(
  "record_provenance",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    entityType: text("entity_type").notNull(),
    entityId: integer("entity_id").notNull(),
    sourceType: text("source_type", {
      enum: ["chat", "manual", "document", "mcp", "integration"],
    }).notNull(),
    sourceId: text("source_id"),
    assertionType: text("assertion_type", {
      enum: ["user_reported", "clinician_diagnosed", "documented", "measured", "device_recorded"],
    }).notNull(),
    verificationStatus: text("verification_status", {
      enum: ["user_confirmed", "manually_reviewed", "unverified"],
    }).notNull(),
    rawText: text("raw_text"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [index("record_provenance_entity_idx").on(t.entityType, t.entityId)],
);

export const recordAuditEvent = sqliteTable(
  "record_audit_event",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    entityType: text("entity_type").notNull(),
    entityId: integer("entity_id").notNull(),
    operation: text("operation").notNull(),
    beforeJson: text("before_json", { mode: "json" }).$type<Record<string, unknown>>(),
    afterJson: text("after_json", { mode: "json" }).$type<Record<string, unknown>>(),
    sourceType: text("source_type").notNull(),
    sourceId: text("source_id"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [index("record_audit_entity_idx").on(t.entityType, t.entityId)],
);

export const recordRelation = sqliteTable(
  "record_relation",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    sourceEntityType: text("source_entity_type").notNull(),
    sourceEntityId: integer("source_entity_id").notNull(),
    targetEntityType: text("target_entity_type").notNull(),
    targetEntityId: integer("target_entity_id").notNull(),
    relationType: text("relation_type", {
      enum: [
        "prescribed_at",
        "diagnosed_at",
        "treats",
        "successor_of",
        "reaction_to",
        "associated_with",
      ],
    }).notNull(),
    assertionType: text("assertion_type", { enum: ["explicit", "user_confirmed"] }).notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [
    index("record_relation_source_idx").on(t.sourceEntityType, t.sourceEntityId),
    index("record_relation_target_idx").on(t.targetEntityType, t.targetEntityId),
  ],
);

// ── biomarker (reference dictionary) ───────────────────────────────────────
export const biomarker = sqliteTable(
  "biomarker",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** LOINC code where known (optional). */
    code: text("code"),
    canonicalName: text("canonical_name").notNull(),
    category: text("category").notNull(),
    /** Synonyms and translations used by the import mapper. */
    aliases: text("aliases", { mode: "json" }).$type<string[]>().notNull().default([]),
    defaultUnit: text("default_unit").notNull(),
    refLow: real("ref_low"),
    refHigh: real("ref_high"),
    optimalLow: real("optimal_low"),
    optimalHigh: real("optimal_high"),
    direction: text("direction", {
      enum: ["higher_better", "lower_better", "range"],
    })
      .notNull()
      .default("range"),
    isCustom: integer("is_custom", { mode: "boolean" }).notNull().default(false),
    /**
     * Set when the user edits a seeded dictionary entry's ranges/aliases. The
     * startup `syncBiomarkers` reconciliation then leaves the entry alone, so the
     * edit survives across launches (the seed no longer re-adds removed aliases).
     */
    isUserModified: integer("is_user_modified", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [index("biomarker_name_idx").on(t.canonicalName)],
);

// ── biomarker_reference_range (demographic overrides) ──────────────────────
// Optional sex-/age-specific ranges that override the biomarker's generic
// refLow/refHigh when a matching profile context exists. A null sex/age bound
// means "any". computeFlag picks the most specific matching row, else falls
// back to the biomarker's own range.
export const biomarkerReferenceRange = sqliteTable(
  "biomarker_reference_range",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    biomarkerId: integer("biomarker_id")
      .notNull()
      .references(() => biomarker.id, { onDelete: "cascade" }),
    /** null = applies to any sex. */
    sex: text("sex", { enum: ["male", "female"] }),
    /** Inclusive age bounds in years; null = unbounded. */
    ageMinYears: integer("age_min_years"),
    ageMaxYears: integer("age_max_years"),
    /** Special physiological state, e.g. "pregnancy"; null = none. */
    condition: text("condition"),
    refLow: real("ref_low"),
    refHigh: real("ref_high"),
    optimalLow: real("optimal_low"),
    optimalHigh: real("optimal_high"),
  },
  (t) => [index("biomarker_ref_range_idx").on(t.biomarkerId)],
);

// ── attachment ─────────────────────────────────────────────────────────────
// Declared before lab_panel because lab_panel.source_file_id references it.
export const attachment = sqliteTable("attachment", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  profileId: integer("profile_id")
    .notNull()
    .references(() => profile.id),
  filePath: text("file_path").notNull(),
  mimeType: text("mime_type").notNull(),
  kind: text("kind", {
    enum: [
      "lab_pdf",
      "photo",
      "discharge",
      "imaging",
      "vaccination_cert",
      "prescription",
      "allergy_doc",
      "other",
    ],
  })
    .notNull()
    .default("other"),
  /** Polymorphic link: "lab_panel" | "visit" | "medication" | "diagnosis" | … */
  linkedEntityType: text("linked_entity_type"),
  linkedEntityId: integer("linked_entity_id"),
});

// ── lab_panel (one lab-draw event) ─────────────────────────────────────────
/** Specimen kinds a lab panel can cover. A check-up commonly mixes several. */
export const SAMPLE_TYPES = ["blood", "urine", "stool", "other"] as const;
export type SampleType = (typeof SAMPLE_TYPES)[number];

export const labPanel = sqliteTable(
  "lab_panel",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    date: text("date").notNull(),
    labName: text("lab_name"),
    city: text("city"),
    country: text("country"),
    /** Specimen kinds collected in this panel — a single check-up routinely draws
     *  several (blood + urine + stool). Stored as a JSON set; defaults to blood. */
    sampleTypes: text("sample_types", { mode: "json" })
      .$type<SampleType[]>()
      .notNull()
      .default(["blood"]),
    /** What the user paid for the whole panel/check-up, in USD. null = not entered. */
    cost: real("cost"),
    /** Optional HH:MM draw time — diurnal markers (cortisol, testosterone, iron). */
    collectionTime: text("collection_time"),
    /** Fasting state at draw; null = unknown. Drives glucose/lipid interpretation. */
    fasting: integer("fasting", { mode: "boolean" }),
    /** Menstrual cycle day at draw (1 = first day of period); null = n/a. */
    menstrualCycleDay: integer("menstrual_cycle_day"),
    /** Free-text panel context: assay/method, "2h post-meal", lab certification… */
    notes: text("notes"),
    sourceFileId: integer("source_file_id").references(() => attachment.id),
    // "mcp" = written by the local MCP server (provenance for AI-assistant
    // writes). No DB CHECK constraint backs this enum, so no migration is
    // needed to add a value; the app UI treats anything but "ai" as manual.
    importMethod: text("import_method", { enum: ["manual", "ai", "mcp"] })
      .notNull()
      .default("manual"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [index("lab_panel_profile_date_idx").on(t.profileId, t.date)],
);

// ── lab_result ─────────────────────────────────────────────────────────────
export const labResult = sqliteTable(
  "lab_result",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    panelId: integer("panel_id")
      .notNull()
      .references(() => labPanel.id, { onDelete: "cascade" }),
    biomarkerId: integer("biomarker_id")
      .notNull()
      .references(() => biomarker.id),
    value: real("value").notNull(),
    /** Set when the lab reported a threshold, not a measurement ("<0.5", ">90"):
     *  `value` is then the bound, and the true result lies on this side of it. */
    comparator: text("comparator", { enum: ["<", "<=", ">", ">="] }),
    /** The result exactly as printed ("<0,5", "> 90") — audit trail for review. */
    rawValueText: text("raw_value_text"),
    unit: text("unit").notNull(),
    /** The laboratory's own reference range as printed on the report. Kept apart
     *  from the dictionary range: flags still use Soma's range (one consistent
     *  policy across labs), but the lab's interval is shown next to the value. */
    labRefRangeText: text("lab_ref_range_text"),
    /** Value converted to the biomarker's default unit (when conversion is known). */
    unitNormalized: text("unit_normalized"),
    valueNormalized: real("value_normalized"),
    outOfRange: integer("out_of_range", { mode: "boolean" }).notNull().default(false),
    flag: text("flag", { enum: ["low", "high", "critical"] }),
    /** Original label string from the source document — mapping audit trail. */
    rawLabel: text("raw_label"),
    /** 1-based page of the source document this value was read from; null = unknown.
     *  Lets "open original" deep-link straight to the page that produced the row. */
    sourcePage: integer("source_page"),
    /** Mapping provenance carried over from import so the audit trail survives the
     *  wizard: how this row reached its biomarker. null/"manual" = user-entered. */
    confidence: text("confidence", {
      enum: ["exact", "translated", "fuzzy", "ai", "manual"],
    }),
    /** When the user confirmed an uncertain mapping. null = still needs review;
     *  trusted rows (exact match, manual entry) are stamped at insert time. */
    reviewedAt: text("reviewed_at"),
  },
  (t) => [
    index("lab_result_panel_idx").on(t.panelId),
    index("lab_result_biomarker_idx").on(t.biomarkerId),
  ],
);

// ── lab_finding ──────────────────────────────────────────────────────────────
// Structured "additional findings" of a panel: analytes the dictionary doesn't
// know (infections, tumor markers the user chose not to promote to a custom
// biomarker) and qualitative results ("negative", titres). Not a lab_result —
// no biomarker, no normalization/flags/trends — but kept as first-class,
// editable rows so nothing from the source report is lost.
export const labFinding = sqliteTable(
  "lab_finding",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    panelId: integer("panel_id")
      .notNull()
      .references(() => labPanel.id, { onDelete: "cascade" }),
    /** Original label string from the source document — audit trail. */
    rawLabel: text("raw_label").notNull(),
    /** AI-translated English name, when known. */
    nameEn: text("name_en"),
    /** Result as printed — supports "negative", titres ("1:160"), numbers. */
    valueText: text("value_text").notNull(),
    /** Numeric part when the result was numeric (unmapped analytes). */
    valueNumeric: real("value_numeric"),
    unit: text("unit"),
    refRangeText: text("ref_range_text"),
    /** 1-based page of the source document; null = unknown. */
    sourcePage: integer("source_page"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [index("lab_finding_panel_idx").on(t.panelId)],
);

// ── visit ──────────────────────────────────────────────────────────────────
export const visit = sqliteTable(
  "visit",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    date: text("date").notNull(),
    doctorName: text("doctor_name"),
    clinic: text("clinic"),
    city: text("city"),
    country: text("country"),
    specialty: text("specialty"),
    notes: text("notes"),
  },
  (t) => [index("visit_profile_date_idx").on(t.profileId, t.date)],
);

// ── prescription ───────────────────────────────────────────────────────────
// A prescription is a structured record of what was prescribed. It survives
// visit deletion (visitId is set null, not cascaded) because medication rows
// reference it; user-facing removal is archival, not hard delete.
export const prescription = sqliteTable("prescription", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  visitId: integer("visit_id").references(() => visit.id, { onDelete: "set null" }),
  drugName: text("drug_name"),
  doseAmount: real("dose_amount"),
  doseUnit: text("dose_unit"),
  frequency: text("frequency"),
  durationDays: integer("duration_days"),
  refills: integer("refills"),
  notes: text("notes"),
  sourceLinks: text("source_links", { mode: "json" }).$type<string[]>().notNull().default([]),
  archivedAt: text("archived_at"),
});

// ── medication (drugs and supplements, with intake period) ────────────────
export type MedicationSchedule = {
  /** e.g. "daily", "2x_daily", "weekly", "as_needed", "custom" */
  frequency: string;
  /** Times of day, e.g. ["08:00", "20:00"]. */
  times?: string[];
  /** Free-form, e.g. "with food", "5 days on / 2 off". */
  notes?: string;
};

export const medication = sqliteTable(
  "medication",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    name: text("name").notNull(),
    type: text("type", { enum: ["drug", "supplement"] })
      .notNull()
      .default("supplement"),
    doseAmount: real("dose_amount"),
    doseUnit: text("dose_unit"),
    schedule: text("schedule", { mode: "json" }).$type<MedicationSchedule>(),
    /** PRN ("as needed") — not a standing daily med; surfaced separately. */
    asNeeded: integer("as_needed", { mode: "boolean" }).notNull().default(false),
    startDate: text("start_date").notNull(),
    /** null = currently taking. */
    endDate: text("end_date"),
    purpose: text("purpose"),
    prescriptionId: integer("prescription_id").references(() => prescription.id),
  },
  (t) => [index("medication_profile_idx").on(t.profileId)],
);

// ── medication_log (optional adherence tracking) ───────────────────────────
export const medicationLog = sqliteTable(
  "medication_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    medicationId: integer("medication_id")
      .notNull()
      .references(() => medication.id, { onDelete: "cascade" }),
    takenAt: text("taken_at").notNull(),
    taken: integer("taken", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [index("medication_log_med_idx").on(t.medicationId)],
);

// ── diagnosis ──────────────────────────────────────────────────────────────
export const diagnosis = sqliteTable(
  "diagnosis",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    name: text("name").notNull(),
    icdCode: text("icd_code"),
    date: text("date").notNull(),
    status: text("status", { enum: ["active", "remission", "resolved"] })
      .notNull()
      .default("active"),
    notes: text("notes"),
    /** Set when status becomes resolved/remission; informational, user-editable. */
    resolvedDate: text("resolved_date"),
    visitId: integer("visit_id").references(() => visit.id),
    /**
     * "episode": a bout of illness with a start and an end (a cold, the flu,
     * mycoplasma) — `date` is when it began, `resolvedDate` when it passed,
     * status active while still ill. "condition": a lasting diagnosis.
     */
    kind: text("kind", { enum: ["condition", "episode"] })
      .notNull()
      .default("condition"),
    /** Entry id in the built-in condition catalog (`src/content/conditions.ts`); null for free text. */
    catalogId: text("catalog_id"),
  },
  (t) => [index("diagnosis_profile_idx").on(t.profileId)],
);

// ── allergy ────────────────────────────────────────────────────────────────
export const allergy = sqliteTable(
  "allergy",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    /** Free text — allergy names vary across countries/languages; no dictionary. */
    allergen: text("allergen").notNull(),
    category: text("category", { enum: ["drug", "food", "environmental", "other"] })
      .notNull()
      .default("other"),
    severity: text("severity", {
      enum: ["mild", "moderate", "severe", "anaphylactic"],
    }).notNull(),
    reaction: text("reaction"),
    onsetDate: text("onset_date"),
    status: text("status", { enum: ["active", "resolved"] })
      .notNull()
      .default("active"),
    notes: text("notes"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [index("allergy_profile_idx").on(t.profileId)],
);

// ── vaccine ────────────────────────────────────────────────────────────────
// Append-only historical record: no user-visible delete, edit for typo fixes.
export const vaccine = sqliteTable(
  "vaccine",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    vaccineName: text("vaccine_name").notNull(),
    /** Administration date. */
    date: text("date").notNull(),
    manufacturer: text("manufacturer"),
    batchNumber: text("batch_number"),
    /** Dose number within a multi-dose series (1 of 3). */
    dose: integer("dose"),
    /** Validity end (e.g. yellow fever +10y); expiry is computed, never stored. */
    expiresAt: text("expires_at"),
    administeredBy: text("administered_by"),
    country: text("country"),
    notes: text("notes"),
    attachmentId: integer("attachment_id").references(() => attachment.id),
  },
  (t) => [index("vaccine_profile_date_idx").on(t.profileId, t.date)],
);

// ── symptom_log ────────────────────────────────────────────────────────────
// Point events (not periods): free-text names, severity 1–10 (app-level check).
export const symptomLog = sqliteTable(
  "symptom_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    date: text("date").notNull(),
    /** Optional HH:MM — multiple entries per day are allowed. */
    time: text("time"),
    symptomName: text("symptom_name").notNull(),
    severity: integer("severity").notNull(),
    notes: text("notes"),
    visitId: integer("visit_id").references(() => visit.id),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [
    index("symptom_profile_date_idx").on(t.profileId, t.date),
    index("symptom_name_idx").on(t.symptomName),
  ],
);

// ── imaging_record (MRI / CT / X-ray / ultrasound studies) ─────────────────
export const imagingRecord = sqliteTable(
  "imaging_record",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    date: text("date").notNull(),
    modalityType: text("modality_type", {
      enum: ["xray", "ct", "mri", "ultrasound", "pet", "other"],
    }).notNull(),
    bodyArea: text("body_area").notNull(),
    findings: text("findings"),
    radiologistName: text("radiologist_name"),
    clinic: text("clinic"),
    city: text("city"),
    country: text("country"),
    visitId: integer("visit_id").references(() => visit.id),
    attachmentId: integer("attachment_id").references(() => attachment.id),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [index("imaging_profile_date_idx").on(t.profileId, t.date)],
);

// ── weight_log / bp_log (home measurements; charts + overlays, not timeline) ─
export const weightLog = sqliteTable(
  "weight_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    date: text("date").notNull(),
    /** Canonical metric storage, same convention as profile.weightKg. */
    weightKg: real("weight_kg").notNull(),
    notes: text("notes"),
  },
  (t) => [index("weight_log_profile_date_idx").on(t.profileId, t.date)],
);

export const bpLog = sqliteTable(
  "bp_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    date: text("date").notNull(),
    time: text("time"),
    systolic: integer("systolic").notNull(),
    diastolic: integer("diastolic").notNull(),
    heartRateBpm: integer("heart_rate_bpm"),
    position: text("position", { enum: ["sitting", "standing", "supine"] }),
    armSide: text("arm_side", { enum: ["left", "right"] }),
    notes: text("notes"),
  },
  (t) => [index("bp_log_profile_date_idx").on(t.profileId, t.date)],
);

// ── lifestyle_log (daily sleep / training / stress context) ─────────────────
// One row per (profile, date): the daily lifestyle context that enriches AI
// analysis and trend interpretation. Every field is optional — the user logs
// whatever they track. The `source` column is forward-looking: today everything
// is "manual", but the same rows are the target for a future Apple Health /
// Google Fit / Health Connect sync (see docs/health-data-integrations.md).
export const lifestyleLog = sqliteTable(
  "lifestyle_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    date: text("date").notNull(),
    /** Total sleep for the night, in hours. */
    sleepHours: real("sleep_hours"),
    /** Subjective sleep quality, 1 (poor) – 5 (excellent). */
    sleepQuality: integer("sleep_quality"),
    /** Total training/activity minutes for the day. */
    trainingMinutes: integer("training_minutes"),
    /** Perceived training intensity; null when no training is logged. */
    trainingIntensity: text("training_intensity", {
      enum: ["light", "moderate", "intense"],
    }),
    /** Step count (device-friendly; manual entry allowed too). */
    steps: integer("steps"),
    /** Resting heart rate, bpm — a recovery/stress proxy mappable from wearables. */
    restingHeartRate: integer("resting_heart_rate"),
    /** Subjective stress level, 1 (calm) – 5 (very stressed). */
    stressLevel: integer("stress_level"),
    /** Subjective energy level, 1 (drained) – 5 (energetic). */
    energyLevel: integer("energy_level"),
    notes: text("notes"),
    /** Provenance — "manual" today; the rest are reserved for future device sync. */
    source: text("source", {
      enum: ["manual", "apple_health", "google_fit", "health_connect"],
    })
      .notNull()
      .default("manual"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [uniqueIndex("lifestyle_log_profile_date_uq").on(t.profileId, t.date)],
);

// ── retest_schedule (scheduled re-testing cadence → notification feed) ───────
// A passive re-test reminder: "re-check this every N months". It never fires an
// OS notification — the derived "due / overdue" state is surfaced only in the
// in-app notifications feed. `lastTestedDate` is the anchor; next due =
// lastTestedDate + intervalMonths.
export const retestSchedule = sqliteTable(
  "retest_schedule",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id),
    /** What to re-test, free text (e.g. "Lipid panel", "Vitamin D", "TSH"). */
    label: text("label").notNull(),
    /** Optional link to a dictionary biomarker for deep-linking/context. */
    biomarkerId: integer("biomarker_id").references(() => biomarker.id),
    /** Cadence in months between re-tests. */
    intervalMonths: integer("interval_months").notNull(),
    /** Anchor date of the most recent test; next due = this + intervalMonths. */
    lastTestedDate: text("last_tested_date"),
    notes: text("notes"),
    /** Pause a schedule without deleting it (drops out of the feed while paused). */
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [index("retest_schedule_profile_idx").on(t.profileId)],
);

// ── Inferred row types ─────────────────────────────────────────────────────
export type Profile = typeof profile.$inferSelect;
export type NewProfile = typeof profile.$inferInsert;
export type Biomarker = typeof biomarker.$inferSelect;
export type NewBiomarker = typeof biomarker.$inferInsert;
export type BiomarkerReferenceRange = typeof biomarkerReferenceRange.$inferSelect;
export type NewBiomarkerReferenceRange = typeof biomarkerReferenceRange.$inferInsert;
export type LabPanel = typeof labPanel.$inferSelect;
export type NewLabPanel = typeof labPanel.$inferInsert;
export type LabResult = typeof labResult.$inferSelect;
export type NewLabResult = typeof labResult.$inferInsert;
export type Medication = typeof medication.$inferSelect;
export type NewMedication = typeof medication.$inferInsert;
export type MedicationLog = typeof medicationLog.$inferSelect;
export type NewMedicationLog = typeof medicationLog.$inferInsert;
export type Visit = typeof visit.$inferSelect;
export type NewVisit = typeof visit.$inferInsert;
export type Diagnosis = typeof diagnosis.$inferSelect;
export type NewDiagnosis = typeof diagnosis.$inferInsert;
export type Prescription = typeof prescription.$inferSelect;
export type NewPrescription = typeof prescription.$inferInsert;
export type Attachment = typeof attachment.$inferSelect;
export type NewAttachment = typeof attachment.$inferInsert;
export type Allergy = typeof allergy.$inferSelect;
export type NewAllergy = typeof allergy.$inferInsert;
export type Vaccine = typeof vaccine.$inferSelect;
export type NewVaccine = typeof vaccine.$inferInsert;
export type SymptomLog = typeof symptomLog.$inferSelect;
export type NewSymptomLog = typeof symptomLog.$inferInsert;
export type ImagingRecord = typeof imagingRecord.$inferSelect;
export type NewImagingRecord = typeof imagingRecord.$inferInsert;
export type WeightLog = typeof weightLog.$inferSelect;
export type NewWeightLog = typeof weightLog.$inferInsert;
export type BpLog = typeof bpLog.$inferSelect;
export type NewBpLog = typeof bpLog.$inferInsert;
export type LifestyleLog = typeof lifestyleLog.$inferSelect;
export type NewLifestyleLog = typeof lifestyleLog.$inferInsert;
export type RetestSchedule = typeof retestSchedule.$inferSelect;
export type NewRetestSchedule = typeof retestSchedule.$inferInsert;
export type ChatThread = typeof chatThread.$inferSelect;
export type NewChatThread = typeof chatThread.$inferInsert;
export type ChatMessageRecord = typeof chatMessage.$inferSelect;
export type NewChatMessageRecord = typeof chatMessage.$inferInsert;
export type ChatToolEvent = typeof chatToolEvent.$inferSelect;
export type NewChatToolEvent = typeof chatToolEvent.$inferInsert;
export type ChatChangeSet = typeof chatChangeSet.$inferSelect;
export type NewChatChangeSet = typeof chatChangeSet.$inferInsert;
export type ChatChangeItem = typeof chatChangeItem.$inferSelect;
export type NewChatChangeItem = typeof chatChangeItem.$inferInsert;
export type ChatThreadRecord = typeof chatThreadRecord.$inferSelect;
export type NewChatThreadRecord = typeof chatThreadRecord.$inferInsert;
export type HealthNote = typeof healthNote.$inferSelect;
export type NewHealthNote = typeof healthNote.$inferInsert;
export type LabFinding = typeof labFinding.$inferSelect;
export type NewLabFinding = typeof labFinding.$inferInsert;
export type RecordProvenance = typeof recordProvenance.$inferSelect;
export type NewRecordProvenance = typeof recordProvenance.$inferInsert;
export type RecordAuditEvent = typeof recordAuditEvent.$inferSelect;
export type NewRecordAuditEvent = typeof recordAuditEvent.$inferInsert;
export type RecordRelation = typeof recordRelation.$inferSelect;
export type NewRecordRelation = typeof recordRelation.$inferInsert;
