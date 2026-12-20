import { describe, expect, it } from "vitest";
import {
  buildModelChoices,
  capsForSelection,
  classifyOpenAiModel,
  fromRegistry,
  geminiModelId,
  normalizeAnthropic,
  normalizeDeepSeek,
  normalizeGemini,
  normalizeLmStudio,
  normalizeOllama,
  normalizeOpenAi,
  normalizeOpenRouter,
  pickRecommended,
  prettifyOpenAiId,
  withKnownCaps,
  withProviderPdf,
  type CatalogModel,
} from "./catalog";

const ids = (models: CatalogModel[]) => models.map((m) => m.id);

describe("normalizeAnthropic", () => {
  it("reads capabilities, lifecycle and family", () => {
    const models = normalizeAnthropic({
      data: [
        {
          id: "claude-sonnet-5-5",
          display_name: "Claude Sonnet 5.5",
          created_at: "2026-09-01T00:00:00Z",
          line: "sonnet",
          lifecycle: "active",
          max_input_tokens: 1_000_000,
          capabilities: { image_input: { supported: true }, pdf_input: { supported: true } },
        },
        {
          id: "claude-old",
          created_at: "1970-01-01T00:00:00Z",
          lifecycle: "deprecated",
          retires_at: "2027-01-05T00:00:00Z",
          capabilities: { image_input: { supported: false }, pdf_input: { supported: false } },
        },
        { id: "claude-bare" },
        { nope: true },
        "garbage",
        { id: "claude-sonnet-5-5" },
      ],
    });
    expect(ids(models)).toEqual(["claude-sonnet-5-5", "claude-old", "claude-bare"]);
    expect(models[0]).toMatchObject({
      label: "Claude Sonnet 5.5",
      family: "sonnet",
      contextTokens: 1_000_000,
      caps: { vision: true, pdf: true, tools: true },
      deprecated: false,
    });
    expect(models[0].createdAt).toBe(Date.UTC(2026, 8, 1));
    expect(models[1]).toMatchObject({
      createdAt: null,
      deprecated: true,
      retiresAt: "2027-01-05T00:00:00Z",
      caps: { vision: false, pdf: false },
    });
    expect(models[2].caps).toEqual({ vision: true, pdf: true, tools: true });
  });

  it("tolerates a non-list response", () => {
    expect(normalizeAnthropic(null)).toEqual([]);
    expect(normalizeAnthropic({ data: "x" })).toEqual([]);
    expect(normalizeAnthropic([{ id: "a" }])).toHaveLength(1);
  });
});

describe("OpenAI", () => {
  it.each([
    ["gpt-5.1", true, "chat"],
    ["gpt-6-mini", true, "chat"],
    ["gpt-4o-mini", true, "chat"],
    ["gpt-4.1-nano", true, "chat"],
    ["o3", true, "chat"],
    ["o4-mini", true, "chat"],
    ["o1-2024-12-17", true, "chat"],
    ["o3-mini", false, "chat"],
    ["o1-mini", false, "chat"],
    ["gpt-3.5-turbo", false, "chat"],
    ["ft:gpt-4o-mini-2024-07-18:acme::x1", true, "chat"],
    ["gpt-4-turbo", null, "chat"],
    ["gpt-4o-search-preview", null, "chat"],
    ["text-embedding-3-large", null, "other"],
    ["whisper-1", null, "other"],
    ["gpt-4o-mini-tts", null, "other"],
    ["gpt-realtime", null, "other"],
    ["gpt-image-1", null, "other"],
    ["dall-e-3", null, "other"],
    ["omni-moderation-latest", null, "other"],
  ])("%s → vision %s, %s", (id, vision, kind) => {
    const result = classifyOpenAiModel(id);
    expect(result.caps.vision).toBe(vision);
    expect(result.kind).toBe(kind);
  });

  it("reports tool support for the o-series minis correctly", () => {
    expect(classifyOpenAiModel("o1-mini").caps.tools).toBe(false);
    expect(classifyOpenAiModel("o3-mini").caps.tools).toBe(true);
  });

  it.each([
    ["gpt-4.1-mini", "GPT-4.1 mini"],
    ["gpt-4o", "GPT-4o"],
    ["gpt-5-chat-latest", "GPT-5 chat latest"],
    ["gpt-5-2025-08-07", "gpt-5-2025-08-07"],
    ["o3", "o3"],
    ["ft:gpt-4o:a::b", "ft:gpt-4o:a::b"],
  ])("labels %s as %s", (id, label) => {
    expect(prettifyOpenAiId(id)).toBe(label);
  });

  it("normalizes the list with times and shutdown dates", () => {
    const models = normalizeOpenAi({
      data: [
        { id: "gpt-5", created: 1_754_000_000 },
        { id: "gpt-4.5-preview", created: 1_740_000_000, shutdown_date: "2025-07-14" },
        { id: 5 },
      ],
    });
    expect(ids(models)).toEqual(["gpt-5", "gpt-4.5-preview"]);
    expect(models[0].createdAt).toBe(1_754_000_000_000);
    expect(models[1]).toMatchObject({ deprecated: true, retiresAt: "2025-07-14" });
  });
});

