import type { FindingWithPanel, PanelWithCount, listPanelMarkers } from "@/db/repos";
import { recordRoute } from "@/db/search-index";
import { normalizeLabel } from "./fuzzy";
import { formatDate } from "./utils";

type Marker = Awaited<ReturnType<typeof listPanelMarkers>>[number];
type Match = { label: string; route: string; text: string };

export function indexPanelRows(markers: Marker[], findings: FindingWithPanel[]) {
  const index = new Map<number, Match[]>();
  function add(panelId: number, match: Match) {
    const rows = index.get(panelId) ?? [];
    rows.push(match);
    index.set(panelId, rows);
  }
  for (const m of markers) {
    add(m.panelId, {
      label: m.canonicalName,
      route: recordRoute("lab_result", m.id, m.panelId),
      text: normalizeLabel([m.canonicalName, m.rawLabel, ...(m.aliases ?? [])].join(" ")),
    });
  }
  for (const f of findings) {
    add(f.panelId, {
      label: f.nameEn || f.rawLabel,
      route: recordRoute("lab_finding", f.id, f.panelId),
      text: normalizeLabel([f.nameEn, f.rawLabel].join(" ")),
    });
  }
  return index;
}

export const panelFilters = ["all", "review", "flagged", "unevaluated"] as const;
export type PanelFilter = (typeof panelFilters)[number];

export function searchPanels(
  panels: PanelWithCount[],
  index: Map<number, Match[]>,
  query: string,
  filter: PanelFilter,
  sampleLabel: (type: string) => string,
) {
  const words = normalizeLabel(query).split(" ").filter(Boolean);
  const counts = { all: 0, review: 0, flagged: 0, unevaluated: 0 };
  const rows = [];
  for (const panel of panels) {
    let matches: Match[] = [];
    if (words.length) {
      const info = normalizeLabel(
        [
          panel.date,
          formatDate(panel.date),
          panel.labName,
          panel.city,
          panel.country,
          panel.importMethod,
          ...(panel.sampleTypes ?? []).map(sampleLabel),
        ].join(" "),
      );
      const remaining = words.filter((word) => !info.includes(word));
      if (remaining.length) {
        matches = (index.get(panel.id) ?? []).filter((row) =>
          remaining.every((word) => row.text.includes(word)),
        );
        if (!matches.length) continue;
      }
    }
    const included = {
      all: true,
      review: panel.needsReviewCount > 0,
      flagged: panel.outOfRangeCount > 0,
      unevaluated: panel.unevaluatedCount > 0,
    };
    for (const key of panelFilters) if (included[key]) counts[key]++;
    if (included[filter]) rows.push({ panel, matches });
  }
  return { rows, counts };
}

export function reviewPath(panels: Pick<PanelWithCount, "id" | "needsReviewCount">[]) {
  const pending = panels.filter((p) => p.needsReviewCount > 0);
  return pending.length === 1 ? `/labs/${pending[0].id}/verify` : "/labs?filter=review";
}
