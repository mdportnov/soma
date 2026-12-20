import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetch } from "@tauri-apps/plugin-http";
import {
  DeepSeekProvider,
  LmStudioProvider,
  OpenRouterProvider,
  stripThinking,
} from "./openai-compat";

vi.mock("@tauri-apps/plugin-http", () => ({ fetch: vi.fn() }));
const listing = vi.mocked(fetch);
beforeEach(() => {
  listing.mockReset();
  listing.mockRejectedValue(new Error("no server"));
});
import { AIProviderError } from "../types";

type Sent = { url: string; headers: Record<string, string>; body: any };

/** Captures the request instead of sending it; replies with `reply` or throws it. */
function capture<T extends new (...args: any[]) => any>(Base: T, reply: unknown) {
  const sent: Sent[] = [];
  const Captured = class extends (Base as any) {
    protected async postJson(url: string, headers: Record<string, string>, body: unknown) {
      sent.push({ url, headers, body });
      if (reply instanceof Error) throw reply;
      return reply;
    }
  } as unknown as T;
  return { Captured, sent };
}

const doc = (mimeType: string) => ({ base64: "QUJD", mimeType, fileName: "r.pdf" });
const answer = (content: string) => ({ choices: [{ message: { content } }] });

describe("OpenAI-compatible providers", () => {
  it("sends to each provider's endpoint with the right auth", async () => {
    const cases: [any, unknown[], string, string | undefined][] = [
      [OpenRouterProvider, ["k", "m"], "https://openrouter.ai/api/v1/chat/completions", "Bearer k"],
      [DeepSeekProvider, ["k", "m"], "https://api.deepseek.com/chat/completions", "Bearer k"],
      [
        LmStudioProvider,
        ["", "m", "http://127.0.0.1:5555"],
        "http://127.0.0.1:5555/v1/chat/completions",
        undefined,
      ],
    ];
    for (const [Base, args, url, auth] of cases) {
      const { Captured, sent } = capture(Base, answer('{"ok":true}'));
      const provider = new (Captured as any)(...args);
      await provider.extractStructured(doc("image/png"), "prompt");
      expect(sent[0].url).toBe(url);
      expect(sent[0].headers.Authorization).toBe(auth);
      expect(sent[0].body.messages[0].content[0]).toEqual({
        type: "image_url",
        image_url: { url: "data:image/png;base64,QUJD" },
      });
    }
  });

  it("sends PDFs as files to OpenRouter and refuses them elsewhere before any request", async () => {
    const router = capture(OpenRouterProvider, answer("{}"));
    await new (router.Captured as any)("k", "m").extractStructured(doc("application/pdf"), "p");
    expect(router.sent[0].body.messages[0].content[0].type).toBe("file");

    for (const Base of [DeepSeekProvider, LmStudioProvider]) {
      const { Captured, sent } = capture(Base, answer("{}"));
      await expect(
        new (Captured as any)("k", "m").extractStructured(doc("application/pdf"), "p"),
      ).rejects.toMatchObject({ kind: "unsupported_input" });
      expect(sent).toHaveLength(0);
    }
  });

  it("explains a local runner that isn't running", async () => {
    const { Captured } = capture(
      LmStudioProvider,
      new AIProviderError("Network error: connection refused", undefined, "network"),
    );
    await expect(new (Captured as any)("", "m").testKey()).rejects.toThrow(
      "Can't reach LM Studio at http://localhost:1234 — is it running?",
    );
    const slow = capture(
      LmStudioProvider,
      new AIProviderError("Request timed out after 300000ms", undefined, "network"),
    );
    await expect(new (slow.Captured as any)("", "m").testKey()).rejects.toThrow("timed out");
    const cloud = capture(
      DeepSeekProvider,
      new AIProviderError("Network error: offline", undefined, "network"),
    );
    await expect(new (cloud.Captured as any)("k", "m").testKey()).rejects.toThrow("offline");
  });

  it("drops inline reasoning before parsing JSON", async () => {
    const { Captured } = capture(LmStudioProvider, answer('<think>{maybe} hmm</think>\n{"a":1}'));
    await expect(
      new (Captured as any)("", "m").extractStructured(doc("image/jpeg"), "p"),
    ).resolves.toEqual({ a: 1 });
    expect(stripThinking("  <THINK>x</THINK>  hi ")).toBe("hi");
    expect(stripThinking("no think")).toBe("no think");
  });

  it("turns DeepSeek's default thinking off on every request", async () => {
    const { Captured, sent } = capture(DeepSeekProvider, answer("ok"));
    const provider = new (Captured as any)("k", "deepseek-flash");
    await provider.chat([{ role: "user", content: "hi" }]);
    await provider.runAgentTurn({
      systemPrompt: "s",
      messages: [{ role: "user", content: "hi" }],
      tools: [],
    });
    expect(sent.map((x) => x.body.thinking)).toEqual([{ type: "disabled" }, { type: "disabled" }]);
    const router = capture(OpenRouterProvider, answer("ok"));
    await new (router.Captured as any)("k", "m").chat([{ role: "user", content: "hi" }]);
    expect(router.sent[0].body.thinking).toBeUndefined();
    expect(router.sent[0].headers["X-OpenRouter-Title"]).toBe("Soma Health Dashboard");
  });

  it("explains a reply spent entirely on reasoning", async () => {
    const { Captured } = capture(LmStudioProvider, {
      choices: [{ message: { content: "", reasoning_content: "Let me think about this…" } }],
    });
    await expect(new (Captured as any)("", "qwen3").testKey()).rejects.toThrow(
      "whole token budget on reasoning",
    );
  });

  it("explains a local model that isn't loaded", async () => {
    const { Captured } = capture(
      LmStudioProvider,
      new AIProviderError(
        'lmstudio API error 404: {"error":"Model qwen is not loaded"}',
        404,
        "bad_request",
      ),
    );
    await expect(new (Captured as any)("", "qwen").testKey()).rejects.toThrow(
      "LM Studio couldn't run “qwen”",
    );
    const other = capture(
      LmStudioProvider,
      new AIProviderError("lmstudio API error 400: bad image", 400, "bad_request"),
    );
    await expect(new (other.Captured as any)("", "qwen").testKey()).rejects.toThrow("bad image");
  });

  it("omits an empty tools list and reports empty replies by provider name", async () => {
    const { Captured, sent } = capture(DeepSeekProvider, answer(""));
    await expect(
      new (Captured as any)("k", "m").runAgentTurn({
        systemPrompt: "s",
        messages: [{ role: "user", content: "hi" }],
        tools: [],
      }),
    ).rejects.toThrow("Empty response from DeepSeek");
    expect(sent[0].body.tools).toBeUndefined();
  });

  it("sends OpenRouter reasoning blocks back with the tool round", async () => {
    const details = [{ type: "reasoning.encrypted", data: "x", id: "r1" }];
    const { Captured, sent } = capture(OpenRouterProvider, {
      choices: [
        {
          message: {
            content: "",
            reasoning_details: details,
            tool_calls: [{ id: "c1", function: { name: "t", arguments: "{}" } }],
          },
        },
      ],
    });
    const provider = new (Captured as any)("k", "m");
    const first = await provider.runAgentTurn({
      systemPrompt: "s",
      messages: [{ role: "user", content: "q" }],
      tools: [{ name: "t", description: "d", inputSchema: { type: "object" } }],
    });
    expect(first.replay).toEqual({ reasoning_details: details });
    await provider.runAgentTurn({
      systemPrompt: "s",
      messages: [
        { role: "user", content: "q" },
        { role: "assistant", content: "", toolCalls: first.calls, replay: first.replay },
        { role: "tool", content: "r", toolCallId: "c1", name: "t" },
      ],
      tools: [{ name: "t", description: "d", inputSchema: { type: "object" } }],
    });
    expect(sent[1].body.messages[2]).toMatchObject({
      role: "assistant",
      reasoning_details: details,
    });
  });

  it("explains a document that overflowed a local model's context", async () => {
    const { Captured } = capture(
      LmStudioProvider,
      new AIProviderError(
        "lmstudio API error 400: Trying to keep the first 15857 tokens when context the overflows",
        400,
        "bad_request",
      ),
    );
    await expect(new (Captured as any)("", "m").testKey()).rejects.toMatchObject({
      kind: "too_large",
    });
  });
});

