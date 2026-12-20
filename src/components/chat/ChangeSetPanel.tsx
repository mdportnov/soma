import * as React from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ExternalLink,
  FilePenLine,
  Pencil,
  Undo2,
  X,
} from "lucide-react";
import { revertBlocker } from "@/ai/agent/revert";
import { editableDraftFields, type DraftFieldInput } from "@/ai/agent/draft-edit";
import { Tooltip } from "@/components/ui/tooltip";
import type { ChangeSetWithItems } from "@/db/chat-repos";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AutoHeight } from "@/components/ui/auto-height";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SelectMenu } from "@/components/ui/select-menu";
import { Switch } from "@/components/ui/switch";
import { cn, formatDate } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";

type Item = ChangeSetWithItems["items"][number];
type T = (key: string, vars?: Record<string, string>) => string;

export function ChangeSetPanel(props: {
  changeSet: ChangeSetWithItems;
  saving: boolean;
  onSelect: (itemId: number, selected: boolean) => void;
  onSave: () => void;
  onDiscard: () => void;
  onEditItem: (itemId: number, patch: Record<string, unknown>) => Promise<void>;
  reverting: boolean;
  onRevert: () => void;
}) {
  const { t } = useI18n();
  const { changeSet } = props;
  const selected = changeSet.items.filter((item) => item.selected);
  const blocked = selected.some((item) => item.status === "blocked");
  const committed = changeSet.status === "committed";
  const reverted = changeSet.status === "reverted";
  const discarded = changeSet.status === "discarded";
  const closed = committed || reverted || discarded;
  const undoBlocked = committed ? revertBlocker(changeSet) : null;
  const multiple = changeSet.items.length > 1;
  const [expanded, setExpanded] = React.useState(!closed);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (closed) {
      setExpanded(false);
      setEditingId(null);
    }
  }, [closed]);
  const detailsShown = !closed || expanded;

  return (
    <div
      className={cn(
        "mt-2 w-full max-w-2xl animate-reveal overflow-hidden rounded-2xl border bg-card text-sm shadow-sm transition-opacity",
        (discarded || reverted) && "opacity-70",
      )}
    >
      <div className="flex items-start gap-3 px-4 py-3">
        <span
          className={cn(
            "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg transition-colors",
            committed
              ? "bg-success/15 text-success-strong"
              : closed
                ? "bg-muted text-muted-foreground"
                : "bg-primary/12 text-primary",
          )}
        >
          {committed ? (
            <Check className="size-4" />
          ) : closed ? (
            <X className="size-4" />
          ) : (
            <FilePenLine className="size-4" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium leading-snug">{changeSet.summary}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {committed
              ? t("aiAnalysis.changes.saved")
              : reverted
                ? t("aiAnalysis.changes.reverted")
                : discarded
                  ? t("aiAnalysis.changes.discarded")
                  : t("aiAnalysis.changes.review")}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {changeSet.riskLevel !== "standard" && (
            <Badge variant={changeSet.riskLevel === "destructive" ? "destructive" : "warning"}>
              {t(`aiAnalysis.changes.risk.${changeSet.riskLevel}`)}
            </Badge>
          )}
          {committed && (
            <Tooltip
              content={t(
                undoBlocked ? "aiAnalysis.changes.undoBlocked" : "aiAnalysis.changes.undoHint",
              )}
            >
              <Button
                size="sm"
                variant="ghost"
                onClick={props.onRevert}
                disabled={props.reverting || undoBlocked != null}
                className="h-8 px-2.5 text-xs"
              >
                <Undo2 className="size-3.5" />
                {props.reverting ? t("aiAnalysis.changes.undoing") : t("aiAnalysis.changes.undo")}
              </Button>
            </Tooltip>
          )}
          {closed && (
            <Tooltip
              content={
                expanded ? t("aiAnalysis.changes.hideDetails") : t("aiAnalysis.changes.showDetails")
              }
            >
              <Button
                size="iconSm"
                variant="ghost"
                onClick={() => setExpanded((value) => !value)}
                aria-expanded={expanded}
                aria-label={
                  expanded
                    ? t("aiAnalysis.changes.hideDetails")
                    : t("aiAnalysis.changes.showDetails")
                }
              >
                <ChevronDown
                  className={cn("size-4 transition-transform", expanded && "rotate-180")}
                />
              </Button>
            </Tooltip>
          )}
        </div>
      </div>

      <AutoHeight>
        {detailsShown && (
          <div className="divide-y border-t">
            {changeSet.items.map((item) => (
              <ChangeItem
                key={item.id}
                item={item}
                open={!closed}
                committed={committed}
                selectable={!closed && multiple}
                editing={editingId === item.id}
                onEdit={() => setEditingId(item.id)}
                onCancelEdit={() => setEditingId(null)}
                onApply={async (patch) => {
                  await props.onEditItem(item.id, patch);
                  setEditingId(null);
                }}
                onSelect={(value) => props.onSelect(item.id, value)}
                t={t}
              />
            ))}
          </div>
        )}
      </AutoHeight>

      {!closed && (
        <div className="flex flex-wrap items-center gap-2 border-t bg-muted/30 px-4 py-3">
          <Button
            size="sm"
            onClick={props.onSave}
            disabled={props.saving || blocked || selected.length === 0 || editingId != null}
          >
            {props.saving
              ? t("aiAnalysis.changes.saving")
              : multiple
                ? t("aiAnalysis.changes.save", { count: String(selected.length) })
                : t("aiAnalysis.changes.saveOne")}
          </Button>
          <Button size="sm" variant="ghost" onClick={props.onDiscard} disabled={props.saving}>
            {t("aiAnalysis.changes.discard")}
          </Button>
          <span className="ml-auto text-xs text-muted-foreground">
            {blocked ? (
              <span className="text-destructive">{t("aiAnalysis.changes.blocked")}</span>
            ) : multiple ? (
              t("aiAnalysis.changes.selectedOf", {
                selected: String(selected.length),
                total: String(changeSet.items.length),
              })
            ) : null}
          </span>
        </div>
      )}
    </div>
  );
}

