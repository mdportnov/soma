import { fetch } from "@tauri-apps/plugin-http";
import { BaseProvider, type CompletionRequest, type TransportConfig } from "./base";
import { AIProviderError, type AgentTurnRequest, type AgentTurnResult } from "../types";

export type CompatConfig = {
  id: string;
  /** Human name, used in error messages ("Can't reach Ollama at …"). */
  label: string;
  /** API root that `/chat/completions` hangs off, e.g. "https://api.deepseek.com". */
  baseUrl: string;
  headers?: Record<string, string>;
  /** Accepts a PDF as a `file` content part (OpenRouter). Otherwise images only. */
  pdf: boolean;
  /** A runner on this machine: friendlier connection errors. */
  local?: boolean;
  /** Provider-specific request fields merged into every body. */
  extraBody?: Record<string, unknown>;
  transport?: Partial<TransportConfig>;
};

/**
 * Any OpenAI-compatible Chat Completions endpoint: OpenRouter, DeepSeek and
 * local runners (Ollama, LM Studio). One adapter, configured per provider.
 */
export class OpenAICompatibleProvider extends BaseProvider {
  readonly id: string;

  constructor(
    apiKey: string,
    model: string,
    protected readonly config: CompatConfig,
  ) {
    super(apiKey, model, config.transport);
    this.id = config.id;
  }

  private get completionsUrl(): string {
    return `${this.config.baseUrl}/chat/completions`;
  }

  private get requestHeaders(): Record<string, string> {
    return {
      ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
      ...this.config.headers,
    };
  }

  /** Runs before every request; LM Studio uses it to load the model with enough context. */
  protected async prepare(_signal?: AbortSignal): Promise<void> {}

  /** Re-labels local-runner failures ("connection refused", model not loaded, context full). */
  protected explain(e: unknown): never {
    if (
      this.config.local &&
      e instanceof AIProviderError &&
      (e.kind === "bad_request" || e.kind === "unknown" || e.kind === "too_large") &&
      /context (length|size|window)|context\b.*\boverflow|n_keep|keep the first \d+ tokens|exceeds? the context/i.test(
        e.message,
      )
    ) {
      throw new AIProviderError(
        `The document didn't fit into the model's context in ${this.config.label}. Reload the model with a context length of 16k or more and try again. ${e.message}`,
        e.status,
        "too_large",
      );
    }
    if (
      this.config.local &&
      e instanceof AIProviderError &&
      e.kind === "bad_request" &&
      /not (be )?loaded|no models? (are )?loaded|not found|failed to load|does not exist/i.test(
        e.message,
      )
    ) {
      throw new AIProviderError(
        `${this.config.label} couldn't run “${this.model}”. Load it in ${this.config.label} (or turn on just-in-time loading) and try again. ${e.message}`,
        e.status,
        "bad_request",
      );
    }
    if (
      this.config.local &&
      e instanceof AIProviderError &&
      e.kind === "network" &&
      /^Network error:/.test(e.message)
    ) {
      throw new AIProviderError(
        `Can't reach ${this.config.label} at ${this.config.baseUrl.replace(/\/v1$/, "")} — is it running?`,
        undefined,
        "network",
      );
    }
    throw e;
  }

  async runAgentTurn(request: AgentTurnRequest): Promise<AgentTurnResult> {
    const messages = request.messages.map((message) => {
      if (message.role === "tool") {
        return {
          role: "tool",
          tool_call_id: message.toolCallId,
          name: message.name,
          content: message.content,
        };
      }
      if (message.role === "assistant") {
        return {
          ...message.replay,
          role: "assistant",
          content: message.content || null,
          ...(message.toolCalls?.length
            ? {
                tool_calls: message.toolCalls.map((call) => ({
                  id: call.id,
                  type: "function",
                  function: { name: call.name, arguments: JSON.stringify(call.arguments) },
                })),
              }
            : {}),
        };
      }
      return { role: "user", content: message.content };
    });
    const body = {
      ...this.config.extraBody,
      model: this.model,
      max_tokens: 4096,
      messages: [{ role: "system", content: request.systemPrompt }, ...messages],
      ...(request.tools.length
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
        : {}),
    };
    let data: any;
    try {
      await this.prepare(request.signal);
      data = request.onTextDelta
        ? await this.streamCompletion(
            this.completionsUrl,
            this.requestHeaders,
            { ...body, stream: true },
            request,
          )
        : await this.postJson(this.completionsUrl, this.requestHeaders, body, request.signal);
    } catch (e) {
      this.explain(e);
    }
    const message = data.choices?.[0]?.message;
    const calls = (message?.tool_calls ?? []).map((call: any) => ({
      id: String(call.id),
      name: String(call.function?.name),
      arguments: parseToolArguments(call.function?.arguments),
    }));
    const content = typeof message?.content === "string" ? stripThinking(message.content) : "";
    // OpenRouter: reasoning models continue a tool round only from their own
    // reasoning blocks, sent back unmodified with the assistant turn.
    const details = message?.reasoning_details;
    const replay =
      Array.isArray(details) && details.length ? { reasoning_details: details } : undefined;
    if (calls.length) return { kind: "tool_calls", content, calls, ...(replay ? { replay } : {}) };
    if (!content) this.emptyReply(message);
    return { kind: "message", content };
  }

