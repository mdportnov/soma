import { afterEach, describe, expect, it, vi } from "vitest";
import { fetch } from "@tauri-apps/plugin-http";
import { canListModels, fetchModelList } from "./fetch";

vi.mock("@tauri-apps/plugin-http", () => ({ fetch: vi.fn() }));

const mocked = vi.mocked(fetch);

function json(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

type Call = { url: string; init: RequestInit & { headers: Record<string, string> } };
const calls = (): Call[] =>
  mocked.mock.calls.map(([url, init]) => ({ url: String(url), init: init as Call["init"] }));

afterEach(() => {
  mocked.mockReset();
});

describe("fetchModelList", () => {
  it("anthropic: follows the cursor and sends the key", async () => {
    mocked
      .mockResolvedValueOnce(json({ data: [{ id: "a" }], has_more: true, last_id: "a" }))
      .mockResolvedValueOnce(json({ data: [{ id: "b" }], has_more: false, last_id: "b" }));
    const models = await fetchModelList("anthropic", { apiKey: "k", endpoint: null });
    expect(models.map((m) => m.id)).toEqual(["a", "b"]);
    expect(calls()[1].url).toBe("https://api.anthropic.com/v1/models?limit=1000&after_id=a");
    expect(calls()[0].init.headers["x-api-key"]).toBe("k");
  });

  it("refuses to list without a key where one is required", async () => {
    for (const id of ["anthropic", "openai", "gemini", "deepseek"]) {
      await expect(fetchModelList(id, { apiKey: null, endpoint: null })).rejects.toMatchObject({
        kind: "auth",
      });
    }
    expect(mocked).not.toHaveBeenCalled();
  });

  it("gemini: pages with nextPageToken", async () => {
    mocked
      .mockResolvedValueOnce(json({ models: [{ name: "models/gemini-x" }], nextPageToken: "p2" }))
      .mockResolvedValueOnce(json({ models: [{ name: "models/gemini-y" }] }));
    const models = await fetchModelList("gemini", { apiKey: "g", endpoint: null });
    expect(models.map((m) => m.id)).toEqual(["gemini-x", "gemini-y"]);
    expect(calls()[1].url).toContain("pageToken=p2");
    expect(calls()[0].init.headers["x-goog-api-key"]).toBe("g");
  });

  it("openai, deepseek: bearer auth", async () => {
    mocked.mockResolvedValue(json({ data: [{ id: "gpt-5" }] }));
    await fetchModelList("openai", { apiKey: "o", endpoint: null });
    await fetchModelList("deepseek", { apiKey: "d", endpoint: null });
    expect(calls().map((c) => [c.url, c.init.headers.Authorization])).toEqual([
      ["https://api.openai.com/v1/models", "Bearer o"],
      ["https://api.deepseek.com/models", "Bearer d"],
    ]);
  });

  it("openrouter: public list, all output modalities", async () => {
    mocked.mockResolvedValue(json({ data: [{ id: "x/y" }] }));
    await fetchModelList("openrouter", { apiKey: null, endpoint: null });
    expect(calls()[0].url).toBe("https://openrouter.ai/api/v1/models?output_modalities=all");
    expect(calls()[0].init.headers.Authorization).toBeUndefined();
  });

  it("ollama: tags, then /api/show per model; a failed show only loses detail", async () => {
    mocked.mockImplementation(async (url, init) => {
      if (String(url).endsWith("/api/tags")) {
        return json({ models: [{ model: "gemma3:latest" }, { model: "qwen3:8b" }, { bad: 1 }] });
      }
      const body = JSON.parse(String((init as RequestInit).body));
      if (body.model === "qwen3:8b") return json({ error: "boom" }, 500);
      return json({ capabilities: ["completion", "vision"] });
    });
    const models = await fetchModelList("ollama", {
      apiKey: null,
      endpoint: "http://localhost:11434",
    });
    expect(models.map((m) => [m.id, m.caps.vision])).toEqual([
      ["gemma3:latest", true],
      ["qwen3:8b", null],
    ]);
    const show = calls().find((c) => c.url.endsWith("/api/show"))!;
    expect(show.init.method).toBe("POST");
  });

  it("lmstudio: steps down to older APIs on 404 only", async () => {
    mocked
      .mockResolvedValueOnce(json({ error: "nope" }, 404))
      .mockResolvedValueOnce(json({ error: "nope" }, 404))
      .mockResolvedValueOnce(json({ data: [{ id: "m" }] }));
    const models = await fetchModelList("lmstudio", {
      apiKey: "tok",
      endpoint: "http://localhost:1234",
    });
    expect(models.map((m) => m.id)).toEqual(["m"]);
    expect(calls().map((c) => c.url)).toEqual([
      "http://localhost:1234/api/v1/models",
      "http://localhost:1234/api/v0/models",
      "http://localhost:1234/v1/models",
    ]);
    expect(calls()[0].init.headers.Authorization).toBe("Bearer tok");

    mocked.mockReset();
    mocked.mockResolvedValueOnce(json({ error: "auth" }, 401));
    await expect(
      fetchModelList("lmstudio", { apiKey: null, endpoint: "http://localhost:1234" }),
    ).rejects.toMatchObject({ kind: "auth", status: 401 });
    expect(mocked).toHaveBeenCalledTimes(1);

    mocked.mockReset();
    mocked.mockResolvedValue(json({}, 404));
    await expect(
      fetchModelList("lmstudio", { apiKey: null, endpoint: "http://localhost:1234" }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("lmstudio: a 200 with an error body also steps down", async () => {
    mocked
      .mockResolvedValueOnce(json({ error: "Unexpected endpoint" }))
      .mockResolvedValueOnce(json({ data: [{ id: "m", type: "vlm" }] }));
    const models = await fetchModelList("lmstudio", {
      apiKey: null,
      endpoint: "http://localhost:1234",
    });
    expect(models.map((m) => m.caps.vision)).toEqual([true]);
  });

  it("local providers need an address", async () => {
    await expect(fetchModelList("ollama", { apiKey: null, endpoint: null })).rejects.toMatchObject({
      kind: "bad_request",
    });
  });

  it("classifies transport failures", async () => {
    mocked.mockRejectedValueOnce(new Error("connection refused"));
    await expect(
      fetchModelList("ollama", { apiKey: null, endpoint: "http://localhost:11434" }),
    ).rejects.toMatchObject({ kind: "network", status: undefined });

    mocked.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError("bad");
      },
    } as unknown as Response);
    await expect(fetchModelList("openai", { apiKey: "o", endpoint: null })).rejects.toMatchObject({
      kind: "bad_response",
    });

    mocked.mockResolvedValueOnce(json({ error: "slow down" }, 429));
    await expect(fetchModelList("openai", { apiKey: "o", endpoint: null })).rejects.toMatchObject({
      kind: "rate_limit",
    });

    const controller = new AbortController();
    controller.abort();
    mocked.mockRejectedValueOnce(new Error("aborted"));
    await expect(
      fetchModelList("openai", { apiKey: "o", endpoint: null, signal: controller.signal }),
    ).rejects.toMatchObject({ kind: "cancelled" });
  });

  it("knows which providers it can list", async () => {
    expect(canListModels("ollama")).toBe(true);
    expect(canListModels("nope")).toBe(false);
    await expect(fetchModelList("nope", { apiKey: null, endpoint: null })).rejects.toThrow(
      "Unknown provider",
    );
  });
});
