import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  CalendarRange,
  Check,
  Clock,
  FileUp,
  ChevronRight,
  ClipboardCheck,
  Eye,
  EyeOff,
  GripVertical,
  Columns2,
  RectangleHorizontal,
  HeartPulse,
  LayoutDashboard,
  Moon,
  Pill,
  Plus,
  RotateCcw,
  ScanLine,
  Scale,
  ShieldAlert,
  SlidersHorizontal,
  Stethoscope,
  Syringe,
  TestTubes,
  Thermometer,
  type LucideIcon,
} from "lucide-react";
import { useApp } from "@/app/AppContext";
import { useQuery } from "@/hooks/useQuery";
import { useI18n } from "@/lib/i18n";
import {
  getTimelineRecords,
  getPanelResults,
  getPanelChanges,
  getProfile,
  hiddenVaccineReminders,
  listBpLog,
  listLifestyleLog,
  listRetestSchedules,
  updateDiagnosis,
  type TimelineEvent,
  listWeightLog,
} from "@/db/repos";
import { recordRoute } from "@/db/search-index";
import { reviewPath } from "@/lib/lab-archive";
import { buildDashboardDigest, type AttentionType } from "@/lib/dashboard-digest";
import {
  HALF_BLOCKS,
  loadDashboardOrder,
  loadDashboardWidgets,
  fullRowBlocks,
  moveBlock,
  moveBlockTo,
  saveDashboardOrder,
  saveDashboardWidgets,
  type DashboardBlock,
} from "@/lib/dashboard-prefs";
import {
  illnessByMonth,
  summarizeBp,
  summarizeIllness,
  summarizeLifestyle,
  summarizeWeight,
  upcomingRetests,
} from "@/lib/dashboard-widgets";
import { diagnosisLabel } from "@/lib/condition-search";
import { addDays, episodeDays } from "@/lib/illness";
import { pluralForm } from "@/lib/plural";
import { bpStage, bpStageColor } from "@/lib/vitals";
import { isLowBp } from "@/lib/vitals-input";
import { kgToLb } from "@/lib/units";
import { useListMotion, MOTION_KEY_ATTR } from "@/hooks/useListMotion";
import { Sparkline } from "@/components/charts/Sparkline";
import { useConfirm } from "@/components/app/Confirm";
import { useToast } from "@/components/app/Toast";
import { AutoHeight } from "@/components/ui/auto-height";
import { useDataChanged, useQuickEntry } from "@/components/app/QuickEntry";
import { useInterfacePrefs } from "@/hooks/useInterfacePrefs";
import { updateInterfacePrefs, type BlockWidth, type QuickTile } from "@/lib/ui-prefs";
import type { Diagnosis } from "@/db/schema";
import {
  computeAntigen,
  countActionable,
  isGradedTier,
  VACCINE_SCHEDULE,
} from "@/lib/vaccine-schedule";
import { hasAiConfiguration } from "@/ai";
import { PageHeader } from "@/components/app/PageHeader";
import { Loading } from "@/components/app/Loading";
import { EmptyState } from "@/components/app/EmptyState";
import { GettingStarted } from "@/components/app/GettingStarted";
import { NotableChanges } from "@/components/app/NotableChanges";
import { HealthVerdict } from "@/components/app/HealthVerdict";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn, formatDate, todayISO } from "@/lib/utils";

const ATTENTION_ICON: Record<AttentionType, typeof Activity> = {
  biomarker: TestTubes,
  diagnosis: Stethoscope,
  medication: Pill,
  vaccine: Syringe,
  review: ClipboardCheck,
};

