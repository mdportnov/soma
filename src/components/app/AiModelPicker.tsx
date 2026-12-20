import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageSquareText,
  RefreshCw,
  SquareArrowOutUpRight,
  Wrench,
} from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { ProviderEntry } from "@/ai";
import {
  buildModelChoices,
  fromRegistry,
  type CatalogModel,
  type ChoiceGroup,
  type ChoiceList,
  type ModelCaps,
  type ModelChoice,
} from "@/ai/models/catalog";
import { normalizeEndpoint } from "@/ai/models/endpoint";
import type { ModelCatalogState } from "@/hooks/useModelCatalog";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/app/Field";

type T = ReturnType<typeof useI18n>["t"];

/** Choices for a provider: live list when loaded, the built-in list otherwise. */
export function choicesFor(
  provider: ProviderEntry,
  live: CatalogModel[] | null,
  selectedId: string,
  selectedCaps: ModelCaps | null | undefined,
  showAll: boolean,
): ChoiceList {
  return buildModelChoices({
    providerId: provider.id,
    live,
    fallback: fromRegistry(provider.models, provider.pdf),
    selectedId,
    selectedCaps,
    showAll,
  });
}

function choiceHint(choice: ModelChoice, t: T): string | undefined {
  const m = choice.model;
  const notes: string[] = [];
  if (choice.missing) notes.push(t("settings.ai.hint.missing"));
  if (m.deprecated) notes.push(t("settings.ai.hint.deprecated"));
  if (m.loaded) notes.push(t("settings.ai.hint.loaded"));
  if (m.size) notes.push(m.size);
  if (m.inputPricePerM === 0) notes.push(t("settings.ai.hint.free"));
  else if (m.inputPricePerM != null) {
    notes.push(t("settings.ai.hint.price", { price: formatPrice(m.inputPricePerM) }));
  }
  if (m.kind === "chat" && m.caps.vision === true && m.caps.pdf === false) {
    notes.push(t("settings.ai.hint.photosOnly"));
  }
  return notes.length ? notes.join(" · ") : undefined;
}

function formatPrice(perM: number): string {
  return perM >= 10 ? perM.toFixed(0) : perM >= 1 ? perM.toFixed(2) : String(perM);
}

const GROUP_KEYS: Record<ChoiceGroup, string> = {
  current: "settings.ai.groups.current",
  recommended: "settings.ai.groups.recommended",
  documents: "settings.ai.groups.documents",
  textOnly: "settings.ai.groups.textOnly",
  unknown: "settings.ai.groups.unknown",
  other: "settings.ai.groups.other",
};

/** Combobox options with group headers and per-model notes. */
export function choiceOptions(list: ChoiceList, t: T): ComboboxOption[] {
  return list.choices.map((choice) => ({
    value: choice.model.id,
    label: choice.model.label,
    group: t(GROUP_KEYS[choice.group]),
    keywords: [choice.model.id],
    hint: choiceHint(choice, t),
  }));
}

function relativeTime(ms: number, lang: string): string {
  const minutes = Math.round((Date.now() - ms) / 60_000);
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  if (Math.abs(minutes) < 60) return rtf.format(-minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 48) return rtf.format(-hours, "hour");
  return rtf.format(-Math.round(hours / 24), "day");
}

type PickerProps = {
  provider: ProviderEntry;
  catalog: ModelCatalogState;
  endpoint: string | null;
  modelId: string;
  modelCaps: ModelCaps | null | undefined;
  onChange: (modelId: string, caps: ModelCaps) => void;
};

/**
 * Model picker: grouped live list, any id can be typed, non-chat models behind
 * a toggle, a status line that says where the list came from, and what the
 * chosen model can and can't do.
 */
