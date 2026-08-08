import { Injectable, Logger } from "@nestjs/common";
import OpenAI from "openai";
import type { AiCompletionRequest, AiProvider } from "./ai-provider.interface";
import {
  AiProviderUnavailableError,
  AiRateLimitedError,
  AiTimeoutError,
} from "../ai.errors";
import { env } from "../../common/config/env";

/**
 * OpenAI implementation of the same AiProvider boundary.
 *
 * This exists to prove the abstraction is real rather than aspirational: the
 * pipeline, the prompt, the controller and the client are untouched by its
 * presence, and the only thing it shares with AnthropicProvider is the
 * interface. Everything vendor-specific — SDK, model id, JSON mode, the mapping
 * from SDK exceptions to domain errors — stops inside this file.
 *
 * The returned text is untrusted and is validated against the @dukkanify/core
 * contract upstream, exactly as Anthropic's is.
 */
@Injectable()
export class OpenAiProvider implements AiProvider {
  readonly name = "openai";
  private readonly logger = new Logger(OpenAiProvider.name);
  private readonly client: OpenAI;
  private readonly model: string;
  private readonly timeoutMs: number;

  constructor() {
    const config = env();
    this.model = config.OPENAI_MODEL;
    this.timeoutMs = config.AI_TIMEOUT_MS;

    if (!config.OPENAI_API_KEY) {
      this.logger.warn(
        "OPENAI_API_KEY is not set — set AI_PROVIDER=mock for offline dev.",
      );
    }

    this.client = new OpenAI({
      apiKey: config.OPENAI_API_KEY || "missing",
      timeout: this.timeoutMs,
      maxRetries: 2,
    });
  }

  async complete(req: AiCompletionRequest): Promise<string> {
    try {
      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: "system", content: req.system },
          { role: "user", content: req.user },
        ],
        // The system prompt already carries the JSON schema and says "object
        // only", so json_object mode costs nothing and removes the most common
        // failure: a model wrapping valid JSON in prose or a code fence.
        ...(req.json ? { response_format: { type: "json_object" as const } } : {}),
      });

      const choice = completion.choices[0];
      if (choice?.finish_reason === "content_filter") {
        throw new AiProviderUnavailableError(this.name, "content_filter");
      }

      const text = choice?.message?.content?.trim();
      if (!text) throw new AiProviderUnavailableError(this.name, "empty response");
      return text;
    } catch (error) {
      throw this.translate(error);
    }
  }

  /**
   * SDK exception → domain error. As with Anthropic, the SDK's own messages can
   * embed request ids and parts of the prompt, so they are logged and attached
   * as a cause — never serialised into a response.
   */
  private translate(error: unknown): unknown {
    if (error instanceof AiProviderUnavailableError) return error;

    if (error instanceof OpenAI.APIConnectionTimeoutError) {
      return new AiTimeoutError(this.name, this.timeoutMs);
    }
    if (error instanceof OpenAI.RateLimitError) {
      const retryAfter = Number(error.headers?.get?.("retry-after"));
      return new AiRateLimitedError(
        this.name,
        Number.isFinite(retryAfter) ? retryAfter : undefined,
      );
    }
    if (error instanceof OpenAI.APIError) {
      this.logger.error(
        `OpenAI API error (status=${error.status ?? "unknown"})`,
        error.message,
      );
      return new AiProviderUnavailableError(this.name, error);
    }
    return new AiProviderUnavailableError(this.name, error);
  }
}
