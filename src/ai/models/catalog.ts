/**
 * Model catalog: turns each provider's model-listing response into one shape,
 * decides which models can read documents, picks recommendations by family
 * (so "newest Sonnet" stays current without code changes) and builds the
 * grouped choice list for the model picker. Pure — no network, no storage.
 */

/** true / false when the provider says so (or the family is well known), null when unknown. */
export type Tri = boolean | null;

export type ModelCaps = {
  /** Accepts images (photos, screenshots). Required for document import. */
  vision: Tri;
  /** Accepts PDF files directly. Without it a PDF must be imported as photos. */
  pdf: Tri;
  /** Supports tool calling — the chat assistant uses tools to read records. */
  tools: Tri;
};

export type CatalogModel = {
  id: string;
  label: string;
  caps: ModelCaps;
  /** "chat" = a text-generating model; "other" = embeddings, speech, image generation… */
  kind: "chat" | "other";
  /** Release / creation time in ms, when the provider reports one. */
  createdAt: number | null;
  deprecated: boolean;
  /** ISO date the provider retires the model, when announced. */
  retiresAt: string | null;
  /** Provider-reported family (Anthropic `line`), used for recommendations. */
  family: string | null;
  contextTokens: number | null;
  /** USD per 1M input tokens (OpenRouter); 0 = free. */
  inputPricePerM: number | null;
  /** Local model size / quantization, e.g. "8B · Q4_K_M". */
  size: string | null;
  /** Local model currently loaded in memory (LM Studio). */
  loaded: boolean | null;
};

export type ProviderPdfMode = "native" | "none";

export const UNKNOWN_CAPS: ModelCaps = { vision: null, pdf: null, tools: null };

function model(partial: Partial<CatalogModel> & { id: string }): CatalogModel {
  return {
    label: partial.id,
    caps: UNKNOWN_CAPS,
    kind: "chat",
    createdAt: null,
    deprecated: false,
    retiresAt: null,
    family: null,
    contextTokens: null,
    inputPricePerM: null,
    size: null,
    loaded: null,
    ...partial,
  };
}

// ── small parsing helpers ───────────────────────────────────────────────────

const isRecord = (value: unknown): value is Record<string, any> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const str = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;

const num = (value: unknown): number | null => {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

const flag = (value: unknown): Tri => (typeof value === "boolean" ? value : null);

function listOf(raw: unknown, ...keys: string[]): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (!isRecord(raw)) return [];
  for (const key of keys) if (Array.isArray(raw[key])) return raw[key];
  return [];
}

function timeMs(value: unknown): number | null {
  const n = num(value);
  // Unix seconds (OpenAI, OpenRouter) vs ms; a release before 2001 is not a real date.
  if (n != null) return n > 1e12 ? n : n > 1e9 ? n * 1000 : null;
  const s = str(value);
  if (!s) return null;
  const parsed = Date.parse(s);
  // Anthropic reports the epoch when a release date is unknown.
  return Number.isNaN(parsed) || parsed < Date.UTC(2001, 0, 1) ? null : parsed;
}

function dedupe(models: CatalogModel[]): CatalogModel[] {
  const seen = new Set<string>();
  return models.filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));
}

// ── per-provider normalizers ────────────────────────────────────────────────

/** Anthropic `GET /v1/models`: capabilities are reported per model. */
export function normalizeAnthropic(raw: unknown): CatalogModel[] {
  return dedupe(
    listOf(raw, "data").flatMap((entry) => {
      if (!isRecord(entry)) return [];
      const id = str(entry.id);
      if (!id) return [];
      const caps = isRecord(entry.capabilities) ? entry.capabilities : null;
      const supported = (key: string): Tri =>
        caps ? (isRecord(caps[key]) ? flag(caps[key].supported) : null) : null;
      const lifecycle = str(entry.lifecycle);
      return [
        model({
          id,
          label: str(entry.display_name) ?? id,
          // Every Claude model on the API reads images, PDFs and calls tools;
          // the capability object, when present, is authoritative.
          caps: {
            vision: supported("image_input") ?? true,
            pdf: supported("pdf_input") ?? true,
            tools: true,
          },
          createdAt: timeMs(entry.created_at),
          deprecated:
            lifecycle === "deprecated" || lifecycle === "retired" || !!entry.deprecated_at,
          retiresAt: str(entry.retires_at),
          family: str(entry.line),
          contextTokens: num(entry.max_input_tokens),
        }),
      ];
    }),
  );
}