describe("normalizeGemini", () => {
  it("strips the resource prefix and keeps only generating models as chat", () => {
    expect(geminiModelId("models/gemini-2.5-flash")).toBe("gemini-2.5-flash");
    const models = normalizeGemini({
      models: [
        {
          name: "models/gemini-2.5-flash",
          displayName: "Gemini 2.5 Flash",
          inputTokenLimit: 1_048_576,
          supportedGenerationMethods: ["generateContent", "countTokens"],
        },
        { name: "models/text-embedding-004", supportedGenerationMethods: ["embedContent"] },
        {
          name: "models/gemini-2.5-flash-preview-tts",
          supportedGenerationMethods: ["generateContent"],
        },
        { name: "models/gemini-2.5-flash-image", supportedGenerationMethods: ["generateContent"] },
        { name: "models/gemma-3-27b-it", supportedGenerationMethods: ["generateContent"] },
        {
          name: "models/gemini-1.5-pro",
          description: "Deprecated: use a newer model",
          supportedGenerationMethods: ["generateContent"],
        },
        { name: "models/learnlm-2.0-flash" },
        { displayName: "no name" },
      ],
    });
    const byId = Object.fromEntries(models.map((m) => [m.id, m]));
    expect(byId["gemini-2.5-flash"]).toMatchObject({
      label: "Gemini 2.5 Flash",
      kind: "chat",
      contextTokens: 1_048_576,
      caps: { vision: true, pdf: true, tools: true },
    });
    expect(byId["text-embedding-004"].kind).toBe("other");
    expect(byId["gemini-2.5-flash-preview-tts"].kind).toBe("other");
    expect(byId["gemini-2.5-flash-image"].kind).toBe("other");
    expect(byId["gemma-3-27b-it"].caps.vision).toBeNull();
    expect(byId["gemini-1.5-pro"].deprecated).toBe(true);
    expect(byId["learnlm-2.0-flash"].kind).toBe("chat");
    expect(models).toHaveLength(7);
  });
});

describe("normalizeOpenRouter", () => {
  it("reads modalities, tools, price and expiry", () => {
    const models = normalizeOpenRouter({
      data: [
        {
          id: "google/gemini-2.5-flash",
          name: "Google: Gemini 2.5 Flash",
          created: 1_750_000_000,
          context_length: 1_048_576,
          architecture: {
            input_modalities: ["text", "image", "file"],
            output_modalities: ["text"],
          },
          supported_parameters: ["tools", "max_tokens"],
          pricing: { prompt: "0.0000003", completion: "0.0000025" },
        },
        {
          id: "deepseek/deepseek-chat:free",
          architecture: { input_modalities: ["text"], output_modalities: ["text"] },
          supported_parameters: ["max_tokens"],
          pricing: { prompt: "0", completion: "0" },
          expiration_date: "2027-02-01",
        },
        {
          id: "openai/gpt-image-1",
          architecture: {
            input_modalities: ["text", "image"],
            output_modalities: ["image", "text"],
          },
          pricing: { prompt: "-1" },
        },
        { id: "mystery/model" },
      ],
    });
    expect(models[0]).toMatchObject({
      label: "Google: Gemini 2.5 Flash",
      caps: { vision: true, pdf: true, tools: true },
      inputPricePerM: 0.3,
      contextTokens: 1_048_576,
      kind: "chat",
    });
    expect(models[1]).toMatchObject({
      caps: { vision: false, pdf: false, tools: false },
      inputPricePerM: 0,
      deprecated: true,
      retiresAt: "2027-02-01",
    });
    expect(models[2]).toMatchObject({ kind: "other", inputPricePerM: null });
    expect(models[3]).toMatchObject({
      kind: "chat",
      caps: { vision: null, pdf: null, tools: null },
    });
  });
});