export function Dashboard() {
  const { t, lang } = useI18n();
  const { profileId } = useApp();
  const { confirm } = useConfirm();
  const toast = useToast();
  const navigate = useNavigate();
  const quickEntry = useQuickEntry();
  const setDialog = quickEntry.open;

  const { data, loading, reload } = useQuery(async () => {
    const [records, profile, weights, bps, lifestyle, retests] = await Promise.all([
      getTimelineRecords(profileId),
      getProfile(profileId),
      listWeightLog(profileId),
      listBpLog(profileId),
      listLifestyleLog(profileId),
      listRetestSchedules(profileId),
    ]);
    const panel = records.panels[0];
    const latestChanges = panel
      ? { panel, changes: await getPanelChanges(panel, await getPanelResults(panel.id)) }
      : null;
    return {
      ...records,
      profile,
      weights,
      bps,
      lifestyle,
      retests,
      latestChanges,
      reviewCount: records.panels.filter((p) => p.needsReviewCount > 0).length,
      aiConfigured: hasAiConfiguration(),
    };
  }, [profileId]);

  const [order, setOrder] = React.useState(loadDashboardOrder);
  const [enabled, setEnabled] = React.useState(loadDashboardWidgets);
  const [editing, setEditing] = React.useState(false);
  const ui = useInterfacePrefs();
  const [dragging, setDragging] = React.useState<DashboardBlock | null>(null);
  const orderRef = React.useRef(order);
  React.useEffect(() => {
    orderRef.current = order;
  }, [order]);

  // Pointer-driven reordering: hold the grip and move over another card to take
  // its place. The grid's FLIP animation slides the others out of the way.
  const startDrag = (e: React.PointerEvent, block: DashboardBlock) => {
    e.preventDefault();
    setDragging(block);
    let lastTarget: string | null = null;
    const onMove = (ev: PointerEvent) => {
      const el = document
        .elementFromPoint(ev.clientX, ev.clientY)
        ?.closest<HTMLElement>(`[${MOTION_KEY_ATTR}]`);
      const target = el?.getAttribute(MOTION_KEY_ATTR) as DashboardBlock | undefined;
      if (!target || target === block || target === lastTarget) {
        if (target === block) lastTarget = null;
        return;
      }
      lastTarget = target;
      const next = moveBlockTo(orderRef.current, block, target);
      orderRef.current = next;
      setOrder(next);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.body.style.removeProperty("cursor");
      setDragging(null);
      saveDashboardOrder(orderRef.current);
    };
    document.body.style.setProperty("cursor", "grabbing");
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  useDataChanged(() => void reload());

  const updateOrder = (next: DashboardBlock[]) => {
    setOrder(next);
    saveDashboardOrder(next);
  };
  const setShown = async (block: DashboardBlock, on: boolean) => {
    if (!on && block === "safetyBanner") {
      const ok = await confirm({
        title: t("settings.dashboard.safetyConfirm.title"),
        description: t("settings.dashboard.safetyConfirm.body"),
        confirmLabel: t("settings.dashboard.safetyConfirm.confirm"),
        destructive: true,
      });
      if (!ok) return;
    }
    setEnabled((prev) => {
      const next = new Set(prev);
      if (on) next.add(block);
      else next.delete(block);
      saveDashboardWidgets(next);
      return next;
    });
  };
  const resetLayout = () => {
    const all = new Set(loadDashboardWidgets());
    for (const b of order) all.add(b);
    saveDashboardWidgets(all);
    setEnabled(all);
    saveDashboardOrder(null);
    setOrder(loadDashboardOrder());
    updateInterfacePrefs({ quickHidden: [], widths: {} });
  };

  const gridKeys = React.useMemo(
    () => order.filter((b) => editing || enabled.has(b)),
    [order, enabled, editing],
  );
  const gridRef = useListMotion<HTMLDivElement>(gridKeys);

  if (loading || !data) return <Loading />;

  const {
    panels,
    meds,
    diagnoses,
    allergies,
    vaccines,
    profile,
    timeline,
    latestChanges,
    reviewCount,
    aiConfigured,
    weights,
    bps,
    lifestyle,
    retests,
  } = data;
  const latestPanel = panels[0] ?? null;
  const reviewRoute = reviewPath(panels);
  const activeMeds = meds.filter((m) => !m.endDate);
  const isEmpty = timeline.length === 0;
  const hasComparable = !!latestChanges?.changes.some((c) => c.change != null);

  const today = todayISO();
  const vaccineViews = VACCINE_SCHEDULE.map((entry) =>
    computeAntigen(entry, profile?.birthDate ?? null, vaccines, today, isGradedTier(entry.tier)),
  );
  const vaccineActionable = countActionable(
    vaccineViews,
    vaccines,
    today,
    hiddenVaccineReminders(profile),
  );

  const digest = buildDashboardDigest(
    {
      today,
      latestChanges,
      diagnoses,
      medications: meds,
      allergies,
      reviewCount,
      reviewRoute,
      vaccineActionable,
    },
    {
      biomarkers: (count) =>
        count === 1
          ? t("dashboard.attention.biomarkersOne")
          : t("dashboard.attention.biomarkersMany", { count: String(count) }),
      flagged: (count) => t("dashboard.attention.flagged", { count: String(count) }),
      diagnoses: (count, names) =>
        count === 1
          ? t("dashboard.attention.diagnosesOne", { names })
          : t("dashboard.attention.diagnosesMany", { count: String(count), names }),
      illness: (names, day) => t("dashboard.attention.illness", { names, day: String(day) }),
      medicationsEnding: (count, names) =>
        count === 1
          ? t("dashboard.attention.medsEndingOne", { names })
          : t("dashboard.attention.medsEndingMany", { count: String(count), names }),
      vaccines: (count) =>
        count === 1
          ? t("dashboard.attention.vaccinesOne")
          : t("dashboard.attention.vaccinesMany", { count: String(count) }),
      review: (count) =>
        count === 1
          ? t("dashboard.attention.reviewOne")
          : t("dashboard.attention.reviewMany", { count: String(count) }),
    },
  );

  const verdictMessage =
    digest.status === "calm"
      ? t("dashboard.verdict.calm")
      : digest.attentionCount === 1
        ? t("dashboard.verdict.attentionOne")
        : t("dashboard.verdict.attentionMany", { count: String(digest.attentionCount) });

  const nowShowsIllness = enabled.has("now") && !editing;
  const attentionRows = digest.attention.filter((item) =>
    item.type === "review" ? enabled.has("review") : !(item.illness && nowShowsIllness),
  );
  const showVerdict = enabled.has("verdict") && !isEmpty;
  const setup = (
    <GettingStarted
      hasLabs={panels.length > 0}
      hasMeds={meds.length > 0}
      aiEnabled={aiConfigured}
    />
  );

  const days = (n: number) => t(`illness.days.${pluralForm(lang, n)}`, { n: String(n) });
  const imperial = profile?.unitSystem === "imperial";
  const weightText = (kg: number) =>
    `${(imperial ? kgToLb(kg) : kg).toFixed(1)} ${imperial ? "lb" : t("common.kg")}`;

  const weight = summarizeWeight(weights);
  const bp = summarizeBp(bps);
  const illness = summarizeIllness(diagnoses, today);
  const week = summarizeLifestyle(lifestyle, today);
  const due = upcomingRetests(retests, today).slice(0, 4);
  const illnessMonths = illnessByMonth(diagnoses, today.slice(0, 4), today);

  const recover = async (d: Diagnosis) => {
    await updateDiagnosis(d.id, { status: "resolved", resolvedDate: today });
    void reload();
    toast.showAction(
      t("illness.recoveredToast", { name: diagnosisLabel(d, lang) }),
      t("common.undo"),
      async () => {
        await updateDiagnosis(d.id, { status: "active", resolvedDate: null });
        void reload();
      },
    );
  };

  const lastWeight = weight?.latest;
  const lastBp = bp?.latest;
  const quickActions: {
    id: QuickTile;
    key?: string;
    icon: LucideIcon;
    tone: Tone;
    label: string;
    hint: string;
    run: () => void;
  }[] = [
    {
      id: "weight",
      key: "W",
      icon: Scale,
      tone: "teal",
      label: t("dashboard.quick.weight"),
      hint: lastWeight ? weightText(lastWeight.weightKg) : t("dashboard.quick.weightHint"),
      run: () => setDialog("weight"),
    },
    {
      id: "bp",
      key: "B",
      icon: HeartPulse,
      tone: "rose",
      label: t("dashboard.quick.bp"),
      hint: lastBp ? `${lastBp.systolic}/${lastBp.diastolic}` : t("dashboard.quick.bpHint"),
      run: () => setDialog("bp"),
    },
    {
      id: "symptom",
      key: "S",
      icon: Activity,
      tone: "violet",
      label: t("dashboard.quick.symptom"),
      hint: t("dashboard.quick.symptomHint"),
      run: () => setDialog("symptom"),
    },
    {
      id: "illness",
      key: "I",
      icon: Thermometer,
      tone: "amber",
      label: t("dashboard.quick.illness"),
      hint: illness?.ongoing.length
        ? t("illness.dayOf", { n: String(episodeDays(illness.ongoing[0].date, null, today)) })
        : t("dashboard.quick.illnessHint"),
      run: () => setDialog("illness"),
    },
    {
      id: "medication",
      key: "M",
      icon: Pill,
      tone: "emerald",
      label: t("dashboard.quick.medication"),
      hint: activeMeds.length
        ? t(`dashboard.widgets.now.meds.${pluralForm(lang, activeMeds.length)}`, {
            n: String(activeMeds.length),
          })
        : t("dashboard.quick.medicationHint"),
      run: () => setDialog("medication"),
    },
    {
      id: "import",
      icon: FileUp,
      tone: "sky",
      label: t("dashboard.quick.import"),
      hint: t("dashboard.quick.importHint"),
      run: () => navigate("/labs/import"),
    },
  ];
  const visibleQuick = quickActions.filter((q) => !ui.quickHidden.includes(q.id));
  const toggleQuick = (id: QuickTile) =>
    updateInterfacePrefs({
      quickHidden: ui.quickHidden.includes(id)
        ? ui.quickHidden.filter((x) => x !== id)
        : [...ui.quickHidden, id],
    });

  const stats = [
    { label: t("dashboard.stats.labPanels"), value: panels.length, to: "/labs" },
    {
      label: t("dashboard.stats.outOfRangeLatest"),
      title: latestPanel
        ? `${t("dashboard.stats.outOfRangeLatest")} · ${formatDate(latestPanel.date)}`
        : undefined,
      value:
        latestPanel && latestPanel.resultCount > latestPanel.unevaluatedCount
          ? latestPanel.outOfRangeCount
          : "—",
      to: latestPanel ? `/labs/${latestPanel.id}` : "/labs",
      alert: !!latestPanel && latestPanel.outOfRangeCount > 0,
    },
    {
      label: t("dashboard.stats.activeMedications"),
      value: activeMeds.length,
      to: "/medications",
    },
    {
      label: t("dashboard.stats.lastLabDraw"),
      value: latestPanel ? formatDate(latestPanel.date) : "—",
      to: latestPanel ? `/labs/${latestPanel.id}` : "/labs",
    },
  ];

  /** Each block's content, or null when it has nothing to show yet. */
  const blocks: Record<DashboardBlock, React.ReactNode> = {
    safetyBanner:
      digest.severeAllergies.length > 0 ? (
        <Link to="/allergies" className="block">
          <div className="flex items-center gap-3 rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive transition-colors hover:bg-destructive/15">
            <ShieldAlert className="size-5 shrink-0" />
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-sm font-semibold">{t("dashboard.safety.label")}:</span>
              {digest.severeAllergies.map((a) => (
                <span key={a.id} className="text-sm font-medium">
                  {a.allergen}
                  <span className="text-xs font-normal opacity-80">
                    {" "}
                    · {t(`allergySeverity.${a.severity}`)}
                  </span>
                </span>
              ))}
            </div>
            <ChevronRight className="size-4 shrink-0 opacity-60" />
          </div>
        </Link>
      ) : null,

    attention: attentionRows.length ? (
      <Card>
        <CardHeader className="pb-1 pt-4">
          <CardTitle>{showVerdict ? verdictMessage : t("dashboard.attention.title")}</CardTitle>
        </CardHeader>
        <CardContent className="px-2 pb-2 pt-1">
          <ul>
            {attentionRows.map((item) => {
              const Icon = ATTENTION_ICON[item.type];
              return (
                <li key={`${item.type}-${item.label}`}>
                  <Link
                    to={item.route}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted/50"
                  >
                    <Icon
                      className={cn(
                        "size-4 shrink-0",
                        item.severity === "info" ? "text-muted-foreground" : "text-warning-strong",
                      )}
                    />
                    <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">
                      {item.label}
                    </span>
                    {item.type === "review" && (
                      <span className="text-xs font-medium text-primary">
                        {t("needsReview.globalCta")}
                      </span>
                    )}
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    ) : showVerdict ? (
      <HealthVerdict status={digest.status} message={verdictMessage} />
    ) : null,

    quick: visibleQuick.length ? (
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {visibleQuick.map((q) => (
          <button
            key={q.id}
            type="button"
            onClick={q.run}
            title={q.key ? `${q.label} · ${q.key}` : q.label}
            className="press flex min-w-0 items-center gap-2.5 rounded-xl border bg-card px-3 py-2.5 text-left transition-colors duration-[var(--motion-quick)] hover:border-foreground/15 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <IconTile icon={q.icon} tone={q.tone} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{q.label}</span>
              <span className="block truncate text-[11px] text-muted-foreground tabular-nums">
                {q.hint}
              </span>
            </span>
          </button>
        ))}
      </div>
    ) : null,

    now:
      illness?.ongoing.length || activeMeds.length ? (
        <Widget title={t("dashboard.widgets.now.title")} icon={Clock} tone="teal">
          <ul className="space-y-0.5">
            {illness?.ongoing.map((d) => (
              <Row
                key={d.id}
                to={`/diagnoses/${d.id}`}
                icon={Thermometer}
                tone="amber"
                title={diagnosisLabel(d, lang)}
                sub={t("illness.dayOf", { n: String(episodeDays(d.date, null, today)) })}
                trailing={
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-2.5 text-xs"
                    onClick={() => void recover(d)}
                  >
                    <Check /> {t("dashboard.widgets.now.recovered")}
                  </Button>
                }
              />
            ))}
            {activeMeds.length > 0 && (
              <Row
                to="/medications"
                icon={Pill}
                tone="emerald"
                title={activeMeds
                  .slice(0, 3)
                  .map((m) => m.name)
                  .join(", ")}
                sub={t(`dashboard.widgets.now.meds.${pluralForm(lang, activeMeds.length)}`, {
                  n: String(activeMeds.length),
                })}
              />
            )}
          </ul>
        </Widget>
      ) : null,

    vitals:
      weight || bp ? (
        <Widget
          title={t("dashboard.widgets.vitals.title")}
          icon={HeartPulse}
          tone="rose"
          to="/journal"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {weight && (
              <div className="min-w-0">
                <MetricHead
                  label={t("journal.tabs.weight")}
                  addLabel={t("dashboard.quick.weight")}
                  onAdd={() => setDialog("weight")}
                />
                <div className="mt-1 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xl font-semibold tabular-nums tracking-tight">
                      {weightText(weight.latest.weightKg)}
                    </p>
                    <p className="text-[11px] tabular-nums text-muted-foreground">
                      {weight.delta30 != null
                        ? t("dashboard.widgets.vitals.delta30", {
                            delta: `${weight.delta30 > 0 ? "+" : weight.delta30 < 0 ? "−" : "±"}${(imperial ? kgToLb(Math.abs(weight.delta30)) : Math.abs(weight.delta30)).toFixed(1)}`,
                          })
                        : formatDate(weight.latest.date)}
                    </p>
                  </div>
                  {weight.points.length > 1 && (
                    <Sparkline
                      points={weight.points.map((pt) => ({
                        ...pt,
                        value: imperial ? kgToLb(pt.value) : pt.value,
                      }))}
                      className="h-8 w-20"
                    />
                  )}
                </div>
              </div>
            )}
            {bp && (
              <div className="min-w-0">
                <MetricHead
                  label={t("journal.tabs.bp")}
                  addLabel={t("dashboard.quick.bp")}
                  onAdd={() => setDialog("bp")}
                />
                <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight">
                  {bp.latest.systolic}/{bp.latest.diastolic}
                  {bp.latest.heartRateBpm != null && (
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                      {bp.latest.heartRateBpm} {t("journal.quick.pulse")}
                    </span>
                  )}
                </p>
                <p className="flex items-center gap-1.5 text-[11px] tabular-nums text-muted-foreground">
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ background: bpStageColor(bp.latest.systolic, bp.latest.diastolic) }}
                  />
                  {t(
                    `journal.quick.stage.${isLowBp(bp.latest.systolic, bp.latest.diastolic) ? "low" : bpStage(bp.latest.systolic, bp.latest.diastolic)}`,
                  )}
                  {bp.week &&
                    ` · ${t("dashboard.widgets.vitals.weekAvg", { value: `${bp.week.systolic}/${bp.week.diastolic}` })}`}
                </p>
              </div>
            )}
          </div>
        </Widget>
      ) : null,

    stats: (
      <div className="grid grid-cols-2 overflow-hidden rounded-xl border bg-card sm:grid-cols-[1fr_1fr_1fr_1.2fr]">
        {stats.map((st) => (
          <Link
            key={st.label}
            to={st.to}
            title={st.title}
            className="flex min-w-0 flex-col gap-1 px-3 py-3.5 tabular-nums transition-colors even:border-l hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring max-sm:[&:nth-child(n+3)]:border-t sm:not-first:border-l lg:px-5 lg:py-4"
          >
            <span
              className={cn(
                "text-lg font-semibold tracking-tight lg:text-xl",
                st.alert && "text-warning-strong",
              )}
            >
              {st.value}
            </span>
            <span className="text-xs leading-4 text-muted-foreground">{st.label}</span>
          </Link>
        ))}
      </div>
    ),

    illnessYear: illness ? (
      <Widget
        title={t("dashboard.widgets.illnessYear.title", { year: illness.year })}
        icon={Thermometer}
        tone="amber"
        to="/diagnoses"
        action={{ label: t("dashboard.quick.illness"), onClick: () => setDialog("illness") }}
      >
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xl font-semibold tabular-nums tracking-tight">
              {t(`illness.timesIll.${pluralForm(lang, illness.count)}`, {
                n: String(illness.count),
              })}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {t("illness.daysTotal", { days: days(illness.days) })}
            </p>
          </div>
          {illness.previous.count > 0 && (
            <p className="pb-0.5 text-right text-[11px] text-muted-foreground">
              {t("dashboard.widgets.illnessYear.previous", {
                year: String(Number(illness.year) - 1),
                times: String(illness.previous.count),
                days: days(illness.previous.days),
              })}
            </p>
          )}
        </div>
        <MonthBars values={illnessMonths} current={Number(today.slice(5, 7)) - 1} lang={lang} />
      </Widget>
    ) : null,

    lifestyle: week ? (
      <Widget
        title={t("dashboard.widgets.lifestyle.title")}
        icon={Moon}
        tone="violet"
        to="/lifestyle"
      >
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
          {week.sleepHours != null && (
            <Metric
              icon={<Moon className="size-3.5" />}
              label={t("dashboard.widgets.lifestyle.sleep")}
              value={t("dashboard.widgets.lifestyle.hours", { n: String(week.sleepHours) })}
            />
          )}
          {week.energy != null && (
            <Metric
              icon={<Activity className="size-3.5" />}
              label={t("dashboard.widgets.lifestyle.energy")}
              value={`${week.energy}/5`}
            />
          )}
          {week.trainingMinutes > 0 && (
            <Metric
              icon={<HeartPulse className="size-3.5" />}
              label={t("dashboard.widgets.lifestyle.training")}
              value={t("dashboard.widgets.lifestyle.minutes", {
                n: String(week.trainingMinutes),
              })}
            />
          )}
          {week.steps != null && (
            <Metric
              icon={<Activity className="size-3.5" />}
              label={t("dashboard.widgets.lifestyle.steps")}
              value={week.steps.toLocaleString(lang)}
            />
          )}
        </dl>
        <p className="mt-2 text-[11px] text-muted-foreground">
          {t("dashboard.widgets.lifestyle.basis", { n: String(week.days) })}
        </p>
      </Widget>
    ) : null,

    retests: due.length ? (
      <Widget
        title={t("dashboard.widgets.retests.title")}
        icon={TestTubes}
        tone="sky"
        to="/notifications"
      >
        <ul className="space-y-0.5">
          {due.map(({ schedule, due: date, overdue }) => (
            <li key={schedule.id}>
              <Link
                to={schedule.biomarkerId ? `/biomarkers/${schedule.biomarkerId}` : "/notifications"}
                className="-mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1 transition-colors hover:bg-muted/50"
              >
                <span className="grid size-8 shrink-0 place-items-center">
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      overdue ? "bg-warning" : "bg-muted-foreground/40",
                    )}
                  />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm">{schedule.label}</span>
                <span
                  className={cn(
                    "shrink-0 text-xs tabular-nums",
                    overdue ? "text-warning-strong" : "text-muted-foreground",
                  )}
                >
                  {overdue ? t("dashboard.widgets.retests.overdue") : formatDate(date)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Widget>
    ) : null,

    changes: hasComparable ? (
      <NotableChanges
        changes={latestChanges!.changes}
        title={t("insights.dashboardTitle")}
        description={t("insights.dashboardSince", {
          date: formatDate(latestChanges!.panel.date),
        })}
        limit={5}
      />
    ) : null,

    activity: timeline.length ? <ActivityFeed events={timeline} today={today} /> : null,
  };

  const blockName = (b: DashboardBlock) => t(`settings.dashboard.widgets.${b}.label`);
  const shown = order.filter((b) => enabled.has(b) && (editing || blocks[b] != null));
  const hiddenBlocks = order.filter((b) => !enabled.has(b));

  const widthOf = (b: DashboardBlock): BlockWidth =>
    ui.widths[b] ?? (HALF_BLOCKS.has(b) ? "half" : "full");
  const fullRow = fullRowBlocks(shown, (b) => widthOf(b) === "half");
  const setWidth = (b: DashboardBlock, w: BlockWidth) =>
    updateInterfacePrefs({ widths: { ...ui.widths, [b]: w } });

  return (
    <>
      <PageHeader
        title={t("pages.dashboard.title")}
        actions={
          editing ? (
            <>
              <Button variant="ghost" size="sm" onClick={resetLayout}>
                <RotateCcw /> {t("dashboard.edit.reset")}
              </Button>
              <Button size="sm" onClick={() => setEditing(false)}>
                <Check /> {t("dashboard.edit.done")}
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                <SlidersHorizontal /> {t("dashboard.edit.customize")}
              </Button>
              <Link to="/emergency" className={buttonVariants({ variant: "outline", size: "sm" })}>
                <HeartPulse /> {t("emergency.openCard")}
              </Link>
            </>
          )
        }
      />

      {isEmpty && !editing && <div className="mb-4">{setup}</div>}

      {editing && (
        <p className="mb-4 animate-reveal text-xs text-muted-foreground">
          {t("dashboard.edit.hint")}
        </p>
      )}

      {shown.length === 0 && !editing && (
        <Card>
          <CardContent className="py-8">
            <EmptyState
              icon={LayoutDashboard}
              title={t("dashboard.empty.title")}
              description={t("dashboard.empty.description")}
              action={
                <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                  <SlidersHorizontal /> {t("dashboard.empty.cta")}
                </Button>
              }
            />
          </CardContent>
        </Card>
      )}

      <div ref={gridRef} className="grid gap-4 lg:grid-cols-2">
        {shown.map((b, i) => (
          <div
            key={b}
            {...{ [MOTION_KEY_ATTR]: b }}
            className={cn(
              "min-w-0",
              fullRow.has(b) && "lg:col-span-2",
              dragging === b && "relative z-10",
            )}
          >
            {editing ? (
              <EditFrame
                name={blockName(b)}
                interactive={b === "quick"}
                dragging={dragging === b}
                onGrab={(e) => startDrag(e, b)}
                grabLabel={t("dashboard.edit.drag")}
                width={b === "safetyBanner" ? null : widthOf(b)}
                onWidth={(w) => setWidth(b, w)}
                widthLabel={t(
                  widthOf(b) === "half" ? "dashboard.edit.widen" : "dashboard.edit.narrow",
                )}
                canUp={i > 0}
                canDown={i < shown.length - 1}
                onUp={() => updateOrder(moveBlock(order, b, -1, shown))}
                onDown={() => updateOrder(moveBlock(order, b, 1, shown))}
                onHide={() => void setShown(b, false)}
                upLabel={t("dashboard.edit.moveUp")}
                downLabel={t("dashboard.edit.moveDown")}
                hideLabel={t("dashboard.edit.hide")}
              >
                {b === "quick" ? (
                  <QuickEditor
                    tiles={quickActions}
                    hidden={ui.quickHidden}
                    onToggle={toggleQuick}
                    hint={t("dashboard.edit.quickHint")}
                  />
                ) : (
                  (blocks[b] ?? (
                    <div className="rounded-xl border border-dashed px-4 py-6 text-center text-xs text-muted-foreground">
                      {t("dashboard.edit.noData")}
                    </div>
                  ))
                )}
              </EditFrame>
            ) : (
              blocks[b]
            )}
          </div>
        ))}
      </div>

      {editing && hiddenBlocks.length > 0 && (
        <section className="mt-6 animate-reveal">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            {t("dashboard.edit.hidden")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {hiddenBlocks.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => void setShown(b, true)}
                className="press inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <Plus className="size-3" /> {blockName(b)}
              </button>
            ))}
          </div>
        </section>
      )}

      {!isEmpty && !editing && <div className="mt-4">{setup}</div>}
    </>
  );
}

type Tone = "teal" | "amber" | "rose" | "sky" | "violet" | "emerald" | "indigo" | "slate";

const TONE: Record<Tone, string> = {
  teal: "bg-primary/12 text-primary",
  amber: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
  rose: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
  sky: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
  violet: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
  emerald: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
  indigo: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400",
  slate: "bg-muted text-muted-foreground",
};

const WATERMARK: Record<Tone, string> = {
  teal: "text-primary",
  amber: "text-amber-500",
  rose: "text-rose-500",
  sky: "text-sky-500",
  violet: "text-violet-500",
  emerald: "text-emerald-500",
  indigo: "text-indigo-500",
  slate: "text-muted-foreground",
};

function IconTile({
  icon: Icon,
  tone,
  size = "md",
  className,
}: {
  icon: LucideIcon;
  tone: Tone;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center",
        size === "sm" ? "size-7 rounded-md" : "size-8 rounded-lg",
        TONE[tone],
        className,
      )}
    >
      <Icon className={size === "sm" ? "size-3.5" : "size-4"} />
    </span>
  );
}

/**
 * A dashboard card: a tinted icon tile and title, an optional quick action and
 * a way through to the full section. The same icon, enlarged and faint, sits
 * in the corner as a watermark so cards read apart at a glance.
 */
function Widget({
  title,
  icon,
  tone,
  to,
  action,
  children,
}: {
  title: string;
  icon: LucideIcon;
  tone: Tone;
  to?: string;
  action?: { label: string; onClick: () => void };
  children: React.ReactNode;
}) {
  const Icon = icon;
  return (
    <Card className="relative h-full overflow-hidden">
      <Icon
        aria-hidden
        strokeWidth={1.25}
        className={cn(
          "pointer-events-none absolute -right-6 -top-6 size-28 -rotate-12 opacity-[0.045]",
          WATERMARK[tone],
        )}
      />
      <CardHeader className="relative flex-row items-center gap-2.5 pb-2 pt-4">
        <IconTile icon={icon} tone={tone} />
        <CardTitle className="min-w-0 flex-1 truncate py-0.5 leading-5">{title}</CardTitle>
        {action && (
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={action.onClick}>
            <Plus /> {action.label}
          </Button>
        )}
        {to && (
          <Link
            to={to}
            aria-label={title}
            className="-mr-1 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronRight className="size-4" />
          </Link>
        )}
      </CardHeader>
      <CardContent className="relative pb-4">{children}</CardContent>
    </Card>
  );
}

/**
 * A list row inside a card: icon tile, two lines of text and either an action
 * or a chevron, all on the same grid as the card header so edges line up. The
 * whole row is the link; the action sits above it and stays clickable.
 */
function Row({
  to,
  icon,
  tone,
  title,
  sub,
  trailing,
}: {
  to: string;
  icon: LucideIcon;
  tone: Tone;
  title: string;
  sub: string;
  trailing?: React.ReactNode;
}) {
  return (
    <li className="relative -mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/50">
      <IconTile icon={icon} tone={tone} />
      <Link
        to={to}
        className="min-w-0 flex-1 after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring/50"
      >
        <span className="block truncate text-sm leading-5">{title}</span>
        <span className="block truncate text-[11px] leading-4 tabular-nums text-muted-foreground">
          {sub}
        </span>
      </Link>
      {trailing ? (
        <span className="relative z-10 shrink-0">{trailing}</span>
      ) : (
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      )}
    </li>
  );
}

function MetricHead({
  label,
  addLabel,
  onAdd,
}: {
  label: string;
  addLabel: string;
  onAdd: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <button
        type="button"
        onClick={onAdd}
        aria-label={addLabel}
        title={addLabel}
        className="press grid size-6 place-items-center rounded-full border text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

/** Days ill per month as a small bar chart; the current month is emphasised. */
function MonthBars({ values, current, lang }: { values: number[]; current: number; lang: string }) {
  const max = Math.max(...values, 1);
  const fmt = new Intl.DateTimeFormat(lang, { month: "narrow" });
  const long = new Intl.DateTimeFormat(lang, { month: "long" });
  return (
    <div className="mt-4">
      <div className="flex h-12 items-end gap-1">
        {values.map((n, i) => (
          <div
            key={i}
            title={`${long.format(new Date(2000, i, 1))}: ${n}`}
            className={cn(
              "flex-1 rounded-[3px] transition-[height] duration-[var(--motion-slow)]",
              n === 0 ? "h-1 bg-muted" : i === current ? "bg-amber-500" : "bg-amber-500/45",
            )}
            style={n ? { height: `${Math.max(12, (n / max) * 100)}%` } : undefined}
          />
        ))}
      </div>
      <div className="mt-1 flex gap-1">
        {values.map((_, i) => (
          <span
            key={i}
            className={cn(
              "flex-1 text-center text-[10px] text-muted-foreground",
              i === current && "font-semibold text-foreground",
            )}
          >
            {fmt.format(new Date(2000, i, 1))}
          </span>
        ))}
      </div>
    </div>
  );
}

const KIND_META: Record<TimelineEvent["kind"], { icon: LucideIcon; tone: Tone }> = {
  lab_panel: { icon: TestTubes, tone: "sky" },
  medication: { icon: Pill, tone: "emerald" },
  diagnosis: { icon: Thermometer, tone: "amber" },
  visit: { icon: Stethoscope, tone: "indigo" },
  allergy: { icon: ShieldAlert, tone: "rose" },
  vaccine: { icon: Syringe, tone: "teal" },
  symptom: { icon: Activity, tone: "violet" },
  imaging: { icon: ScanLine, tone: "slate" },
};

/**
 * Recent records grouped by day, filterable by kind, growing in place with
 * "Show more" instead of sending the reader to the timeline for the next row.
 */
function ActivityFeed({ events, today }: { events: TimelineEvent[]; today: string }) {
  const { t } = useI18n();
  const [kind, setKind] = React.useState<TimelineEvent["kind"] | "all">("all");
  const [limit, setLimit] = React.useState(8);
  const kinds = React.useMemo(
    () =>
      (Object.keys(KIND_META) as TimelineEvent["kind"][]).filter((k) =>
        events.some((e) => e.kind === k),
      ),
    [events],
  );
  const filtered = kind === "all" ? events : events.filter((e) => e.kind === kind);
  const visible = filtered.slice(0, limit);
  const yesterday = addDays(today, -1);
  const dayLabel = (date: string) =>
    date === today
      ? t("dashboard.activity.today")
      : date === yesterday
        ? t("dashboard.activity.yesterday")
        : formatDate(date);
  const kindLabel = (k: TimelineEvent["kind"]) =>
    k === "lab_panel" ? t("timeline.eventKinds.labs") : t(`timeline.eventKinds.${k}`);

  const groups: { date: string; items: TimelineEvent[] }[] = [];
  for (const e of visible) {
    const last = groups[groups.length - 1];
    if (last?.date === e.date) last.items.push(e);
    else groups.push({ date: e.date, items: [e] });
  }

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center gap-2.5">
        <IconTile icon={CalendarRange} tone="slate" />
        <CardTitle className="mr-auto">{t("dashboard.recentActivityTitle")}</CardTitle>
        <Link to="/timeline" className="text-xs font-medium text-primary hover:underline">
          {t("dashboard.fullTimeline")} →
        </Link>
      </CardHeader>
      <CardContent>
        {kinds.length > 1 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(["all", ...kinds] as const).map((k) => {
              const active = k === kind;
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setKind(k);
                    setLimit(8);
                  }}
                  className={cn(
                    "press inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                    active
                      ? "border-transparent bg-primary/15 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {k !== "all" &&
                    React.createElement(KIND_META[k].icon, {
                      className: "size-3",
                      "aria-hidden": true,
                    })}
                  {k === "all" ? t("dashboard.activity.all") : kindLabel(k)}
                </button>
              );
            })}
          </div>
        )}
        <AutoHeight>
          <div className="space-y-3">
            {groups.map((g) => (
              <section key={`${kind}-${g.date}`} className="animate-fade-in">
                <h3 className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  {dayLabel(g.date)}
                </h3>
                <ul>
                  {g.items.map((e) => {
                    const meta = KIND_META[e.kind];
                    return (
                      <li key={`${e.kind}-${e.id}`}>
                        <Link
                          to={recordRoute(e.kind, e.id)}
                          className="group -mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/50"
                        >
                          <IconTile icon={meta.icon} tone={meta.tone} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm">
                              {e.title || kindLabel(e.kind)}
                            </span>
                            <span className="block truncate text-[11px] text-muted-foreground">
                              {[kindLabel(e.kind), e.subtitle].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                          <ChevronRight className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </AutoHeight>
        {filtered.length > limit && (
          <Button
            variant="ghost"
            size="sm"
            className="mt-2 w-full text-xs text-muted-foreground"
            onClick={() => setLimit((n) => n + 12)}
          >
            {t("dashboard.activity.more", { n: String(filtered.length - limit) })}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        {icon} {label}
      </dt>
      <dd className="text-base font-semibold tabular-nums tracking-tight">{value}</dd>
    </div>
  );
}

/** The quick row in edit mode: every tile, click to show or hide it. */
function QuickEditor({
  tiles,
  hidden,
  onToggle,
  hint,
}: {
  tiles: { id: QuickTile; icon: LucideIcon; tone: Tone; label: string }[];
  hidden: QuickTile[];
  onToggle: (id: QuickTile) => void;
  hint: string;
}) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {tiles.map((q) => {
          const off = hidden.includes(q.id);
          return (
            <button
              key={q.id}
              type="button"
              aria-pressed={!off}
              onClick={() => onToggle(q.id)}
              className={cn(
                "press flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-[opacity,background-color] duration-[var(--motion-quick)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                off ? "border-dashed opacity-45 hover:opacity-70" : "bg-card hover:bg-muted/40",
              )}
            >
              <IconTile icon={q.icon} tone={q.tone} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{q.label}</span>
              {off ? (
                <EyeOff className="size-3.5 shrink-0 text-muted-foreground" />
              ) : (
                <Eye className="size-3.5 shrink-0 text-muted-foreground" />
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-2 px-1 text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

function EditFrame({
  name,
  interactive,
  dragging,
  onGrab,
  grabLabel,
  width,
  onWidth,
  widthLabel,
  canUp,
  canDown,
  onUp,
  onDown,
  onHide,
  upLabel,
  downLabel,
  hideLabel,
  children,
}: {
  name: string;
  /** Leave the content clickable, for blocks with their own edit controls. */
  interactive?: boolean;
  dragging: boolean;
  onGrab: (e: React.PointerEvent) => void;
  grabLabel: string;
  width: BlockWidth | null;
  onWidth: (w: BlockWidth) => void;
  widthLabel: string;
  canUp: boolean;
  canDown: boolean;
  onUp: () => void;
  onDown: () => void;
  onHide: () => void;
  upLabel: string;
  downLabel: string;
  hideLabel: string;
  children: React.ReactNode;
}) {
  const tool =
    "press grid size-7 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50";
  return (
    <div
      className={cn(
        "relative h-full rounded-2xl p-1.5 outline-2 -outline-offset-1 outline-dashed transition-[outline-color,box-shadow,background-color]",
        dragging
          ? "bg-card/60 shadow-xl outline-primary/60"
          : "outline-border hover:outline-primary/40",
      )}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2 px-1.5">
        <button
          type="button"
          onPointerDown={onGrab}
          aria-label={grabLabel}
          title={grabLabel}
          className="-ml-1 flex min-w-0 cursor-grab touch-none items-center gap-1 rounded-md py-0.5 pl-0.5 pr-1.5 text-muted-foreground hover:bg-muted active:cursor-grabbing"
        >
          <GripVertical className="size-3.5 shrink-0" />
          <span className="truncate text-xs font-medium">{name}</span>
        </button>
        <div className="flex shrink-0 items-center">
          {width && (
            <button
              type="button"
              className={tool}
              aria-label={widthLabel}
              title={widthLabel}
              onClick={() => onWidth(width === "half" ? "full" : "half")}
            >
              {width === "half" ? (
                <RectangleHorizontal className="size-3.5" />
              ) : (
                <Columns2 className="size-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            className={tool}
            aria-label={upLabel}
            disabled={!canUp}
            onClick={onUp}
          >
            <ArrowUp className="size-3.5" />
          </button>
          <button
            type="button"
            className={tool}
            aria-label={downLabel}
            disabled={!canDown}
            onClick={onDown}
          >
            <ArrowDown className="size-3.5" />
          </button>
          <button type="button" className={tool} aria-label={hideLabel} onClick={onHide}>
            <EyeOff className="size-3.5" />
          </button>
        </div>
      </div>
      {interactive ? (
        children
      ) : (
        <div className="pointer-events-none select-none opacity-80" inert>
          {children}
        </div>
      )}
    </div>
  );
}
