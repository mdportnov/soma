import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CLOUD_TTL_MS,
  LOCAL_TTL_MS,
  clearCatalogCache,
  isCatalogStale,
  readCatalogCache,
  writeCatalogCache,
} from "./cache";
import { normalizeOpenAi } from "./catalog";

describe("model catalog cache", () => {
  let items: Map<string, string>;
  beforeEach(() => {
    items = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => items.get(k) ?? null,
      setItem: (k: string, v: string) => items.set(k, v),
      removeItem: (k: string) => items.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const models = normalizeOpenAi({ data: [{ id: "gpt-5" }] });

  it("round-trips per provider and endpoint", () => {
    writeCatalogCache("ollama", "http://localhost:11434", models, 1000);
    expect(readCatalogCache("ollama", "http://localhost:11434")).toMatchObject({
      fetchedAt: 1000,
      models,
    });
    expect(readCatalogCache("ollama", "http://localhost:9999")).toBeNull();
    expect(readCatalogCache("lmstudio", "http://localhost:11434")).toBeNull();
    clearCatalogCache("ollama");
    expect(readCatalogCache("ollama", "http://localhost:11434")).toBeNull();
  });

  it("ignores corrupt or foreign entries", () => {
    items.set("soma.modelCatalog.openai", "{not json");
    expect(readCatalogCache("openai", null)).toBeNull();
    items.set("soma.modelCatalog.openai", JSON.stringify({ v: 2, fetchedAt: 1, models: [] }));
    expect(readCatalogCache("openai", null)).toBeNull();
    items.set("soma.modelCatalog.openai", JSON.stringify({ v: 1, fetchedAt: "x", models: [] }));
    expect(readCatalogCache("openai", null)).toBeNull();
  });

  it("survives a storage that refuses writes", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    });
    expect(writeCatalogCache("openai", null, models, 5).fetchedAt).toBe(5);
    expect(() => clearCatalogCache("openai")).not.toThrow();
  });

  it("expires cloud lists daily and local lists within a minute", () => {
    const entry = writeCatalogCache("openai", null, models, 0);
    expect(isCatalogStale(null, false)).toBe(true);
    expect(isCatalogStale(entry, false, CLOUD_TTL_MS)).toBe(false);
    expect(isCatalogStale(entry, false, CLOUD_TTL_MS + 1)).toBe(true);
    expect(isCatalogStale(entry, true, LOCAL_TTL_MS + 1)).toBe(true);
    expect(isCatalogStale(entry, false, -1)).toBe(true);
  });
});