describe("review fixes", () => {
  it("openrouter: only chat-completions models are chat models", () => {
    const models = normalizeOpenRouter({
      data: [
        { id: "a/chat", endpoints: ["/api/v1/chat/completions", "/api/v1/responses"] },
        { id: "a/chat:batch", endpoints: ["/api/v1/batches"] },
        { id: "a/old:batch" },
        { id: "a/embed", endpoints: ["/api/v1/embeddings"] },
      ],
    });
    expect(models.map((x) => [x.id, x.kind])).toEqual([
      ["a/chat", "chat"],
      ["a/chat:batch", "other"],
      ["a/old:batch", "other"],
      ["a/embed", "other"],
    ]);
  });

  it("ollama: hides cloud models and reads capabilities from /api/tags", () => {
    const models = normalizeOllama({
      models: [
        { model: "gpt-oss:120b-cloud", remote_host: "https://ollama.com:443" },
        { model: "qwen3-vl:235b-cloud" },
        { model: "kimi:latest", remote_model: "kimi-k2" },
        {
          model: "bge-m3:latest",
          capabilities: ["embedding"],
          details: { context_length: 8192 },
        },
        { model: "gemma3:latest", capabilities: ["completion", "vision"] },
      ],
    });
    expect(models.map((x) => [x.id, x.kind, x.caps.vision, x.contextTokens])).toEqual([
      ["bge-m3:latest", "other", false, 8192],
      ["gemma3:latest", "chat", true, null],
    ]);
  });

  it("openai: live models are not chat models; tier names are capitalised", () => {
    expect(classifyOpenAiModel("gpt-live-1.1").kind).toBe("other");
    expect(classifyOpenAiModel("gpt-6.2-sol").caps.vision).toBe(true);
    expect(prettifyOpenAiId("gpt-6.2-sol")).toBe("GPT-6.2 Sol");
    expect(prettifyOpenAiId("gpt-6-luna-pro")).toBe("GPT-6 Luna pro");
  });

  it("fills capabilities the live list leaves unknown from the built-in list", () => {
    const fallback = fromRegistry(
      [{ id: "deepseek-v4-pro", label: "Pro", supports_vision: false, supports_pdf: false }],
      "none",
    );
    const live = normalizeDeepSeek({ data: [{ id: "deepseek-v4-pro" }, { id: "x" }] });
    expect(withKnownCaps(live, fallback).map((x) => x.caps.vision)).toEqual([false, null]);
    const list = buildModelChoices({
      providerId: "deepseek",
      live,
      fallback,
      selectedId: "",
      showAll: false,
    });
    expect(list.choices.find((c) => c.model.id === "deepseek-v4-pro")?.group).toBe("textOnly");
  });
});

describe("normalizeDeepSeek", () => {
  it("reads modalities and never offers PDF", () => {
    const models = normalizeDeepSeek({
      object: "list",
      data: [
        {
          id: "deepseek-flash",
          name: "DeepSeek-V4.1-Flash",
          context_window: 1_048_576,
          input_modalities: ["text", "image"],
          output_modalities: ["text"],
        },
        { id: "deepseek-v4-pro", input_modalities: ["text"], output_modalities: ["text"] },
        { id: "deepseek-legacy" },
        { id: "deepseek-speech", output_modalities: ["audio"] },
      ],
    });
    expect(models[0]).toMatchObject({
      label: "DeepSeek-V4.1-Flash",
      caps: { vision: true, pdf: false, tools: true },
      contextTokens: 1_048_576,
    });
    expect(models[1].caps.vision).toBe(false);
    expect(models[2].caps.vision).toBeNull();
    expect(models[3].kind).toBe("other");
  });
});

