import * as React from "react";
import { Plus, Search, X } from "lucide-react";
import {
  CONDITION_CATEGORIES,
  CONDITIONS,
  getCondition,
  type ConditionCategory,
  type ConditionCourse,
  type ConditionEntry,
} from "@/content/conditions";
import {
  conditionName,
  findExisting,
  searchConditions,
  type ConditionOption,
  type CustomName,
} from "@/lib/condition-search";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type ConditionValue = { name: string; catalogId: string | null };

/** Everyday bouts first; the lasting diagnoses most people have. */
const COMMON: Record<ConditionCourse, string[]> = {
  acute: [
    "arvi",
    "influenza",
    "covid19",
    "tonsillitis",
    "bronchitis_acute",
    "sinusitis_acute",
    "otitis_media",
    "gastroenteritis",
    "food_poisoning",
    "cystitis",
    "herpes_labialis",
    "conjunctivitis",
  ],
  chronic: [
    "hypertension",
    "hypothyroidism",
    "gerd",
    "gastritis_chronic",
    "migraine",
    "asthma",
    "allergic_rhinitis",
    "anemia_iron",
    "vitamin_d_deficiency",
    "diabetes_t2",
    "atopic_dermatitis",
    "anxiety",
  ],
};

type Row =
  | { type: "option"; option: ConditionOption }
  | { type: "add"; name: string }
  | { type: "entry"; entry: ConditionEntry };

/**
 * Pick an illness or diagnosis from the built-in catalog, or one's own name.
 * Empty: common choices, the person's own names and categories to browse.
 * Typing searches names, colloquial aliases (both languages) and ICD codes,
 * tolerating typos. A new name that looks like an existing one is pointed
 * at before it is added, so "микоплазмоз" doesn't become a second
 * "mycoplasma".
 */
