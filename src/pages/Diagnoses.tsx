import * as React from "react";
import { useNavigate } from "react-router-dom";
import {
  CircleCheck,
  CirclePause,
  FlaskConical,
  Pencil,
  Pill,
  Plus,
  Stethoscope,
  Thermometer,
  Trash2,
} from "lucide-react";
import { useApp } from "@/app/AppContext";
import { useQuery } from "@/hooks/useQuery";
import {
  createDiagnosis,
  deleteDiagnosis,
  getDiagnosisRelations,
  listDiagnoses,
  updateDiagnosis,
  type DiagnosisRelations,
} from "@/db/repos";
import type { Diagnosis } from "@/db/schema";
import { RelatedLinks, type RelatedItem } from "@/components/app/RelatedLinks";
import { useToast } from "@/components/app/Toast";
import { useConfirm } from "@/components/app/Confirm";
import { PageHeader } from "@/components/app/PageHeader";
import { IconAction } from "@/components/app/IconAction";
import { StatusCard } from "@/components/app/StatusCard";
import { Loading } from "@/components/app/Loading";
import { EmptyState } from "@/components/app/EmptyState";
import { Field } from "@/components/app/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { SelectMenu } from "@/components/ui/select-menu";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { DurationTimeline, type DurationItem } from "@/components/charts/DurationTimeline";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, formatDate, todayISO } from "@/lib/utils";
import { ConditionPicker, type ConditionValue } from "@/components/app/ConditionPicker";
import { getCondition } from "@/content/conditions";
import { customNames, diagnosisLabel } from "@/lib/condition-search";
import { endAfter, episodeDays, episodesByYear, overlappingEpisodes } from "@/lib/illness";
import { pluralForm } from "@/lib/plural";
import { useI18n } from "@/lib/i18n";
import { useDataChanged } from "@/components/app/QuickEntry";

/** Bar fill per diagnosis status, aligned with the status badge semantics. */
const STATUS_COLOR: Record<Diagnosis["status"], string> = {
  active: "#d97706",
  remission: "#0ea5e9",
  resolved: "#64748b",
};

