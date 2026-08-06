import { Injectable, Logger } from "@nestjs/common";
import Anthropic from "@anthropic-ai/sdk";
import type { AiCompletionRequest, AiProvider } from "./ai-provider.interface";

/**
 * Anthropic Claude implementation of the AiProvider boundary.
 *
 * Model + key come from configuration. We use adaptive thinking (Claude decides
 * how much to reason per request) and ask the model to return ONLY JSON. The
 * text it returns is treated as untrusted — the generation service parses and
 * validates it against the @dukkanify/core contract before anything is persisted.
 */
@Injectable()
export class AnthropicProvider implements AiProvider {
  readonly name = "anthropic";
  private readonly logger = new Logger(AnthropicProvider.name);
  private readonly client: Anthropic;
  private readonly model: string;

  constructor() {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      this.logger.warn(
        "ANTHROPIC_API_KEY is not set — set AI_PROVIDER=mock for offline dev.",
      );
    }
    this.client = new Anthropic({ apiKey: apiKey ?? "missing" });
    this.model = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5";
  }

  async complete(req: AiCompletionRequest): Promise<string> {
    const message = await this.client.messages.create({
      model: this.model,
      max_tokens: 8000,
      // Adaptive thinking: the model calibrates reasoning depth to the task.
      thinking: { type: "adaptive" },
      system: req.system,
      messages: [{ role: "user", content: req.user }],
    });

    // Concatenate text blocks; ignore thinking blocks (empty text by default).
    const text = message.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();

    if (!text) {
      throw new Error("Anthropic returned no text content");
    }
    return text;
  }
}
