import { Dialog } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n";

const GROUPS: { titleKey: string; rows: { keys: string[]; labelKey: string }[] }[] = [
  {
    titleKey: "shortcuts.groups.log",
    rows: [
      { keys: ["W"], labelKey: "shortcuts.weight" },
      { keys: ["B"], labelKey: "shortcuts.bp" },
      { keys: ["S"], labelKey: "shortcuts.symptom" },
      { keys: ["I"], labelKey: "shortcuts.illness" },
      { keys: ["M"], labelKey: "shortcuts.medication" },
    ],
  },
  {
    titleKey: "shortcuts.groups.navigate",
    rows: [
      { keys: ["⌘", "K"], labelKey: "shortcuts.search" },
      { keys: ["/"], labelKey: "shortcuts.search" },
      { keys: ["⌘", "["], labelKey: "shortcuts.back" },
      { keys: ["⌘", "]"], labelKey: "shortcuts.forward" },
      { keys: ["?"], labelKey: "shortcuts.help" },
    ],
  },
  {
    titleKey: "shortcuts.groups.forms",
    rows: [
      { keys: ["⌘", "↵"], labelKey: "shortcuts.submit" },
      { keys: ["Esc"], labelKey: "shortcuts.close" },
    ],
  },
];

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border bg-muted px-1 font-sans text-[11px] font-medium text-muted-foreground">
      {children}
    </kbd>
  );
}

/** Every keyboard shortcut in one place; opened with "?" or from ⌘K. */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Dialog open={open} onClose={onClose} title={t("shortcuts.title")}>
      <div className="grid gap-5 sm:grid-cols-2">
        {GROUPS.map((g) => (
          <section key={g.titleKey} className="min-w-0">
            <h3 className="mb-2 text-xs font-medium text-muted-foreground">{t(g.titleKey)}</h3>
            <ul className="space-y-1.5">
              {g.rows.map((r) => (
                <li
                  key={r.keys.join("")}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="min-w-0 truncate">{t(r.labelKey)}</span>
                  <span className="flex shrink-0 gap-1">
                    {r.keys.map((k) => (
                      <Kbd key={k}>{k}</Kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">{t("shortcuts.note")}</p>
    </Dialog>
  );
}
