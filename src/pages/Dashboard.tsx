import * as React from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  CalendarRange,
  ChevronRight,
  ClipboardCheck,
  HeartPulse,
  LayoutDashboard,
  Pill,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Syringe,
  TestTubes,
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
} from "@/db/repos";
import { recordRoute } from "@/db/search-index";
import { reviewPath } from "@/lib/lab-archive";
import { buildDashboardDigest, type AttentionType } from "@/lib/dashboard-digest";
import { loadDashboardWidgets } from "@/lib/dashboard-prefs";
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
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn, formatDate, todayISO } from "@/lib/utils";
import { settingsPath } from "@/lib/settings-navigation";

const ATTENTION_ICON: Record<AttentionType, typeof Activity> = {
  biomarker: TestTubes,
  diagnosis: Stethoscope,
  medication: Pill,
  vaccine: Syringe,
  review: ClipboardCheck,
};

export function Dashboard() {
  const { t } = useI18n();
  const { profileId } = useApp();

  const { data, loading } = useQuery(async () => {
    const [records, profile] = await Promise.all([
      getTimelineRecords(profileId),
      getProfile(profileId),
    ]);
    const panel = records.panels[0];
    const latestChanges = panel
      ? { panel, changes: await getPanelChanges(panel, await getPanelResults(panel.id)) }
      : null;
    return {
      ...records,
      profile,
      latestChanges,
      reviewCount: records.panels.filter((p) => p.needsReviewCount > 0).length,
      aiConfigured: hasAiConfiguration(),
    };
  }, [profileId]);

  // Dashboard layout prefs — re-read each mount (the page re-mounts on every
  // navigation), so a toggle in Settings reflects the next time it's opened.
  const widgets = React.useMemo(() => loadDashboardWidgets(), []);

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
  } = data;
  const latestPanel = panels[0] ?? null;
  const reviewRoute = reviewPath(panels);
  const activeMeds = meds.filter((m) => !m.endDate);
  const recent = timeline.slice(0, 8);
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

  const attentionRows = digest.attention.filter((item) =>
    widgets.has(item.type === "review" ? "review" : "attention"),
  );
  const showVerdict = widgets.has("verdict") && !isEmpty;
  const setup = (
    <GettingStarted
      hasLabs={panels.length > 0}
      hasMeds={meds.length > 0}
      aiEnabled={aiConfigured}
    />
  );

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

  return (
    <>
      <PageHeader
        title={t("pages.dashboard.title")}
        actions={
          <Link to="/emergency" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <HeartPulse /> {t("emergency.openCard")}
          </Link>
        }
      />

      {widgets.has("safetyBanner") && digest.severeAllergies.length > 0 && (
        <Link to="/allergies" className="mb-6 block">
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
      )}

      {isEmpty && setup}

      {/* Floor for an over-customized dashboard: hiding every card would leave a
          blank screen, so point the way back to the toggles instead. */}
      {widgets.size === 0 && (
        <Card>
          <CardContent className="py-8">
            <EmptyState
              icon={LayoutDashboard}
              title={t("dashboard.empty.title")}
              description={t("dashboard.empty.description")}
              action={
                <Link to={settingsPath("dashboard")}>
                  <Button size="sm" variant="outline">
                    <SlidersHorizontal /> {t("dashboard.empty.cta")}
                  </Button>
                </Link>
              }
            />
          </CardContent>
        </Card>
      )}

      {showVerdict && !attentionRows.length && (
        <HealthVerdict status={digest.status} message={verdictMessage} className="mb-4" />
      )}

      {widgets.has("stats") && (
        <div className="grid grid-cols-2 overflow-hidden rounded-xl border bg-card sm:grid-cols-[1fr_1fr_1fr_1.2fr]">
          {stats.map((s) => (
            <Link
              key={s.label}
              to={s.to}
              title={s.title}
              className="flex min-w-0 flex-col gap-1 px-3 py-3.5 tabular-nums transition-colors even:border-l hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring max-sm:[&:nth-child(n+3)]:border-t sm:not-first:border-l lg:px-5 lg:py-4"
            >
              <span
                className={cn(
                  "text-lg font-semibold tracking-tight lg:text-xl",
                  s.alert && "text-warning-strong",
                )}
              >
                {s.value}
              </span>
              <span className="text-xs leading-4 text-muted-foreground">{s.label}</span>
            </Link>
          ))}
        </div>
      )}

      {attentionRows.length > 0 && (
        <Card className="mt-4">
          <CardHeader className="pb-1 pt-4">
            <CardTitle>{showVerdict ? verdictMessage : t("dashboard.attention.title")}</CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-2 pt-1">
            <ul>
              {attentionRows.map((item) => {
                const Icon = ATTENTION_ICON[item.type];
                return (
                  <li key={item.type}>
                    <Link
                      to={item.route}
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted/50"
                    >
                      <Icon
                        className={cn(
                          "size-4 shrink-0",
                          item.severity === "info"
                            ? "text-muted-foreground"
                            : "text-warning-strong",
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
      )}

      {widgets.has("changes") && hasComparable && (
        <div className="mt-4">
          <NotableChanges
            changes={latestChanges!.changes}
            title={t("insights.dashboardTitle")}
            description={t("insights.dashboardSince", {
              date: formatDate(latestChanges!.panel.date),
            })}
            limit={5}
          />
        </div>
      )}

      {widgets.has("activity") && (
        <Card className="mt-4">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>{t("dashboard.recentActivityTitle")}</CardTitle>
            <Link to="/timeline" className="text-xs font-medium text-primary hover:underline">
              {t("dashboard.fullTimeline")} →
            </Link>
          </CardHeader>
          <CardContent>
            {recent.length === 0 ? (
              <EmptyState
                icon={CalendarRange}
                title={t("dashboard.noRecordsTitle")}
                description={t("dashboard.recentActivity.description")}
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Link to="/labs/import">
                      <Button size="sm">
                        <Sparkles /> {t("dashboard.importLab")}
                      </Button>
                    </Link>
                    <Link to="/labs/new">
                      <Button size="sm" variant="outline">
                        {t("dashboard.addLabResults")}
                      </Button>
                    </Link>
                  </div>
                }
              />
            ) : (
              <ul className="divide-y">
                {recent.map((e) => (
                  <li key={`${e.kind}-${e.id}`}>
                    <Link
                      to={recordRoute(e.kind, e.id)}
                      className="flex items-center gap-3 py-2.5 transition-colors hover:bg-muted/40"
                    >
                      <span className="w-24 shrink-0 text-xs tabular-nums text-muted-foreground">
                        {formatDate(e.date)}
                      </span>
                      <Badge
                        variant={
                          e.kind === "lab_panel"
                            ? "default"
                            : e.kind === "medication"
                              ? "success"
                              : e.kind === "diagnosis"
                                ? "warning"
                                : "secondary"
                        }
                      >
                        {e.kind === "lab_panel"
                          ? t("timeline.eventKinds.labs")
                          : t(`timeline.eventKinds.${e.kind}`)}
                      </Badge>
                      <span className="min-w-0 flex-1 truncate text-sm">
                        {e.title ||
                          (e.kind === "lab_panel"
                            ? t("nav.labResults")
                            : t(`timeline.eventKinds.${e.kind}`))}
                      </span>
                      {e.subtitle && (
                        <span className="hidden truncate text-xs text-muted-foreground sm:block">
                          {e.subtitle}
                        </span>
                      )}
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
      {!isEmpty && setup}
    </>
  );
}
