import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import {
  buildProvider,
  getConfiguredProvider,
  hasAiConfiguration,
  loadAiSettings,
  migrateAiSettings,
  modelRegistry,
  providerEndpoint,
  providerNeedsKey,
  resolveApiKey,
  saveAiSettings,
} from "./index";
import { OllamaProvider } from "./providers/ollama";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

describe("AI settings", () => {
  let items: Map<string, string>;
  beforeEach(() => {
    items = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => items.get(k) ?? null,
      setItem: (k: string, v: string) => items.set(k, v),
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it("folds a legacy custom model into the selection and drops stale caps", () => {
    expect(
      migrateAiSettings({
        providerId: "openai",
        modelId: "gpt-5",
        customModel: " gpt-9-preview ",
        modelCaps: { vision: true, pdf: true, tools: true },
      }),
    ).toEqual({ providerId: "openai", modelId: "gpt-9-preview", customModel: "", modelCaps: null });
    expect(
      migrateAiSettings({ providerId: "x", modelId: "m", modelCaps: { vision: false } }),
    ).toMatchObject({ modelId: "m", modelCaps: { vision: false } });
    expect(migrateAiSettings(null)).toEqual({ providerId: "", modelId: "", customModel: "" });
    expect(
      migrateAiSettings({ endpoints: { ollama: "http://localhost:1", bad: 5 }, modelId: 3 }),
    ).toMatchObject({ modelId: "", endpoints: { ollama: "http://localhost:1" } });
  });

  it("loads defaults from empty or corrupt storage", () => {
    expect(loadAiSettings().providerId).toBe("");
    items.set("soma.aiSettings", "{oops");
    expect(loadAiSettings().modelId).toBe("");
    saveAiSettings({ providerId: "gemini", modelId: "g", customModel: "x" });
    expect(loadAiSettings().modelId).toBe("x");
  });

  it("every registry provider can be built", () => {
    for (const p of modelRegistry) {
      expect(buildProvider(p.id, "k", "m", p.defaultBaseUrl ?? null).id).toBe(p.id);
      expect(["required", "optional", "none"]).toContain(p.auth);
      if (p.kind === "local") expect(p.defaultBaseUrl).toMatch(/^http:\/\/localhost:\d+$/);
    }
    expect(() => buildProvider("nope", "k", "m")).toThrow("Unknown AI provider");
  });

  it("local providers need no key and use the saved address", async () => {
    const settings = {
      providerId: "ollama",
      modelId: "gemma3",
      customModel: "",
      endpoints: { ollama: "http://127.0.0.1:9999/v1" },
    };
    expect(providerNeedsKey("ollama")).toBe(false);
    expect(providerNeedsKey("lmstudio")).toBe(false);
    expect(providerNeedsKey("anthropic")).toBe(true);
    expect(providerEndpoint(settings)).toBe("http://127.0.0.1:9999");
    expect(providerEndpoint({ ...settings, endpoints: {} })).toBe("http://localhost:11434");
    expect(providerEndpoint({ ...settings, providerId: "openai" })).toBeNull();
    expect(hasAiConfiguration(settings)).toBe(true);
    expect(hasAiConfiguration({ ...settings, modelId: "" })).toBe(false);

    const spy = vi.spyOn(OllamaProvider.prototype, "chat").mockResolvedValue("hi");
    const provider = await getConfiguredProvider(settings);
    await expect(provider!.chat([{ role: "user", content: "q" }])).resolves.toBe("hi");
    expect(invoke).not.toHaveBeenCalled();
    expect((spy.mock.contexts[0] as any).endpoint).toBe("http://127.0.0.1:9999");
  });

  it("resolves keys by the provider's auth mode", async () => {
    await expect(resolveApiKey("ollama")).resolves.toBe("");
    expect(invoke).not.toHaveBeenCalled();
    vi.mocked(invoke).mockResolvedValue(null);
    await expect(resolveApiKey("lmstudio")).resolves.toBe("");
    await expect(resolveApiKey("deepseek")).rejects.toMatchObject({ kind: "auth" });
    vi.mocked(invoke).mockResolvedValue("sk-1");
    await expect(resolveApiKey("deepseek")).resolves.toBe("sk-1");
  });

  it("cloud providers still need a key hint that isn't 'absent'", () => {
    const s = { providerId: "deepseek", modelId: "deepseek-flash", customModel: "" };
    expect(hasAiConfiguration(s)).toBe(true);
    items.set("soma.aiKeyPresent.deepseek", "0");
    expect(hasAiConfiguration(s)).toBe(false);
  });
});