describe("LM Studio model loading", () => {
  const listed = (models: unknown[]) =>
    ({ ok: true, json: async () => ({ models }) }) as unknown as Response;

  it("loads an unloaded model with 16k context (capped by the model) once", async () => {
    listing.mockResolvedValue(
      listed([{ key: "m", type: "llm", loaded_instances: [], max_context_length: 8192 }]),
    );
    const { Captured, sent } = capture(LmStudioProvider, answer("ok"));
    const provider = new (Captured as any)("tok", "m", "http://localhost:1234");
    await provider.testKey();
    await provider.testKey();
    expect(sent.map((x) => x.url)).toEqual([
      "http://localhost:1234/api/v1/models/load",
      "http://localhost:1234/v1/chat/completions",
      "http://localhost:1234/v1/chat/completions",
    ]);
    expect(sent[0].body).toEqual({ model: "m", context_length: 8192 });
    expect(sent[0].headers.Authorization).toBe("Bearer tok");
    expect(listing).toHaveBeenCalledTimes(1);
  });

  it("leaves loaded models, other types and old servers alone", async () => {
    for (const reply of [
      listed([{ key: "m", type: "llm", loaded_instances: [{ id: "m" }] }]),
      listed([{ key: "m", type: "embedding", loaded_instances: [] }]),
      listed([{ key: "other", type: "llm", loaded_instances: [] }]),
      { ok: false, json: async () => ({}) } as unknown as Response,
    ]) {
      listing.mockResolvedValueOnce(reply);
      const { Captured, sent } = capture(LmStudioProvider, answer("ok"));
      await new (Captured as any)("", "m").testKey();
      expect(sent.map((x) => x.url)).toEqual(["http://localhost:1234/v1/chat/completions"]);
    }
  });

  it("reports a failed load and retries it on the next request", async () => {
    listing.mockResolvedValue(listed([{ key: "m", type: "llm", loaded_instances: [] }]));
    const { Captured } = capture(
      LmStudioProvider,
      new AIProviderError("lmstudio API error 500: out of memory", 500, "unknown"),
    );
    const provider = new (Captured as any)("", "m");
    await expect(provider.testKey()).rejects.toThrow("LM Studio couldn't load “m”");
    await expect(provider.testKey()).rejects.toThrow("couldn't load");
    expect(listing).toHaveBeenCalledTimes(2);
  });
});