const OPERATION_TONE: Record<string, string> = {
  create: "bg-success/12 text-success-strong",
  update: "bg-primary/12 text-primary",
  merge: "bg-primary/12 text-primary",
  end: "bg-warning/15 text-warning-strong",
  delete: "bg-destructive/12 text-destructive",
};

function ChangeItem(props: {
  item: Item;
  open: boolean;
  committed: boolean;
  selectable: boolean;
  editing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onApply: (patch: Record<string, unknown>) => Promise<void>;
  onSelect: (selected: boolean) => void;
  t: T;
}) {
  const { item, t } = props;
  const inputs = React.useMemo(() => editInputs(item), [item]);
  const canEdit = props.open && item.operation !== "delete" && inputs.length > 0;
  const fields = itemFields(item);
  const struck = item.operation === "delete";
  return (
    <div
      className={cn(
        "px-4 py-3 transition-[opacity,background-color]",
        props.open && !item.selected && "opacity-50",
        item.status === "blocked" && item.selected && props.open && "bg-destructive/5",
      )}
    >
      <div className="flex items-center gap-2.5">
        {props.selectable && (
          <input
            type="checkbox"
            className="size-4 accent-[var(--color-primary)]"
            checked={item.selected}
            onChange={(event) => props.onSelect(event.target.checked)}
            aria-label={t(`aiAnalysis.changes.entity.${item.entityType}`)}
          />
        )}
        <span
          className={cn(
            "rounded-md px-1.5 py-0.5 text-[11px] font-medium",
            OPERATION_TONE[item.operation] ?? "bg-muted text-muted-foreground",
          )}
        >
          {t(`aiAnalysis.changes.operation.${item.operation}`)}
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">
          {t(`aiAnalysis.changes.entity.${item.entityType}`)}
        </span>
        {canEdit && !props.editing && (
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs text-muted-foreground"
            onClick={props.onEdit}
          >
            <Pencil className="size-3.5" />
            {t("aiAnalysis.changes.edit")}
          </Button>
        )}
        {props.committed && item.entityId != null && item.operation !== "delete" && (
          <Tooltip content={t("aiAnalysis.changes.openRecord")}>
            <Link
              to={recordHref(item.entityType, item.entityId)}
              className="press grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={t("aiAnalysis.changes.openRecord")}
            >
              <ExternalLink className="size-3.5" />
            </Link>
          </Tooltip>
        )}
      </div>

      {props.editing ? (
        <ItemEditor
          item={item}
          inputs={inputs}
          onCancel={props.onCancelEdit}
          onApply={props.onApply}
          t={t}
        />
      ) : (
        fields.length > 0 && (
          <dl className="mt-2.5 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {fields.map(({ key, value, before }) => (
              <div key={key} className={cn("min-w-0", isLongValue(key, value) && "sm:col-span-2")}>
                <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  {fieldLabel(key, t)}
                </dt>
                <dd
                  className={cn(
                    "mt-0.5 break-words",
                    struck && key !== "reason" && "text-muted-foreground line-through",
                  )}
                >
                  {before !== undefined && (
                    <>
                      <span className="text-muted-foreground line-through">
                        {formatValue(key, before, t)}
                      </span>
                      <span className="mx-1.5 text-muted-foreground">→</span>
                    </>
                  )}
                  {formatValue(key, value, t)}
                </dd>
              </div>
            ))}
          </dl>
        )
      )}

      {item.candidateMatchesJson.length > 0 && (
        <p className="mt-2.5 text-xs text-warning-strong">
          {t("aiAnalysis.changes.matches")}:{" "}
          {item.candidateMatchesJson.map((candidate) => candidate.label).join(", ")}
        </p>
      )}
      {item.warningsJson.map((warning) => (
        <p key={warning} className="mt-2 flex gap-1.5 text-xs text-warning-strong">
          <AlertTriangle className="mt-0.5 size-3 shrink-0" /> {warning}
        </p>
      ))}
      {item.errorsJson.map((error) => (
        <p key={error} className="mt-2 flex gap-1.5 text-xs text-destructive">
          <X className="mt-0.5 size-3 shrink-0" /> {error}
        </p>
      ))}
    </div>
  );
}

