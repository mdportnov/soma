import * as React from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { TestTubes, Trash2, Pencil, ArrowRight, ClipboardCheck, Plus } from "lucide-react";
import { useQuery } from "@/hooks/useQuery";
import { seedState, useSeed, type BiomarkerSeed, type LabPanelSeed } from "@/app/seed";
import { useHighlight } from "@/hooks/useHighlight";
import {
  addFindingToPanel,
  addResultToPanel,
  createPanelWithResults,
  DuplicateResultError,
  deleteFinding,
  deletePanel,
  getFindingsByPanel,
  getPanel,
  getPanelChanges,
  getPanelResults,
  getPanelSource,
  getProfile,
  getReferenceRangesByBiomarker,
  listBiomarkers,
  updateFinding,
  updatePanel,
  updateResultValue,
  type ResultWithBiomarker,
} from "@/db/repos";
import { SourceFileButton, SourcePageLink } from "@/components/app/SourceFile";
import { useToast } from "@/components/app/Toast";
import { useConfirm } from "@/components/app/Confirm";
import { undoToastCaveat, type UndoCaveat } from "@/lib/undo-scope";
import {
  ageYearsFrom,
  resolveRange,
  convertToAlternateScale,
  formatComparator,
  parseResultInput,
} from "@/lib/units";
import { PageHeader } from "@/components/app/PageHeader";
import { Loading } from "@/components/app/Loading";
import { EmptyState } from "@/components/app/EmptyState";
import { FlagBadge } from "@/components/app/FlagBadge";
import { DeltaBadge, UnavailableDelta } from "@/components/app/DeltaBadge";
import { NotableChanges } from "@/components/app/NotableChanges";
import { resultReviewReason } from "@/lib/result-review";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/app/Field";
import { Input } from "@/components/ui/input";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import type { LabFinding, LabPanel, SampleType } from "@/db/schema";
import { SAMPLE_TYPES } from "@/db/schema";
import { useApp } from "@/app/AppContext";
import { drillState } from "@/app/nav-journal";
import { DateInput } from "@/components/ui/date-input";
import { SelectMenu } from "@/components/ui/select-menu";
import { ChipSelect } from "@/components/ui/chip-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, formatDate, formatResult, formatValue } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";

/** Editable panel metadata, held as strings while the dialog is open. */
type PanelDraft = {
  date: string;
  labName: string;
  city: string;
  country: string;
  cost: string;
  sampleTypes: SampleType[];
  collectionTime: string;
  fasting: string;
  cycleDay: string;
  notes: string;
};

function toPanelDraft(p: LabPanel): PanelDraft {
  return {
    date: p.date.slice(0, 10),
    labName: p.labName ?? "",
    city: p.city ?? "",
    country: p.country ?? "",
    cost: p.cost != null ? String(p.cost) : "",
    sampleTypes: p.sampleTypes ?? ["blood"],
    collectionTime: p.collectionTime ?? "",
    fasting: p.fasting == null ? "" : p.fasting ? "yes" : "no",
    cycleDay: p.menstrualCycleDay != null ? String(p.menstrualCycleDay) : "",
    notes: p.notes ?? "",
  };
}

