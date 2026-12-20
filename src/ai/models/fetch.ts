import { fetch } from "@tauri-apps/plugin-http";
import { AIProviderError } from "../types";
import { classifyStatus } from "../providers/base";
import {
  normalizeAnthropic,
  normalizeDeepSeek,
  normalizeGemini,
  normalizeLmStudio,
  normalizeOllama,
  normalizeOpenAi,
  normalizeOpenRouter,
  type CatalogModel,
  type OllamaShow,
} from "./catalog";

export type ListContext = {
  apiKey: string | null;
  /** Local runner address (already normalized); null for cloud providers. */
  endpoint: string | null;
  signal?: AbortSignal;
};

const CLOUD_TIMEOUT_MS = 20_000;
const LOCAL_TIMEOUT_MS = 6_000;
/** Safety stop for cursor pagination that never ends. */
const MAX_PAGES = 20;
/** `/api/show` is one request per model: bounded, a few at a time. */
const OLLAMA_SHOW_LIMIT = 80;
const OLLAMA_SHOW_CONCURRENCY = 4;

type Request = {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs: number;
};

async function requestJson(url: string, req: Request, signal?: AbortSignal): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs);
  const forward = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener("abort", forward, { once: true });
  try {
    let res: Response;
    try {
      res = await fetch(url, {
        method: req.method ?? "GET",
        headers: {
          Accept: "application/json",
          ...(req.body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...req.headers,
        },
        body: req.body !== undefined ? JSON.stringify(req.body) : undefined,
        signal: controller.signal,
      });
    } catch (e) {
      if (signal?.aborted) throw new AIProviderError("Request cancelled", undefined, "cancelled");
      throw new AIProviderError(
        controller.signal.aborted
          ? `Timed out after ${req.timeoutMs}ms`
          : `Network error: ${e instanceof Error ? e.message : String(e)}`,
        undefined,
        "network",
      );
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new AIProviderError(
        `HTTP ${res.status}: ${detail.slice(0, 300)}`,
        res.status,
        classifyStatus(res.status),
      );
    }
    try {
      return await res.json();
    } catch {
      throw new AIProviderError("The model list is not valid JSON", res.status, "bad_response");
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forward);
  }
}

function requireKey(ctx: ListContext): string {
  if (!ctx.apiKey) throw new AIProviderError("Missing API key", undefined, "auth");
  return ctx.apiKey;
}

const bearer = (key: string | null): Record<string, string> =>
  key ? { Authorization: `Bearer ${key}` } : {};

async function listAnthropic(ctx: ListContext): Promise<CatalogModel[]> {
  const headers = { "x-api-key": requireKey(ctx), "anthropic-version": "2023-06-01" };
  const all: unknown[] = [];
  let after: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const query: string = after ? `&after_id=${encodeURIComponent(after)}` : "";
    const data = await requestJson(
      `https://api.anthropic.com/v1/models?limit=1000${query}`,
      { headers, timeoutMs: CLOUD_TIMEOUT_MS },
      ctx.signal,
    );
    all.push(...(Array.isArray(data?.data) ? data.data : []));
    after = data?.has_more && typeof data.last_id === "string" ? data.last_id : null;
    if (!after) break;
  }
  return normalizeAnthropic({ data: all });
}

async function listGemini(ctx: ListContext): Promise<CatalogModel[]> {
  const headers = { "x-goog-api-key": requireKey(ctx) };
  const all: unknown[] = [];
  let token: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const query: string = token ? `&pageToken=${encodeURIComponent(token)}` : "";
    const data = await requestJson(
      `https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000${query}`,
      { headers, timeoutMs: CLOUD_TIMEOUT_MS },
      ctx.signal,
    );
    all.push(...(Array.isArray(data?.models) ? data.models : []));
    token =
      typeof data?.nextPageToken === "string" && data.nextPageToken ? data.nextPageToken : null;
    if (!token) break;
  }
  return normalizeGemini({ models: all });
}

async function listOpenAi(ctx: ListContext): Promise<CatalogModel[]> {
  const data = await requestJson(
    "https://api.openai.com/v1/models",
    { headers: bearer(requireKey(ctx)), timeoutMs: CLOUD_TIMEOUT_MS },
    ctx.signal,
  );
  return normalizeOpenAi(data);
}

