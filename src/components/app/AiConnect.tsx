import * as React from "react";
import { Link } from "react-router-dom";
import { openUrl } from "@tauri-apps/plugin-opener";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  KeyRound,
  Loader2,
  MessageSquareText,
  PencilLine,
  ShieldCheck,
  SquareArrowOutUpRight,
  XCircle,
} from "lucide-react";
import {
  buildProvider,
  getProviderEntry,
  loadAiSettings,
  saveAiSettings,
  type ProviderEntry,
} from "@/ai";
import { setApiKey } from "@/ai/keystore";
import { useKeychainStatus } from "@/hooks/useKeychainStatus";
import { KeychainNotice } from "@/components/app/KeychainNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { notifySetupChanged } from "@/lib/setup-state";
import { settingsPath } from "@/lib/settings-navigation";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Cloud providers offered for one-step setup, best first; local runners go to Settings. */
const QUICK_PROVIDERS = ["gemini", "anthropic", "openai", "openrouter", "deepseek"] as const;
type QuickProvider = (typeof QUICK_PROVIDERS)[number];

type State =
  { kind: "idle" } | { kind: "connecting" } | { kind: "error"; message: string } | { kind: "done" };

/**
 * Turning AI on where it is needed, in one step: pick a provider, open its key
 * page, paste the key. The key goes to the OS keychain, the provider's
 * recommended model is selected and a test call confirms the key before the
 * feature unlocks. Everything else (model choice, local runners) stays in
 * Settings → AI, linked at the bottom.
 */
export function AiConnect({ onConnected }: { onConnected: () => void }) {
  const { t } = useI18n();
  const { status: keychain, checking, recheck } = useKeychainStatus();
  const [providerId, setProviderId] = React.useState<QuickProvider>(() => {
    const saved = loadAiSettings().providerId;
    return (QUICK_PROVIDERS as readonly string[]).includes(saved)
      ? (saved as QuickProvider)
      : "gemini";
  });
  const [key, setKey] = React.useState("");
  const [state, setState] = React.useState<State>({ kind: "idle" });
  const keyRef = React.useRef<HTMLInputElement>(null);
  const provider = getProviderEntry(providerId) as ProviderEntry;
  const model = provider.models[0];
  const blocked = keychain?.available === false;

  const choose = (id: QuickProvider) => {
    setProviderId(id);
    setState({ kind: "idle" });
    requestAnimationFrame(() => keyRef.current?.focus());
  };

  const connect = async () => {
    const value = key.trim();
    if (!value || !model || state.kind === "connecting") return;
    setState({ kind: "connecting" });
    try {
      await buildProvider(providerId, value, model.id).testKey();
    } catch (e) {
      setState({ kind: "error", message: e instanceof Error ? e.message : String(e) });
      return;
    }
    try {
      await setApiKey(providerId, value);
    } catch {
      setState({ kind: "error", message: t("keychain.saveFailed") });
      void recheck();
      return;
    }
    const previous = loadAiSettings();
    saveAiSettings({
      ...previous,
      providerId,
      modelId: model.id,
      customModel: "",
      modelCaps: { vision: model.supports_vision, pdf: model.supports_pdf, tools: null },
    });
    setKey("");
    setState({ kind: "done" });
    notifySetupChanged();
    window.setTimeout(onConnected, 700);
  };

  const steps = [
    { icon: FileText, text: t("aiConnect.can.import") },
    { icon: MessageSquareText, text: t("aiConnect.can.ask") },
    { icon: PencilLine, text: t("aiConnect.can.write") },
  ];

  return (
    <div className="grid animate-reveal gap-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <section className="min-w-0">
        <h2 className="text-lg font-semibold tracking-tight">{t("aiConnect.title")}</h2>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground">{t("aiConnect.lead")}</p>

        <div className="mt-4 empty:hidden">
          <KeychainNotice status={keychain} checking={checking} onRecheck={() => void recheck()} />
        </div>

        <p className="mb-2 mt-6 text-xs font-medium text-muted-foreground">
          {t("aiConnect.step1")}
        </p>
        <div role="radiogroup" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {QUICK_PROVIDERS.map((id) => {
            const p = getProviderEntry(id)!;
            const active = id === providerId;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => choose(id)}
                className={cn(
                  "press relative rounded-lg border px-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                  active
                    ? "border-primary/60 bg-primary/8"
                    : "hover:border-foreground/25 hover:bg-muted/50",
                )}
              >
                <span className="flex items-center gap-2 text-sm font-medium">
                  {p.label}
                  {id === "gemini" && (
                    <span className="rounded-full bg-primary/15 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-primary">
                      {t("aiConnect.recommended")}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {t(`aiConnect.taglines.${id}`)}
                </span>
              </button>
            );
          })}
        </div>

        <p className="mb-2 mt-6 text-xs font-medium text-muted-foreground">
          {t("aiConnect.step2", { name: provider.label })}
        </p>
        <div className="flex flex-wrap gap-2">
          {provider.keyUrl && (
            <Button variant="outline" onClick={() => void openUrl(provider.keyUrl!)}>
              <SquareArrowOutUpRight /> {t("aiConnect.getKey", { name: provider.label })}
            </Button>
          )}
          <div className="relative min-w-64 flex-1">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={keyRef}
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={key}
              disabled={state.kind === "connecting" || state.kind === "done"}
              onChange={(e) => {
                setKey(e.target.value);
                if (state.kind === "error") setState({ kind: "idle" });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") void connect();
              }}
              placeholder={provider.keyPlaceholder ?? t("aiConnect.keyPlaceholder")}
              className="pl-9"
            />
          </div>
          <Button
            onClick={() => void connect()}
            disabled={
              !key.trim() || blocked || state.kind === "connecting" || state.kind === "done"
            }
          >
            {state.kind === "connecting" ? (
              <Loader2 className="animate-spin" />
            ) : state.kind === "done" ? (
              <CheckCircle2 />
            ) : null}
            {state.kind === "connecting"
              ? t("aiConnect.checking")
              : state.kind === "done"
                ? t("aiConnect.connected")
                : t("aiConnect.connect")}
          </Button>
        </div>
        {state.kind === "error" && (
          <p className="mt-2 flex animate-reveal items-start gap-1.5 text-xs text-destructive">
            <XCircle className="mt-0.5 size-3.5 shrink-0" />
            {t("aiConnect.failed", { message: state.message })}
          </p>
        )}
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <ShieldCheck className="size-3.5 shrink-0" />
          {t("aiConnect.privacy")}
        </p>

        <Link
          to={settingsPath("ai")}
          className="mt-6 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          {t("aiConnect.advanced")} <ArrowRight className="size-3" />
        </Link>
      </section>

      <aside className="h-fit rounded-xl border bg-card p-4">
        <p className="text-xs font-medium text-muted-foreground">{t("aiConnect.canTitle")}</p>
        <ul className="mt-3 space-y-3">
          {steps.map(({ icon: Icon, text }) => (
            <li key={text} className="flex gap-2.5 text-sm">
              <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