/** Parses the free-text USD cost field into a non-negative number, or null. */
function parseCostUsd(raw: string): number | null {
  const n = Number.parseFloat(raw.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function LabPanelDetail() {
  const { id } = useParams();
  const { profileId } = useApp();
  const panelId = Number(id);
  const navigate = useNavigate();
  const { t } = useI18n();
  const toast = useToast();
  const { confirmDelete } = useConfirm();
  // ⌘K lands on a single measurement as /labs/<panel>?highlight=<row id> —
  // flash the result or finding the user searched for inside the panel.
  const highlight = useHighlight();
  const [searchParams] = useSearchParams();
  const highlightFindings = searchParams.get("section") === "findings";
  // Opened from the labs list: the panel row and its counts came with the
  // click, so the header is on screen at once and only the results wait.
  const seed = useSeed<LabPanelSeed>("labPanel");
  const [editFinding, setEditFinding] = React.useState<LabFinding | null>(null);
  // `addingFinding` reuses the finding dialog for a new row (label editable).
  const [addingFinding, setAddingFinding] = React.useState(false);
  const [editDraft, setEditDraft] = React.useState({
    rawLabel: "",
    valueText: "",
    unit: "",
    refRangeText: "",
  });
  const [editResult, setEditResult] = React.useState<ResultWithBiomarker | null>(null);
  // `addingResult` reuses the result dialog for a row missing from the panel.
  const [addingResult, setAddingResult] = React.useState(false);
  const [resultDraft, setResultDraft] = React.useState({
    biomarkerId: "",
    valueText: "",
    unit: "",
    labRefRangeText: "",
  });
  const [resultError, setResultError] = React.useState<string | null>(null);
  const [editPanel, setEditPanel] = React.useState<PanelDraft | null>(null);

  const { data, loading, reload } = useQuery(async () => {
    const panel = await getPanel(panelId);
    if (panel?.profileId !== profileId) return { panel: null };
    const [results, source, findings, profile, biomarkers, ranges] = await Promise.all([
      getPanelResults(panelId),
      getPanelSource(panelId),
      getFindingsByPanel(panelId),
      getProfile(profileId),
      listBiomarkers(),
      getReferenceRangesByBiomarker(),
    ]);
    const changes = await getPanelChanges(panel, results);
    const context = {
      sex: profile?.sex ?? null,
      ageYears: ageYearsFrom(profile?.birthDate, new Date(`${panel.date.slice(0, 10)}T00:00:00Z`)),
    };
    return { panel, results, changes, source, findings, profile, biomarkers, ranges, context };
  }, [panelId, profileId]);

  const parsedResult = parseResultInput(resultDraft.valueText);
  const resultDraftValid =
    parsedResult != null && resultDraft.unit.trim() !== "" && resultDraft.biomarkerId !== "";
  const biomarkerOptions: ComboboxOption[] = React.useMemo(
    () =>
      (data?.biomarkers ?? []).map((b) => ({
        value: String(b.id),
        label: b.canonicalName,
        group: b.category,
        keywords: b.aliases ?? [],
      })),
    [data?.biomarkers],
  );
  const closeResultDialog = () => {
    setEditResult(null);
    setAddingResult(false);
    setResultError(null);
  };
  const closeFindingDialog = () => {
    setEditFinding(null);
    setAddingFinding(false);
  };

  const saveFinding = async () => {
    if (!editDraft.valueText.trim()) return;
    const fields = {
      valueText: editDraft.valueText.trim(),
      unit: editDraft.unit.trim() || null,
      refRangeText: editDraft.refRangeText.trim() || null,
    };
    if (addingFinding) {
      if (!editDraft.rawLabel.trim()) return;
      await addFindingToPanel(panelId, {
        ...fields,
        rawLabel: editDraft.rawLabel.trim(),
        valueNumeric: parseResultInput(fields.valueText)?.value ?? null,
      });
      toast.show(t("labPanelDetail.findingAddedToast"));
    } else if (editFinding) {
      await updateFinding(editFinding.id, {
        ...fields,
        rawLabel: editDraft.rawLabel.trim() || editFinding.rawLabel,
      });
    }
    closeFindingDialog();
    await reload();
  };

  const savePanelMeta = async () => {
    if (!editPanel?.date) return;
    await updatePanel(panelId, {
      date: editPanel.date,
      labName: editPanel.labName.trim() || null,
      city: editPanel.city.trim() || null,
      country: editPanel.country.trim() || null,
      cost: parseCostUsd(editPanel.cost),
      sampleTypes: editPanel.sampleTypes.length ? editPanel.sampleTypes : ["blood"],
      collectionTime: editPanel.collectionTime.trim() || null,
      fasting: editPanel.fasting === "" ? null : editPanel.fasting === "yes",
      menstrualCycleDay: editPanel.cycleDay.trim() ? Number(editPanel.cycleDay) : null,
      notes: editPanel.notes.trim() || null,
    });
    setEditPanel(null);
    await reload();
    toast.show(t("labPanelDetail.panelUpdatedToast"));
  };

  const saveResultValue = async () => {
    if (!resultDraftValid || !parsedResult) return;
    const biomarkerId = Number(resultDraft.biomarkerId);
    try {
      if (addingResult) {
        await addResultToPanel(panelId, {
          biomarkerId,
          value: parsedResult.value,
          comparator: parsedResult.comparator,
          unit: resultDraft.unit.trim(),
          labRefRangeText: resultDraft.labRefRangeText.trim() || null,
        });
      } else if (editResult) {
        // Remapping keeps the row: id, value, raw label, source page and
        // provenance stay; only the biomarker (confidence → manual) changes.
        await updateResultValue(editResult.id, {
          value: parsedResult.value,
          comparator: parsedResult.comparator,
          unit: resultDraft.unit.trim(),
          biomarkerId,
          labRefRangeText: resultDraft.labRefRangeText.trim() || null,
        });
      } else return;
    } catch (e) {
      if (e instanceof DuplicateResultError) {
        setResultError(t("labPanelDetail.duplicateResult"));
        return;
      }
      throw e;
    }
    const added = addingResult;
    closeResultDialog();
    await reload();
    toast.show(t(added ? "labPanelDetail.resultAddedToast" : "labPanelDetail.resultUpdatedToast"));
  };

  const panel = data
    ? data.panel
    : seed?.panel.profileId === profileId && seed.panel.id === panelId
      ? seed.panel
      : null;
  if (!panel) {
    if (loading || !data) return <Loading />;
    return <EmptyState icon={TestTubes} title={t("labPanelDetail.panelNotFound")} />;
  }
  const settled = data && data.panel ? data : null;
  const results = settled?.results ?? [];
  const changes = settled?.changes ?? [];
  const source = settled?.source ?? null;
  const findings = settled?.findings ?? [];
  // Until the query settles the counts come from the list row that opened us.
  const resultCount = settled ? results.length : (seed?.resultCount ?? 0);
  const outOfRange = settled
    ? results.filter((r) => r.outOfRange).length
    : (seed?.outOfRangeCount ?? 0);
  const changeByResult = new Map(changes.map((c) => [c.result.id, c]));
  const unevaluated = results.filter(
    (r) => r.valueNormalized == null || (r.comparator && !r.outOfRange),
  );
  const needsReview = results.filter((r) => r.reviewedAt == null);

  const panelLabel = `${formatDate(panel.date)}${panel.labName ? ` — ${panel.labName}` : ""}`;

  // Declared after the guard so the closure sees the narrowed `panel`.
  const removePanel = async () => {
    // Results and unrecognised lines go with the panel and come back with Undo
    // (re-created below). The source file is erased from disk the moment the
    // delete runs and never comes back — the one thing Undo cannot promise.
    const caveats: UndoCaveat[] = source ? ["file"] : [];
    const ok = await confirmDelete({
      entity: "labPanel",
      name: panel.labName,
      dateLabel: formatDate(panel.date),
      cascade: [
        { key: "labResult", count: results.length },
        { key: "labFinding", count: findings.length },
      ],
      undoable: true,
      undoCaveats: caveats,
    });
    if (!ok) return;
    // Capture before delete so Undo can re-create the panel + results.
    const { id: _id, createdAt: _c, ...panelData } = panel;
    const resultInputs = results.map((r) => ({
      biomarkerId: r.biomarkerId,
      value: r.value,
      comparator: r.comparator,
      rawValueText: r.rawValueText,
      unit: r.unit,
      labRefRangeText: r.labRefRangeText,
      rawLabel: r.rawLabel,
      sourcePage: r.sourcePage,
      confidence: r.confidence,
      reviewedAt: r.reviewedAt,
    }));
    const biosById = new Map(results.map((r) => [r.biomarkerId, r.biomarker]));
    const findingInputs = findings.map(({ id: _i, panelId: _p, createdAt: _c2, ...f }) => f);
    await deletePanel(panelId);
    navigate("/labs");
    // The erased source row must not travel with the snapshot: a re-created
    // panel pointing at a file id that no longer exists is a broken link.
    const restoredPanel = { ...panelData, sourceFileId: null };
    toast.showUndo(
      t("labPanelDetail.deletedToast"),
      async () => {
        await createPanelWithResults(restoredPanel, resultInputs, biosById, findingInputs);
      },
      { caveat: undoToastCaveat(t, caveats) },
    );
  };

  return (
    <>
      <PageHeader
        nav={{ leaf: panelLabel, selectable: true }}
        title={panelLabel}
        description={[
          [panel.city, panel.country].filter(Boolean).join(", "),
          (panel.sampleTypes ?? []).map((s) => t(`types.${s}`)).join(", "),
          panel.importMethod === "ai"
            ? t("labPanelDetail.aiImported")
            : panel.importMethod === "mcp"
              ? t("labs.importSource.mcp")
              : null,
          resultCount > 0
            ? t("labPanelDetail.resultsCount", { count: String(resultCount) })
            : findings.length > 0
              ? t("labPanelDetail.findingsCount", { count: String(findings.length) })
              : null,
          // "all in range" only means something when something was measured.
          resultCount === 0
            ? null
            : outOfRange
              ? `${outOfRange} ${t("labPanelDetail.outOfRange")}`
              : settled && !unevaluated.length && !needsReview.length
                ? t("labPanelDetail.allInRange")
                : null,
          settled && unevaluated.length > 0
            ? t("verify.notEvaluatedCount", {
                count: String(unevaluated.length),
              })
            : null,
          panel.cost != null ? `$${panel.cost.toLocaleString()}` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <SourceFileButton attachment={source} />
            <Button
              variant="outline"
              size="icon"
              disabled={!settled}
              onClick={() => setEditPanel(toPanelDraft(panel))}
              title={t("labPanelDetail.editPanel")}
              aria-label={t("labPanelDetail.editPanel")}
            >
              <Pencil />
            </Button>
            <Button
              variant="outline"
              size="icon"
              disabled={!settled}
              onClick={() => void removePanel()}
              title={t("labPanelDetail.deletePanel")}
              aria-label={t("labPanelDetail.deletePanel")}
            >
              <Trash2 className="text-destructive" />
            </Button>
          </>
        }
      />

      {(panel.collectionTime ||
        panel.fasting != null ||
        panel.menstrualCycleDay != null ||
        panel.notes) && (
        <div className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {panel.collectionTime && (
            <span>
              {t("labPanelNew.fields.collectionTime")}: {panel.collectionTime}
            </span>
          )}
          {panel.fasting != null && (
            <span>
              {t("labPanelNew.fields.fasting")}:{" "}
              {t(panel.fasting ? "labPanelNew.fasting.yes" : "labPanelNew.fasting.no")}
            </span>
          )}
          {panel.menstrualCycleDay != null && (
            <span>
              {t("labPanelNew.fields.cycleDay")}: {panel.menstrualCycleDay}
            </span>
          )}
          {panel.notes && <span className="basis-full text-foreground/80">{panel.notes}</span>}
        </div>
      )}

      {!settled ? (
        <Loading />
      ) : (
        <>
          {needsReview.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-4 rounded-lg border border-warning/40 bg-warning/5 p-4">
              <ClipboardCheck className="size-5 shrink-0 text-warning-strong" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {t(needsReview.length === 1 ? "needsReview.one" : "needsReview.many", {
                    count: String(needsReview.length),
                  })}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("needsReview.panelDescription")}
                </p>
              </div>
              <Link
                to={`/labs/${panelId}/verify`}
                state={drillState}
                className={buttonVariants({ size: "sm" })}
              >
                {t("needsReview.verifyAction")} <ArrowRight />
              </Link>
            </div>
          )}

          <div className="mb-4 empty:hidden">
            <NotableChanges key={panel.id} changes={changes} />
          </div>

          <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
            {needsReview.length === 0 && results.length > 0 && (
              <Link
                to={`/labs/${panelId}/verify?all=1`}
                state={drillState}
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                <ClipboardCheck /> {t("labPanelDetail.reviewMappings")}
              </Link>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setAddingFinding(true);
                setEditDraft({ rawLabel: "", valueText: "", unit: "", refRangeText: "" });
              }}
            >
              <Plus /> {t("labPanelDetail.addFinding")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setAddingResult(true);
                setResultError(null);
                setResultDraft({ biomarkerId: "", valueText: "", unit: "", labRefRangeText: "" });
              }}
            >
              <Plus /> {t("labPanelDetail.addResult")}
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              {results.length === 0 ? (
                <p className="p-5 text-sm text-muted-foreground">
                  {t("labPanelDetail.noResults")}
                  {findings.length > 0 ? ` ${t("labPanelDetail.findingsOnly")}` : ""}
                </p>
              ) : (
                <Table className="[&_td]:px-2 [&_th]:px-2 [&_td:first-child]:pl-4 [&_th:first-child]:pl-4 [&_td:last-child]:pr-3 [&_th:last-child]:pr-3 [&_td]:[overflow-wrap:anywhere]">
                  <TableHeader>
                    <TableRow className="bg-muted/30 last:border-b">
                      <TableHead className="w-[25%] lg:w-[27%]">
                        {t("labPanelDetail.tableColumns.biomarker")}
                      </TableHead>
                      <TableHead numeric>{t("labPanelDetail.tableColumns.value")}</TableHead>
                      <TableHead numeric title={t("labPanelDetail.tableColumns.change")}>
                        <span aria-hidden="true" className="lg:hidden">
                          Δ
                        </span>
                        <span className="max-lg:sr-only">
                          {t("labPanelDetail.tableColumns.change")}
                        </span>
                      </TableHead>
                      <TableHead numeric>{t("labPanelDetail.tableColumns.reference")}</TableHead>
                      <TableHead>{t("labPanelDetail.tableColumns.status")}</TableHead>
                      <TableHead actions>
                        <span className="sr-only">{t("verify.reviewColumn")}</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((r) => (
                      <TableRow
                        key={r.id}
                        ref={
                          !highlightFindings && highlight.id === r.id ? highlight.ref : undefined
                        }
                        className={cn(
                          r.reviewedAt == null && "bg-warning/5",
                          !highlightFindings && highlight.className(r.id),
                        )}
                      >
                        <TableCell>
                          <Link
                            to={`/biomarkers/${r.biomarkerId}`}
                            // Opened from the panel that measured it: the trail
                            // should read "Labs → this panel → Haemoglobin", not
                            // "Biomarkers → Haemoglobin". The row's reading rides
                            // along so the biomarker page opens with its header.
                            state={seedState<BiomarkerSeed>(
                              {
                                kind: "biomarker",
                                biomarker: r.biomarker,
                                latest: { value: r.value, unit: r.unit, date: panel.date },
                              },
                              drillState,
                            )}
                            className="font-medium text-primary hover:underline"
                          >
                            {r.biomarker.canonicalName}
                          </Link>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                            <span title={t("labPanelDetail.tableColumns.sourceLabel")}>
                              {r.rawLabel && r.rawLabel !== r.biomarker.canonicalName
                                ? r.rawLabel
                                : r.biomarker.category}
                            </span>
                            <SourcePageLink attachment={source} page={r.sourcePage} />
                          </div>
                          {r.reviewedAt == null && (
                            <p className="mt-1 text-xs text-warning-strong">
                              {t(resultReviewReason(r))}
                            </p>
                          )}
                        </TableCell>
                        <TableCell numeric className="font-medium">
                          <span
                            className={cn(r.comparator && "underline decoration-dotted")}
                            title={r.comparator ? t("labPanelDetail.thresholdHint") : undefined}
                          >
                            {formatResult(r.value, r.comparator)}
                          </span>{" "}
                          {r.unit}
                          {r.valueNormalized != null && r.unitNormalized !== r.unit && (
                            <p className="text-[11px] text-muted-foreground">
                              {formatResult(r.valueNormalized, r.comparator)} {r.unitNormalized}
                            </p>
                          )}
                          {r.rawValueText &&
                            r.rawValueText.replace(/\s/g, "") !==
                              formatResult(r.value, r.comparator) && (
                              <p className="text-[11px] text-muted-foreground">
                                {t("labPanelDetail.printedAs")}: {r.rawValueText}
                              </p>
                            )}
                        </TableCell>
                        <TableCell numeric>
                          {(() => {
                            const pc = changeByResult.get(r.id);
                            if (pc?.change)
                              return (
                                <DeltaBadge change={pc.change} unit={r.unitNormalized ?? r.unit} />
                              );
                            if (pc?.previous)
                              return (
                                <UnavailableDelta
                                  threshold={!!(r.comparator || pc.previous.comparator)}
                                />
                              );
                            return <span className="text-xs text-muted-foreground">—</span>;
                          })()}
                        </TableCell>
                        <TableCell numeric className="text-[13px] text-muted-foreground">
                          {(() => {
                            // A result normalized onto an alternate scale (Lp(a) in
                            // mg/dL) was flagged against that scale's range, so the
                            // dictionary range in the default unit does not apply.
                            const alt =
                              r.unitNormalized != null &&
                              r.unitNormalized !== r.biomarker.defaultUnit
                                ? convertToAlternateScale(r.value, r.unit, r.biomarker)
                                : null;
                            const { refLow, refHigh, unit } = alt
                              ? { refLow: alt.refLow, refHigh: alt.refHigh, unit: alt.unit }
                              : {
                                  ...resolveRange(
                                    r.biomarker,
                                    settled.ranges.get(r.biomarkerId),
                                    settled.context,
                                  ),
                                  unit: r.biomarker.defaultUnit,
                                };
                            const soma =
                              refLow == null && refHigh == null
                                ? "—"
                                : `${refLow != null ? formatValue(refLow) : ""}–${refHigh != null ? formatValue(refHigh) : ""} ${unit}`;
                            return (
                              <>
                                {soma}
                                {r.labRefRangeText && (
                                  <p
                                    className="mt-0.5 max-w-48 text-xs"
                                    title={`${t("labPanelDetail.labRangeHint")}\n${r.labRefRangeText}`}
                                  >
                                    {t("labPanelDetail.labRange")}: {r.labRefRangeText}
                                  </p>
                                )}
                              </>
                            );
                          })()}
                        </TableCell>
                        <TableCell>
                          <FlagBadge
                            flag={r.outOfRange ? r.flag : null}
                            evaluated={r.valueNormalized != null}
                            comparator={r.comparator}
                          />
                        </TableCell>
                        <TableCell actions>
                          <div className="flex items-center gap-0.5">
                            <Link
                              to={`/labs/${panelId}/verify?${r.reviewedAt == null ? "" : "all=1&"}result=${r.id}`}
                              state={drillState}
                              aria-label={t(
                                r.reviewedAt == null
                                  ? "needsReview.verifyAction"
                                  : "labPanelDetail.recheck",
                              )}
                              title={[
                                r.reviewedAt == null
                                  ? t("needsReview.verifyAction")
                                  : t("labPanelDetail.recheck"),
                                r.confidence,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                              className={cn(
                                buttonVariants({ variant: "ghost", size: "iconSm" }),
                                r.reviewedAt == null
                                  ? "bg-warning/15 text-warning-strong lg:w-auto lg:px-2 lg:text-xs"
                                  : "text-muted-foreground",
                              )}
                            >
                              <ClipboardCheck />
                              {r.reviewedAt == null && (
                                <span className="hidden lg:inline">
                                  {t("needsReview.globalCta")}
                                </span>
                              )}
                            </Link>
                            <Button
                              variant="ghost"
                              size="iconSm"
                              title={t("common.edit")}
                              aria-label={t("common.edit")}
                              onClick={() => {
                                setEditResult(r);
                                setResultError(null);
                                setResultDraft({
                                  biomarkerId: String(r.biomarkerId),
                                  valueText: `${formatComparator(r.comparator)}${r.value}`,
                                  unit: r.unit,
                                  labRefRangeText: r.labRefRangeText ?? "",
                                });
                              }}
                            >
                              <Pencil />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {findings.length > 0 && (
            <Card className="mt-4">
              <CardHeader>
                <CardTitle>{t("labPanelDetail.findingsTitle")}</CardTitle>
                <CardDescription>{t("labPanelDetail.findingsDescription")}</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("labs.findingsName")}</TableHead>
                      <TableHead>{t("labPanelDetail.tableColumns.value")}</TableHead>
                      <TableHead>{t("labPanelDetail.tableColumns.reference")}</TableHead>
                      <TableHead>{t("labs.findingsReport")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {findings.map((f) => (
                      <TableRow
                        key={f.id}
                        ref={highlightFindings && highlight.id === f.id ? highlight.ref : undefined}
                        className={highlightFindings ? highlight.className(f.id) : undefined}
                      >
                        <TableCell className="max-w-64">
                          <p className="whitespace-normal break-words text-sm">{f.rawLabel}</p>
                          {f.nameEn && f.nameEn.toLowerCase() !== f.rawLabel.toLowerCase() && (
                            <p
                              className="whitespace-normal break-words text-xs text-muted-foreground"
                              title={f.nameEn}
                            >
                              ≈ {f.nameEn}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="max-w-72 whitespace-normal break-words">
                          {f.valueText}
                          {f.unit ? ` ${f.unit}` : ""}
                        </TableCell>
                        <TableCell className="max-w-72 whitespace-normal break-words text-muted-foreground">
                          {f.refRangeText ?? "—"}
                        </TableCell>
                        <TableCell actions>
                          <div className="flex items-center justify-end gap-1">
                            <SourcePageLink attachment={source} page={f.sourcePage} />
                            <Button
                              variant="ghost"
                              size="iconSm"
                              aria-label={t("common.edit")}
                              onClick={() => {
                                setEditFinding(f);
                                setEditDraft({
                                  rawLabel: f.rawLabel,
                                  valueText: f.valueText,
                                  unit: f.unit ?? "",
                                  refRangeText: f.refRangeText ?? "",
                                });
                              }}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              variant="ghost"
                              size="iconSm"
                              aria-label={t("common.delete")}
                              onClick={async () => {
                                const ok = await confirmDelete({
                                  entity: "finding",
                                  name: f.rawLabel,
                                });
                                if (!ok) return;
                                await deleteFinding(f.id);
                                await reload();
                                toast.show(t("toasts.deleted", { name: f.rawLabel }));
                              }}
                            >
                              <Trash2 className="text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          <Dialog
            open={editFinding != null || addingFinding}
            onClose={closeFindingDialog}
            title={t(
              addingFinding ? "labPanelDetail.addFindingTitle" : "labPanelDetail.editFindingTitle",
            )}
            description={addingFinding ? t("labPanelDetail.addFindingDescription") : undefined}
            onSubmit={() => void saveFinding()}
            submitDisabled={!editDraft.valueText.trim() || !editDraft.rawLabel.trim()}
            guardUnsaved
          >
            <div className="grid gap-3">
              <Field label={t("labPanelDetail.findingLabel")}>
                <Input
                  value={editDraft.rawLabel}
                  onChange={(e) => setEditDraft({ ...editDraft, rawLabel: e.target.value })}
                />
              </Field>
              <Field label={t("labPanelDetail.tableColumns.value")}>
                <Input
                  value={editDraft.valueText}
                  onChange={(e) => setEditDraft({ ...editDraft, valueText: e.target.value })}
                />
              </Field>
              <Field label={t("biomarkers.createDialog.unitLabel")}>
                <Input
                  value={editDraft.unit}
                  onChange={(e) => setEditDraft({ ...editDraft, unit: e.target.value })}
                />
              </Field>
              <Field label={t("labPanelDetail.tableColumns.reference")}>
                <Input
                  value={editDraft.refRangeText}
                  onChange={(e) => setEditDraft({ ...editDraft, refRangeText: e.target.value })}
                />
              </Field>
              <DialogActions
                onClose={closeFindingDialog}
                onSubmit={() => void saveFinding()}
                submitLabel={t("common.save")}
                disabled={!editDraft.valueText.trim() || !editDraft.rawLabel.trim()}
              />
            </div>
          </Dialog>

          <Dialog
            open={editResult != null || addingResult}
            onClose={closeResultDialog}
            title={t(
              addingResult ? "labPanelDetail.addResultTitle" : "labPanelDetail.editResultTitle",
            )}
            description={editResult?.rawLabel ?? undefined}
            onSubmit={() => void saveResultValue()}
            submitDisabled={!resultDraftValid}
            guardUnsaved
          >
            <div className="grid gap-3">
              <p className="text-xs text-muted-foreground">
                {t(
                  addingResult
                    ? "labPanelDetail.addResultDescription"
                    : "labPanelDetail.editResultDescription",
                )}
              </p>
              <Field label={t("labPanelDetail.tableColumns.biomarker")}>
                <Combobox
                  aria-label={t("labPanelDetail.tableColumns.biomarker")}
                  value={resultDraft.biomarkerId || null}
                  onChange={(v) => {
                    const bio = settled.biomarkers.find((b) => String(b.id) === v);
                    setResultError(null);
                    setResultDraft({
                      ...resultDraft,
                      biomarkerId: v ?? "",
                      // A fresh row starts in the marker's own unit.
                      unit:
                        addingResult && !resultDraft.unit && bio
                          ? bio.defaultUnit
                          : resultDraft.unit,
                    });
                  }}
                  options={biomarkerOptions}
                  placeholder={t("importWizard.notMapped")}
                />
              </Field>
              <Field label={t("labPanelDetail.tableColumns.value")}>
                <Input
                  inputMode="decimal"
                  value={resultDraft.valueText}
                  onChange={(e) => setResultDraft({ ...resultDraft, valueText: e.target.value })}
                />
              </Field>
              <Field label={t("biomarkers.createDialog.unitLabel")}>
                <Input
                  value={resultDraft.unit}
                  onChange={(e) => setResultDraft({ ...resultDraft, unit: e.target.value })}
                />
              </Field>
              <Field label={t("labPanelDetail.labRangeField")}>
                <Input
                  value={resultDraft.labRefRangeText}
                  onChange={(e) =>
                    setResultDraft({ ...resultDraft, labRefRangeText: e.target.value })
                  }
                />
              </Field>
              {resultError && (
                <p role="alert" className="text-sm text-destructive">
                  {resultError}
                </p>
              )}
              <DialogActions
                onClose={closeResultDialog}
                onSubmit={() => void saveResultValue()}
                submitLabel={t("common.save")}
                disabled={!resultDraftValid}
              />
            </div>
          </Dialog>

          <Dialog
            open={editPanel != null}
            onClose={() => setEditPanel(null)}
            title={t("labPanelDetail.editPanelTitle")}
            description={t("labPanelDetail.editPanelDescription")}
            onSubmit={() => void savePanelMeta()}
            submitDisabled={!editPanel?.date}
            guardUnsaved
          >
            {editPanel && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t("fields.date")}>
                  <DateInput
                    value={editPanel.date}
                    onChange={(v) => setEditPanel({ ...editPanel, date: v })}
                  />
                </Field>
                <Field label={t("labPanelNew.fields.labName")}>
                  <Input
                    value={editPanel.labName}
                    onChange={(e) => setEditPanel({ ...editPanel, labName: e.target.value })}
                  />
                </Field>
                <Field label={t("fields.city")}>
                  <Input
                    value={editPanel.city}
                    onChange={(e) => setEditPanel({ ...editPanel, city: e.target.value })}
                  />
                </Field>
                <Field label={t("fields.country")}>
                  <Input
                    value={editPanel.country}
                    onChange={(e) => setEditPanel({ ...editPanel, country: e.target.value })}
                  />
                </Field>
                <Field label={t("fields.cost")} hint={t("fields.costHint")}>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm text-muted-foreground">
                      $
                    </span>
                    <Input
                      inputMode="decimal"
                      placeholder="0.00"
                      className="pl-6"
                      value={editPanel.cost}
                      onChange={(e) => setEditPanel({ ...editPanel, cost: e.target.value })}
                    />
                  </div>
                </Field>
                <Field label={t("labPanelNew.fields.collectionTime")}>
                  <Input
                    type="time"
                    value={editPanel.collectionTime}
                    onChange={(e) => setEditPanel({ ...editPanel, collectionTime: e.target.value })}
                  />
                </Field>
                <Field label={t("fields.sampleTypes")} className="sm:col-span-2">
                  <ChipSelect<SampleType>
                    value={editPanel.sampleTypes}
                    onChange={(next) => setEditPanel({ ...editPanel, sampleTypes: next })}
                    options={SAMPLE_TYPES.map((s) => ({ value: s, label: t(`types.${s}`) }))}
                  />
                </Field>
                <Field label={t("labPanelNew.fields.fasting")}>
                  <SelectMenu
                    value={editPanel.fasting}
                    onChange={(v) => setEditPanel({ ...editPanel, fasting: v })}
                    options={[
                      { value: "", label: t("labPanelNew.fasting.unknown") },
                      { value: "yes", label: t("labPanelNew.fasting.yes") },
                      { value: "no", label: t("labPanelNew.fasting.no") },
                    ]}
                  />
                </Field>
                {settled.profile?.sex === "female" && (
                  <Field label={t("labPanelNew.fields.cycleDay")}>
                    <Input
                      type="number"
                      min={1}
                      max={45}
                      value={editPanel.cycleDay}
                      onChange={(e) => setEditPanel({ ...editPanel, cycleDay: e.target.value })}
                    />
                  </Field>
                )}
                <Field label={t("labPanelNew.fields.notes")} className="sm:col-span-2">
                  <Input
                    value={editPanel.notes}
                    onChange={(e) => setEditPanel({ ...editPanel, notes: e.target.value })}
                    placeholder={t("labPanelNew.notesPlaceholder")}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <DialogActions
                    onClose={() => setEditPanel(null)}
                    onSubmit={() => void savePanelMeta()}
                    submitLabel={t("common.save")}
                    disabled={!editPanel.date}
                  />
                </div>
              </div>
            )}
          </Dialog>
        </>
      )}
    </>
  );
}