async function listOpenRouter(ctx: ListContext): Promise<CatalogModel[]> {
  // Public endpoint: works before a key is saved. `output_modalities=all`
  // keeps image/audio models in the list (hidden behind "show all").
  const data = await requestJson(
    "https://openrouter.ai/api/v1/models?output_modalities=all",
    { headers: bearer(ctx.apiKey), timeoutMs: CLOUD_TIMEOUT_MS },
    ctx.signal,
  );
  return normalizeOpenRouter(data);
}

async function listDeepSeek(ctx: ListContext): Promise<CatalogModel[]> {
  const data = await requestJson(
    "https://api.deepseek.com/models",
    { headers: bearer(requireKey(ctx)), timeoutMs: CLOUD_TIMEOUT_MS },
    ctx.signal,
  );
  return normalizeDeepSeek(data);
}

function requireEndpoint(ctx: ListContext): string {
  if (!ctx.endpoint) throw new AIProviderError("No server address", undefined, "bad_request");
  return ctx.endpoint;
}

async function listOllama(ctx: ListContext): Promise<CatalogModel[]> {
  const endpoint = requireEndpoint(ctx);
  const tags = await requestJson(
    `${endpoint}/api/tags`,
    { timeoutMs: LOCAL_TIMEOUT_MS },
    ctx.signal,
  );
  const names: string[] = (Array.isArray(tags?.models) ? tags.models : [])
    .map((m: any) => (typeof m?.model === "string" ? m.model : m?.name))
    .filter((n: unknown): n is string => typeof n === "string" && !!n)
    .slice(0, OLLAMA_SHOW_LIMIT);
  // Capabilities come from `/api/show`; a failure there only loses detail.
  const shows: Record<string, OllamaShow> = {};
  let next = 0;
  const worker = async () => {
    while (next < names.length) {
      const name = names[next++];
      try {
        shows[name] = await requestJson(
          `${endpoint}/api/show`,
          { method: "POST", body: { model: name }, timeoutMs: LOCAL_TIMEOUT_MS },
          ctx.signal,
        );
      } catch (e) {
        if (e instanceof AIProviderError && e.kind === "cancelled") throw e;
        shows[name] = null;
      }
    }
  };
  await Promise.all(Array.from({ length: OLLAMA_SHOW_CONCURRENCY }, worker));
  return normalizeOllama(tags, shows);
}

async function listLmStudio(ctx: ListContext): Promise<CatalogModel[]> {
  const endpoint = requireEndpoint(ctx);
  // Newest API first; older LM Studio versions answer 404 and we step down.
  const paths = ["/api/v1/models", "/api/v0/models", "/v1/models"];
  let lastError: unknown;
  for (const path of paths) {
    try {
      const data = await requestJson(
        `${endpoint}${path}`,
        { headers: bearer(ctx.apiKey), timeoutMs: LOCAL_TIMEOUT_MS },
        ctx.signal,
      );
      // An older server may answer an unknown route with 200 + `{error}`
      // instead of 404: that is "try the next API", not "no models".
      const listed = Array.isArray(data?.models) || Array.isArray(data?.data);
      if (!listed) {
        lastError = new AIProviderError(
          `LM Studio ${path}: unexpected response`,
          404,
          "bad_response",
        );
        continue;
      }
      return normalizeLmStudio(data);
    } catch (e) {
      lastError = e;
      if (!(e instanceof AIProviderError) || e.status !== 404) throw e;
    }
  }
  throw lastError;
}

const LISTERS: Record<string, (ctx: ListContext) => Promise<CatalogModel[]>> = {
  anthropic: listAnthropic,
  openai: listOpenAi,
  gemini: listGemini,
  openrouter: listOpenRouter,
  deepseek: listDeepSeek,
  ollama: listOllama,
  lmstudio: listLmStudio,
};

export function canListModels(providerId: string): boolean {
  return Object.hasOwn(LISTERS, providerId);
}

/** Fetches the provider's current model list, normalized. Throws AIProviderError. */
export function fetchModelList(providerId: string, ctx: ListContext): Promise<CatalogModel[]> {
  const lister = LISTERS[providerId];
  if (!lister) return Promise.reject(new AIProviderError(`Unknown provider: ${providerId}`));
  return lister(ctx);
}
