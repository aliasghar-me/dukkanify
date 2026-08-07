import { Injectable, Logger } from "@nestjs/common";
import Anthropic from "@anthropic-ai/sdk";
import type { AiCompletionRequest, AiProvider } from "./ai-provider.interface";
import {
  AiProviderUnavailableError,
  AiRateLimitedError,
  AiTimeoutError,
} from "../ai.errors";
import { env } from "../../common/config/env";

/**
 * Anthropic Claude implementation of the AiProvider boundary.
 *
 * Everything vendor-specific stops here: the SDK import, the model id, the
 * retry policy, and the mapping from SDK exceptions to our own domain errors.
 * Upstream code sees a `Promise<string>` that either resolves with text or
 * rejects with an `AppError` it already knows how to surface — so adding a
 * second provider never touches the pipeline, the controller or the client.
 *
 * The returned text is untrusted. It is parsed and validated against the
 * @dukkanify/core contract before anything is persisted.
 */
@Injectable()
export class AnthropicProvider implements AiProvider {
  readonly name = "anthropic";
  private readonly logger = new Logger(AnthropicProvider.name);
  private readonly client: Anthropic;
  private readonly model: string;
  private readonly timeoutMs: number;

  constructor() {
    const config = env();
    this.model = config.ANTHROPIC_MODEL;
    this.timeoutMs = config.AI_TIMEOUT_MS;

    if (!config.ANTHROPIC_API_KEY) {
      // Not fatal outside production (`env()` makes it fatal inside it), so
      // local dev can boot and every other route keeps working.
      this.logger.warn(
        "ANTHROPIC_API_KEY is not set — set AI_PROVIDER=mock for offline dev.",
      );
    }

    this.client = new Anthropic({
      apiKey: config.ANTHROPIC_API_KEY || "missing",
      // A hung provider call must not hold a request — and therefore a database
      // connection and a browser tab — open indefinitely.
      timeout: this.timeoutMs,
      // The SDK retries 408/409/429/5xx and connection errors with exponential
      // backoff. Two is enough to ride out a blip without turning one user's
      // click into a sustained load amplifier during an outage.
      maxRetries: 2,
    });
  }

  async complete(req: AiCompletionRequest): Promise<string> {
    try {
      const message = await this.client.messages.create({
        model: this.model,
        // Room for adaptive thinking plus a full ~8-product store definition.
        // Stays under the SDK's non-streaming HTTP timeout guidance.
        max_tokens: 16_000,
        // Adaptive thinking: the model calibrates reasoning depth to the task.
        thinking: { type: "adaptive" },
        system: req.system,
        messages: [{ role: "user", content: req.user }],
      });

      if (message.stop_reason === "refusal") {
        // A safety classifier declined. Surfacing this as "unavailable" is
        // honest — we cannot serve the request — without echoing the prompt.
        throw new AiProviderUnavailableError(this.name, "refusal");
      }

      // Concatenate text blocks; thinking blocks carry no text by default.
      const text = message.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text)
        .join("")
        .trim();

      if (!text) throw new AiProviderUnavailableError(this.name, "empty response");
      return text;
    } catch (error) {
      throw this.translate(error);
    }
  }

  /**
   * SDK exception → domain error. Note what is *not* propagated: the SDK's
   * messages can embed request ids, org identifiers and portions of the prompt,
   * so they are attached as a logged cause, never as a response body.
   */
  private translate(error: unknown): unknown {
    if (error instanceof AiProviderUnavailableError) return error;

    if (error instanceof Anthropic.APIConnectionTimeoutError) {
      return new AiTimeoutError(this.name, this.timeoutMs);
    }
    if (error instanceof Anthropic.RateLimitError) {
      const retryAfter = Number(error.headers?.get?.("retry-after"));
      return new AiRateLimitedError(
        this.name,
        Number.isFinite(retryAfter) ? retryAfter : undefined,
      );
    }
    if (error instanceof Anthropic.APIError) {
      // Includes 401 (bad key) and 5xx. Both are our problem, not the caller's,
      // so the caller gets a generic 503 and we get the detail in the log.
      this.logger.error(
        `Anthropic API error (status=${error.status ?? "unknown"})`,
        error.message,
      );
      return new AiProviderUnavailableError(this.name, error);
    }
    return new AiProviderUnavailableError(this.name, error);
  }
}