/** Models that are never chat models, matched on the id. */
const OPENAI_NON_CHAT =
  /(embedding|whisper|tts|dall-e|gpt-image|chatgpt-image|moderation|transcribe|realtime|audio|sora|davinci|babbage|^text-|^code-)/;

/** Capabilities OpenAI does not report: inferred from the model family. */
export function classifyOpenAiModel(id: string): Pick<CatalogModel, "caps" | "kind"> {
  // Fine-tunes: "ft:gpt-4o-mini-2024-07-18:org::abc" inherits the base model.
  const base = id.startsWith("ft:") ? (id.slice(3).split(":")[0] ?? id) : id;
  if (OPENAI_NON_CHAT.test(base) || /(^|-)live(-|$)/.test(base)) {
    return { caps: UNKNOWN_CAPS, kind: "other" };
  }
  if (/^gpt-3\.5/.test(base))
    return { caps: { vision: false, pdf: false, tools: true }, kind: "chat" };
  const gpt = base.match(/^gpt-(\d+)(?:\.(\d+))?/);
  const major = gpt ? Number(gpt[1]) : null;
  const multimodal =
    /^gpt-4o/.test(base) ||
    /^gpt-4\.[15]/.test(base) ||
    (major != null && major >= 5) ||
    /^o[1-9]\d*(-pro)?($|-\d{4}-\d{2}-\d{2}$)/.test(base) ||
    /^o([4-9]|[1-9]\d+)-mini/.test(base);
  if (multimodal) {
    // Search-preview models only work on Chat Completions, not the Responses API.
    if (/search/.test(base)) return { caps: UNKNOWN_CAPS, kind: "chat" };
    return { caps: { vision: true, pdf: true, tools: true }, kind: "chat" };
  }
  if (/^o1-mini|^o3-mini/.test(base)) {
    return { caps: { vision: false, pdf: false, tools: !/^o1-mini/.test(base) }, kind: "chat" };
  }
  return { caps: UNKNOWN_CAPS, kind: "chat" };
}

const TIER_NAMES = new Set(["astra", "sol", "luna", "terra"]);