export function AiModelPicker({
  provider,
  catalog,
  endpoint,
  modelId,
  modelCaps,
  onChange,
}: PickerProps) {
  const { t, lang } = useI18n();
  const [showAll, setShowAll] = React.useState(false);
  const list = React.useMemo(
    () => choicesFor(provider, catalog.live, modelId, modelCaps, showAll),
    [provider, catalog.live, modelId, modelCaps, showAll],
  );
  const options = React.useMemo(() => choiceOptions(list, t), [list, t]);
  const selected = list.choices.find((c) => c.model.id === modelId) ?? null;
  const local = provider.kind === "local";

  const pick = (id: string) => {
    const choice = list.choices.find((c) => c.model.id === id.trim());
    onChange(id.trim(), choice?.model.caps ?? { vision: null, pdf: null, tools: null });
  };

  const liveCount = catalog.live?.length ?? 0;
  const emptyLocal = local && catalog.live !== null && liveCount === 0 && !catalog.loading;

  return (
    <div className="grid gap-1.5">
      <Combobox
        value={modelId || null}
        onChange={pick}
        options={options}
        placeholder={emptyLocal ? t("settings.ai.noLocalModelsShort") : t("common.selectModel")}
        allowCustom
        aria-label={t("settings.ai.model")}
      />
      <div className="flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
        <CatalogStatus
          provider={provider}
          catalog={catalog}
          endpoint={endpoint}
          source={list.source}
          lang={lang}
        />
        <button
          type="button"
          onClick={catalog.refresh}
          disabled={catalog.loading || catalog.needsKey}
          className="inline-flex items-center gap-1 text-primary hover:underline disabled:pointer-events-none disabled:opacity-50"
        >
          <RefreshCw className={cn("size-3", catalog.loading && "animate-spin")} />
          {t("settings.ai.refreshList")}
        </button>
        {(list.hiddenCount > 0 || showAll) && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-primary hover:underline"
          >
            {showAll
              ? t("settings.ai.hideOther")
              : t("settings.ai.showAll", { count: String(list.hiddenCount) })}
          </button>
        )}
      </div>
      {selected && <SelectedModelNotes choice={selected} provider={provider} />}
    </div>
  );
}

function CatalogStatus({
  provider,
  catalog,
  endpoint,
  source,
  lang,
}: {
  provider: ProviderEntry;
  catalog: ModelCatalogState;
  endpoint: string | null;
  source: ChoiceList["source"];
  lang: string;
}) {
  const { t } = useI18n();
  if (catalog.loading) {
    return (
      <span className="inline-flex items-center gap-1">
        <Loader2 className="size-3 animate-spin" /> {t("settings.ai.listLoading")}
      </span>
    );
  }
  const error = catalog.error;
  if (error) {
    const reason =
      provider.kind === "local" && error.kind === "network" && error.status == null
        ? t("settings.ai.listUnreachable", { name: provider.label, url: endpoint ?? "" })
        : error.kind === "auth"
          ? provider.auth === "optional"
            ? t("settings.ai.listTokenNeeded", { name: provider.label })
            : t("settings.ai.listAuth")
          : error.kind === "network"
            ? t("settings.ai.listNetwork")
            : t("settings.ai.listFailed", { status: String(error.status ?? "—") });
    return (
      <span className="inline-flex items-start gap-1 text-warning-strong" title={error.message}>
        <AlertTriangle className="mt-px size-3 shrink-0" />
        {reason}{" "}
        {catalog.live
          ? t("settings.ai.showingCached")
          : provider.kind === "local"
            ? ""
            : t("settings.ai.showingBuiltIn")}
      </span>
    );
  }
  if (catalog.needsKey) return <span>{t("settings.ai.listNeedsKey")}</span>;
  if (catalog.awaitingRefresh) return <span>{t("settings.ai.listRefreshToLoad")}</span>;
  if (provider.kind === "local" && catalog.live?.length === 0) {
    return (
      <span className="text-warning-strong">
        {t(
          provider.id === "ollama" ? "settings.ai.noModelsOllama" : "settings.ai.noModelsLmStudio",
        )}
      </span>
    );
  }
  if (source === "live" && catalog.fetchedAt) {
    return (
      <span>
        {t("settings.ai.listUpdated", {
          count: String(catalog.live?.length ?? 0),
          time: relativeTime(catalog.fetchedAt, lang),
        })}
      </span>
    );
  }
  return <span>{t("settings.ai.listBuiltIn")}</span>;
}

function Note({
  icon,
  tone = "muted",
  children,
}: {
  icon: React.ReactNode;
  tone?: "muted" | "ok" | "warn";
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px]",
        tone === "ok" && "border-success/30 bg-success/10 text-success-strong",
        tone === "warn" && "border-warning/40 bg-warning/10 text-warning-strong",
        tone === "muted" && "bg-muted/60 text-muted-foreground",
      )}
    >
      {icon}
      {children}
    </span>
  );
}

