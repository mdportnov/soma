import { describe, expect, it } from "vitest";
import { OllamaProvider } from "./ollama";
import { drainNdjsonLines } from "./base";
import { AIProviderError } from "../types";

type Sent = { url: string; body: any };

function capture(reply: unknown, lines: unknown[] = []) {
  const sent: Sent[] = [];
  const Captured = class extends OllamaProvider {
    protected async postJson(url: string, _headers: Record<string, string>, body: unknown) {
      sent.push({ url, body });
      if (reply instanceof Error) throw reply;
      return reply;
    }
    protected async postStream(
      url: string,
      _headers: Record<string, string>,
      body: unknown,
      _signal: AbortSignal | undefined,
      onEvent: (data: string, event: string | null) => void,
      framing?: "sse" | "ndjson",
    ) {
      sent.push({ url, body: { ...(body as object), framing } });
      for (const line of lines) onEvent(JSON.stringify(line), null);
    }
  };
  return { Captured, sent };
}

const reply = (content: string, extra: Record<string, unknown> = {}) => ({
  message: { role: "assistant", content },
  done: true,
  done_reason: "stop",
  prompt_eval_count: 900,
  eval_count: 40,
  ...extra,
});
const doc = (mimeType: string) => ({ base64: "QUJD", mimeType, fileName: "r" });
const tools = [{ name: "find", description: "d", inputSchema: { type: "object" } }];

describe("OllamaProvider (native /api/chat)", () => {
  it("sends images as raw base64 with a 16k context and thinking off", async () => {
    const { Captured, sent } = capture(reply('{"a":1}'));
    const provider = new Captured("", "gemma3", "http://127.0.0.1:9999");
    await expect(provider.extractStructured(doc("image/png"), "prompt", 2000)).resolves.toEqual({
      a: 1,
    });
    expect(sent[0].url).toBe("http://127.0.0.1:9999/api/chat");
    expect(sent[0].body).toMatchObject({
      model: "gemma3",
      stream: false,
      think: false,
      options: { num_ctx: 16384, num_predict: 2000 },
      messages: [{ role: "user", content: "prompt", images: ["QUJD"] }],
    });
  });

  it("refuses PDFs before any request", async () => {
    const { Captured, sent } = capture(reply("{}"));
    await expect(
      new Captured("", "m").extractStructured(doc("application/pdf"), "p"),
    ).rejects.toMatchObject({ kind: "unsupported_input" });
    expect(sent).toHaveLength(0);
  });

  it("flags a context that filled up instead of trusting a cut document", async () => {
    const { Captured } = capture(
      reply('{"a":', { done_reason: "length", prompt_eval_count: 16000, eval_count: 384 }),
    );
    await expect(
      new Captured("", "m").extractStructured(doc("image/png"), "p"),
    ).rejects.toMatchObject({ kind: "too_large" });
  });

  it("explains empty replies, reasoning-only replies, missing models and a stopped server", async () => {
    await expect(new (capture(reply("")).Captured)("", "m").testKey()).rejects.toThrow(
      "Empty response from Ollama",
    );
    const thinking = capture({ ...reply(""), message: { content: "", thinking: "hmm" } });
    await expect(new thinking.Captured("", "m").testKey()).rejects.toThrow("reasoning");
    const missing = capture(
      new AIProviderError(
        'ollama API error 404: {"error":"model \'x\' not found"}',
        404,
        "bad_request",
      ),
    );
    await expect(new missing.Captured("", "x").testKey()).rejects.toThrow("ollama pull x");
    const down = capture(new AIProviderError("Network error: refused", undefined, "network"));
    await expect(new down.Captured("", "m").testKey()).rejects.toThrow(
      "Can't reach Ollama at http://localhost:11434",
    );
    const slow = capture(new AIProviderError("Request timed out after 1ms", undefined, "network"));
    await expect(new slow.Captured("", "m").testKey()).rejects.toThrow("timed out");
  });

  it("runs tool rounds in Ollama's message format", async () => {
    const { Captured, sent } = capture({
      ...reply(""),
      message: {
        content: "",
        tool_calls: [
          { function: { name: "find", arguments: { q: "tsh" } } },
          { function: { name: "find", arguments: '{"q":"ft4"}' } },
          { function: { name: "find", arguments: "{bad" } },
        ],
      },
    });
    const provider = new Captured("", "qwen3");
    const result = await provider.runAgentTurn({
      systemPrompt: "sys",
      messages: [
        { role: "user", content: "q" },
        {
          role: "assistant",
          content: "",
          toolCalls: [{ id: "call_0", name: "find", arguments: { q: "a" } }],
        },
        { role: "tool", content: "r", toolCallId: "call_0", name: "find" },
      ],
      tools,
    });
    expect(result).toEqual({
      kind: "tool_calls",
      content: "",
      calls: [
        { id: "call_0", name: "find", arguments: { q: "tsh" } },
        { id: "call_1", name: "find", arguments: { q: "ft4" } },
        { id: "call_2", name: "find", arguments: {} },
      ],
    });
    expect(sent[0].body.messages).toEqual([
      { role: "system", content: "sys" },
      { role: "user", content: "q" },
      {
        role: "assistant",
        content: "",
        tool_calls: [{ type: "function", function: { name: "find", arguments: { q: "a" } } }],
      },
      { role: "tool", tool_name: "find", content: "r" },
    ]);
    expect(sent[0].body.tools[0].function.name).toBe("find");

    const plain = capture(reply("answer"));
    await expect(
      new plain.Captured("", "m").runAgentTurn({ systemPrompt: "s", messages: [], tools: [] }),
    ).resolves.toEqual({ kind: "message", content: "answer" });
    expect(plain.sent[0].body.tools).toBeUndefined();
  });

  it("streams NDJSON text and tool calls", async () => {
    const deltas: string[] = [];
    const { Captured, sent } = capture(null, [
      { message: { content: "", thinking: "…" } },
      { message: { content: "Hel" } },
      { message: { content: "lo", tool_calls: [{ function: { name: "find", arguments: {} } }] } },
      { message: { content: "" }, done: true, done_reason: "stop", eval_count: 3 },
    ]);
    const result = await new Captured("", "m").runAgentTurn({
      systemPrompt: "s",
      messages: [{ role: "user", content: "q" }],
      tools,
      onTextDelta: (d) => deltas.push(d),
    });
    expect(deltas).toEqual(["Hel", "lo"]);
    expect(result).toMatchObject({ kind: "tool_calls", content: "Hello" });
    expect(sent[0].body).toMatchObject({ stream: true, framing: "ndjson" });

    const cut = capture(null, [{ message: { content: "Hel" } }]);
    await expect(
      new cut.Captured("", "m").runAgentTurn({
        systemPrompt: "s",
        messages: [],
        tools: [],
        onTextDelta: () => {},
      }),
    ).rejects.toThrow("stopped before finishing");

    const failing = capture(null, [{ error: "model crashed" }]);
    await expect(
      new failing.Captured("", "m").runAgentTurn({
        systemPrompt: "s",
        messages: [],
        tools: [],
        onTextDelta: () => {},
      }),
    ).rejects.toThrow("model crashed");
  });

  it("splits NDJSON lines and keeps the unfinished tail", () => {
    const seen: string[] = [];
    expect(drainNdjsonLines('{"a":1}\n\n {"b":2} \n{"c"', (d) => seen.push(d))).toBe('{"c"');
    expect(seen).toEqual(['{"a":1}', '{"b":2}']);
  });
});
