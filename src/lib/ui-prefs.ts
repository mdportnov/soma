import { DASHBOARD_BLOCKS, type DashboardBlock } from "@/lib/dashboard-prefs";
import { QUICK_KINDS } from "@/lib/quick-entry";

/**
 * Small interface choices that are not about health data: where the app opens,
 * which day starts the week in calendars, and how the dashboard's quick row and
 * card widths are set up. Kept in localStorage like the other prefs and
 * mirrored to the profile by `personalization.ts`.
 */

export const QUICK_TILES = [...QUICK_KINDS, "import"] as const;
export type QuickTile = (typeof QUICK_TILES)[number];

export type WeekStart = "auto" | "monday" | "sunday";
export type BlockWidth = "half" | "full";

export type InterfacePrefs = {
  /** Route the app opens on; "/" is the dashboard. */
  startPage: string;
  weekStart: WeekStart;
  /** Quick-action tiles the user removed from the dashboard row. */
  quickHidden: QuickTile[];
  /** Per-card width overrides; cards not listed use their default. */
  widths: Partial<Record<DashboardBlock, BlockWidth>>;
};

export const DEFAULT_INTERFACE_PREFS: InterfacePrefs = {
  startPage: "/",
  weekStart: "auto",
  quickHidden: [],
  widths: {},
};

const KEY = "soma.interface";
export const INTERFACE_PREFS_EVENT = "soma:interface-prefs";

/** Keep only values this version understands, so an old or edited blob can't break the UI. */
export function sanitizeInterfacePrefs(raw: unknown): InterfacePrefs {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const widths: InterfacePrefs["widths"] = {};
  if (o.widths && typeof o.widths === "object") {
    for (const [k, v] of Object.entries(o.widths as Record<string, unknown>)) {
      if ((DASHBOARD_BLOCKS as readonly string[]).includes(k) && (v === "half" || v === "full")) {
        widths[k as DashboardBlock] = v;
      }
    }
  }
  return {
    startPage: typeof o.startPage === "string" && o.startPage.startsWith("/") ? o.startPage : "/",
    weekStart: o.weekStart === "monday" || o.weekStart === "sunday" ? o.weekStart : "auto",
    quickHidden: Array.isArray(o.quickHidden)
      ? QUICK_TILES.filter((q) => (o.quickHidden as unknown[]).includes(q))
      : [],
    widths,
  };
}

export function loadInterfacePrefs(): InterfacePrefs {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? sanitizeInterfacePrefs(JSON.parse(raw)) : { ...DEFAULT_INTERFACE_PREFS };
  } catch {
    return { ...DEFAULT_INTERFACE_PREFS };
  }
}

export function saveInterfacePrefs(prefs: InterfacePrefs | null): void {
  try {
    if (prefs) localStorage.setItem(KEY, JSON.stringify(sanitizeInterfacePrefs(prefs)));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage full or blocked: the choice just won't persist.
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(INTERFACE_PREFS_EVENT));
}

export function updateInterfacePrefs(patch: Partial<InterfacePrefs>): InterfacePrefs {
  const next = { ...loadInterfacePrefs(), ...patch };
  saveInterfacePrefs(next);
  return next;
}

/** 1 = Monday, 0 = Sunday; "auto" follows the interface language. */
export function weekStartsOn(pref: WeekStart, lang: string): 0 | 1 {
  if (pref === "monday") return 1;
  if (pref === "sunday") return 0;
  return lang === "en" ? 0 : 1;
}
