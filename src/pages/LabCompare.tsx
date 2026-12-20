import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeftRight, TestTubes } from "lucide-react";
import { useApp } from "@/app/AppContext";
import { useQuery } from "@/hooks/useQuery";
import { useEntryState } from "@/hooks/useEntryState";
import { getPanelResults, listPanels } from "@/db/repos";
import {
  buildComparison,
  comparisonPair,
  displayValue,
  type CompareReading,
} from "@/lib/lab-compare";
import { PageHeader } from "@/components/app/PageHeader";
import { Loading } from "@/components/app/Loading";
import { EmptyState } from "@/components/app/EmptyState";
import { FlagBadge } from "@/components/app/FlagBadge";
import { DeltaBadge, UnavailableDelta } from "@/components/app/DeltaBadge";
import { Combobox } from "@/components/ui/combobox";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatResult } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";

function Reading({ reading }: { reading: CompareReading | null }) {
  if (!reading) return <span className="text-muted-foreground">—</span>;
  const { value, unit, comparator } = displayValue(reading);
  return (
    <div className="flex flex-col items-end gap-1 xl:flex-row xl:flex-wrap xl:items-center xl:justify-end xl:gap-2">
      <span className="break-words">
        {formatResult(value, comparator)} {unit}
      </span>
      <FlagBadge
        flag={reading.outOfRange ? reading.flag : null}
        evaluated={reading.valueNormalized != null}
        comparator={comparator}
      />
    </div>
  );
}

export function LabCompare() {
  const { profileId } = useApp();
  const { t } = useI18n();
  const [params] = useSearchParams();
  const [view, setView] = useEntryState(profileId, {
    first: params.get("a"),
    second: params.get("b"),
    shared: false,
  });
  const { data: panels } = useQuery(
    async () => (await listPanels(profileId)).filter((p) => p.resultCount > 0),
    [profileId],
  );
  const pair = comparisonPair(panels ?? [], view.first, view.second);
  const a = pair?.a;
  const b = pair?.b;
  const { data: cmp } = useQuery(async () => {
    if (!a || !b || a.id === b.id) return null;
    const [ra, rb] = await Promise.all([getPanelResults(a.id), getPanelResults(b.id)]);
    return { first: a.id, second: b.id, rows: buildComparison(ra, a.date, rb, b.date) };
  }, [a?.id, b?.id]);

  if (!panels) return <Loading />;
  const header = <PageHeader nav={{ leaf: t("labCompare.title") }} title={t("labCompare.title")} />;

  if (panels.length < 2)
    return (
      <>
        {header}
        <EmptyState icon={TestTubes} title={t("labCompare.needTwoPanels")} />
      </>
    );
  if (!a || !b)
    return (
      <>
        {header}
        <EmptyState
          icon={TestTubes}
          title={t("labPanelDetail.panelNotFound")}
          action={
            <Button
              variant="outline"
              onClick={() => setView({ first: null, second: null, shared: false })}
            >
              {t("labCompare.latest")}
            </Button>
          }
        />
      </>
    );

  const labels = panels.map((p) =>
    [formatDate(p.date), p.collectionTime, p.labName].filter(Boolean).join(" · "),
  );
  const counts = new Map<string, number>();
  for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  const options = panels.map((p, i) => ({
    value: String(p.id),
    label: labels[i] + (counts.get(labels[i])! > 1 ? ` · #${p.id}` : ""),
    keywords: [p.date, p.labName, p.city, p.country].filter((s): s is string => !!s),
  }));
  const select = (side: "first" | "second", id: string) =>
    setView({ first: String(a.id), second: String(b.id), [side]: id, shared: false });
  const rows = cmp?.first === a.id && cmp.second === b.id ? cmp.rows : null;
  const shared = rows?.filter((r) => r.a && r.b) ?? [];

  return (
    <>
      {header}
      <Card className="mb-4">
        <CardContent className="grid items-end gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <div>
            <span className="mb-1 block text-xs font-medium text-muted-foreground">
              {t("labCompare.panelA")}
            </span>
            <Combobox
              value={String(a.id)}
              onChange={(v) => select("first", v)}
              options={options}
              aria-label={t("labCompare.panelA")}
            />
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("labCompare.swap")}
            title={t("labCompare.swap")}
            onClick={() => setView({ ...view, first: String(b.id), second: String(a.id) })}
          >
            <ArrowLeftRight />
          </Button>
          <div>
            <span className="mb-1 block text-xs font-medium text-muted-foreground">
              {t("labCompare.panelB")}
            </span>
            <Combobox
              value={String(b.id)}
              onChange={(v) => select("second", v)}
              options={options}
              aria-label={t("labCompare.panelB")}
            />
          </div>
        </CardContent>
      </Card>
      {a.id === b.id ? (
        <EmptyState icon={ArrowLeftRight} title={t("labCompare.samePanel")} />
      ) : !rows ? (
        <Loading />
      ) : (
        <>
          <div className="mb-3 flex items-center gap-1">
            <Button
              size="sm"
              variant={view.shared ? "ghost" : "secondary"}
              aria-pressed={!view.shared}
              onClick={() => setView({ ...view, shared: false })}
            >
              {t("labCompare.all")} {rows.length}
            </Button>
            <Button
              size="sm"
              variant={view.shared ? "secondary" : "ghost"}
              aria-pressed={view.shared}
              onClick={() => setView({ ...view, shared: true })}
            >
              {t("labCompare.shared")} {shared.length}
            </Button>
          </div>
          {view.shared && !shared.length ? (
            <EmptyState icon={ArrowLeftRight} title={t("labCompare.noShared")} />
          ) : (
            <Card>
              <CardContent className="p-0">
                <Table className="table-fixed [&_td]:[overflow-wrap:anywhere]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[35%] lg:w-[32%]">
                        {t("labCompare.columns.biomarker")}
                      </TableHead>
                      {[a, b].map((p) => (
                        <TableHead key={p.id} numeric>
                          <Link className="text-primary hover:underline" to={`/labs/${p.id}`}>
                            {formatDate(p.date)} {a.date === b.date && `#${p.id}`}
                          </Link>
                        </TableHead>
                      ))}
                      <TableHead numeric className="w-28">
                        {t("labCompare.columns.change")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(view.shared ? shared : rows).map((row) => (
                      <TableRow key={row.biomarkerId}>
                        <TableCell>
                          <Link
                            to={`/biomarkers/${row.biomarkerId}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {row.biomarker.canonicalName}
                          </Link>
                          <p className="text-[11px] text-muted-foreground">
                            {row.biomarker.category}
                          </p>
                        </TableCell>
                        <TableCell numeric>
                          <Reading reading={row.a} />
                        </TableCell>
                        <TableCell numeric>
                          <Reading reading={row.b} />
                        </TableCell>
                        <TableCell numeric>
                          {row.change && row.b ? (
                            <DeltaBadge change={row.change} unit={displayValue(row.b).unit} />
                          ) : row.a && row.b ? (
                            <UnavailableDelta
                              threshold={!!(row.a.comparator || row.b.comparator)}
                            />
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </>
  );
}