export function ConditionPicker({
  value,
  onChange,
  custom,
  course,
  autoFocus,
}: {
  value: ConditionValue | null;
  onChange: (value: ConditionValue | null) => void;
  custom: CustomName[];
  course: ConditionCourse;
  autoFocus?: boolean;
}) {
  const { t, lang } = useI18n();
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<ConditionCategory | null>(null);
  const [active, setActive] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const listId = React.useId();

  const pick = (next: ConditionValue) => {
    onChange(next);
    setQuery("");
    setCategory(null);
  };
  const pickEntry = (entry: ConditionEntry) =>
    pick({ name: conditionName(entry, lang), catalogId: entry.id });

  const trimmed = query.trim();
  const results = React.useMemo(
    () => (trimmed ? searchConditions(trimmed, { lang, custom, limit: 10 }) : []),
    [trimmed, lang, custom],
  );
  const existing = React.useMemo(
    () => (trimmed.length >= 3 ? findExisting(trimmed, { lang, custom }) : null),
    [trimmed, lang, custom],
  );
  const exactTop =
    results[0] &&
    (results[0].kind === "custom"
      ? results[0].name.toLowerCase() === trimmed.toLowerCase()
      : results[0].score >= 95);

  const rows: Row[] = React.useMemo(() => {
    if (trimmed) {
      const list: Row[] = results.map((option) => ({ type: "option", option }));
      if (!exactTop) list.push({ type: "add", name: trimmed });
      return list;
    }
    if (category) {
      return CONDITIONS.filter((c) => c.category === category)
        .sort((a, b) => conditionName(a, lang).localeCompare(conditionName(b, lang), lang))
        .map((entry) => ({ type: "entry", entry }));
    }
    return [];
  }, [trimmed, results, exactTop, category, lang]);

  React.useEffect(() => setActive(0), [trimmed, category]);
  React.useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (row: Row) => {
    if (row.type === "entry") pickEntry(row.entry);
    else if (row.type === "add") pick({ name: row.name.replace(/\s+/g, " "), catalogId: null });
    else if (row.option.kind === "catalog") pickEntry(row.option.entry);
    else pick({ name: row.option.name, catalogId: null });
  };

  if (value) {
    const entry = getCondition(value.catalogId);
    return (
      <div className="flex animate-reveal items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">
            {entry ? conditionName(entry, lang) : value.name}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {entry
              ? [t(`conditions.categories.${entry.category}`), entry.icd]
                  .filter(Boolean)
                  .join(" · ")
              : t("conditions.ownName")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onChange(null);
            requestAnimationFrame(() => inputRef.current?.focus());
          }}
          className="shrink-0 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {t("conditions.change")}
        </button>
      </div>
    );
  }

  const label = (row: Row) =>
    row.type === "entry"
      ? conditionName(row.entry, lang)
      : row.type === "add"
        ? row.name
        : row.option.kind === "catalog"
          ? conditionName(row.option.entry, lang)
          : row.option.name;

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          ref={inputRef}
          value={query}
          autoFocus={autoFocus}
          role="combobox"
          aria-expanded={rows.length > 0}
          aria-controls={listId}
          aria-activedescendant={rows.length ? `${listId}-${active}` : undefined}
          placeholder={t(
            course === "acute" ? "conditions.searchIllness" : "conditions.searchDiagnosis",
          )}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && rows.length) {
              e.preventDefault();
              setActive((i) => Math.min(rows.length - 1, i + 1));
            } else if (e.key === "ArrowUp" && rows.length) {
              e.preventDefault();
              setActive((i) => Math.max(0, i - 1));
            } else if (e.key === "Enter" && rows[active]) {
              e.preventDefault();
              e.stopPropagation();
              choose(rows[active]);
            } else if (e.key === "Escape" && (query || category)) {
              e.preventDefault();
              e.stopPropagation();
              setQuery("");
              setCategory(null);
            }
          }}
          className="h-10 w-full rounded-md border border-input bg-card pl-9 pr-9 text-sm transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        />
        {(query || category) && (
          <button
            type="button"
            aria-label={t("conditions.clear")}
            onClick={() => {
              setQuery("");
              setCategory(null);
              inputRef.current?.focus();
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {!trimmed && !category && (
        <div className="animate-fade-in space-y-2.5">
          <ChipGroup title={t("conditions.common")}>
            {COMMON[course].map((id) => {
              const entry = getCondition(id)!;
              return (
                <Chip key={id} onClick={() => pickEntry(entry)}>
                  {conditionName(entry, lang)}
                </Chip>
              );
            })}
          </ChipGroup>
          {custom.length > 0 && (
            <ChipGroup title={t("conditions.yours")}>
              {custom.slice(0, 10).map((c) => (
                <Chip key={c.name} onClick={() => pick({ name: c.name, catalogId: null })}>
                  {c.name}
                </Chip>
              ))}
            </ChipGroup>
          )}
          <ChipGroup title={t("conditions.browse")}>
            {CONDITION_CATEGORIES.map((cat) => (
              <Chip key={cat} muted onClick={() => setCategory(cat)}>
                {t(`conditions.categories.${cat}`)}
              </Chip>
            ))}
          </ChipGroup>
        </div>
      )}

      {category && !trimmed && (
        <button
          type="button"
          onClick={() => setCategory(null)}
          className="animate-fade-in text-xs text-muted-foreground hover:text-foreground"
        >
          ← {t(`conditions.categories.${category}`)}
        </button>
      )}

      {trimmed && existing && !exactTop && (
        <p className="animate-reveal rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-400">
          {t("conditions.alreadyExists", {
            name: existing.kind === "catalog" ? conditionName(existing.entry, lang) : existing.name,
          })}
        </p>
      )}

      {rows.length > 0 && (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          className="max-h-64 animate-fade-in overflow-y-auto rounded-md border bg-card p-1"
        >
          {rows.map((row, i) => {
            const isAdd = row.type === "add";
            const entry =
              row.type === "entry"
                ? row.entry
                : row.type === "option" && row.option.kind === "catalog"
                  ? row.option.entry
                  : null;
            const via =
              row.type === "option" && row.option.kind === "catalog" ? row.option.via : null;
            const own = row.type === "option" && row.option.kind === "custom";
            return (
              <div
                key={isAdd ? "add" : `${entry?.id ?? label(row)}-${i}`}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(row)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-3 rounded px-2.5 py-1.5 text-sm",
                  i === active && "bg-muted",
                  isAdd && "border-t text-primary",
                )}
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 truncate">
                    {isAdd && <Plus className="size-3.5 shrink-0" />}
                    {isAdd ? t("conditions.addOwn", { name: row.name }) : label(row)}
                  </span>
                  {(via || own) && (
                    <span className="block truncate text-xs text-muted-foreground">
                      {own ? t("conditions.ownName") : via}
                    </span>
                  )}
                </span>
                {entry && (
                  <span className="shrink-0 text-right text-[11px] text-muted-foreground">
                    {entry.icd ?? ""}
                    {!category && (
                      <span className="ml-1.5 hidden sm:inline">
                        {t(`conditions.categories.${entry.category}`)}
                      </span>
                    )}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ChipGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <div className="flex flex-wrap gap-1">{children}</div>
    </div>
  );
}

function Chip({
  children,
  onClick,
  muted,
}: {
  children: React.ReactNode;
  onClick: () => void;
  muted?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "press rounded-full border px-2.5 py-0.5 text-xs transition-colors hover:border-foreground/30 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        muted ? "text-muted-foreground" : "text-foreground",
      )}
    >
      {children}
    </button>
  );
}
