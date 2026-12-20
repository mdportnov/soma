/**
 * Dashboard layout preferences — which widgets the user wants on the home
 * screen. Lets someone hide the critical-allergy banner, the health verdict, or
 * the recent-activity feed instead of seeing every card on every launch.
 *
 * Mirrors the section-interests model in `interests.ts`: every widget defaults
 * to ON, and storage holds the HIDDEN complement (not the enabled set) so a new
 * widget added in a future version is visible by default rather than silently
 * hidden for everyone who customized their dashboard before it existed.
 *
 * Per-device UI preference in localStorage, deliberately outside backups.
 */

export const DASHBOARD_WIDGETS = [
  "safetyBanner",
  "quick",
  "verdict",
  "stats",
  "attention",
  "review",
  "now",
  "vitals",
  "illnessYear",
  "lifestyle",
  "retests",
  "changes",
  "activity",
] as const;

export type DashboardWidget = (typeof DASHBOARD_WIDGETS)[number];

/**
 * The movable blocks of the dashboard, in default order. `verdict` and
 * `review` are not blocks of their own: they are parts of the attention block,
 * switched on and off in Settings, and ride with it when it moves.
 */
export const DASHBOARD_BLOCKS = [
  "safetyBanner",
  "quick",
  "attention",
  "now",
  "vitals",
  "stats",
  "illnessYear",
  "lifestyle",
  "retests",
  "changes",
  "activity",
] as const satisfies readonly DashboardWidget[];

export type DashboardBlock = (typeof DASHBOARD_BLOCKS)[number];

/** Blocks that take a half row on wide screens; the rest span the full width. */
export const HALF_BLOCKS: ReadonlySet<DashboardBlock> = new Set([
  "now",
  "vitals",
  "illnessYear",
  "lifestyle",
  "retests",
]);

const ORDER_KEY = "soma.dashboard.order";

function isBlock(id: string): id is DashboardBlock {
  return (DASHBOARD_BLOCKS as readonly string[]).includes(id);
}

/**
 * A stored order made whole: unknown ids dropped, duplicates removed, and any
 * block the stored order does not know (one added in a later version) put back
 * after the block that precedes it in the default order.
 */
export function normalizeOrder(stored: readonly string[] | null | undefined): DashboardBlock[] {
  const order: DashboardBlock[] = [];
  for (const id of stored ?? []) if (isBlock(id) && !order.includes(id)) order.push(id);
  DASHBOARD_BLOCKS.forEach((block, i) => {
    if (order.includes(block)) return;
    const before = DASHBOARD_BLOCKS.slice(0, i)
      .reverse()
      .find((b) => order.includes(b));
    order.splice(before ? order.indexOf(before) + 1 : 0, 0, block);
  });
  return order;
}

export function loadDashboardOrder(): DashboardBlock[] {
  try {
    const raw = localStorage.getItem(ORDER_KEY);
    return normalizeOrder(raw ? (JSON.parse(raw) as string[]) : null);
  } catch {
    return [...DASHBOARD_BLOCKS];
  }
}

export function saveDashboardOrder(order: readonly DashboardBlock[] | null): void {
  try {
    if (order) localStorage.setItem(ORDER_KEY, JSON.stringify(order));
    else localStorage.removeItem(ORDER_KEY);
    if (typeof window !== "undefined") window.dispatchEvent(new Event(DASHBOARD_PREFS_EVENT));
  } catch {
    /* storage unavailable — order just won't persist this session */
  }
}

/**
 * `block` moved past its neighbour towards the start (-1) or the end (+1).
 * Neighbours are counted among `visible` only, so a hidden block in between
 * never swallows a click.
 */
export function moveBlock(
  order: readonly DashboardBlock[],
  block: DashboardBlock,
  step: -1 | 1,
  visible: readonly DashboardBlock[] = order,
): DashboardBlock[] {
  const v = visible.indexOf(block);
  const neighbour = visible[v + step];
  if (v < 0 || !neighbour) return [...order];
  const next = order.filter((b) => b !== block);
  const at = next.indexOf(neighbour);
  next.splice(step < 0 ? at : at + 1, 0, block);
  return next;
}

const STORAGE_KEY = "soma.dashboard.hidden";

/** Fires after the selection changes so a live dashboard can re-read at once. */
export const DASHBOARD_PREFS_EVENT = "soma:dashboard-prefs";

function isWidget(id: string): id is DashboardWidget {
  return (DASHBOARD_WIDGETS as readonly string[]).includes(id);
}

/** The currently ENABLED widgets (= all widgets minus the stored hidden ones). */
export function loadDashboardWidgets(): Set<DashboardWidget> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return new Set(DASHBOARD_WIDGETS); // never set → everything on
    const hidden = new Set((JSON.parse(raw) as string[]).filter(isWidget));
    return new Set(DASHBOARD_WIDGETS.filter((w) => !hidden.has(w)));
  } catch {
    return new Set(DASHBOARD_WIDGETS);
  }
}

/** Persist by storing the complement (hidden widgets) and notify live listeners. */
export function saveDashboardWidgets(enabled: Set<DashboardWidget>): void {
  try {
    const hidden = DASHBOARD_WIDGETS.filter((w) => !enabled.has(w));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(hidden));
    if (typeof window !== "undefined") window.dispatchEvent(new Event(DASHBOARD_PREFS_EVENT));
  } catch {
    /* storage unavailable — selection just won't persist this session */
  }
}

/** `block` moved to where `target` is now: before it when moving up, after it when moving down. */
export function moveBlockTo(
  order: readonly DashboardBlock[],
  block: DashboardBlock,
  target: DashboardBlock,
): DashboardBlock[] {
  const from = order.indexOf(block);
  const to = order.indexOf(target);
  if (from < 0 || to < 0 || from === to) return [...order];
  const next = order.filter((b) => b !== block);
  const at = next.indexOf(target);
  next.splice(from < to ? at + 1 : at, 0, block);
  return next;
}

/**
 * Which shown blocks take the whole row. Half-width blocks pair up in order;
 * one left without a partner widens so it never leaves a hole beside it.
 */
export function fullRowBlocks(
  shown: readonly DashboardBlock[],
  isHalf: (b: DashboardBlock) => boolean,
): Set<DashboardBlock> {
  const full = new Set<DashboardBlock>();
  for (let i = 0; i < shown.length; i++) {
    const b = shown[i];
    const next = shown[i + 1];
    if (isHalf(b) && next && isHalf(next)) i++;
    else full.add(b);
  }
  return full;
}