describe("normalizeOllama", () => {
  const tags = {
    models: [
      {
        name: "gemma3:latest",
        model: "gemma3:latest",
        modified_at: "2026-11-01T10:00:00Z",
        details: { parameter_size: "4.3B", quantization_level: "Q4_K_M", families: ["gemma3"] },
      },
      { name: "llava:7b", model: "llava:7b", details: { families: ["llama", "clip"] } },
      { name: "nomic-embed-text:latest", model: "nomic-embed-text:latest", details: {} },
      { name: "qwen3:8b", model: "qwen3:8b", details: {} },
    ],
  };

  it("uses /api/show capabilities when present", () => {
    const models = normalizeOllama(tags, {
      "gemma3:latest": { capabilities: ["completion", "vision"] },
      "nomic-embed-text:latest": { capabilities: ["embedding"] },
      "qwen3:8b": { capabilities: ["completion", "tools", "thinking"] },
      "llava:7b": null,
    });
    const byId = Object.fromEntries(models.map((m) => [m.id, m]));
    expect(byId["gemma3:latest"]).toMatchObject({
      label: "gemma3",
      size: "4.3B · Q4_K_M",
      caps: { vision: true, pdf: false, tools: false },
    });
    expect(byId["gemma3:latest"].createdAt).toBe(Date.UTC(2026, 10, 1, 10));
    expect(byId["nomic-embed-text:latest"].kind).toBe("other");
    expect(byId["qwen3:8b"].caps).toEqual({ vision: false, pdf: false, tools: true });
    // No show data: vision guessed from the projector family.
    expect(byId["llava:7b"].caps).toEqual({ vision: true, pdf: false, tools: null });
  });

  it("falls back to name heuristics on servers without /api/show", () => {
    const models = normalizeOllama(tags);
    const byId = Object.fromEntries(models.map((m) => [m.id, m]));
    expect(byId["nomic-embed-text:latest"].kind).toBe("other");
    expect(byId["qwen3:8b"].caps.vision).toBeNull();
    expect(byId["qwen3:8b"].size).toBeNull();
  });
});

describe("normalizeLmStudio", () => {
  it("reads the v1 API", () => {
    const models = normalizeLmStudio({
      models: [
        {
          type: "llm",
          key: "google/gemma-3-12b",
          display_name: "Gemma 3 12B",
          params_string: "12B",
          quantization: { name: "Q4_K_M", bits_per_weight: 4 },
          max_context_length: 131072,
          loaded_instances: [{ id: "x", config: { context_length: 8192 } }],
          capabilities: { vision: true, trained_for_tool_use: true },
        },
        {
          type: "llm",
          key: "qwen/qwen3-8b",
          loaded_instances: [],
          capabilities: { vision: false, trained_for_tool_use: true },
        },
        { type: "embedding", key: "nomic-embed" },
      ],
    });
    expect(models[0]).toMatchObject({
      label: "Gemma 3 12B",
      size: "12B · Q4_K_M",
      loaded: true,
      contextTokens: 131072,
      caps: { vision: true, pdf: false, tools: true },
    });
    expect(models[1]).toMatchObject({ loaded: false, caps: { vision: false } });
    expect(models[2].kind).toBe("other");
  });

  it("reads the v0 API and the OpenAI-style list", () => {
    const v0 = normalizeLmStudio({
      data: [
        { id: "qwen2-vl", type: "vlm", state: "loaded", quantization: "Q8_0" },
        { id: "llama", type: "llm", state: "not-loaded" },
        { id: "text-embedding-nomic", type: "embeddings" },
      ],
    });
    expect(v0.map((m) => [m.id, m.caps.vision, m.loaded, m.kind])).toEqual([
      ["qwen2-vl", true, true, "chat"],
      ["llama", false, false, "chat"],
      ["text-embedding-nomic", null, null, "other"],
    ]);
    expect(v0[0].size).toBe("Q8_0");
    const openai = normalizeLmStudio({ data: [{ id: "some-model" }, { id: "embed-x" }] });
    expect(openai.map((m) => [m.caps.vision, m.kind])).toEqual([
      [null, "chat"],
      [null, "other"],
    ]);
  });
});

const m = (id: string, extra: Partial<CatalogModel> = {}): CatalogModel => ({
  id,
  label: id,
  caps: { vision: true, pdf: true, tools: true },
  kind: "chat",
  createdAt: null,
  deprecated: false,
  retiresAt: null,
  family: null,
  contextTokens: null,
  inputPricePerM: null,
  size: null,
  loaded: null,
  ...extra,
});