function ItemEditor(props: {
  item: Item;
  inputs: DraftFieldInput[];
  onCancel: () => void;
  onApply: (patch: Record<string, unknown>) => Promise<void>;
  t: T;
}) {
  const { t } = props;
  const [values, setValues] = React.useState<Record<string, unknown>>(() =>
    Object.fromEntries(props.inputs.map((input) => [input.key, props.item.payloadJson[input.key]])),
  );
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const set = (key: string, value: unknown) =>
    setValues((current) => ({ ...current, [key]: value }));

  const apply = async () => {
    setBusy(true);
    setError(null);
    try {
      await props.onApply(values);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="mt-3 animate-fade-in"
      onSubmit={(event) => {
        event.preventDefault();
        void apply();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          props.onCancel();
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {props.inputs.map((input) => (
          <label
            key={input.key}
            className={cn(
              "block min-w-0",
              input.type === "text" && input.multiline && "sm:col-span-2",
            )}
          >
            <span className="mb-1 block text-xs text-muted-foreground">
              {fieldLabel(input.key, t)}
              {unitOf(input.key) && ` (${t(`aiAnalysis.changes.unit.${unitOf(input.key)}`)})`}
            </span>
            <FieldInput
              input={input}
              value={values[input.key]}
              onChange={(v) => set(input.key, v)}
              t={t}
            />
          </label>
        ))}
      </div>
      {error && (
        <p className="mt-2 flex gap-1.5 text-xs text-destructive" role="alert">
          <X className="mt-0.5 size-3 shrink-0" />
          {t("aiAnalysis.changes.editFailed")}: {error}
        </p>
      )}
      <div className="mt-3 flex items-center gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {t("aiAnalysis.changes.editDone")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={props.onCancel} disabled={busy}>
          {t("aiAnalysis.changes.editCancel")}
        </Button>
        <span className="ml-auto hidden text-xs text-muted-foreground sm:block">
          {t("aiAnalysis.changes.editHint")}
        </span>
      </div>
    </form>
  );
}

function FieldInput(props: {
  input: DraftFieldInput;
  value: unknown;
  onChange: (value: unknown) => void;
  t: T;
}) {
  const { input, value, onChange, t } = props;
  const text = value == null ? "" : String(value);
  switch (input.type) {
    case "number":
      return (
        <Input
          type="number"
          inputMode="decimal"
          step="any"
          value={text}
          onChange={(event) =>
            onChange(
              event.target.value === "" ? null : Number(event.target.value.replace(",", ".")),
            )
          }
        />
      );
    case "date":
      return (
        <DateInput
          value={text}
          onChange={(next) => onChange(next || null)}
          clearable
          className="w-full"
        />
      );
    case "time":
      return (
        <Input
          type="time"
          value={text}
          onChange={(event) => onChange(event.target.value || null)}
        />
      );
    case "boolean":
      return (
        <div className="flex h-9 items-center">
          <Switch checked={value === true} onChange={(next: boolean) => onChange(next)} />
        </div>
      );
    case "enum":
      return (
        <SelectMenu
          value={text || null}
          onChange={onChange}
          options={input.options.map((option) => ({ value: option, label: enumLabel(option, t) }))}
        />
      );
    case "list":
      return (
        <Input
          value={Array.isArray(value) ? value.join(", ") : text}
          placeholder={t("aiAnalysis.changes.listHint")}
          onChange={(event) =>
            onChange(
              event.target.value
                .split(",")
                .map((part) => part.trim())
                .filter(Boolean),
            )
          }
        />
      );
    case "text":
      return input.multiline ? (
        <Textarea
          rows={3}
          className="min-h-0"
          value={text}
          onChange={(event) => onChange(event.target.value || null)}
        />
      ) : (
        <Input value={text} onChange={(event) => onChange(event.target.value || null)} />
      );
  }
}

/** A new record offers every field of its kind; an edit offers the fields it changes. */
function editInputs(item: Item): DraftFieldInput[] {
  const all = editableDraftFields(item.payloadJson);
  if (item.operation === "create") return all;
  return all.filter((input) => item.payloadJson[input.key] !== undefined);
}

const HIDDEN_FIELDS = new Set([
  "kind",
  "entityType",
  "reason",
  "assertionType",
  "draftRef",
  "visitDraftRef",
  "prescribedAtVisitRef",
  "medicationId",
  "diagnosisId",
  "allergyId",
  "visitId",
  "panelId",
  "profileId",
]);

const ROW_KEYS: Record<string, string> = { medicationType: "type", doseNumber: "dose" };

function itemFields(item: Item) {
  const visible = (key: string) =>
    !HIDDEN_FIELDS.has(key) && !/Id$/.test(key) && key !== "id" && key !== "createdAt";
  if (item.operation === "delete") {
    const before = item.beforeJson ?? {};
    return [
      ...Object.entries(before)
        .filter(([key, value]) => visible(key) && hasValue(value))
        .slice(0, 8)
        .map(([key, value]) => ({ key, value, before: undefined as unknown })),
      ...(typeof item.payloadJson.reason === "string"
        ? [{ key: "reason", value: item.payloadJson.reason as unknown, before: undefined }]
        : []),
    ];
  }
  const before = item.operation === "update" ? item.beforeJson : null;
  return Object.entries(item.payloadJson)
    .filter(([key, value]) => visible(key) && (before ? value !== undefined : hasValue(value)))
    .map(([key, value]) => ({
      key,
      value,
      before: before && (ROW_KEYS[key] ?? key) in before ? before[ROW_KEYS[key] ?? key] : undefined,
    }));
}

function hasValue(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "string") return value.trim() !== "";
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value as object).length > 0;
  return true;
}

function isLongValue(key: string, value: unknown): boolean {
  return typeof value === "string" && (value.length > 48 || /notes|text|description/i.test(key));
}

const UNITS: Record<string, string> = {
  weightKg: "kg",
  heightCm: "cm",
  systolic: "mmHg",
  diastolic: "mmHg",
  heartRateBpm: "bpm",
  restingHeartRate: "bpm",
};

function unitOf(key: string): string | undefined {
  return UNITS[key];
}

function fieldLabel(key: string, t: T): string {
  const dictKey = `aiAnalysis.changes.field.${key}`;
  const translated = t(dictKey);
  if (translated !== dictKey) return translated;
  return key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (value) => value.toUpperCase());
}

