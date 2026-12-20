import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeftRight,
  ChevronRight,
  Paperclip,
  Plus,
  Search,
  FileUp,
  TestTubes,
  X,
} from "lucide-react";
import { AdditionalFindings } from "@/components/app/AdditionalFindings";
import { useApp } from "@/app/AppContext";
import { useQuery } from "@/hooks/useQuery";
import { useEntryState } from "@/hooks/useEntryState";
import { getAllFindings, listPanelMarkers, listPanels } from "@/db/repos";
import { seedState, type LabPanelSeed } from "@/app/seed";
import { PageHeader } from "@/components/app/PageHeader";
import { Loading } from "@/components/app/Loading";
import { EmptyState } from "@/components/app/EmptyState";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, formatDate } from "@/lib/utils";
import { indexPanelRows, panelFilters, searchPanels, type PanelFilter } from "@/lib/lab-archive";
import { useI18n } from "@/lib/i18n";

type ArchiveState = { query: string; filter: PanelFilter; selected: number[] };

export function Labs() {
  const { profileId } = useApp();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [params] = useSearchParams();
  const [view, setView] = useEntryState<ArchiveState>(profileId, {
    query: "",
    filter: panelFilters.find((key) => key === params.get("filter")) ?? "all",
    selected: [],
  });
  const { query, filter } = view;
  const { data, loading } = useQuery(async () => {
    const [panels, findings, markers] = await Promise.all([
      listPanels(profileId),
      getAllFindings(profileId),
      listPanelMarkers(profileId),
    ]);
    return { panels, findings, index: indexPanelRows(markers, findings) };
  }, [profileId]);

  if (loading || !data) return <Loading />;
  const { panels, findings, index } = data;
  const { rows, counts } = searchPanels(panels, index, query, filter, (s) => t(`types.${s}`));
  const comparable = panels.filter((p) => p.resultCount > 0);
  const selected = comparable.filter((p) => view.selected.includes(p.id));
  const comparePath =
    selected.length === 2
      ? `/labs/compare?a=${selected[1].id}&b=${selected[0].id}`
      : "/labs/compare";
  const toggle = (id: number) => {
    const ids = selected.map((p) => p.id);
    setView({ ...view, selected: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] });
  };

  return (
    <>
      <PageHeader
        title={t("labs.title")}
        actions={
          <>
            {comparable.length >= 2 && selected.length === 0 && (
              <Link to={comparePath} className={buttonVariants({ variant: "outline", size: "sm" })}>
                <ArrowLeftRight /> {t("labCompare.button")}
              </Link>
            )}
            <Link to="/labs/import" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <FileUp /> {t("labs.aiImport")}
            </Link>
            <Link to="/labs/new" className={buttonVariants({ size: "sm" })}>
              <Plus /> {t("labs.newPanel")}
            </Link>
          </>
        }
      />
      {panels.length === 0 ? (
        <EmptyState
          icon={TestTubes}
          title={t("labs.emptyTitle")}
          description={t("labs.emptyDescription")}
          action={
            <Link to="/labs/new" className={buttonVariants({ size: "sm" })}>
              {t("labs.addFirstPanel")}
            </Link>
          }
        />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="relative min-w-80 flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input
                aria-label={t("labs.search")}
                placeholder={t("labs.search")}
                value={query}
                onChange={(e) => setView({ ...view, query: e.target.value })}
                className="pl-9 pr-9"
              />
              {query && (
                <Button
                  size="iconSm"
                  variant="ghost"
                  aria-label={t("labs.findingsClearSearch")}
                  className="absolute right-0.5 top-0.5"
                  onClick={() => setView({ ...view, query: "" })}
                >
                  <X />
                </Button>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {panelFilters.map((key) => (
                <Button
                  key={key}
                  size="sm"
                  variant={filter === key ? "secondary" : "ghost"}
                  aria-pressed={filter === key}
                  onClick={() => setView({ ...view, filter: key })}
                  className={cn("px-2", filter !== key && "text-muted-foreground")}
                >
                  {t(`labs.filters.${key}`)}
                  <span className="tabular-nums text-muted-foreground">{counts[key]}</span>
                </Button>
              ))}
            </div>
          </div>
          {rows.length === 0 ? (
            <EmptyState
              icon={Search}
              title={
                filter === "review" && !query ? t("needsReview.allReviewed") : t("common.noMatches")
              }
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setView({ ...view, query: "", filter: "all" })}
                >
                  {t("biomarkerList.reset")}
                </Button>
              }
            />
          ) : (
            <div className="overflow-hidden rounded-xl border bg-card">
              <Table className="[&_td]:[overflow-wrap:anywhere]">
                <TableHeader>
                  <TableRow className="border-b bg-muted/30 last:border-b">
                    {comparable.length >= 2 && (
                      <TableHead className="w-8 pr-0">
                        <ArrowLeftRight aria-label={t("labCompare.button")} className="size-4" />
                      </TableHead>
                    )}
                    <TableHead>{t("labs.tableColumns.date")}</TableHead>
                    <TableHead>{t("labs.tableColumns.lab")}</TableHead>
                    <TableHead className="hidden lg:table-cell">
                      {t("labs.tableColumns.type")}
                    </TableHead>
                    <TableHead numeric>{t("labs.tableColumns.results")}</TableHead>
                    <TableHead>{t("labs.status")}</TableHead>
                    <TableHead className="hidden lg:table-cell">
                      {t("labs.tableColumns.source")}
                    </TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(({ panel: p, matches }) => {
                    const checked = selected.includes(p);
                    const path = `/labs/${p.id}`;
                    const state = seedState<LabPanelSeed>({
                      kind: "labPanel",
                      panel: p,
                      resultCount: p.resultCount,
                      outOfRangeCount: p.outOfRangeCount,
                    });
                    const date = formatDate(p.date);
                    const sample = (p.sampleTypes ?? []).map((s) => t(`types.${s}`)).join(", ");
                    const source = (
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        {t(`labs.importSource.${p.importMethod}`)}
                        {p.sourceFileId != null && <Paperclip className="size-3" />}
                      </span>
                    );
                    return (
                      <TableRow
                        key={p.id}
                        className={cn("cursor-pointer", checked && "bg-primary/5")}
                        onClick={(event) => {
                          if (!(event.target as Element).closest("a, input, label"))
                            navigate(path, { state });
                        }}
                      >
                        {comparable.length >= 2 && (
                          <TableCell className="pr-0">
                            {p.resultCount > 0 && (
                              <label className="flex cursor-pointer items-center py-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={!checked && selected.length === 2}
                                  aria-label={t("labs.select", {
                                    panel: [date, p.labName].filter(Boolean).join(" · "),
                                  })}
                                  className="size-4 cursor-pointer accent-primary disabled:cursor-default"
                                  onChange={() => toggle(p.id)}
                                />
                              </label>
                            )}
                          </TableCell>
                        )}
                        <TableCell className="whitespace-nowrap">
                          <Link
                            to={path}
                            state={state}
                            className="font-medium hover:text-primary hover:underline"
                          >
                            {date}
                          </Link>
                          <div className="lg:hidden">{source}</div>
                          {p.collectionTime && (
                            <p className="text-xs text-muted-foreground">{p.collectionTime}</p>
                          )}
                        </TableCell>
                        <TableCell>
                          <p className="font-medium [overflow-wrap:anywhere]">{p.labName || "—"}</p>
                          <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                            {[p.city, p.country].filter(Boolean).join(", ")}
                            <span className="lg:hidden">
                              {[p.city, p.country].some(Boolean) && sample ? " · " : ""}
                              {sample}
                            </span>
                          </p>
                          {matches.slice(0, 3).map((m) => (
                            <Link
                              key={m.route}
                              to={m.route}
                              className="mt-1 block text-xs text-primary hover:underline"
                            >
                              {m.label}
                            </Link>
                          ))}
                          {matches.length > 3 && (
                            <span className="text-xs text-muted-foreground">
                              +{matches.length - 3}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="hidden text-[13px] text-muted-foreground lg:table-cell">
                          {sample}
                        </TableCell>
                        <TableCell numeric>{p.resultCount || "—"}</TableCell>
                        <TableCell>
                          <div className="flex flex-col items-start gap-1 whitespace-nowrap">
                            {p.outOfRangeCount > 0 && (
                              <span className="text-xs font-medium text-warning-strong">
                                {t("labs.flagged", { count: String(p.outOfRangeCount) })}
                              </span>
                            )}
                            {p.unevaluatedCount > 0 && (
                              <span className="text-xs text-muted-foreground">
                                {t("labs.notEvaluatedCount", {
                                  count: String(p.unevaluatedCount),
                                })}
                              </span>
                            )}
                            {p.needsReviewCount > 0 && (
                              <Link
                                to={`${path}/verify`}
                                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                              >
                                {t("needsReview.badge", { count: String(p.needsReviewCount) })}
                                <ChevronRight className="size-3" />
                              </Link>
                            )}
                            {!p.outOfRangeCount &&
                              !p.unevaluatedCount &&
                              !p.needsReviewCount &&
                              (p.resultCount ? (
                                <span className="text-xs text-success-strong">
                                  {t("flagBadge.inRange")}
                                </span>
                              ) : (
                                "—"
                              ))}
                          </div>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">{source}</TableCell>
                        <TableCell className="pl-0">
                          <ChevronRight className="size-4 text-muted-foreground" />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          {selected.length > 0 && (
            <div className="sticky bottom-3 z-10 mt-3 flex flex-wrap items-center gap-2 rounded-lg border bg-card p-2 shadow-sm">
              {selected
                .slice()
                .reverse()
                .map((p) => (
                  <Button
                    key={p.id}
                    size="sm"
                    variant="secondary"
                    className="min-w-0 max-w-[29%]"
                    aria-label={t("labs.removeSelection", {
                      panel: [formatDate(p.date), p.labName].filter(Boolean).join(" · "),
                    })}
                    title={[formatDate(p.date), p.labName].filter(Boolean).join(" · ")}
                    onClick={() => toggle(p.id)}
                  >
                    <span className="truncate">
                      {[formatDate(p.date), p.labName].filter(Boolean).join(" · ")}
                    </span>
                    <X />
                  </Button>
                ))}
              {selected.length === 1 && (
                <span className="text-xs text-muted-foreground">{t("labs.pickSecond")}</span>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto"
                onClick={() => setView({ ...view, selected: [] })}
              >
                {t("common.cancel")}
              </Button>
              <Button
                size="sm"
                disabled={selected.length !== 2}
                onClick={() => navigate(comparePath)}
              >
                <ArrowLeftRight /> {t("labCompare.button")}
              </Button>
            </div>
          )}
        </>
      )}
      {findings.length > 0 && !query && filter === "all" && (
        <AdditionalFindings findings={findings} />
      )}
    </>
  );
}