/** "gpt-4.1-mini" → "GPT-4.1 mini"; ids OpenAI gives no display name for. */
export function prettifyOpenAiId(id: string): string {
  if (id.startsWith("ft:") || /\d{4}-\d{2}-\d{2}/.test(id)) return id;
  const m = id.match(/^gpt-([\d.]+o?)(?:-(.+))?$/);
  if (!m) return id;
  // Tier names are proper names ("GPT-6.2 Sol"); size suffixes stay lowercase ("GPT-5 mini").
  const suffix = m[2]
    ?.split("-")
    .map((w) => (TIER_NAMES.has(w) ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
  return `GPT-${m[1]}${suffix ? ` ${suffix}` : ""}`;
}

/** OpenAI `GET /v1/models`: ids only, capabilities inferred. */
export function normalizeOpenAi(raw: unknown): CatalogModel[] {
  return dedupe(
    listOf(raw, "data").flatMap((entry) => {
      if (!isRecord(entry)) return [];
      const id = str(entry.id);
      if (!id) return [];
      return [
        model({
          id,
          label: prettifyOpenAiId(id),
          ...classifyOpenAiModel(id),
          createdAt: timeMs(entry.created),
          deprecated: !!str(entry.shutdown_date),
          retiresAt: str(entry.shutdown_date),
        }),
      ];
    }),
  );
}

/** Strips the resource prefix Gemini puts on model names ("models/gemini-…"). */
export function geminiModelId(name: string): string {
  return name.replace(/^models\//, "").trim();
}

/** Gemini `GET /v1beta/models` (all pages concatenated). */
export function normalizeGemini(raw: unknown): CatalogModel[] {
  return dedupe(
    listOf(raw, "models").flatMap((entry) => {
      if (!isRecord(entry)) return [];
      const name = str(entry.name);
      if (!name) return [];
      const id = geminiModelId(name);
      const methods = Array.isArray(entry.supportedGenerationMethods)
        ? entry.supportedGenerationMethods.filter((m: unknown) => typeof m === "string")
        : null;
      const generates = methods ? methods.includes("generateContent") : true;
      const description = (str(entry.description) ?? "").toLowerCase();
      // Image-generation models answer with pictures, not the JSON import needs.
      const nonChat =
        !generates || /(embedding|aqa|imagen|veo|tts|native-audio|-live|lyria|image)/.test(id);
      const isGemini = /^gemini-/.test(id) || /^learnlm-/.test(id);
      // Computer-use models read images but require their own tool.
      const imageOut = /computer-use/.test(id);
      return [
        model({
          id,
          label: str(entry.displayName) ?? id,
          kind: nonChat ? "other" : "chat",
          caps:
            isGemini && !imageOut
              ? { vision: true, pdf: true, tools: true }
              : { vision: null, pdf: null, tools: null },
          deprecated: /deprecat/.test(description),
          contextTokens: num(entry.inputTokenLimit),
        }),
      ];
    }),
  );
}

/** OpenRouter `GET /api/v1/models`: modalities and pricing per model. */
export function normalizeOpenRouter(raw: unknown): CatalogModel[] {
  return dedupe(
    listOf(raw, "data").flatMap((entry) => {
      if (!isRecord(entry)) return [];
      const id = str(entry.id);
      if (!id) return [];
      const arch = isRecord(entry.architecture) ? entry.architecture : {};
      const inputs: string[] | null = Array.isArray(arch.input_modalities)
        ? arch.input_modalities
        : null;
      const outputs: string[] | null = Array.isArray(arch.output_modalities)
        ? arch.output_modalities
        : null;
      const params: string[] | null = Array.isArray(entry.supported_parameters)
        ? entry.supported_parameters
        : null;
      // `:batch` variants, image/audio/embedding models are served elsewhere:
      // only models on the chat-completions endpoint work here.
      const endpoints: string[] | null = Array.isArray(entry.endpoints) ? entry.endpoints : null;
      const chatEndpoint = endpoints
        ? endpoints.some((e) => typeof e === "string" && /\/chat\/completions$/.test(e))
        : !/:batch$/.test(id);
      const textOut = outputs ? outputs.includes("text") : true;
      const imageOut = outputs ? outputs.includes("image") : false;
      const vision: Tri = inputs ? inputs.includes("image") : null;
      const pricing = isRecord(entry.pricing) ? entry.pricing : {};
      const prompt = num(pricing.prompt);
      const expires = str(entry.expiration_date);
      return [
        model({
          id,
          label: str(entry.name) ?? id,
          kind: textOut && !imageOut && chatEndpoint ? "chat" : "other",
          caps: {
            vision,
            // OpenRouter parses PDFs for every model; native file input is best.
            pdf: inputs ? inputs.includes("file") || vision === true : null,
            tools: params ? params.includes("tools") : null,
          },
          createdAt: timeMs(entry.created),
          deprecated: !!expires,
          retiresAt: expires,
          contextTokens: num(entry.context_length),
          inputPricePerM: prompt == null || prompt < 0 ? null : round(prompt * 1e6),
        }),
      ];
    }),
  );
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/** DeepSeek `GET /models`: input modalities per model, PDFs never accepted. */
export function normalizeDeepSeek(raw: unknown): CatalogModel[] {
  return dedupe(
    listOf(raw, "data").flatMap((entry) => {
      if (!isRecord(entry)) return [];
      const id = str(entry.id);
      if (!id) return [];
      const inputs: string[] | null = Array.isArray(entry.input_modalities)
        ? entry.input_modalities
        : null;
      const outputs: string[] | null = Array.isArray(entry.output_modalities)
        ? entry.output_modalities
        : null;
      return [
        model({
          id,
          label: str(entry.name) ?? id,
          kind: outputs && !outputs.includes("text") ? "other" : "chat",
          caps: {
            vision: inputs ? inputs.includes("image") : null,
            pdf: false,
            tools: true,
          },
          contextTokens: num(entry.context_window),
        }),
      ];
    }),
  );
}

export type OllamaShow = { capabilities?: unknown; details?: unknown } | null;

/**
 * Ollama `GET /api/tags`, enriched with `POST /api/show` per model when
 * available (`shows` keyed by model name). Older servers report no
 * capabilities: vision is then guessed from the projector families.
 */
export function normalizeOllama(
  tags: unknown,
  shows: Record<string, OllamaShow> = {},
): CatalogModel[] {
  return dedupe(
    listOf(tags, "models").flatMap((entry) => {
      if (!isRecord(entry)) return [];
      const id = str(entry.model) ?? str(entry.name);
      if (!id) return [];
      // Cloud models are proxied to ollama.com: documents would leave the
      // machine, which a local provider promises never happens.
      if (str(entry.remote_host) || str(entry.remote_model) || /[:-]cloud$/.test(id)) return [];
      const show = shows[id] ?? shows[str(entry.name) ?? ""] ?? null;
      const details = isRecord(show?.details)
        ? show.details
        : isRecord(entry.details)
          ? entry.details
          : {};
      // Newer servers report capabilities in /api/tags too; /api/show wins.
      const rawCaps =
        show && Array.isArray(show.capabilities)
          ? show.capabilities
          : Array.isArray(entry.capabilities)
            ? entry.capabilities
            : null;
      const capsList: string[] | null = rawCaps
        ? rawCaps.filter((c: unknown): c is string => typeof c === "string")
        : null;
      const families: string[] = Array.isArray(details.families) ? details.families : [];
      const guessedVision = families.some((f) => /clip|mllama|vision/i.test(f)) ? true : null;
      const kind =
        capsList && !capsList.includes("completion")
          ? "other"
          : /embed/i.test(id) && !capsList
            ? "other"
            : "chat";
      const size = [str(details.parameter_size), str(details.quantization_level)]
        .filter(Boolean)
        .join(" · ");
      return [
        model({
          id,
          label: id.replace(/:latest$/, ""),
          kind,
          caps: {
            vision: capsList ? capsList.includes("vision") : guessedVision,
            pdf: false,
            tools: capsList ? capsList.includes("tools") : null,
          },
          createdAt: timeMs(entry.modified_at),
          contextTokens:
            num(details.context_length) ??
            (isRecord(entry.details) ? num(entry.details.context_length) : null),
          size: size || null,
        }),
      ];
    }),
  );
}

/**
 * LM Studio: `/api/v1/models` (0.4+: `models[]` with `key` and `capabilities`),
 * `/api/v0/models` (`data[]` with `type: "vlm"`) or the OpenAI-style
 * `/v1/models` (ids only) — whichever the server answered.
 */
export function normalizeLmStudio(raw: unknown): CatalogModel[] {
  return dedupe(
    listOf(raw, "models", "data").flatMap((entry) => {
      if (!isRecord(entry)) return [];
      const id = str(entry.key) ?? str(entry.id);
      if (!id) return [];
      const type = str(entry.type);
      const caps = isRecord(entry.capabilities) ? entry.capabilities : null;
      const quant = isRecord(entry.quantization)
        ? str(entry.quantization.name)
        : str(entry.quantization);
      const size = [str(entry.params_string), quant].filter(Boolean).join(" · ");
      const loaded = Array.isArray(entry.loaded_instances)
        ? entry.loaded_instances.length > 0
        : str(entry.state)
          ? entry.state === "loaded"
          : null;
      const vision: Tri = caps
        ? flag(caps.vision)
        : type === "vlm"
          ? true
          : type === "llm"
            ? false
            : null;
      return [
        model({
          id,
          label: str(entry.display_name) ?? id,
          kind:
            type && type !== "llm" && type !== "vlm"
              ? "other"
              : /embed/i.test(id)
                ? "other"
                : "chat",
          caps: {
            vision,
            pdf: false,
            tools: caps ? flag(caps.trained_for_tool_use) : null,
          },
          contextTokens: num(entry.max_context_length),
          size: size || null,
          loaded,
        }),
      ];
    }),
  );
}

// ── registry fallback ───────────────────────────────────────────────────────

export type RegistryModel = {
  id: string;
  label: string;
  supports_vision: boolean;
  supports_pdf: boolean;
};

/** The built-in list, used before a key is saved, offline, or when listing fails. */
export function fromRegistry(models: RegistryModel[], pdfMode: ProviderPdfMode): CatalogModel[] {
  return models.map((m) =>
    model({
      id: m.id,
      label: m.label,
      caps: {
        vision: m.supports_vision,
        pdf: pdfMode === "none" ? false : m.supports_pdf,
        tools: null,
      },
    }),
  );
}

/** Applies the provider-level PDF rule on top of what the model list said. */
export function withProviderPdf(models: CatalogModel[], pdfMode: ProviderPdfMode): CatalogModel[] {
  if (pdfMode !== "none") return models;
  return models.map((m) => (m.caps.pdf === false ? m : { ...m, caps: { ...m.caps, pdf: false } }));
}

// ── recommendations ─────────────────────────────────────────────────────────

type FamilyRule = {
  key: string;
  match: (m: CatalogModel) => string[] | null;
  /** Older naming scheme: used only when none of these families found a model. */
  fallbackFor?: string[];
};

const VERSION = String.raw`(\d+(?:\.\d+)?)`;
const PREVIEW = String.raw`(?:-preview(?:-\d{2}-\d{2,4})?|-exp(?:-\d{4})?)?`;

function byRegex(key: string, re: RegExp, fallbackFor?: string[]): FamilyRule {
  return {
    key,
    fallbackFor,
    match: (m) => {
      const hit = m.id.match(re);
      return hit ? hit.slice(1) : null;
    },
  };
}

function byLine(line: string): FamilyRule {
  return {
    key: line,
    match: (m) => {
      // Anthropic: "do not infer a line from the id" — only the reported line counts.
      return m.family === line ? [] : null;
    },
  };
}

/**
 * Families worth recommending for document import, in display order. Within a
 * family the newest stable model wins, so recommendations follow new releases
 * without a registry update.
 */
const FAMILY_RULES: Record<string, FamilyRule[]> = {
  anthropic: [byLine("sonnet"), byLine("haiku"), byLine("opus")],
  openai: [
    // Tiered names (gpt-6.x): Sol balanced, Terra visual reasoning, Luna cheapest.
    byRegex("sol", new RegExp(`^gpt-${VERSION}-sol$`)),
    byRegex("terra", new RegExp(`^gpt-${VERSION}-terra$`)),
    byRegex("luna", new RegExp(`^gpt-${VERSION}-luna$`)),
    byRegex("flagship", new RegExp(`^gpt-${VERSION}$`), ["sol", "terra", "luna"]),
    byRegex("mini", new RegExp(`^gpt-${VERSION}-mini$`), ["sol", "terra", "luna"]),
  ],
  gemini: [
    byRegex("flash", new RegExp(`^gemini-${VERSION}-flash${PREVIEW}$`)),
    byRegex("flash-lite", new RegExp(`^gemini-${VERSION}-flash-lite${PREVIEW}$`)),
    byRegex("neon", new RegExp(`^gemini-${VERSION}-neon${PREVIEW}$`)),
    byRegex("pro", new RegExp(`^gemini-${VERSION}-pro${PREVIEW}$`)),
  ],
  openrouter: [
    byRegex("claude-sonnet", new RegExp(`^anthropic/claude-sonnet-${VERSION}$`)),
    byRegex("gemini-flash", new RegExp(`^google/gemini-${VERSION}-flash${PREVIEW}$`)),
    byRegex("gpt-sol", new RegExp(`^openai/gpt-${VERSION}-sol$`)),
    byRegex("gpt", new RegExp(`^openai/gpt-${VERSION}$`), ["gpt-sol"]),
  ],
  deepseek: [{ key: "vision", match: (m) => (m.caps.vision === true ? [] : null) }],
};

const isPreview = (id: string) => /preview|-exp\b|-exp-|experimental|beta/i.test(id);

function versionOf(parts: string[]): number[] {
  const v = parts.find((p) => p && /^\d/.test(p));
  return v ? v.split(".").map(Number) : [];
}

function compareVersions(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

/**
 * Positive when `a` should be recommended over `b`: a stable model beats any
 * preview, then the higher version, then the newer release.
 */
function rank(a: { m: CatalogModel; parts: string[] }, b: { m: CatalogModel; parts: string[] }) {
  const stable = Number(!isPreview(a.m.id)) - Number(!isPreview(b.m.id));
  if (stable) return stable;
  const version = compareVersions(versionOf(a.parts), versionOf(b.parts));
  if (version) return version;
  const created = (a.m.createdAt ?? 0) - (b.m.createdAt ?? 0);
  if (created) return created;
  // An alias ("gpt-5") beats its dated snapshot ("gpt-5-2025-08-07").
  return b.m.id.length - a.m.id.length;
}

/** The newest import-capable model of each recommended family, in family order. */
export function pickRecommended(providerId: string, models: CatalogModel[]): CatalogModel[] {
  const rules = FAMILY_RULES[providerId] ?? [];
  const eligible = models.filter(
    (m) => m.kind === "chat" && m.caps.vision !== false && !m.deprecated,
  );
  const picked: CatalogModel[] = [];
  const found = new Set<string>();
  const best = (rule: FamilyRule) => {
    let top: { m: CatalogModel; parts: string[] } | null = null;
    for (const m of eligible) {
      const parts = rule.match(m);
      if (!parts) continue;
      const candidate = { m, parts };
      if (!top || rank(candidate, top) > 0) top = candidate;
    }
    return top?.m ?? null;
  };
  for (const rule of rules.filter((r) => !r.fallbackFor)) {
    const m = best(rule);
    if (!m) continue;
    found.add(rule.key);
    if (!picked.includes(m)) picked.push(m);
  }
  for (const rule of rules.filter((r) => r.fallbackFor)) {
    if (rule.fallbackFor!.some((key) => found.has(key))) continue;
    const m = best(rule);
    if (m && !picked.includes(m)) picked.push(m);
  }
  return picked;
}

// ── picker choices ──────────────────────────────────────────────────────────

export type ChoiceGroup =
  "current" | "recommended" | "documents" | "textOnly" | "unknown" | "other";

export type ModelChoice = {
  model: CatalogModel;
  group: ChoiceGroup;
  /** Selected, but absent from the provider's live list (retired, or not on this account). */
  missing: boolean;
};

export type ChoiceInput = {
  providerId: string;
  /** Live list, or null when it has not loaded (offline, no key yet, error). */
  live: CatalogModel[] | null;
  fallback: CatalogModel[];
  selectedId: string;
  /** Capabilities saved with the selection, for a model the list no longer has. */
  selectedCaps?: ModelCaps | null;
  /** Show embeddings, speech and image-generation models too. */
  showAll: boolean;
};

export type ChoiceList = {
  choices: ModelChoice[];
  /** Models hidden because they are not chat models (shown with `showAll`). */
  hiddenCount: number;
  source: "live" | "fallback";
};

const GROUP_ORDER: ChoiceGroup[] = [
  "current",
  "recommended",
  "documents",
  "textOnly",
  "unknown",
  "other",
];

function groupOf(m: CatalogModel): ChoiceGroup {
  if (m.kind === "other") return "other";
  if (m.caps.vision === true) return "documents";
  if (m.caps.vision === false) return "textOnly";
  return "unknown";
}

function compareModels(a: CatalogModel, b: CatalogModel): number {
  if (a.deprecated !== b.deprecated) return a.deprecated ? 1 : -1;
  if ((a.loaded === true) !== (b.loaded === true)) return a.loaded ? -1 : 1;
  const created = (b.createdAt ?? 0) - (a.createdAt ?? 0);
  if (created) return created;
  return a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: "base" });
}

/**
 * Groups the provider's models for the picker. Nothing is dropped: non-chat
 * models sit behind `showAll`, the current selection is always present (even
 * a hand-typed id or one the provider stopped listing), and without a live
 * list the built-in fallback is offered.
 */
/**
 * Where the provider's list leaves a capability unknown, take it from the
 * built-in registry entry with the same id (e.g. DeepSeek omitting modalities).
 */
export function withKnownCaps(live: CatalogModel[], known: CatalogModel[]): CatalogModel[] {
  const byId = new Map(known.map((m) => [m.id, m.caps]));
  return live.map((m) => {
    const k = byId.get(m.id);
    if (!k) return m;
    const caps = {
      vision: m.caps.vision ?? k.vision,
      pdf: m.caps.pdf ?? k.pdf,
      tools: m.caps.tools ?? k.tools,
    };
    return caps.vision === m.caps.vision && caps.pdf === m.caps.pdf && caps.tools === m.caps.tools
      ? m
      : { ...m, caps };
  });
}

export function buildModelChoices(input: ChoiceInput): ChoiceList {
  const source = input.live && input.live.length ? "live" : "fallback";
  const base = source === "live" ? withKnownCaps(input.live!, input.fallback) : input.fallback;
  const recommended = new Set(
    source === "live"
      ? pickRecommended(input.providerId, base)
      : base.filter((m) => m.kind === "chat" && m.caps.vision !== false),
  );
  const selectedId = input.selectedId.trim();

  const choices: ModelChoice[] = [];
  let hiddenCount = 0;
  for (const m of base) {
    const group = recommended.has(m) ? "recommended" : groupOf(m);
    if (group === "other" && !input.showAll && m.id !== selectedId) {
      hiddenCount++;
      continue;
    }
    choices.push({ model: m, group, missing: false });
  }

  if (selectedId && !base.some((m) => m.id === selectedId)) {
    const known = input.fallback.find((m) => m.id === selectedId);
    choices.push({
      model: known ?? model({ id: selectedId, caps: input.selectedCaps ?? UNKNOWN_CAPS }),
      group: "current",
      missing: source === "live",
    });
  }

  const recommendedOrder = [...recommended];
  choices.sort((a, b) => {
    const g = GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group);
    if (g) return g;
    if (a.group === "recommended") {
      return recommendedOrder.indexOf(a.model) - recommendedOrder.indexOf(b.model);
    }
    return compareModels(a.model, b.model);
  });
  return { choices, hiddenCount, source };
}

/** Capabilities to store with a selection: from the list, else unknown. */
export function capsForSelection(list: ChoiceList, id: string): ModelCaps {
  return list.choices.find((c) => c.model.id === id.trim())?.model.caps ?? UNKNOWN_CAPS;
}
