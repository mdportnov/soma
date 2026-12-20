import { BaseProvider, type CompletionRequest } from "./base";
import { LOCAL_CONTEXT_TOKENS, LOCAL_TRANSPORT, stripThinking } from "./openai-compat";
import {
  AIProviderError,
  type AgentTurnRequest,
  type AgentTurnResult,
  type AIToolCall,
} from "../types";

type OllamaReply = {
  message?: { content?: unknown; thinking?: unknown; tool_calls?: unknown };
  done_reason?: unknown;
  prompt_eval_count?: unknown;
  eval_count?: unknown;
};

/**
 * Ollama through its native `/api/chat`: unlike the OpenAI-compatible route it
 * takes `num_ctx`, so a lab report is not silently cut to the server's default
 * context (4k on most machines). Thinking is turned off where the model allows,
 * so reasoning can't eat the answer's token budget.
 */
export class OllamaProvider extends BaseProvider {
  readonly id = "ollama";

  constructor(
    apiKey: string,
    model: string,
    private readonly endpoint = "http://localhost:11434",
  ) {
    super(apiKey, model, LOCAL_TRANSPORT);
  }

  private get chatUrl(): string {
    return `${this.endpoint}/api/chat`;
  }

  private get headers(): Record<string, string> {
    return this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {};
  }

  private body(messages: unknown[], maxTokens: number, extra: Record<string, unknown> = {}) {
    return {
      model: this.model,
      messages,
      stream: false,
      think: false,
      options: { num_ctx: LOCAL_CONTEXT_TOKENS, num_predict: maxTokens },
      ...extra,
    };
  }

  private explain(e: unknown): never {
    // Only a refused connection means "not running"; timeouts and dropped streams keep their message.
    if (e instanceof AIProviderError && e.kind === "network" && /^Network error:/.test(e.message)) {
      throw new AIProviderError(
        `Can't reach Ollama at ${this.endpoint} — is it running?`,
        undefined,
        "network",
      );
    }
    if (e instanceof AIProviderError && e.status === 404 && /not found/i.test(e.message)) {
      throw new AIProviderError(
        `Ollama doesn't have “${this.model}”. Download it with “ollama pull ${this.model}” and try again.`,
        404,
        "bad_request",
      );
    }
    throw e;
  }

  /** Fails loudly when the context filled up: the document was cut and the answer can't be trusted. */
  private checkReply(data: OllamaReply, text: string): void {
    const used = num(data.prompt_eval_count) + num(data.eval_count);
    if (data.done_reason === "length" && used >= LOCAL_CONTEXT_TOKENS - 16) {
      throw new AIProviderError(
        `The document didn't fit into the model's ${LOCAL_CONTEXT_TOKENS}-token context in Ollama. Try a smaller page or a model with a longer context.`,
        undefined,
        "too_large",
      );
    }
    if (text) return;
    const thought = data.message?.thinking;
    if (typeof thought === "string" && thought.trim()) {
      throw new AIProviderError(
        "Ollama: the model used its whole token budget on reasoning and returned no answer. Pick a non-reasoning model.",
        undefined,
        "bad_response",
      );
    }
    throw new AIProviderError("Empty response from Ollama", undefined, "bad_response");
  }

  protected async complete(req: CompletionRequest): Promise<string> {
    const texts: string[] = [];
    const images: string[] = [];
    for (const part of req.parts) {
      if (part.type === "text") texts.push(part.text);
      else if (part.doc.mimeType === "application/pdf") {
        throw new AIProviderError(
          "Ollama models can't read PDF files",
          undefined,
          "unsupported_input",
        );
      } else images.push(part.doc.base64);
    }
    const messages = [
      ...(req.system ? [{ role: "system", content: req.system }] : []),
      ...(req.history ?? []).map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: texts.join("\n\n"), ...(images.length ? { images } : {}) },
    ];
    let data: OllamaReply;
    try {
      data = await this.postJson(
        this.chatUrl,
        this.headers,
        this.body(messages, req.maxTokens),
        req.signal,
      );
    } catch (e) {
      this.explain(e);
    }
    const text = stripThinking(
      typeof data.message?.content === "string" ? data.message.content : "",
    );
    this.checkReply(data, text);
    return text;
  }

  async runAgentTurn(request: AgentTurnRequest): Promise<AgentTurnResult> {
    const messages = [
      { role: "system", content: request.systemPrompt },
      ...request.messages.map((message) => {
        if (message.role === "tool") {
          return { role: "tool", tool_name: message.name, content: message.content };
        }
        if (message.role === "assistant") {
          return {
            role: "assistant",
            content: message.content,
            ...(message.toolCalls?.length
              ? {
                  tool_calls: message.toolCalls.map((call) => ({
                    type: "function",
                    function: { name: call.name, arguments: call.arguments },
                  })),
                }
              : {}),
          };
        }
        return { role: "user", content: message.content };
      }),
    ];
    const tools = request.tools.length
      ? {
          tools: request.tools.map((tool) => ({
            type: "function",
            function: {
              name: tool.name,
              description: tool.description,
              parameters: tool.inputSchema,
            },
          })),
        }
      : {};
    let data: OllamaReply;
    try {
      data = request.onTextDelta
        ? await this.stream(this.body(messages, 4096, { ...tools, stream: true }), request)
        : await this.postJson(
            this.chatUrl,
            this.headers,
            this.body(messages, 4096, tools),
            request.signal,
          );
    } catch (e) {
      this.explain(e);
    }
    const calls = toolCalls(data.message?.tool_calls);
    const content = stripThinking(
      typeof data.message?.content === "string" ? data.message.content : "",
    );
    if (calls.length) return { kind: "tool_calls", content, calls };
    this.checkReply(data, content);
    return { kind: "message", content };
  }

  /** Reads the NDJSON stream into one reply; tool calls arrive whole, possibly over several lines. */
  private async stream(body: unknown, request: AgentTurnRequest): Promise<OllamaReply> {
    let content = "";
    let thinking = "";
    const calls: unknown[] = [];
    const finals: OllamaReply[] = [];
    await this.postStream(
      this.chatUrl,
      this.headers,
      body,
      request.signal,
      (line) => {
        const chunk = JSON.parse(line);
        if (chunk.error) {
          throw new AIProviderError(
            `Ollama stream error: ${String(chunk.error)}`,
            undefined,
            "unknown",
          );
        }
        const message = chunk.message ?? {};
        if (typeof message.content === "string" && message.content) {
          content += message.content;
          request.onTextDelta?.(message.content);
        }
        if (typeof message.thinking === "string") thinking += message.thinking;
        if (Array.isArray(message.tool_calls)) calls.push(...message.tool_calls);
        if (chunk.done) finals.push(chunk);
      },
      "ndjson",
    );
    // "A stream that ends without done: true is incomplete, even with HTTP 200."
    const last = finals.at(-1);
    if (!last) {
      throw new AIProviderError("Ollama stopped before finishing the reply", undefined, "network");
    }
    return { ...last, message: { content, thinking, tool_calls: calls } };
  }
}

function toolCalls(raw: unknown): AIToolCall[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((call: any, i) => {
    const args = call?.function?.arguments;
    let parsed: Record<string, unknown> = {};
    if (args && typeof args === "object") parsed = args;
    else if (typeof args === "string") {
      try {
        parsed = JSON.parse(args);
      } catch {
        parsed = {};
      }
    }
    return {
      id: typeof call?.id === "string" && call.id ? call.id : `call_${i}`,
      name: String(call?.function?.name ?? ""),
      arguments: parsed,
    };
  });
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
