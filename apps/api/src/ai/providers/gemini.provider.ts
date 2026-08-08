import { Injectable, Logger } from "@nestjs/common";
import { GoogleGenAI, ApiError as GeminiApiError } from "@google/genai";
import type { AiCompletionRequest, AiProvider } from "./ai-provider.interface";
import {
  AiProviderUnavailableError,
  AiRateLimitedError,
  AiTimeoutError,
} from "../ai.errors";
import { env } from "../../common/config/env";

/**
 * Google Gemini behind the same AiProvider boundary.
 *
 * The third implementation, and the one that settles the question of whether
 * the abstraction was worth having: adding it touched this file, the factory in
 * `ai.module.ts`, and the provider enum in `env.ts`. The pipeline, the prompts,
 * the controller, persistence and the client are all unchanged.
 *
 * Two things differ from the other vendors and are handled here rather than
 * leaking upward: Gemini takes the system prompt as `systemInstruction` on the
 * config rather than as a message, and its SDK has no per-request timeout
 * option, so the deadline is enforced with `AbortSignal.timeout`.
 */
@Injectable()
export class GeminiProvider implements AiProvider {
  readonly name = "gemini";
  private readonly logger = new Logger(GeminiProvider.name);
  private readonly client: GoogleGenAI;
  private readonly model: string;
  private readonly timeoutMs: number;

  constructor() {
    const config = env();
    this.model = config.GEMINI_MODEL;
    this.timeoutMs = config.AI_TIMEOUT_MS;

    if (!config.GEMINI_API_KEY) {
      this.logger.warn(
        "GEMINI_API_KEY is not set — set AI_PROVIDER=mock for offline dev.",
      );
    }

    this.client = new GoogleGenAI({ apiKey: config.GEMINI_API_KEY || "missing" });
  }

  async complete(req: AiCompletionRequest): Promise<string> {
    try {
      const response = await this.client.models.generateContent({
        model: this.model,
        contents: req.user,
        config: {
          systemInstruction: req.system,
          // The system prompt already carries the JSON schema and says "object
          // only". Asking for a JSON mime type on top removes the most common
          // failure: valid JSON wrapped in prose or a code fence.
          ...(req.json ? { responseMimeType: "application/json" } : {}),
          abortSignal: AbortSignal.timeout(this.timeoutMs),
        },
      });

      const text = response.text?.trim();
      if (!text) throw new AiProviderUnavailableError(this.name, "empty response");
      return text;
    } catch (error) {
      throw this.translate(error);
    }
  }

  /**
   * SDK exception → domain error. The SDK's messages can embed request
   * identifiers and parts of the prompt, so they are logged and attached as a
   * cause — never serialised into a response.
   */
  private translate(error: unknown): unknown {
    if (error instanceof AiProviderUnavailableError) return error;

    // What `AbortSignal.timeout` throws. Reported as a timeout rather than a
    // generic failure so the client is told to retry, not to rephrase.
    if (error instanceof Error && error.name === "TimeoutError") {
      return new AiTimeoutError(this.name, this.timeoutMs);
    }

    if (error instanceof GeminiApiError) {
      // 429 is quota or rate limit; 503 is the model being overloaded, which
      // callers should also back off from rather than retry immediately.
      if (error.status === 429) return new AiRateLimitedError(this.name);
      this.logger.error(
        `Gemini API error (status=${error.status ?? "unknown"})`,
        error.message,
      );
      return new AiProviderUnavailableError(this.name, error);
    }

    return new AiProviderUnavailableError(this.name, error);
  }
}
