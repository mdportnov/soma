import * as React from "react";
import { AlertTriangle, CalendarDays, Check, HeartPulse, Scale, Stethoscope } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  createBpEntry,
  createSymptomEntry,
  createWeightEntry,
  deleteBpEntry,
  deleteSymptomEntry,
  deleteWeightEntry,
  updateWeightEntry,
} from "@/db/repos";
import type { BpLog, SymptomLog, WeightLog } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { useToast } from "@/components/app/Toast";
import { useI18n } from "@/lib/i18n";
import { cn, formatDate, formatValue, todayISO } from "@/lib/utils";
import { kgToLb, type UnitSystem } from "@/lib/units";
import { bpStage, bpStageColor } from "@/lib/vitals";
import {
  canonicalSymptomName,
  checkBp,
  checkWeight,
  daysBetween,
  isLowBp,
  nowHHMM,
  recentSymptomNames,
  splitBpText,
  VITAL_LIMITS,
  weightHint,
  type BpIssues,
  type InputIssue,
} from "@/lib/vitals-input";

type Tab = "weight" | "bp" | "symptoms";

type Props = {
  profileId: number;
  unitSystem: UnitSystem;
  weight: WeightLog[];
  bp: BpLog[];
  symptoms: SymptomLog[];
  onChanged: () => unknown;
  onMore: (tab: Tab) => void;
};

/**
 * One-step logging for the Journal: each card takes a reading with today's
 * date (and the current time where it matters) and saves on Enter. Probable
 * typos — the other unit system, a jump no body makes, swapped pressure
 * values — are questioned before saving instead of being stored silently.
 */
export function QuickLog(props: Props) {
  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <WeightCard {...props} />
      <BpCard {...props} />
      <SymptomCard {...props} />
    </div>
  );
}

function Card({
  icon: Icon,
  title,
  meta,
  children,
  footer,
}: {
  icon: LucideIcon;
  title: string;
  meta?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col rounded-xl border bg-card p-4">
      <header className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <Icon className="size-4 text-muted-foreground" />
          {title}
        </h3>
        {meta && <span className="truncate text-xs text-muted-foreground">{meta}</span>}
      </header>
      <div className="flex flex-1 flex-col gap-2">{children}</div>
      {footer && <div className="mt-3 flex items-center justify-between gap-2">{footer}</div>}
    </section>
  );
}

function useRelativeDay() {
  const { t, lang } = useI18n();
  return React.useCallback(
    (iso: string) => {
      const days = daysBetween(iso, todayISO());
      if (days === 0) return t("journal.quick.today");
      if (days > 0 && days < 31) {
        return new Intl.RelativeTimeFormat(lang, { numeric: "auto" }).format(-days, "day");
      }
      return formatDate(iso);
    },
    [t, lang],
  );
}

/** "Today ▾" that opens a date (and, for timed entries, time) picker in place. */
function WhenPicker({
  date,
  onDate,
  time,
  onTime,
}: {
  date: string;
  onDate: (date: string) => void;
  time?: string;
  onTime?: (time: string) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const today = date === todayISO();
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        title={t("journal.quick.changeDate")}
      >
        <CalendarDays className="size-3.5" />
        {today
          ? onTime && !time
            ? t("journal.quick.now")
            : t("journal.quick.today")
          : formatDate(date)}
        {time ? `, ${time}` : ""}
      </button>
    );
  }
  return (
    <div className="flex items-center gap-1.5">
      <DateInput
        value={date}
        onChange={(v) => onDate(v || todayISO())}
        disableFuture
        className="h-8 w-36 text-xs"
      />
      {onTime && (
        <input
          type="time"
          value={time ?? ""}
          onChange={(e) => onTime(e.target.value)}
          aria-label={t("journal.quick.time")}
          className="h-8 rounded-md border border-input bg-card px-2 text-xs"
        />
      )}
    </div>
  );
}

function Problem({
  children,
  tone = "warn",
}: {
  children: React.ReactNode;
  tone?: "warn" | "error";
}) {
  return (
    <p
      role={tone === "error" ? "alert" : undefined}
      className={cn(
        "text-xs",
        tone === "error" ? "text-destructive" : "text-amber-700 dark:text-amber-500",
      )}
    >
      {children}
    </p>
  );
}

// ── Weight ───────────────────────────────────────────────────────────────────

type WeightConfirm = { messages: string[]; sameDay: WeightLog | null; kg: number };