function enumLabel(value: string, t: T): string {
  const dictKey = `aiAnalysis.changes.value.${value}`;
  const translated = t(dictKey);
  if (translated !== dictKey) return translated;
  return value.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

function formatValue(key: string, value: unknown, t: T): string {
  if (!hasValue(value)) return "—";
  if (typeof value === "boolean")
    return value ? t("aiAnalysis.changes.yes") : t("aiAnalysis.changes.no");
  if (Array.isArray(value)) return value.join(", ");
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => hasValue(v))
      .map(([k, v]) => `${fieldLabel(k, t)}: ${formatValue(k, v, t)}`)
      .join(" · ");
  }
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value);
  const unit = unitOf(key);
  if (unit) return `${value} ${t(`aiAnalysis.changes.unit.${unit}`)}`;
  if (
    typeof value === "string" &&
    /^[a-z]+(_[a-z]+)*$/.test(value) &&
    /status|type|severity|category|sex|precision|level|side|quality/i.test(key)
  )
    return enumLabel(value, t);
  return String(value);
}

function recordHref(entityType: string, entityId: number): string {
  if (entityType === "medication") return `/medications/${entityId}`;
  if (entityType === "diagnosis") return `/diagnoses/${entityId}`;
  if (entityType === "allergy") return "/allergies";
  if (entityType === "visit") return `/visits/${entityId}`;
  if (entityType === "imaging") return `/imaging/${entityId}`;
  if (entityType === "vaccine") return "/vaccines";
  if (entityType === "profile") return "/settings";
  if (entityType === "retest_schedule") return "/notifications";
  if (entityType === "health_note") return "/notes";
  if (["symptom", "weight", "blood_pressure", "lifestyle"].includes(entityType)) return "/journal";
  return "/timeline";
}
