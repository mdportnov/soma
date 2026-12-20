import * as React from "react";
import { useApp } from "@/app/AppContext";
import { useI18n } from "@/lib/i18n";
import {
  createBpEntry,
  createWeightEntry,
  deleteBpEntry,
  deleteWeightEntry,
  getProfile,
  listAllergies,
  listSymptomNames,
  listWeightLog,
} from "@/db/repos";
import type { Allergy } from "@/db/schema";
import type { ParsedEntry, QuickKind } from "@/lib/quick-entry";
import { weightHint } from "@/lib/vitals-input";
import { kgToLb } from "@/lib/units";
import { todayISO } from "@/lib/utils";
import { useToast } from "@/components/app/Toast";
import { BpForm, SymptomForm, WeightForm } from "@/pages/Journal";
import { MedicationForm } from "@/pages/Medications";
import { DiagnosisForm } from "@/pages/Diagnoses";

/** Fired after anything is written outside the page showing it, so lists refresh. */
export const DATA_CHANGED_EVENT = "soma:data-changed";

export function notifyDataChanged(): void {
  window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
}

/** Re-run `fn` whenever a quick entry (or its undo) changes data. */
export function useDataChanged(fn: () => void): void {
  const ref = React.useRef(fn);
  React.useEffect(() => {
    ref.current = fn;
  });
  React.useEffect(() => {
    const on = () => ref.current();
    window.addEventListener(DATA_CHANGED_EVENT, on);
    return () => window.removeEventListener(DATA_CHANGED_EVENT, on);
  }, []);
}

type Prefill =
  | { kind: "weight"; kg: number }
  | { kind: "bp"; systolic: number; diastolic: number; pulse: number | null };

type QuickEntryValue = {
  /** Open the form for `kind` over whatever page is showing. */
  open: (kind: QuickKind) => void;
  /** Save a reading typed into ⌘K; a likely typo opens the form instead. */
  save: (entry: ParsedEntry) => Promise<void>;
  /** Text describing `entry` for the palette row. */
  describe: (entry: ParsedEntry) => string;
};

const QuickEntryContext = React.createContext<QuickEntryValue | null>(null);

export function useQuickEntry(): QuickEntryValue {
  const ctx = React.useContext(QuickEntryContext);
  if (!ctx) throw new Error("useQuickEntry must be used inside QuickEntryProvider");
  return ctx;
}

/**
 * One home for the everyday entry forms, so the dashboard, ⌘K and the
 * single-key shortcuts all open the same dialog and every list on screen
 * refreshes afterwards.
 */
export function QuickEntryProvider({ children }: { children: React.ReactNode }) {
  const { profileId } = useApp();
  const { t } = useI18n();
  const toast = useToast();
  const [kind, setKind] = React.useState<QuickKind | null>(null);
  const [prefill, setPrefill] = React.useState<Prefill | null>(null);
  const [imperial, setImperial] = React.useState(false);
  const [symptomNames, setSymptomNames] = React.useState<string[]>([]);
  const [allergies, setAllergies] = React.useState<Allergy[]>([]);

  React.useEffect(() => {
    void getProfile(profileId).then((p) => setImperial(p?.unitSystem === "imperial"));
  }, [profileId, kind]);

  const open = React.useCallback(
    (k: QuickKind) => {
      setPrefill(null);
      setKind(k);
      if (k === "symptom") void listSymptomNames(profileId).then(setSymptomNames);
      if (k === "medication") void listAllergies(profileId).then(setAllergies);
    },
    [profileId],
  );

  const close = () => setKind(null);
  const saved = () => {
    setKind(null);
    notifyDataChanged();
  };

  const weightText = React.useCallback(
    (kg: number) =>
      `${(imperial ? kgToLb(kg) : kg).toFixed(1)} ${imperial ? "lb" : t("common.kg")}`,
    [imperial, t],
  );

  const describe = React.useCallback(
    (e: ParsedEntry) =>
      e.kind === "weight"
        ? t("quickEntry.saveWeight", { value: weightText(e.kg) })
        : t("quickEntry.saveBp", {
            value: `${e.systolic}/${e.diastolic}${e.pulse != null ? ` · ${e.pulse}` : ""}`,
          }),
    [t, weightText],
  );

  const save = React.useCallback(
    async (e: ParsedEntry) => {
      const date = todayISO();
      if (e.kind === "weight") {
        const rows = await listWeightLog(profileId);
        const last = rows.reduce<(typeof rows)[number] | null>(
          (a, r) => (!a || r.date > a.date ? r : a),
          null,
        );
        if (weightHint(e.kg, date, last && { kg: last.weightKg, date: last.date }, imperial)) {
          setPrefill({ kind: "weight", kg: e.kg });
          setKind("weight");
          return;
        }
        const id = await createWeightEntry({ profileId, date, weightKg: e.kg, notes: null });
        notifyDataChanged();
        toast.showUndo(t("quickEntry.savedWeight", { value: weightText(e.kg) }), async () => {
          await deleteWeightEntry(id);
          notifyDataChanged();
        });
        return;
      }
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const id = await createBpEntry({
        profileId,
        date,
        time,
        systolic: e.systolic,
        diastolic: e.diastolic,
        heartRateBpm: e.pulse,
        position: null,
        armSide: null,
        notes: null,
      });
      notifyDataChanged();
      toast.showUndo(
        t("quickEntry.savedBp", { value: `${e.systolic}/${e.diastolic}` }),
        async () => {
          await deleteBpEntry(id);
          notifyDataChanged();
        },
      );
    },
    [profileId, imperial, toast, t, weightText],
  );

  const value = React.useMemo(() => ({ open, save, describe }), [open, save, describe]);

  return (
    <QuickEntryContext.Provider value={value}>
      {children}
      <WeightForm
        open={kind === "weight"}
        editing={null}
        profileId={profileId}
        unitLabel={imperial ? "lb" : "kg"}
        imperial={imperial}
        prefill={prefill?.kind === "weight" ? prefill.kg : undefined}
        onClose={close}
        onSaved={saved}
      />
      <BpForm
        open={kind === "bp"}
        editing={null}
        profileId={profileId}
        prefill={prefill?.kind === "bp" ? prefill : undefined}
        onClose={close}
        onSaved={saved}
      />
      <SymptomForm
        open={kind === "symptom"}
        editing={null}
        profileId={profileId}
        names={symptomNames}
        onClose={close}
        onSaved={saved}
      />
      <DiagnosisForm
        open={kind === "illness"}
        editing={null}
        profileId={profileId}
        defaultKind="episode"
        onClose={close}
        onSaved={saved}
      />
      <MedicationForm
        open={kind === "medication"}
        editing={null}
        allergies={allergies}
        profileId={profileId}
        onClose={close}
        onSaved={(name, wasEdit) => {
          saved();
          toast.show(t(wasEdit ? "toasts.updated" : "toasts.added", { name }));
        }}
      />
    </QuickEntryContext.Provider>
  );
}