function WeightCard({ profileId, unitSystem, weight, onChanged, onMore }: Props) {
  const { t } = useI18n();
  const toast = useToast();
  const relDay = useRelativeDay();
  const imperial = unitSystem === "imperial";
  const unit = imperial ? "lb" : "kg";
  const shown = (kg: number) => formatValue(imperial ? kgToLb(kg) : kg, 1);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const [text, setText] = React.useState("");
  const [date, setDate] = React.useState(todayISO);
  const [error, setError] = React.useState<string | null>(null);
  const [confirm, setConfirm] = React.useState<WeightConfirm | null>(null);
  const [saving, setSaving] = React.useState(false);

  const sorted = React.useMemo(
    () => [...weight].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    [weight],
  );
  const latest = sorted[0] ?? null;
  const before = sorted.find((w) => w.date <= date) ?? null;

  const reset = () => {
    setText("");
    setError(null);
    setConfirm(null);
    setDate(todayISO());
  };

  const issueText = (issue: InputIssue | "empty", min: number, max: number) =>
    issue === "invalid"
      ? t("journal.quick.weightInvalid")
      : t("journal.quick.range", { min: String(min), max: String(max), unit });

  const commit = async (kg: number, replace: WeightLog | null) => {
    setSaving(true);
    try {
      if (replace) {
        const previous = { weightKg: replace.weightKg, notes: replace.notes };
        await updateWeightEntry(replace.id, { weightKg: kg });
        toast.showUndo(
          t("journal.quick.weightReplaced", { value: `${shown(kg)} ${unit}` }),
          () => void Promise.resolve(updateWeightEntry(replace.id, previous)).then(onChanged),
        );
      } else {
        const id = await createWeightEntry({ profileId, date, weightKg: kg, notes: null });
        toast.showUndo(
          t("journal.quick.weightSaved", { value: `${shown(kg)} ${unit}` }),
          () => void Promise.resolve(deleteWeightEntry(id)).then(onChanged),
        );
      }
      reset();
      await onChanged();
      inputRef.current?.focus();
    } catch (e) {
      console.error(e);
      toast.error(t("journal.quick.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const submit = () => {
    const check = checkWeight(text, imperial);
    if (!check.ok) {
      setError(check.issue === "empty" ? null : issueText(check.issue, check.min, check.max));
      inputRef.current?.focus();
      return;
    }
    const messages: string[] = [];
    const hint = weightHint(
      check.kg,
      date,
      before && { kg: before.weightKg, date: before.date },
      imperial,
    );
    if (hint?.kind === "otherUnit") {
      messages.push(t("journal.quick.weightOtherUnit", { unit, other: imperial ? "kg" : "lb" }));
    } else if (hint?.kind === "jump") {
      const delta = imperial ? kgToLb(hint.deltaKg) : hint.deltaKg;
      messages.push(
        t("journal.quick.weightJump", {
          delta: `${delta > 0 ? "+" : "−"}${formatValue(Math.abs(delta), 1)} ${unit}`,
          when: relDay(before!.date),
        }),
      );
    }
    const sameDay = weight.filter((w) => w.date === date).sort((a, b) => b.id - a.id)[0] ?? null;
    if (sameDay) {
      messages.push(
        t("journal.quick.weightSameDay", { value: `${shown(sameDay.weightKg)} ${unit}` }),
      );
    }
    if (messages.length) {
      setConfirm({ messages, sameDay, kg: check.kg });
      return;
    }
    void commit(check.kg, null);
  };

  return (
    <Card
      icon={Scale}
      title={t("journal.tabs.weight")}
      meta={
        latest
          ? t("journal.quick.last", {
              value: `${shown(latest.weightKg)} ${unit}`,
              when: relDay(latest.date),
            })
          : t("journal.quick.firstEntry")
      }
      footer={
        <>
          <WhenPicker
            date={date}
            onDate={(d) => {
              setDate(d);
              setConfirm(null);
            }}
          />
          <Button
            variant="link"
            size="sm"
            className="h-auto px-0 text-xs"
            onClick={() => onMore("weight")}
          >
            {t("journal.quick.more")}
          </Button>
        </>
      }
    >
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (confirm) return;
          submit();
        }}
      >
        <div className="relative flex-1">
          <input
            ref={inputRef}
            value={text}
            inputMode="decimal"
            autoComplete="off"
            placeholder={latest ? shown(latest.weightKg) : imperial ? "160" : "72,5"}
            aria-label={t("journal.tabs.weight")}
            aria-invalid={!!error}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
              setConfirm(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") reset();
            }}
            className={cn(
              "h-10 w-full rounded-md border border-input bg-background pl-3 pr-10 text-lg font-medium tabular-nums placeholder:text-muted-foreground/50",
              error && "border-destructive",
            )}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
            {unit}
          </span>
        </div>
        <Button type="submit" className="h-10" disabled={saving || !text.trim() || !!confirm}>
          {t("journal.quick.save")}
        </Button>
      </form>
      {error && <Problem tone="error">{error}</Problem>}
      {confirm && (
        <div className="space-y-2 rounded-lg border border-amber-300/60 bg-amber-50 p-2.5 dark:border-amber-500/30 dark:bg-amber-500/10">
          {confirm.messages.map((m) => (
            <Problem key={m}>{m}</Problem>
          ))}
          <div className="flex flex-wrap gap-1.5">
            {confirm.sameDay ? (
              <>
                <Button
                  size="sm"
                  disabled={saving}
                  onClick={() => void commit(confirm.kg, confirm.sameDay)}
                >
                  {t("journal.quick.replace")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={saving}
                  onClick={() => void commit(confirm.kg, null)}
                >
                  {t("journal.quick.keepBoth")}
                </Button>
              </>
            ) : (
              <Button size="sm" disabled={saving} onClick={() => void commit(confirm.kg, null)}>
                {t("journal.quick.saveAnyway")}
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setConfirm(null);
                inputRef.current?.focus();
              }}
            >
              {t("journal.quick.fix")}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

// ── Blood pressure ───────────────────────────────────────────────────────────

function BpCard({ profileId, bp, onChanged, onMore }: Props) {
  const { t } = useI18n();
  const toast = useToast();
  const relDay = useRelativeDay();
  const sysRef = React.useRef<HTMLInputElement>(null);
  const diaRef = React.useRef<HTMLInputElement>(null);
  const pulseRef = React.useRef<HTMLInputElement>(null);

  const [sys, setSys] = React.useState("");
  const [dia, setDia] = React.useState("");
  const [pulse, setPulse] = React.useState("");
  const [date, setDate] = React.useState(todayISO);
  const [time, setTime] = React.useState("");
  const [showIssues, setShowIssues] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [crisis, setCrisis] = React.useState<string | null>(null);

  const latest = bp[0] ?? null;
  const check = checkBp(sys, dia, pulse);
  const stage = check.ok
    ? isLowBp(check.systolic, check.diastolic)
      ? "low"
      : bpStage(check.systolic, check.diastolic)
    : null;

  const fill = (raw: string, field: "sys" | "dia" | "pulse") => {
    const whole = splitBpText(raw);
    if (whole) {
      setSys(whole.systolic);
      setDia(whole.diastolic);
      setPulse(whole.pulse);
      pulseRef.current?.focus();
      return;
    }
    const digits = raw.replace(/[^\d]/g, "").slice(0, 3);
    if (field === "sys") {
      setSys(digits);
      if (digits.length === 3) diaRef.current?.focus();
    } else if (field === "dia") {
      setDia(digits);
      if (digits.length === 3) pulseRef.current?.focus();
    } else setPulse(digits);
    setShowIssues(false);
  };

  const onFieldKey = (e: React.KeyboardEvent<HTMLInputElement>, at: "sys" | "dia" | "pulse") => {
    const order = [sysRef, diaRef, pulseRef];
    const index = ["sys", "dia", "pulse"].indexOf(at);
    if ((e.key === "/" || e.key === " ") && index < 2) {
      e.preventDefault();
      order[index + 1].current?.focus();
    } else if (e.key === "Backspace" && !e.currentTarget.value && index > 0) {
      e.preventDefault();
      order[index - 1].current?.focus();
    } else if (e.key === "Escape") {
      setSys("");
      setDia("");
      setPulse("");
      setShowIssues(false);
      sysRef.current?.focus();
    }
  };

  const issueText = (issues: BpIssues): string[] => {
    const out: string[] = [];
    const range = (
      issue: InputIssue | undefined,
      label: string,
      [min, max]: readonly [number, number],
    ) => {
      if (!issue) return;
      out.push(
        issue === "invalid"
          ? t("journal.quick.bpWhole", { field: label })
          : t("journal.quick.bpRange", { field: label, min: String(min), max: String(max) }),
      );
    };
    range(issues.systolic, t("bp.fields.systolic"), VITAL_LIMITS.systolic);
    range(issues.diastolic, t("bp.fields.diastolic"), VITAL_LIMITS.diastolic);
    range(issues.pulse, t("bp.fields.heartRate"), VITAL_LIMITS.pulse);
    if (issues.order) out.push(t("common.validation.bpOrder"));
    return out;
  };

  const submit = async () => {
    if (!check.ok) {
      setShowIssues(true);
      (check.complete ? sysRef : sys ? diaRef : sysRef).current?.focus();
      return;
    }
    setSaving(true);
    try {
      const id = await createBpEntry({
        profileId,
        date,
        time: time || (date === todayISO() ? nowHHMM() : null),
        systolic: check.systolic,
        diastolic: check.diastolic,
        heartRateBpm: check.pulse,
        position: null,
        armSide: null,
        notes: null,
      });
      const value = `${check.systolic}/${check.diastolic}`;
      toast.showUndo(
        t("journal.quick.bpSaved", { value }),
        () => void Promise.resolve(deleteBpEntry(id)).then(onChanged),
      );
      setCrisis(stage === "crisis" ? value : null);
      setSys("");
      setDia("");
      setPulse("");
      setTime("");
      setDate(todayISO());
      setShowIssues(false);
      await onChanged();
      sysRef.current?.focus();
    } catch (e) {
      console.error(e);
      toast.error(t("journal.quick.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const issues = !check.ok && (showIssues || check.issues.order) ? issueText(check.issues) : [];
  const field =
    "h-10 w-full rounded-md border border-input bg-background px-2 text-center text-lg font-medium tabular-nums placeholder:text-muted-foreground/40";

  return (
    <Card
      icon={HeartPulse}
      title={t("journal.tabs.bp")}
      meta={
        latest
          ? t("journal.quick.last", {
              value: `${latest.systolic}/${latest.diastolic}`,
              when: relDay(latest.date),
            })
          : t("journal.quick.firstEntry")
      }
      footer={
        <>
          <WhenPicker date={date} onDate={setDate} time={time} onTime={setTime} />
          <Button
            variant="link"
            size="sm"
            className="h-auto px-0 text-xs"
            onClick={() => onMore("bp")}
          >
            {t("journal.quick.more")}
          </Button>
        </>
      }
    >
      <form
        className="flex items-center gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          ref={sysRef}
          value={sys}
          inputMode="numeric"
          autoComplete="off"
          placeholder="120"
          aria-label={t("bp.fields.systolic")}
          aria-invalid={
            showIssues && !!(!check.ok && (check.issues.systolic || check.issues.order))
          }
          onChange={(e) => fill(e.target.value, "sys")}
          onPaste={(e) => {
            const whole = splitBpText(e.clipboardData.getData("text"));
            if (whole) {
              e.preventDefault();
              fill(e.clipboardData.getData("text"), "sys");
            }
          }}
          onKeyDown={(e) => onFieldKey(e, "sys")}
          className={field}
        />
        <span className="text-lg text-muted-foreground">/</span>
        <input
          ref={diaRef}
          value={dia}
          inputMode="numeric"
          autoComplete="off"
          placeholder="80"
          aria-label={t("bp.fields.diastolic")}
          onChange={(e) => fill(e.target.value, "dia")}
          onKeyDown={(e) => onFieldKey(e, "dia")}
          className={field}
        />
        <input
          ref={pulseRef}
          value={pulse}
          inputMode="numeric"
          autoComplete="off"
          placeholder={t("journal.quick.pulse")}
          aria-label={t("bp.fields.heartRate")}
          onChange={(e) => fill(e.target.value, "pulse")}
          onKeyDown={(e) => onFieldKey(e, "pulse")}
          className={cn(field, "w-[4.5rem] shrink-0 text-sm placeholder:text-xs")}
        />
        <Button type="submit" className="h-10" disabled={saving || !sys || !dia}>
          {t("journal.quick.save")}
        </Button>
      </form>
      {stage ? (
        <p className="inline-flex items-center gap-1.5 text-xs">
          <span
            className="size-2 rounded-full"
            style={{
              backgroundColor:
                stage === "low"
                  ? "#2563eb"
                  : bpStageColor(check.ok ? check.systolic : 0, check.ok ? check.diastolic : 0),
            }}
          />
          {t(`journal.quick.stage.${stage}`)}
        </p>
      ) : issues.length ? (
        issues.map((m) => (
          <Problem key={m} tone="error">
            {m}
          </Problem>
        ))
      ) : (
        <p className="text-xs text-muted-foreground">{t("journal.quick.bpHint")}</p>
      )}
      {crisis && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/5 p-2.5 text-xs"
        >
          <p className="flex items-center gap-1.5 font-semibold text-destructive">
            <AlertTriangle className="size-3.5" />
            {t("journal.quick.crisisTitle", { value: crisis })}
          </p>
          <p className="mt-1 text-foreground/80">{t("journal.quick.crisisBody")}</p>
          <div className="mt-2 flex gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setCrisis(null);
                sysRef.current?.focus();
              }}
            >
              {t("journal.quick.measureAgain")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setCrisis(null)}>
              {t("common.close")}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

// ── Symptoms ─────────────────────────────────────────────────────────────────

function severityTone(n: number): string {
  if (n >= 7) return "bg-red-600 text-white border-red-600";
  if (n >= 4) return "bg-amber-500 text-white border-amber-500";
  return "bg-emerald-600 text-white border-emerald-600";
}

function SymptomCard({ profileId, symptoms, onChanged, onMore }: Props) {
  const { t } = useI18n();
  const toast = useToast();
  const relDay = useRelativeDay();
  const inputRef = React.useRef<HTMLInputElement>(null);

  const [name, setName] = React.useState("");
  const [severity, setSeverity] = React.useState<number | null>(null);
  const [date, setDate] = React.useState(todayISO);
  const [time, setTime] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [needSeverity, setNeedSeverity] = React.useState(false);

  const known = React.useMemo(() => recentSymptomNames(symptoms, Infinity), [symptoms]);
  const query = name.trim().toLowerCase();
  const suggestions = query
    ? known.filter((k) => k.toLowerCase().includes(query) && k.toLowerCase() !== query).slice(0, 5)
    : known.slice(0, 5);
  const finalName = canonicalSymptomName(name, known);
  const earlier = finalName
    ? symptoms.find(
        (s) => s.date === date && s.symptomName.toLowerCase() === finalName.toLowerCase(),
      )
    : undefined;
  const latest = symptoms[0] ?? null;

  const submit = async () => {
    if (!finalName) {
      inputRef.current?.focus();
      return;
    }
    if (severity == null) {
      setNeedSeverity(true);
      return;
    }
    setSaving(true);
    try {
      const id = await createSymptomEntry({
        profileId,
        symptomName: finalName,
        date,
        time: time || (date === todayISO() ? nowHHMM() : null),
        severity,
        notes: null,
      });
      toast.showUndo(
        t("journal.quick.symptomSaved", { name: finalName, severity: String(severity) }),
        () => void Promise.resolve(deleteSymptomEntry(id)).then(onChanged),
      );
      setName("");
      setSeverity(null);
      setTime("");
      setDate(todayISO());
      setNeedSeverity(false);
      await onChanged();
      inputRef.current?.focus();
    } catch (e) {
      console.error(e);
      toast.error(t("journal.quick.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      icon={Stethoscope}
      title={t("journal.tabs.symptoms")}
      meta={
        latest
          ? t("journal.quick.last", {
              value: `${latest.symptomName} ${latest.severity}/10`,
              when: relDay(latest.date),
            })
          : t("journal.quick.firstEntry")
      }
      footer={
        <>
          <WhenPicker date={date} onDate={setDate} time={time} onTime={setTime} />
          <Button
            variant="link"
            size="sm"
            className="h-auto px-0 text-xs"
            onClick={() => onMore("symptoms")}
          >
            {t("journal.quick.more")}
          </Button>
        </>
      }
    >
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          ref={inputRef}
          value={name}
          autoComplete="off"
          maxLength={80}
          placeholder={t("journal.quick.symptomPlaceholder")}
          aria-label={t("symptoms.fields.symptomName")}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setName("");
          }}
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground/60"
        />
        <Button type="submit" className="h-10" disabled={saving || !finalName}>
          {t("journal.quick.save")}
        </Button>
      </form>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setName(s);
                inputRef.current?.focus();
              }}
              className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
            >
              {s}
            </button>
          ))}
        </div>
      )}
      <div>
        <div
          role="radiogroup"
          aria-label={t("symptoms.fields.severity")}
          className="grid grid-cols-10 gap-0.5"
        >
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={severity === n}
              title={t(`symptomSeverity.${n}`)}
              onClick={() => {
                setSeverity(n);
                setNeedSeverity(false);
              }}
              className={cn(
                "h-7 rounded border text-xs tabular-nums transition-colors",
                severity === n ? severityTone(n) : "text-muted-foreground hover:bg-muted",
              )}
            >
              {n}
            </button>
          ))}
        </div>
        <p
          className={cn(
            "mt-1 text-xs",
            needSeverity ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {severity != null
            ? t(`symptomSeverity.${severity}`)
            : needSeverity
              ? t("journal.quick.pickSeverity")
              : t("journal.quick.severityHint")}
        </p>
      </div>
      {earlier && (
        <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Check className="size-3" />
          {t("journal.quick.symptomEarlier", { severity: String(earlier.severity) })}
        </p>
      )}
    </Card>
  );
}