export function Diagnoses() {
  const { profileId } = useApp();
  const { t, lang } = useI18n();
  const toast = useToast();
  const { confirmDelete } = useConfirm();
  const {
    data: diagnoses,
    loading,
    reload,
  } = useQuery(() => listDiagnoses(profileId), [profileId]);
  useDataChanged(() => void reload());
  const { data: relations } = useQuery(async () => {
    const list = await listDiagnoses(profileId);
    const active = list.filter((d) => d.status === "active" && d.kind !== "episode");
    const resolved = await Promise.all(active.map((d) => getDiagnosisRelations(d)));
    return new Map(active.map((d, i) => [d.id, resolved[i]]));
  }, [profileId]);
  const [formOpen, setFormOpen] = React.useState(false);
  const [formKind, setFormKind] = React.useState<Diagnosis["kind"]>("episode");
  const [editing, setEditing] = React.useState<Diagnosis | null>(null);
  const [resolvingId, setResolvingId] = React.useState<number | null>(null);
  const [resolveDate, setResolveDate] = React.useState(todayISO());

  const label = (d: Diagnosis) => diagnosisLabel(d, lang);

  // One removal path for every list so the confirmation and the Undo toast
  // can never drift apart.
  const removeDiagnosis = async (d: Diagnosis) => {
    const { id: _id, ...data } = d;
    const ok = await confirmDelete({
      entity: "diagnosis",
      name: label(d),
      dateLabel: formatDate(d.date),
      undoable: true,
    });
    if (!ok) return;
    await deleteDiagnosis(d.id);
    void reload();
    toast.showUndo(t("toasts.deleted", { name: label(d) }), async () => {
      await createDiagnosis(data);
      void reload();
    });
  };

  const recover = async (d: Diagnosis, date: string) => {
    await updateDiagnosis(d.id, { status: "resolved", resolvedDate: date });
    void reload();
    toast.showAction(
      t("illness.recoveredToast", { name: label(d) }),
      t("common.undo"),
      async () => {
        await updateDiagnosis(d.id, { status: "active", resolvedDate: null });
        void reload();
      },
    );
  };

  const edit = (d: Diagnosis) => {
    setEditing(d);
    setFormOpen(true);
  };
  const openNew = (kind: Diagnosis["kind"]) => {
    setEditing(null);
    setFormKind(kind);
    setFormOpen(true);
  };

  if (loading || !diagnoses) return <Loading />;

  const today = todayISO();
  const episodes = diagnoses.filter((d) => d.kind === "episode");
  const conditions = diagnoses.filter((d) => d.kind !== "episode");
  const ill = episodes.filter((d) => d.status === "active");
  const pastYears = episodesByYear(
    episodes.filter((d) => d.status !== "active"),
    today,
  );
  const active = conditions.filter((d) => d.status === "active");
  const remission = conditions.filter((d) => d.status === "remission");
  const resolved = conditions.filter((d) => d.status === "resolved");

  const timelineItems: DurationItem[] = conditions.map((d) => ({
    id: d.id,
    label: label(d),
    start: d.date,
    // Active conditions run to "now"; closed ones end at their resolved date
    // (falling back to the onset date when none was recorded).
    end: d.status === "active" ? null : (d.resolvedDate ?? d.date),
    color: STATUS_COLOR[d.status],
    tooltip: (
      <div className="space-y-0.5">
        <div className="font-semibold text-pretty">{label(d)}</div>
        {d.icdCode && <div className="text-muted-foreground">{d.icdCode}</div>}
        <div className="text-muted-foreground tabular-nums">
          {t(`status.${d.status}`)} · {formatDate(d.date)}
          {d.status !== "active" && d.resolvedDate ? ` → ${formatDate(d.resolvedDate)}` : ""}
        </div>
        {d.notes && <div className="text-muted-foreground">{d.notes}</div>}
      </div>
    ),
  }));

  const days = (n: number) => t(`illness.days.${pluralForm(lang, n)}`, { n: String(n) });

  return (
    <>
      <PageHeader
        title={t("diagnoses.title")}
        description={t("diagnoses.description")}
        actions={
          <>
            <Button variant="outline" onClick={() => openNew("condition")}>
              <Plus /> {t("illness.addDiagnosis")}
            </Button>
            <Button onClick={() => openNew("episode")}>
              <Thermometer /> {t("illness.logIllness")}
            </Button>
          </>
        }
      />

      {diagnoses.length === 0 ? (
        <EmptyState
          icon={FlaskConical}
          title={t("diagnoses.emptyTitle")}
          description={t("diagnoses.emptyDescription")}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={() => openNew("episode")}>
                {t("illness.logIllness")}
              </Button>
              <Button size="sm" variant="outline" onClick={() => openNew("condition")}>
                {t("illness.addDiagnosis")}
              </Button>
            </div>
          }
        />
      ) : (
        <div className="space-y-6">
          {ill.length > 0 && (
            <section>
              <SectionTitle>{t("illness.sections.now")}</SectionTitle>
              <div className="grid auto-rows-fr gap-2 sm:grid-cols-2">
                {ill.map((d) => {
                  const n = episodeDays(d.date, null, today);
                  return (
                    <StatusCard
                      key={d.id}
                      to={`/diagnoses/${d.id}`}
                      title={label(d)}
                      status={<Badge variant="warning">{t("illness.ill")}</Badge>}
                      value={
                        <p className="text-sm font-medium tabular-nums">
                          {t("illness.dayOf", { n: String(n) })}
                        </p>
                      }
                      meta={`${t("illness.since")} ${formatDate(d.date)}`}
                      actions={
                        resolvingId === d.id ? (
                          <div className="flex w-full flex-wrap items-center gap-1.5">
                            <DateInput
                              value={resolveDate}
                              onChange={setResolveDate}
                              disableFuture
                            />
                            <Button
                              size="sm"
                              disabled={!resolveDate || resolveDate < d.date}
                              onClick={() => {
                                setResolvingId(null);
                                void recover(d, resolveDate);
                              }}
                            >
                              {t("diagnoses.actions.confirmResolve")}
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setResolvingId(null)}>
                              {t("common.cancel")}
                            </Button>
                          </div>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void recover(d, today)}
                            >
                              <CircleCheck /> {t("illness.recoveredToday")}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setResolveDate(today);
                                setResolvingId(d.id);
                              }}
                            >
                              {t("illness.recoveredEarlier")}
                            </Button>
                            <span className="flex-1" />
                            <IconAction
                              label={t("common.edit")}
                              icon={<Pencil />}
                              onClick={() => edit(d)}
                            />
                            <IconAction
                              label={t("common.delete")}
                              icon={<Trash2 />}
                              destructive
                              onClick={() => void removeDiagnosis(d)}
                            />
                          </>
                        )
                      }
                    >
                      {d.notes && (
                        <p className="truncate text-xs text-muted-foreground" title={d.notes}>
                          {d.notes}
                        </p>
                      )}
                    </StatusCard>
                  );
                })}
              </div>
            </section>
          )}

          {conditions.length > 0 && (
            <DurationTimeline
              title={t("diagnoses.timeline.title")}
              storageKey="soma.timeline.diagnoses"
              items={timelineItems}
              legend={[
                { color: STATUS_COLOR.active, label: t("status.active") },
                { color: STATUS_COLOR.remission, label: t("status.remission") },
                { color: STATUS_COLOR.resolved, label: t("status.resolved") },
              ]}
              onSelect={(id) => {
                const d = diagnoses.find((x) => x.id === id);
                if (d) edit(d);
              }}
            />
          )}

          {active.length > 0 && (
            <section>
              <SectionTitle>{t("diagnoses.sections.active")}</SectionTitle>
              <div className="grid auto-rows-fr gap-2 sm:grid-cols-2">
                {active.map((d) => (
                  <StatusCard
                    key={d.id}
                    to={`/diagnoses/${d.id}`}
                    title={label(d)}
                    status={<Badge variant="warning">{t("status.active")}</Badge>}
                    value={
                      d.icdCode ? (
                        <p className="text-sm font-medium tabular-nums selectable">{d.icdCode}</p>
                      ) : (
                        <p className="text-sm text-muted-foreground">—</p>
                      )
                    }
                    meta={`${t("diagnoses.fields.diagnosis")}: ${formatDate(d.date)}`}
                    actions={
                      <>
                        <IconAction
                          label={t("common.edit")}
                          icon={<Pencil />}
                          onClick={() => edit(d)}
                        />
                        <IconAction
                          label={t("diagnoses.actions.moveToRemission")}
                          icon={<CirclePause />}
                          onClick={async () => {
                            await updateDiagnosis(d.id, { status: "remission" });
                            void reload();
                            toast.showAction(
                              t("toasts.dxRemission", { name: label(d) }),
                              t("common.undo"),
                              async () => {
                                await updateDiagnosis(d.id, { status: "active" });
                                void reload();
                              },
                            );
                          }}
                        />
                        {resolvingId === d.id ? (
                          <div className="flex w-full flex-wrap items-center gap-1.5">
                            <DateInput
                              value={resolveDate}
                              onChange={setResolveDate}
                              disableFuture
                            />
                            <Button
                              size="sm"
                              onClick={async () => {
                                await updateDiagnosis(d.id, {
                                  status: "resolved",
                                  resolvedDate: resolveDate,
                                });
                                setResolvingId(null);
                                void reload();
                                toast.showAction(
                                  t("toasts.dxResolved", { name: label(d) }),
                                  t("common.undo"),
                                  async () => {
                                    await updateDiagnosis(d.id, {
                                      status: "active",
                                      resolvedDate: null,
                                    });
                                    void reload();
                                  },
                                );
                              }}
                            >
                              {t("diagnoses.actions.confirmResolve")}
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setResolvingId(null)}>
                              {t("common.cancel")}
                            </Button>
                          </div>
                        ) : (
                          <IconAction
                            label={t("diagnoses.actions.resolve")}
                            icon={<CircleCheck />}
                            onClick={() => {
                              setResolveDate(today);
                              setResolvingId(d.id);
                            }}
                          />
                        )}
                        <IconAction
                          label={t("common.delete")}
                          icon={<Trash2 />}
                          destructive
                          onClick={() => void removeDiagnosis(d)}
                        />
                      </>
                    }
                  >
                    {d.notes && (
                      <p className="truncate text-xs text-muted-foreground" title={d.notes}>
                        {d.notes}
                      </p>
                    )}
                    <DiagnosisRelated relations={relations?.get(d.id)} />
                  </StatusCard>
                ))}
              </div>
            </section>
          )}

          {remission.length > 0 && (
            <section>
              <SectionTitle>{t("diagnoses.sections.remission")}</SectionTitle>
              <DiagnosisTable diagnoses={remission} onEdit={edit} onDelete={removeDiagnosis} />
            </section>
          )}

          {pastYears.length > 0 && (
            <section>
              <SectionTitle>{t("illness.sections.history")}</SectionTitle>
              <div className="space-y-3">
                {pastYears.map((y) => (
                  <div key={y.year} className="rounded-xl border bg-card">
                    <div className="flex items-baseline justify-between gap-3 border-b px-4 py-2">
                      <span className="text-sm font-semibold tabular-nums">{y.year}</span>
                      <span className="text-xs text-muted-foreground">
                        {t(`illness.timesIll.${pluralForm(lang, y.count)}`, {
                          n: String(y.count),
                        })}
                        {" · "}
                        {t("illness.daysTotal", { days: days(y.days) })}
                      </span>
                    </div>
                    <ul className="divide-y">
                      {y.items.map((d) => (
                        <EpisodeRow
                          key={d.id}
                          title={label(d)}
                          range={`${formatDate(d.date)} → ${formatDate(d.resolvedDate ?? d.date)}`}
                          length={days(episodeDays(d.date, d.resolvedDate, today))}
                          notes={d.notes}
                          to={`/diagnoses/${d.id}`}
                          onEdit={() => edit(d)}
                          onDelete={() => void removeDiagnosis(d)}
                        />
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {resolved.length > 0 && (
            <section>
              <SectionTitle>{t("diagnoses.sections.resolved")}</SectionTitle>
              <DiagnosisTable diagnoses={resolved} onEdit={edit} onDelete={removeDiagnosis} />
            </section>
          )}
        </div>
      )}

      <DiagnosisForm
        open={formOpen}
        editing={editing}
        profileId={profileId}
        defaultKind={formKind}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          void reload();
        }}
      />
    </>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </h2>
  );
}

function EpisodeRow({
  title,
  range,
  length,
  notes,
  to,
  onEdit,
  onDelete,
}: {
  title: string;
  range: string;
  length: string;
  notes: string | null;
  to: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <li className="group flex items-center gap-3 px-4 py-2">
      <button type="button" onClick={() => navigate(to)} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm font-medium">{title}</span>
        <span className="block truncate text-xs text-muted-foreground tabular-nums">
          {range}
          {notes ? ` · ${notes}` : ""}
        </span>
      </button>
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{length}</span>
      <div className="flex shrink-0 gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <Button variant="ghost" size="iconSm" aria-label={t("common.edit")} onClick={onEdit}>
          <Pencil />
        </Button>
        <Button
          variant="ghost"
          size="iconSm"
          aria-label={t("common.delete")}
          className="text-destructive"
          onClick={onDelete}
        >
          <Trash2 />
        </Button>
      </div>
    </li>
  );
}

function DiagnosisRelated({ relations }: { relations?: DiagnosisRelations }) {
  const { t } = useI18n();
  if (!relations) return null;
  const items: RelatedItem[] = [];
  if (relations.visit) {
    const v = relations.visit;
    items.push({
      id: `visit-${v.id}`,
      icon: Stethoscope,
      label: t("related.fromVisit"),
      sublabel: [v.doctorName || v.specialty, formatDate(v.date)].filter(Boolean).join(" · "),
      to: `/visits/${v.id}`,
    });
  }
  for (const m of relations.medications) {
    items.push({
      id: `med-${m.id}`,
      icon: Pill,
      label: m.name,
      sublabel: t("related.treatedBy"),
      to: `/medications/${m.id}`,
    });
  }
  return <RelatedLinks title={t("related.title")} items={items} className="mt-0 border-t-0 pt-0" />;
}

function DiagnosisTable({
  diagnoses,
  onEdit,
  onDelete,
}: {
  diagnoses: Diagnosis[];
  onEdit: (d: Diagnosis) => void;
  onDelete: (d: Diagnosis) => Promise<void>;
}) {
  const { t, lang } = useI18n();
  const navigate = useNavigate();

  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("diagnoses.fields.diagnosis")}</TableHead>
            <TableHead>{t("diagnoses.fields.icd")}</TableHead>
            <TableHead>{t("fields.date")}</TableHead>
            <TableHead>{t("diagnoses.fields.status")}</TableHead>
            <TableHead actions />
          </TableRow>
        </TableHeader>
        <TableBody>
          {diagnoses.map((d) => (
            <TableRow
              key={d.id}
              className="cursor-pointer"
              onClick={() => navigate(`/diagnoses/${d.id}`)}
            >
              <TableCell className="font-medium">{diagnosisLabel(d, lang)}</TableCell>
              <TableCell className="text-muted-foreground">{d.icdCode ?? "—"}</TableCell>
              <TableCell>{formatDate(d.date)}</TableCell>
              <TableCell>
                <Badge variant={d.status === "resolved" ? "success" : "secondary"}>
                  {t(`status.${d.status}`)}
                </Badge>
              </TableCell>
              <TableCell actions>
                <div className="flex justify-end gap-0.5">
                  <Button
                    variant="ghost"
                    size="iconSm"
                    aria-label={t("common.edit")}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(d);
                    }}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="iconSm"
                    aria-label={t("common.delete")}
                    className="text-destructive"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onDelete(d);
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function DiagnosisForm({
  open,
  editing,
  profileId,
  defaultVisitId,
  defaultDate,
  defaultKind = "condition",
  onClose,
  onSaved,
}: {
  open: boolean;
  editing: Diagnosis | null;
  profileId: number;
  defaultVisitId?: number;
  defaultDate?: string;
  defaultKind?: Diagnosis["kind"];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { data: existing } = useQuery(
    () => (open ? listDiagnoses(profileId) : Promise.resolve([] as Diagnosis[])),
    [profileId, open],
  );
  const [kind, setKind] = React.useState<Diagnosis["kind"]>(defaultKind);
  const [kindTouched, setKindTouched] = React.useState(false);
  const [picked, setPicked] = React.useState<ConditionValue | null>(null);
  const [icdCode, setIcdCode] = React.useState("");
  const [icdAuto, setIcdAuto] = React.useState(true);
  const [date, setDate] = React.useState(todayISO());
  const [ongoing, setOngoing] = React.useState(true);
  const [endDate, setEndDate] = React.useState(todayISO());
  const [status, setStatus] = React.useState<"active" | "remission" | "resolved">("active");
  const [notes, setNotes] = React.useState("");
  const [resolvedDate, setResolvedDate] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const today = todayISO();
    setKind(editing?.kind ?? defaultKind);
    setKindTouched(!!editing);
    setPicked(editing ? { name: editing.name, catalogId: editing.catalogId } : null);
    setIcdCode(editing?.icdCode ?? "");
    setIcdAuto(!editing?.icdCode);
    setDate(editing?.date ?? defaultDate ?? today);
    setStatus(editing?.status ?? "active");
    setOngoing(editing ? editing.status === "active" : true);
    setEndDate(editing?.resolvedDate ?? today);
    setNotes(editing?.notes ?? "");
    setResolvedDate(editing?.resolvedDate ?? "");
  }, [open, editing, defaultDate, defaultKind]);

  const custom = React.useMemo(() => customNames(existing ?? []), [existing]);
  const today = todayISO();
  const episode = kind === "episode";

  const choose = (value: ConditionValue | null) => {
    setPicked(value);
    const entry = getCondition(value?.catalogId);
    if (entry && !kindTouched) setKind(entry.course === "acute" ? "episode" : "condition");
    if (icdAuto) setIcdCode(entry?.icd ?? "");
  };

  const changeStatus = (next: typeof status) => {
    setStatus(next);
    if (next === "resolved" && !resolvedDate) setResolvedDate(todayISO());
  };

  const futureStart = !!date && date > today;
  const endBeforeStart = episode
    ? !ongoing && !!endDate && endDate < date
    : status !== "active" && !!resolvedDate && !!date && resolvedDate < date;
  const futureEnd = episode && !ongoing && endDate > today;
  const canSave = !!picked?.name.trim() && !!date && !futureStart && !endBeforeStart && !futureEnd;

  const overlaps =
    episode && picked && date
      ? overlappingEpisodes(
          (existing ?? []).filter((d) => d.kind === "episode"),
          {
            id: editing?.id,
            name: picked.name,
            catalogId: picked.catalogId,
            start: date,
            end: ongoing ? null : endDate,
          },
          today,
        )
      : [];
  const days = episode && date ? episodeDays(date, ongoing ? null : endDate, today) : 0;

  const save = async () => {
    if (!canSave || !picked) return;
    setSaving(true);
    try {
      const data = {
        profileId,
        name: picked.name.trim(),
        catalogId: picked.catalogId,
        kind,
        icdCode: icdCode.trim() || null,
        date,
        status: episode ? (ongoing ? "active" : "resolved") : status,
        notes: notes.trim() || null,
        // Non-active needs an end anchor for the timeline; fall back to the
        // onset date rather than leaving a resolved condition with no span.
        resolvedDate: episode
          ? ongoing
            ? null
            : endDate
          : status === "active"
            ? null
            : resolvedDate || date,
        visitId: editing ? editing.visitId : (defaultVisitId ?? null),
      } satisfies Partial<Diagnosis>;
      const name = diagnosisLabel(data, lang);
      if (editing) {
        await updateDiagnosis(editing.id, data);
        toast.show(t("toasts.updated", { name }));
        onSaved();
      } else {
        const id = await createDiagnosis(data);
        toast.showUndo(t("toasts.added", { name }), async () => {
          await deleteDiagnosis(id);
          onSaved();
        });
        onSaved();
      }
    } finally {
      setSaving(false);
    }
  };

  const title = editing
    ? t(episode ? "illness.dialog.titleEdit" : "diagnoses.addDialog.titleEdit")
    : t(episode ? "illness.dialog.titleAdd" : "diagnoses.addDialog.titleAdd");

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      onSubmit={save}
      submitDisabled={saving || !canSave}
      guardUnsaved
    >
      <div className="grid gap-3">
        <Segmented
          fill
          itemClassName="h-auto flex-col items-start gap-0 px-3 py-1.5 text-left font-normal"
          value={kind}
          onChange={(k) => {
            setKind(k);
            setKindTouched(true);
          }}
          options={(["episode", "condition"] as const).map((k) => ({
            value: k,
            label: (
              <>
                <span className="text-sm font-medium text-foreground">
                  {t(`illness.kind.${k}`)}
                </span>
                <span>{t(`illness.kindHint.${k}`)}</span>
              </>
            ),
          }))}
        />

        <Field label={t(episode ? "illness.fields.what" : "fields.name")}>
          <ConditionPicker
            value={picked}
            onChange={choose}
            custom={custom}
            course={episode ? "acute" : "chronic"}
            autoFocus
          />
        </Field>

        {episode ? (
          <div key="episode" className="grid animate-reveal gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("illness.fields.start")}>
                <DateInput value={date} onChange={setDate} disableFuture />
              </Field>
              <Field label={t("illness.fields.end")}>
                {ongoing ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOngoing(false);
                      if (endDate < date) setEndDate(endAfter(date, 7, today));
                    }}
                    className="press flex h-9 w-full animate-fade-in items-center rounded-md border border-dashed px-3 text-left text-sm text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    {t("illness.stillIll")}
                  </button>
                ) : (
                  <div className="animate-fade-in">
                    <DateInput value={endDate} onChange={setEndDate} disableFuture />
                  </div>
                )}
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <label className="mr-1.5 inline-flex cursor-pointer items-center gap-2 text-sm">
                <Switch
                  checked={ongoing}
                  onChange={(next) => {
                    setOngoing(next);
                    if (!next && endDate < date) setEndDate(endAfter(date, 7, today));
                  }}
                />
                {t("illness.stillIll")}
              </label>
              {[3, 5, 7, 10, 14].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setOngoing(false);
                    setEndDate(endAfter(date, n, today));
                  }}
                  className={cn(
                    "press rounded-full border px-2.5 py-0.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                    !ongoing && days === n && endDate === endAfter(date, n, today)
                      ? "border-transparent bg-primary/15 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {t(`illness.days.${pluralForm(lang, n)}`, { n: String(n) })}
                </button>
              ))}
            </div>
            {!endBeforeStart && !futureStart && (
              <p className="text-xs text-muted-foreground tabular-nums">
                {ongoing
                  ? t("illness.dayOf", { n: String(days) })
                  : t("illness.lasted", {
                      days: t(`illness.days.${pluralForm(lang, days)}`, { n: String(days) }),
                    })}
              </p>
            )}
          </div>
        ) : (
          <div key="condition" className="grid animate-reveal gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("fields.date")}>
                <DateInput value={date} onChange={setDate} disableFuture />
              </Field>
              <Field label={t("diagnoses.fields.status")}>
                <SelectMenu
                  value={status}
                  onChange={(v) => changeStatus(v as typeof status)}
                  options={[
                    { value: "active", label: t("status.active") },
                    { value: "remission", label: t("status.remission") },
                    { value: "resolved", label: t("status.resolved") },
                  ]}
                />
              </Field>
            </div>
            {status !== "active" && (
              <div className="animate-reveal">
                <Field label={t("diagnoses.fields.resolvedDate")}>
                  <DateInput value={resolvedDate} onChange={setResolvedDate} disableFuture />
                </Field>
              </div>
            )}
          </div>
        )}
        {endBeforeStart && (
          <p className="animate-reveal text-[11px] text-amber-600 dark:text-amber-500">
            {t("common.validation.resolvedBeforeStart")}
          </p>
        )}
        {overlaps.length > 0 && (
          <p className="animate-reveal rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-400">
            {t("illness.overlap", {
              dates: overlaps
                .map((o) =>
                  o.status === "active"
                    ? `${formatDate(o.date)} → …`
                    : `${formatDate(o.date)} → ${formatDate(o.resolvedDate ?? o.date)}`,
                )
                .join(", "),
            })}
          </p>
        )}
        <div className="grid grid-cols-3 gap-3">
          <Field label={t("diagnoses.fields.icdCodeOptional")}>
            <Input
              value={icdCode}
              onChange={(e) => {
                setIcdCode(e.target.value);
                setIcdAuto(false);
              }}
              placeholder="J06.9"
            />
          </Field>
          <div className="col-span-2">
            <Field label={t("diagnoses.fields.notesOptional")}>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={episode ? t("illness.notesPlaceholder") : undefined}
              />
            </Field>
          </div>
        </div>

        <DialogActions
          onClose={onClose}
          onSubmit={() => void save()}
          submitLabel={editing ? t("common.saveChanges") : t("common.add")}
          disabled={saving || !canSave}
        />
      </div>
    </Dialog>
  );
}