/** What the selected model can do for Soma, and anything to watch out for. */
function SelectedModelNotes({
  choice,
  provider,
}: {
  choice: ModelChoice;
  provider: ProviderEntry;
}) {
  const { t } = useI18n();
  const { caps, kind, deprecated, retiresAt } = choice.model;
  const notes: React.ReactNode[] = [];

  if (kind === "other") {
    notes.push(
      <Note key="other" icon={<AlertTriangle className="size-3" />} tone="warn">
        {t("settings.ai.capNotChat")}
      </Note>,
    );
  } else if (caps.vision === true) {
    notes.push(
      <Note key="photos" icon={<ImageIcon className="size-3" />} tone="ok">
        {t("settings.ai.capPhotos")}
      </Note>,
    );
    notes.push(
      caps.pdf === false ? (
        <Note key="pdf" icon={<FileText className="size-3" />} tone="warn">
          {t("settings.ai.capNoPdf")}
        </Note>
      ) : caps.pdf === true ? (
        <Note key="pdf" icon={<FileText className="size-3" />} tone="ok">
          {t("settings.ai.capPdf")}
        </Note>
      ) : null,
    );
  } else if (caps.vision === false) {
    notes.push(
      <Note key="text" icon={<MessageSquareText className="size-3" />} tone="warn">
        {t("settings.ai.capTextOnly")}
      </Note>,
    );
  } else {
    notes.push(
      <Note key="unknown" icon={<AlertTriangle className="size-3" />}>
        {t("settings.ai.capUnknown")}
      </Note>,
    );
  }
  if (kind === "chat" && caps.tools === true) {
    notes.push(
      <Note key="tools" icon={<Wrench className="size-3" />} tone="ok">
        {t("settings.ai.capTools")}
      </Note>,
    );
  } else if (kind === "chat" && caps.tools === false) {
    notes.push(
      <Note key="tools" icon={<Wrench className="size-3" />} tone="warn">
        {t("settings.ai.capNoTools")}
      </Note>,
    );
  }

  const warnings: string[] = [];
  if (choice.missing) warnings.push(t("settings.ai.missingWarn", { provider: provider.label }));
  if (deprecated) {
    warnings.push(
      retiresAt
        ? t("settings.ai.retiresWarn", { date: retiresAt.slice(0, 10) })
        : t("settings.ai.deprecatedWarn"),
    );
  }

  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap gap-1.5">{notes}</div>
      {warnings.map((w) => (
        <p key={w} className="flex items-start gap-1.5 text-[11px] text-warning-strong">
          <AlertTriangle className="mt-px size-3 shrink-0" /> {w}
        </p>
      ))}
    </div>
  );
}

type EndpointProps = {
  provider: ProviderEntry;
  value: string;
  onCommit: (url: string | null) => void;
  catalog: ModelCatalogState;
};

/** Server address of a local runner, validated on blur / Enter. */
export function AiEndpointField({ provider, value, onCommit, catalog }: EndpointProps) {
  const { t } = useI18n();
  const fallback = provider.defaultBaseUrl ?? "";
  const [draft, setDraft] = React.useState(value);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setDraft(value);
    setError(null);
  }, [value, provider.id]);

  const commit = () => {
    const result = normalizeEndpoint(draft, fallback);
    if (!result.ok) {
      setError(
        result.reason === "notLocal"
          ? t("settings.ai.endpointNotLocal")
          : t("settings.ai.endpointInvalid"),
      );
      return;
    }
    setError(null);
    setDraft(result.url);
    onCommit(result.url === fallback ? null : result.url);
  };

  const connected = !catalog.loading && !catalog.error && catalog.live !== null;

  return (
    <div className="rounded-lg border bg-muted/40 p-3">
      <Field label={t("settings.ai.endpoint")}>
        <div className="flex flex-wrap gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
            }}
            placeholder={fallback}
            className="max-w-sm font-mono text-xs"
            spellCheck={false}
            autoComplete="off"
            aria-invalid={!!error}
          />
          {draft !== fallback && (
            <Button
              variant="ghost"
              onClick={() => {
                setDraft(fallback);
                setError(null);
                onCommit(null);
              }}
            >
              {t("settings.ai.endpointReset")}
            </Button>
          )}
          {provider.homepageUrl && (
            <Button variant="outline" onClick={() => void openUrl(provider.homepageUrl!)}>
              <SquareArrowOutUpRight /> {t("settings.ai.download", { name: provider.label })}
            </Button>
          )}
        </div>
      </Field>
      {error ? (
        <p className="mt-2 text-xs text-destructive">{error}</p>
      ) : connected ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-success-strong">
          <CheckCircle2 className="size-3.5" />
          {t("settings.ai.endpointConnected", { count: String(catalog.live?.length ?? 0) })}
        </p>
      ) : null}
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
        {t(provider.id === "ollama" ? "settings.ai.tipOllama" : "settings.ai.tipLmStudio")}
      </p>
    </div>
  );
}
