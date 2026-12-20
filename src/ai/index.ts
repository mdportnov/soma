import registryJson from "./model-registry.json";
import { getApiKey, storedKeyHint } from "./keystore";
import { AIProviderError, type AIProvider } from "./types";
import { AnthropicProvider } from "./providers/anthropic";
import { OpenAIProvider } from "./providers/openai";
import { GeminiProvider } from "./providers/gemini";
import { DeepSeekProvider, LmStudioProvider, OpenRouterProvider } from "./providers/openai-compat";
import { OllamaProvider } from "./providers/ollama";
import type { ModelCaps } from "./models/catalog";
import { resolveEndpoint } from "./models/endpoint";

export type ModelEntry = {
  id: string;
  label: string;
  supports_vision: boolean;
  supports_pdf: boolean;
};

export type ProviderEntry = {
  id: string;
  label: string;
  /** "local" runs on this machine (Ollama, LM Studio): no key, a server address. */
  kind: "cloud" | "local";
  /** Whether the provider needs an API key: LM Studio only when its auth is on. */
  auth: "required" | "optional" | "none";
  /** "none": the provider reads photos only, PDFs can't be imported with it. */
  pdf: "native" | "none";
  /** The model list can be fetched without a key (OpenRouter). */
  publicModelList?: boolean;
  keyPlaceholder?: string;
  /** Deep link to the provider's API-key creation page. */
  keyUrl?: string;
  /** Local runner: default server address and download page. */
  defaultBaseUrl?: string;
  homepageUrl?: string;
  /** Offline fallback; the live list comes from the provider's API. */
  models: ModelEntry[];
};

export const modelRegistry = registryJson.providers as ProviderEntry[];

export function getProviderEntry(providerId: string): ProviderEntry | null {
  return modelRegistry.find((p) => p.id === providerId) ?? null;
}

// ── AI settings (non-secret part; the key itself lives in the OS keychain) ──

export type AiSettings = {
  providerId: string;
  modelId: string;
  /** Legacy free-form override; folded into `modelId` on load, kept empty. */
  customModel: string;
  /**
   * What the selected model can read, saved with the selection so import can
   * gate PDFs and photos without a network call. null/absent = unknown.
   */
  modelCaps?: ModelCaps | null;
  /** Local runner address per provider id, when changed from the default. */
  endpoints?: Record<string, string>;
};

const SETTINGS_KEY = "soma.aiSettings";

const EMPTY_SETTINGS: AiSettings = { providerId: "", modelId: "", customModel: "" };

function sanitizeCaps(value: unknown): ModelCaps | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const tri = (x: unknown) => (typeof x === "boolean" ? x : null);
  return { vision: tri(v.vision), pdf: tri(v.pdf), tools: tri(v.tools) };
}

/** Accepts older shapes: a `customModel` override becomes the model itself. */
export function migrateAiSettings(raw: unknown): AiSettings {
  if (!raw || typeof raw !== "object") return { ...EMPTY_SETTINGS };
  const r = raw as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  const custom = text(r.customModel).trim();
  const endpoints =
    r.endpoints && typeof r.endpoints === "object" && !Array.isArray(r.endpoints)
      ? Object.fromEntries(
          Object.entries(r.endpoints as Record<string, unknown>).filter(
            (e): e is [string, string] => typeof e[1] === "string",
          ),
        )
      : undefined;
  return {
    providerId: text(r.providerId),
    modelId: custom || text(r.modelId).trim(),
    customModel: "",
    modelCaps: custom ? null : sanitizeCaps(r.modelCaps),
    ...(endpoints ? { endpoints } : {}),
  };
}

export function loadAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return migrateAiSettings(JSON.parse(raw));
  } catch {
    /* fall through to defaults */
  }
  return { ...EMPTY_SETTINGS };
}

export function saveAiSettings(s: AiSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export function effectiveModelId(s: AiSettings): string {
  return s.customModel.trim() || s.modelId.trim();
}

/** The server address a local provider is reached at; null for cloud providers. */
export function providerEndpoint(
  settings: AiSettings,
  providerId = settings.providerId,
): string | null {
  const entry = getProviderEntry(providerId);
  if (!entry || entry.kind !== "local" || !entry.defaultBaseUrl) return null;
  return resolveEndpoint(settings.endpoints?.[providerId], entry.defaultBaseUrl);
}

type Factory = (key: string, model: string, endpoint: string | null) => AIProvider;

const factories: Record<string, Factory> = {
  anthropic: (key, model) => new AnthropicProvider(key, model),
  openai: (key, model) => new OpenAIProvider(key, model),
  gemini: (key, model) => new GeminiProvider(key, model),
  openrouter: (key, model) => new OpenRouterProvider(key, model),
  deepseek: (key, model) => new DeepSeekProvider(key, model),
  ollama: (key, model, endpoint) => new OllamaProvider(key, model, endpoint ?? undefined),
  lmstudio: (key, model, endpoint) => new LmStudioProvider(key, model, endpoint ?? undefined),
};

export function buildProvider(
  providerId: string,
  apiKey: string,
  modelId: string,
  endpoint: string | null = null,
): AIProvider {
  const factory = factories[providerId];
  if (!factory) throw new Error(`Unknown AI provider: ${providerId}`);
  return factory(apiKey, modelId, endpoint);
}

/** Whether a key must be in the keychain before the provider can be used. */
export function providerNeedsKey(providerId: string): boolean {
  return (getProviderEntry(providerId)?.auth ?? "required") === "required";
}

/** The key to send: required ones must exist, optional ones may be absent. */
export async function resolveApiKey(providerId: string): Promise<string> {
  const auth = getProviderEntry(providerId)?.auth ?? "required";
  if (auth === "none") return "";
  const key = await getApiKey(providerId);
  if (!key && auth === "required") {
    throw new AIProviderError("Missing API key", undefined, "auth");
  }
  return key ?? "";
}

export function hasAiConfiguration(settings = loadAiSettings()): boolean {
  const { providerId } = settings;
  return (
    Object.hasOwn(factories, providerId) &&
    !!effectiveModelId(settings) &&
    (!providerNeedsKey(providerId) || storedKeyHint(providerId) !== false)
  );
}

export async function getConfiguredProvider(
  settings = loadAiSettings(),
): Promise<AIProvider | null> {
  if (!hasAiConfiguration(settings)) return null;
  const id = settings.providerId;
  const model = effectiveModelId(settings);
  const endpoint = providerEndpoint(settings);
  let pending: Promise<AIProvider> | undefined;

  const resolve = () => {
    pending ??= resolveApiKey(id)
      .then((key) => buildProvider(id, key, model, endpoint))
      .catch((error) => {
        pending = undefined;
        throw error;
      });
    return pending;
  };

  return {
    id,
    extractStructured: async (...args) => (await resolve()).extractStructured(...args),
    mapBiomarker: async (...args) => (await resolve()).mapBiomarker(...args),
    chat: async (...args) => (await resolve()).chat(...args),
    runAgentTurn: async (request) => (await resolve()).runAgentTurn!(request),
    testKey: async () => (await resolve()).testKey(),
  };
}