describe("pickRecommended", () => {
  it("anthropic: newest active model per line, in sonnet/haiku/opus order", () => {
    const picked = pickRecommended("anthropic", [
      m("claude-opus-5-5", { family: "opus", createdAt: 30 }),
      m("claude-sonnet-4-6", { family: "sonnet", createdAt: 10 }),
      m("claude-sonnet-5-5", { family: "sonnet", createdAt: 30 }),
      m("claude-sonnet-6-0", { family: "sonnet", createdAt: 40, deprecated: true }),
      m("claude-3-5-haiku-20241022", { family: "haiku", createdAt: 5 }),
      // No reported line: Anthropic says not to infer one from the id.
      m("claude-haiku-9-9", { createdAt: 99 }),
      m("claude-fable-5-2", { family: "fable", createdAt: 50 }),
    ]);
    expect(ids(picked)).toEqual([
      "claude-sonnet-5-5",
      "claude-3-5-haiku-20241022",
      "claude-opus-5-5",
    ]);
  });

  it("openai: newest flagship and mini, aliases over snapshots", () => {
    const picked = pickRecommended("openai", [
      m("gpt-5", { createdAt: 10 }),
      m("gpt-5.1", { createdAt: 20 }),
      m("gpt-5-2025-08-07", { createdAt: 10 }),
      m("gpt-5-mini", { createdAt: 10 }),
      m("gpt-5.1-codex", { createdAt: 30 }),
      m("gpt-3.5", { caps: { vision: false, pdf: false, tools: true } }),
    ]);
    expect(ids(picked)).toEqual(["gpt-5.1", "gpt-5-mini"]);
  });

  it("openai: tiered names first, legacy names only when no tier exists", () => {
    const picked = pickRecommended("openai", [
      m("gpt-6.2-sol", { createdAt: 30 }),
      m("gpt-6-sol", { createdAt: 20 }),
      m("gpt-6.1-terra"),
      m("gpt-6-luna"),
      m("gpt-6.3-astra"),
      m("gpt-5.5"),
      m("gpt-5.4-mini"),
      m("gpt-6.2-sol-pro"),
    ]);
    expect(ids(picked)).toEqual(["gpt-6.2-sol", "gpt-6.1-terra", "gpt-6-luna"]);
  });

  it("gemini: stable beats any preview, then the highest version", () => {
    const picked = pickRecommended("gemini", [
      m("gemini-2.5-flash"),
      m("gemini-2.5-flash-preview-05-20"),
      m("gemini-2.0-flash"),
      m("gemini-2.5-flash-lite"),
      m("gemini-3-pro-preview"),
      m("gemini-2.5-pro"),
      m("gemini-10-flash-exp", { kind: "other" }),
    ]);
    expect(ids(picked)).toEqual(["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-pro"]);
    // Only previews in a family: the newest preview.
    expect(
      ids(pickRecommended("gemini", [m("gemini-3-pro-preview"), m("gemini-3.1-pro-preview")])),
    ).toEqual(["gemini-3.1-pro-preview"]);
    expect(
      ids(
        pickRecommended("gemini", [
          m("gemini-3.8-flash"),
          m("gemini-4-neon"),
          m("gemini-4-carbon"),
        ]),
      ),
    ).toEqual(["gemini-3.8-flash", "gemini-4-neon"]);
  });

  it("openrouter and deepseek families; unknown providers recommend nothing", () => {
    expect(
      ids(
        pickRecommended("openrouter", [
          m("anthropic/claude-sonnet-4.5", { createdAt: 1 }),
          m("anthropic/claude-sonnet-5.5", { createdAt: 2 }),
          m("google/gemini-2.5-flash"),
          m("openai/gpt-5.1"),
          m("openai/gpt-5.1-chat"),
        ]),
      ),
    ).toEqual(["anthropic/claude-sonnet-5.5", "google/gemini-2.5-flash", "openai/gpt-5.1"]);
    expect(
      ids(pickRecommended("openrouter", [m("openai/gpt-5.1"), m("openai/gpt-6.2-sol")])),
    ).toEqual(["openai/gpt-6.2-sol"]);
    expect(
      ids(
        pickRecommended("deepseek", [
          m("deepseek-flash"),
          m("deepseek-v4-pro", { caps: { vision: false, pdf: false, tools: true } }),
        ]),
      ),
    ).toEqual(["deepseek-flash"]);
    expect(pickRecommended("ollama", [m("gemma3")])).toEqual([]);
  });
});

