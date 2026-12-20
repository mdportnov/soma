import type { ElementType } from "react";
import {
  Activity,
  HeartPulse,
  Keyboard,
  Pill,
  Scale,
  SlidersHorizontal,
  Thermometer,
  FileDown,
  FilePlus2,
  GitCompareArrows,
  ScanLine,
  Settings as SettingsIcon,
  ShieldAlert,
} from "lucide-react";
import { NAV } from "@/app/nav-items";
import { isRouteEnabled, type SectionGroup } from "@/lib/interests";
import { normalizeLabel } from "@/lib/fuzzy";
import type { QuickKind } from "@/lib/quick-entry";
import { SETTINGS_SECTIONS, settingsPath, type SettingsSection } from "@/lib/settings-navigation";

/**
 * The non-record half of ⌘K: jump to a section, or start something.
 *
 * Section commands are derived from the sidebar's own `NAV` list, so a section
 * added or renamed there shows up here for free and can never disagree with it.
 * Quick actions are the routes that *do* something rather than list something —
 * every one of them is a real route in `App.tsx`; there is no command here that
 * navigates somewhere the router doesn't serve.
 */

export type CommandKind = "nav" | "action" | "entry" | "settings";

export type Command = {
  /** Stable id, also the i18n key suffix for actions. */
  id: string;
  kind: CommandKind;
  /** Destination path. */
  to: string;
  /** Translation key for the visible label. */
  labelKey: string;
  icon: ElementType;
  /**
   * Section route this command belongs to, when it is not `to` itself — an
   * action inherits the visibility of the section it acts on ("Add imaging"
   * disappears with the Imaging section).
   */
  gate?: string;
  /** Opens this quick-entry form instead of navigating. */
  entry?: QuickKind;
  /** Opens the keyboard-shortcuts sheet instead of navigating. */
  shortcuts?: true;
  /** Extra words that should find this command. */
  keywords?: string[];
};

const ENTRY_COMMANDS: Command[] = [
  { kind: "weight", icon: Scale, gate: "/journal", keywords: ["вес", "weight", "kg", "кг"] },
  { kind: "bp", icon: HeartPulse, gate: "/journal", keywords: ["давление", "pressure", "пульс"] },
  { kind: "symptom", icon: Activity, gate: "/journal", keywords: ["симптом", "самочувствие"] },
  {
    kind: "illness",
    icon: Thermometer,
    gate: "/diagnoses",
    keywords: ["болезнь", "заболел", "sick", "ill"],
  },
  {
    kind: "medication",
    icon: Pill,
    gate: "/medications",
    keywords: ["лекарство", "таблетки", "drug"],
  },
].map(({ kind, icon, gate, keywords }) => ({
  id: `entry:${kind}`,
  kind: "entry" as const,
  to: "",
  labelKey: `search.commands.entry.${kind}`,
  icon,
  gate,
  entry: kind as QuickKind,
  keywords,
}));

const SETTINGS_TITLE: Record<SettingsSection, string> = {
  appearance: "settings.appearance.title",
  updates: "settings.updates.title",
  sections: "settings.sections.title",
  dashboard: "settings.dashboard.title",
  reset: "settings.reset.title",
  profile: "settings.profile.title",
  emergency: "emergency.settings.title",
  ai: "settings.ai.title",
  mcp: "settings.mcp.title",
  backup: "settings.backup.title",
  encryption: "dbEncryption.title",
  export: "settings.export.title",
  logs: "settings.logs.title",
};

/** Words people type when looking for a settings section, in both languages. */
const SETTINGS_KEYWORDS: Partial<Record<SettingsSection, string[]>> = {
  appearance: [
    "тема",
    "theme",
    "язык",
    "language",
    "dark",
    "тёмная",
    "светлая",
    "интерфейс",
    "неделя",
    "week",
  ],
  profile: ["единицы", "units", "kg", "lb", "пол", "sex", "возраст", "birth", "рост"],
  ai: ["ключ", "key", "модель", "model", "gemini", "claude", "openai", "ollama"],
  mcp: ["claude desktop", "cursor", "ассистент"],
  backup: ["бэкап", "резервная", "icloud", "восстановить", "restore"],
  encryption: ["пароль", "password", "шифрование"],
  export: ["pdf", "csv", "json", "выгрузка"],
  sections: ["меню", "sidebar", "скрыть разделы"],
  dashboard: ["главная", "home", "виджеты", "widgets", "карточки"],
};

/** Actions worth a keystroke, in the order they are offered. */
const QUICK_ACTIONS: Command[] = [
  {
    id: "newLabPanel",
    kind: "action",
    to: "/labs/new",
    labelKey: "search.commands.newLabPanel",
    icon: FilePlus2,
  },
  {
    id: "importLabs",
    kind: "action",
    to: "/labs/import",
    labelKey: "search.commands.importLabs",
    icon: FileDown,
  },
  {
    id: "compareLabs",
    kind: "action",
    to: "/labs/compare",
    labelKey: "search.commands.compareLabs",
    icon: GitCompareArrows,
  },
  {
    id: "newImaging",
    kind: "action",
    to: "/imaging/new",
    labelKey: "search.commands.newImaging",
    icon: ScanLine,
    gate: "/imaging",
  },
  {
    id: "emergencyCard",
    kind: "action",
    to: "/emergency",
    labelKey: "search.commands.emergencyCard",
    icon: ShieldAlert,
  },
  {
    id: "settings",
    kind: "action",
    to: "/settings",
    labelKey: "search.commands.settings",
    icon: SettingsIcon,
  },
];

/**
 * Every command the palette may show, section-filtered exactly like the sidebar:
 * a user who hid Vaccines should not be offered a jump to it.
 */
export function buildCommands(enabled: Set<SectionGroup>): Command[] {
  const navCommands: Command[] = NAV.filter(
    (item): item is Extract<typeof item, { kind: "link" }> => item.kind === "link",
  ).map((item) => ({
    id: `nav:${item.to}`,
    kind: "nav" as const,
    to: item.to,
    labelKey: item.labelKey,
    icon: item.icon,
  }));

  const settingsCommands: Command[] = SETTINGS_SECTIONS.map((section) => ({
    id: `settings:${section}`,
    kind: "settings" as const,
    to: settingsPath(section),
    labelKey: SETTINGS_TITLE[section],
    icon: SlidersHorizontal,
    gate: "/settings",
    keywords: SETTINGS_KEYWORDS[section],
  }));
  const shortcuts: Command = {
    id: "shortcuts",
    kind: "action",
    to: "",
    labelKey: "search.commands.shortcuts",
    icon: Keyboard,
    shortcuts: true,
    keywords: ["hotkeys", "клавиши", "горячие", "keyboard"],
  };

  return [
    ...ENTRY_COMMANDS,
    ...navCommands,
    ...QUICK_ACTIONS,
    shortcuts,
    ...settingsCommands,
  ].filter((c) => isRouteEnabled(c.gate ?? c.to, enabled));
}

/**
 * Substring match on the already-translated label, accent- and case-folded so
 * "labs" finds "Lab results" and "прививк" finds "Прививки". Deliberately not
 * fuzzy: a command list is short enough that a loose match is more surprising
 * than helpful.
 */
export function commandMatches(label: string, query: string, keywords: string[] = []): boolean {
  const q = normalizeLabel(query);
  if (!q) return true;
  return [label, ...keywords].some((text) => normalizeLabel(text).includes(q));
}