  /** Accumulates chat-completion deltas (text and indexed tool-call fragments) into one message. */
  private async streamCompletion(
    url: string,
    headers: Record<string, string>,
    body: unknown,
    request: AgentTurnRequest,
  ): Promise<any> {
    let content = "";
    let reasoning = "";
    const reasoningDetails: unknown[] = [];
    const calls: Array<{ id: string; function: { name: string; arguments: string } }> = [];
    await this.postStream(url, headers, body, request.signal, (data) => {
      const chunk = JSON.parse(data);
      if (chunk.error) {
        throw new AIProviderError(
          `${this.id} stream error: ${chunk.error.message ?? "unknown"}`,
          undefined,
          "unknown",
        );
      }
      const delta = chunk.choices?.[0]?.delta;
      if (!delta) return;
      if (typeof delta.content === "string" && delta.content) {
        content += delta.content;
        request.onTextDelta?.(delta.content);
      }
      const thought = delta.reasoning_content ?? delta.reasoning;
      if (typeof thought === "string") reasoning += thought;
      if (Array.isArray(delta.reasoning_details)) reasoningDetails.push(...delta.reasoning_details);
      for (const part of delta.tool_calls ?? []) {
        const index = typeof part.index === "number" ? part.index : calls.length;
        const call = (calls[index] ??= { id: "", function: { name: "", arguments: "" } });
        if (part.id) call.id = part.id;
        if (part.function?.name) call.function.name += part.function.name;
        const args = part.function?.arguments;
        if (typeof args === "string") call.function.arguments += args;
        else if (args && typeof args === "object") call.function.arguments = JSON.stringify(args);
      }
    });
    return {
      choices: [
        {
          message: {
            content,
            reasoning,
            reasoning_details: reasoningDetails,
            tool_calls: calls.filter(Boolean),
          },
        },
      ],
    };
  }

  protected async complete(req: CompletionRequest): Promise<string> {
    const content = req.parts.map((p) => {
      if (p.type === "text") return { type: "text", text: p.text };
      if (p.doc.mimeType === "application/pdf") {
        if (!this.config.pdf) {
          throw new AIProviderError(
            `${this.config.label} models can't read PDF files`,
            undefined,
            "unsupported_input",
          );
        }
        return {
          type: "file",
          file: {
            filename: p.doc.fileName ?? "document.pdf",
            file_data: `data:application/pdf;base64,${p.doc.base64}`,
          },
        };
      }
      return {
        type: "image_url",
        image_url: { url: `data:${p.doc.mimeType};base64,${p.doc.base64}` },
      };
    });

    let data: any;
    try {
      await this.prepare(req.signal);
      data = await this.postJson(
        this.completionsUrl,
        this.requestHeaders,
        {
          ...this.config.extraBody,
          model: this.model,
          max_tokens: req.maxTokens,
          messages: [
            ...(req.system ? [{ role: "system", content: req.system }] : []),
            ...(req.history ?? []).map((m) => ({ role: m.role, content: m.content })),
            { role: "user", content },
          ],
        },
        req.signal,
      );
    } catch (e) {
      this.explain(e);
    }

    const message = data.choices?.[0]?.message;
    const text = stripThinking(typeof message?.content === "string" ? message.content : "");
    if (!text) this.emptyReply(message);
    return text;
  }

  /**
   * A reasoning model can spend the whole `max_tokens` budget thinking and
   * return no answer; say so instead of a bare "empty response".
   */
  private emptyReply(message: any): never {
    const thought = message?.reasoning_content ?? message?.reasoning;
    if (typeof thought === "string" && thought.trim()) {
      throw new AIProviderError(
        `${this.config.label}: the model used its whole token budget on reasoning and returned no answer. Pick a non-reasoning model or lower its reasoning effort.`,
        undefined,
        "bad_response",
      );
    }
    throw new AIProviderError(
      `Empty response from ${this.config.label}`,
      undefined,
      "bad_response",
    );
  }
}

