import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { getConfiguredProvider, hasAiConfiguration, saveAiSettings } from "./index";
import { deleteApiKey, setApiKey, storedKeyHint } from "./keystore";
import { getSetupStatus, isAiConfigured } from "@/lib/setup-state";
import { OpenAIProvider } from "./providers/openai";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const settings = { providerId: "openai", modelId: "demo", customModel: "" };

describe("AI credentials", () => {
  beforeEach(() => {
    const items = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (name: string) => items.get(name) ?? null,
      setItem: (name: string, value: string) => items.set(name, value),
    });
    saveAiSettings(settings);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.resetAllMocks();
  });

  it("keeps legacy profiles usable without probing secrets for navigation", async () => {
    expect(storedKeyHint("openai")).toBeNull();
    expect(await isAiConfigured()).toBe(true);
    expect(await getSetupStatus()).toEqual({ aiConfigured: true });
    expect((await getConfiguredProvider())?.id).toBe("openai");
    expect(invoke).not.toHaveBeenCalled();
  });

  it("shares one key request inside an AI operation and retries after denial", async () => {
    const provider = await getConfiguredProvider();
    vi.mocked(invoke).mockRejectedValueOnce(new Error("denied")).mockResolvedValue("fixture");
    vi.spyOn(OpenAIProvider.prototype, "chat").mockResolvedValue("answer");
    await expect(provider!.chat([])).rejects.toThrow("denied");
    expect(storedKeyHint("openai")).toBeNull();
    expect(await Promise.all([provider!.chat([]), provider!.chat([])])).toEqual([
      "answer",
      "answer",
    ]);
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(storedKeyHint("openai")).toBe(true);
  });

  it("tracks missing keys separately and stores only a presence flag", async () => {
    vi.mocked(invoke).mockResolvedValue(null);
    const provider = await getConfiguredProvider();
    await expect(provider!.chat([])).rejects.toMatchObject({ kind: "auth" });
    expect(hasAiConfiguration()).toBe(false);
    await setApiKey("openai", "fixture");
    expect(localStorage.getItem("soma.aiKeyPresent.openai")).toBe("1");
    expect(hasAiConfiguration()).toBe(true);
    await deleteApiKey("openai");
    expect(await getConfiguredProvider()).toBeNull();
    expect(storedKeyHint("gemini")).toBeNull();
  });
});