describe("buildModelChoices", () => {
  const fallback = fromRegistry(
    [
      { id: "fb-1", label: "Fallback 1", supports_vision: true, supports_pdf: true },
      { id: "fb-text", label: "Fallback text", supports_vision: false, supports_pdf: false },
    ],
    "native",
  );

  it("falls back to the built-in list and recommends its vision models", () => {
    const list = buildModelChoices({
      providerId: "openai",
      live: null,
      fallback,
      selectedId: "",
      showAll: false,
    });
    expect(list.source).toBe("fallback");
    expect(list.choices.map((c) => [c.model.id, c.group])).toEqual([
      ["fb-1", "recommended"],
      ["fb-text", "textOnly"],
    ]);
  });

  it("groups the live list, hides non-chat models and keeps the selection", () => {
    const live = [
      m("gpt-5.1", { createdAt: 3 }),
      m("gpt-4o", { createdAt: 1 }),
      m("gpt-4.1", { createdAt: 2 }),
      m("old", { deprecated: true, createdAt: 9 }),
      m("gpt-3.5-turbo", { caps: { vision: false, pdf: false, tools: true } }),
      m("mystery", { caps: { vision: null, pdf: null, tools: null } }),
      m("whisper-1", { kind: "other" }),
      m("tts-1", { kind: "other" }),
    ];
    const hidden = buildModelChoices({
      providerId: "openai",
      live,
      fallback,
      selectedId: "tts-1",
      showAll: false,
    });
    expect(hidden.source).toBe("live");
    expect(hidden.hiddenCount).toBe(1);
    expect(hidden.choices.map((c) => [c.model.id, c.group])).toEqual([
      ["gpt-5.1", "recommended"],
      ["gpt-4.1", "documents"],
      ["gpt-4o", "documents"],
      ["old", "documents"],
      ["gpt-3.5-turbo", "textOnly"],
      ["mystery", "unknown"],
      ["tts-1", "other"],
    ]);
    const all = buildModelChoices({
      providerId: "openai",
      live,
      fallback,
      selectedId: "",
      showAll: true,
    });
    expect(all.hiddenCount).toBe(0);
    expect(all.choices.filter((c) => c.group === "other")).toHaveLength(2);
  });

  it("keeps a hand-typed or retired selection, flagged as missing from the live list", () => {
    const list = buildModelChoices({
      providerId: "openai",
      live: [m("gpt-5.1")],
      fallback,
      selectedId: " my-finetune ",
      selectedCaps: { vision: true, pdf: false, tools: null },
      showAll: false,
    });
    expect(list.choices[0]).toMatchObject({ group: "current", missing: true });
    expect(list.choices[0].model.caps).toEqual({ vision: true, pdf: false, tools: null });
    expect(capsForSelection(list, "my-finetune")).toEqual({
      vision: true,
      pdf: false,
      tools: null,
    });
    expect(capsForSelection(list, "nope")).toEqual({ vision: null, pdf: null, tools: null });

    const offline = buildModelChoices({
      providerId: "openai",
      live: null,
      fallback,
      selectedId: "typed-id",
      showAll: false,
    });
    expect(offline.choices[0]).toMatchObject({ group: "current", missing: false });

    const fromFallback = buildModelChoices({
      providerId: "openai",
      live: [m("gpt-5.1")],
      fallback,
      selectedId: "fb-1",
      showAll: false,
    });
    expect(fromFallback.choices[0].model.label).toBe("Fallback 1");
  });

  it("treats an empty live list as not loaded and sorts loaded local models first", () => {
    expect(
      buildModelChoices({ providerId: "x", live: [], fallback, selectedId: "", showAll: false })
        .source,
    ).toBe("fallback");
    const local = buildModelChoices({
      providerId: "ollama",
      live: [m("b-model"), m("a-model"), m("c-model", { loaded: true })],
      fallback: [],
      selectedId: "",
      showAll: false,
    });
    expect(local.choices.map((c) => c.model.id)).toEqual(["c-model", "a-model", "b-model"]);
  });
});

describe("provider PDF rule", () => {
  it("forces pdf=false for providers that can't read PDFs", () => {
    const models = [m("a"), m("b", { caps: { vision: true, pdf: false, tools: true } })];
    expect(withProviderPdf(models, "native")).toBe(models);
    expect(withProviderPdf(models, "none").map((x) => x.caps.pdf)).toEqual([false, false]);
    expect(
      fromRegistry([{ id: "x", label: "X", supports_vision: true, supports_pdf: true }], "none")[0]
        .caps.pdf,
    ).toBe(false);
  });
});