/**
 * Reasoning models served locally often inline their chain of thought as
 * `<think>…</think>` before the answer; its braces would confuse the JSON
 * extractor and its text is not part of the reply.
 */
export function stripThinking(text: string): string {
  return text.replace(/^\s*<think>[\s\S]*?<\/think>\s*/i, "").trim();
}

function parseToolArguments(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object") return value as Record<string, unknown>;
  try {
    const parsed = JSON.parse(String(value ?? "{}"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/** Local runners are slow on big images and fail fast when not running. */
export const LOCAL_TRANSPORT: Partial<TransportConfig> = { timeoutMs: 300_000, retryDelaysMs: [] };

export class OpenRouterProvider extends OpenAICompatibleProvider {
  constructor(apiKey: string, model: string) {
    super(apiKey, model, {
      id: "openrouter",
      label: "OpenRouter",
      baseUrl: "https://openrouter.ai/api/v1",
      headers: {
        "X-OpenRouter-Title": "Soma Health Dashboard",
        "X-Title": "Soma Health Dashboard",
      },
      pdf: true,
    });
  }
}

export class DeepSeekProvider extends OpenAICompatibleProvider {
  constructor(apiKey: string, model: string) {
    super(apiKey, model, {
      id: "deepseek",
      label: "DeepSeek",
      baseUrl: "https://api.deepseek.com",
      pdf: false,
      // Thinking is on by default; with tools it demands every turn's
      // `reasoning_content` back (else 400), and it eats the small token
      // budgets used for mapping and the key test.
      extraBody: { thinking: { type: "disabled" } },
    });
  }
}

/** Context requested when LM Studio has to load a model: lab reports need more than the 4k default. */
export const LOCAL_CONTEXT_TOKENS = 16384;

export class LmStudioProvider extends OpenAICompatibleProvider {
  private loading: Promise<void> | null = null;

  constructor(
    apiKey: string,
    model: string,
    private readonly endpoint = "http://localhost:1234",
  ) {
    super(apiKey, model, {
      id: "lmstudio",
      label: "LM Studio",
      baseUrl: `${endpoint}/v1`,
      pdf: false,
      local: true,
      transport: LOCAL_TRANSPORT,
    });
  }

  /**
   * A model that isn't loaded yet would be loaded just in time with its saved
   * settings — 4k context unless changed, too small for a lab report. Load it
   * explicitly with enough context instead. A model already loaded keeps the
   * user's settings; servers before 0.4 (no REST API) fall back to JIT.
   */
  protected prepare(signal?: AbortSignal): Promise<void> {
    this.loading ??= this.ensureLoaded(signal).catch((e) => {
      this.loading = null;
      throw e;
    });
    return this.loading;
  }

  private async ensureLoaded(signal?: AbortSignal): Promise<void> {
    const headers: Record<string, string> = this.apiKey
      ? { Authorization: `Bearer ${this.apiKey}` }
      : {};
    let listed: any;
    try {
      const res = await fetch(`${this.endpoint}/api/v1/models`, {
        headers,
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return;
      listed = await res.json();
    } catch {
      return;
    }
    const models: any[] = Array.isArray(listed?.models) ? listed.models : [];
    const entry = models.find((m) => m?.key === this.model);
    if (!entry || entry.type !== "llm") return;
    if (Array.isArray(entry.loaded_instances) && entry.loaded_instances.length) return;
    const max = typeof entry.max_context_length === "number" ? entry.max_context_length : null;
    const contextLength = max ? Math.min(LOCAL_CONTEXT_TOKENS, max) : LOCAL_CONTEXT_TOKENS;
    try {
      await this.postJson(
        `${this.endpoint}/api/v1/models/load`,
        headers,
        { model: this.model, context_length: contextLength },
        signal,
      );
    } catch (e) {
      if (e instanceof AIProviderError && (e.kind === "cancelled" || e.kind === "network")) throw e;
      throw new AIProviderError(
        `LM Studio couldn't load “${this.model}”: ${e instanceof Error ? e.message : String(e)}`,
        e instanceof AIProviderError ? e.status : undefined,
        e instanceof AIProviderError ? e.kind : "bad_request",
      );
    }
  }
}
